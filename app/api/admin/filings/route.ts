import {initializedChecklistGate} from "@/lib/formation-checklist";
import {hasUnresolvedFollowUp} from "@/lib/application-follow-up";
import {testAccountDesignation} from "@/lib/formation-orders";
import { staffAccess } from "@/lib/staff-access";
import { checkoutSummary } from "@/lib/checkout-summary";
import { submissionAlert, dispatchSubmissionAlert } from "@/lib/admin-application-alert";
import { randomUUID } from "node:crypto";
import { readJsonBody } from "@/lib/api-request";
import { getFormationRequirements, supplementalFilingTasks, supplementalClearanceValid, SUPPLEMENTAL_REVIEW_VERSION } from "@/lib/formation-requirements";
import feeRegister from "@/data/formation-fees.json";
import { automaticFeePlan, customerFeeFacts, validateQuoteInputs, type StateEntityFeeRecord, type QuoteInputs } from "@/lib/fee-matrix";
import {
  asRecord, IntakeError, intakeError, intakeJson, intakeRevision, patchIntake, queryIntakeItems,
  readIntakeAnswers, requireIntakeMember, stableIntakeId, verifyIntakeOrigin, wixDate, type IntakeItem,
} from "@/lib/formation-cms";

export const runtime = "nodejs";

const pageSize = 25;
const reviewStatuses = ["PENDING_REVIEW", "NEEDS_INFORMATION", "APPROVED"];
const filingStatuses = ["NOT_FILED", "FILED", "ACCEPTED", "REJECTED"];

async function requireFilingStaff() {
  const memberId = await requireIntakeMember();
  if (staffAccess(memberId).role !== "administrator") throw new IntakeError("Filing staff access is required.", 403);
  return memberId;
}

async function filingSummary(item: IntakeItem) {
  const { id, data } = item;
  return {
    id: data.formationRecordId ?? null,
    customerId: data.memberId,
    applicationId: id,
    businessId: stableIntakeId("business", id),
    revision: intakeRevision(item),
    jurisdiction: data.formationState,
    entity: data.legalBusinessType,
    businessName: data.businessName,
    submissionReference: data.submissionConfirmationId,
    submittedAt: asRecord(data.submittedAt)?.$date ?? data.submittedAt,
    reviewStatus: data.reviewStatus ?? "PENDING_REVIEW",
    formationStatus: data.formationStatus ?? "NOT_FILED",
    paymentStatus: "NOT_COLLECTED",
    checkout: checkoutSummary(item),
    accountDesignation: await testAccountDesignation(item),
    administratorAlertStatus: submissionAlert(item)?.status ?? "NOT_TRACKED",
    filingConfirmation: data.filingConfirmation ?? null,
  };
}

async function filingDetail(item: IntakeItem) {
  const { data } = item;
  const answers = readIntakeAnswers(item);
  const requirements = getFormationRequirements(String(data.formationState), String(data.legalBusinessType));
  const feeRecord=(feeRegister.records as unknown as StateEntityFeeRecord[]).find(r=>r.stateCode===data.formationState&&r.entityType===data.legalBusinessType);
  const savedFacts=asRecord(asRecord(answers.feeSelection)?.facts)??asRecord(asRecord(answers.pricingSnapshot)?.inputs)??{};
  const feePlan=automaticFeePlan(feeRecord,validateQuoteInputs(savedFacts).length?{}:customerFeeFacts(feeRecord,savedFacts as QuoteInputs));
  const feeAddressCheck=asRecord(answers.feeAddressCheck);
  const actualCounty=feeAddressCheck?.status==="matched"&&feeAddressCheck.physicalCounty===true&&typeof feeAddressCheck.county==="string"?feeAddressCheck.county:null;
  const addressPlan=actualCounty&&feeRecord?.automation?.locationRows.some(r=>r.location===actualCounty)?automaticFeePlan(feeRecord,{county:actualCounty,details:{...customerFeeFacts(feeRecord,savedFacts as QuoteInputs).details,[feeRecord.automation.locationInput??"county"]:actualCounty}}):null;
  const supplementalTasks = supplementalFilingTasks(String(data.formationState), String(data.legalBusinessType), asRecord(answers.filingAnswers) ?? {});
  return {
    ...await filingSummary(item),
    supplementalTasks,
    supplementalCleared: supplementalClearanceValid(supplementalTasks, answers.supplementalClearance),
    supplementalClearance: asRecord(answers.supplementalClearance) ?? null,
    contact: { name: data.customerName, email: data.customerEmail, phone: data.customerPhone },
    filingAnswers: asRecord(answers.filingAnswers) ?? {},
    filingDocument: asRecord(answers.filingRecord) ?? null,
    internalNotes: data.internalNotes ?? "",
    fieldLabels: Object.fromEntries((requirements?.fields ?? []).map(field => [field.id, field.label])),
    pricing: asRecord(asRecord(answers.pricingSnapshot)?.quote),
    feePlan,
    feeAddressCheck,
    addressPlan,
    einStatus: typeof data.einStatus === "string" ? data.einStatus : "",
    staffHistory: Array.isArray(answers.staffHistory) ? answers.staffHistory : [],
  };
}

async function getSubmittedApplication(applicationId: unknown) {
  if (typeof applicationId !== "string" || !applicationId || applicationId.length > 256) {
    throw new IntakeError("A valid application ID is required.", 400);
  }
  const [item] = await queryIntakeItems({ _id: applicationId, intakeStatus: "SUBMITTED" }, 1);
  if (!item || item.id !== applicationId || item.data.intakeStatus !== "SUBMITTED") {
    throw new IntakeError("The submitted application could not be found.", 404);
  }
  return item;
}

export async function GET(request: Request) {
  try {
    await requireFilingStaff();
    const params = new URL(request.url).searchParams;
    if (params.has("applicationId")) {
      const item = await getSubmittedApplication(params.get("applicationId"));
      return intakeJson({ filing: await filingDetail(item) });
    }
    const offset = Number(params.get("offset") ?? "0");
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100_000) {
      throw new IntakeError("Invalid page offset.", 400);
    }
    const reference = params.get("reference")?.trim();
    if (reference && reference.length > 256) throw new IntakeError("Invalid application reference.",400);
    const results = await queryIntakeItems({ intakeStatus: "SUBMITTED", ...(reference ? { submissionConfirmationId: reference } : {}) }, pageSize + 1, offset);
    if (results.some(item => item.data.intakeStatus !== "SUBMITTED" || (reference && item.data.submissionConfirmationId !== reference))) throw new IntakeError("Unable to verify filing search results.",502);
    const filings = await Promise.all(results.slice(0, pageSize).map(filingSummary));
    return intakeJson({ filings, nextOffset: results.length > pageSize ? offset + pageSize : null });
  } catch (error) {
    return intakeError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    verifyIntakeOrigin(request);
    const staffId = await requireFilingStaff();
    const parsed = await readJsonBody(request);
    if (!parsed.ok) throw new IntakeError("Invalid filing update.", parsed.status);
    const body = asRecord(parsed.value);
    if (!body) throw new IntakeError("Invalid filing update.", 400);
    const item = await getSubmittedApplication(body.applicationId);
    if (body.revision !== intakeRevision(item)) throw new IntakeError("The filing record changed. Reload before saving again.", 409);

    const changes: Record<string, unknown> = {};
    for (const [field, values] of [["reviewStatus", reviewStatuses], ["formationStatus", filingStatuses]] as const) {
      const value = body[field];
      if (value === undefined) continue;
      if (typeof value !== "string" || !values.includes(value)) throw new IntakeError("Invalid filing or review status.", 422);
      changes[field] = value;
    }
    for (const [field, limit] of [["filingConfirmation", 250], ["internalNotes", 4000]] as const) {
      const value = body[field];
      if (value === undefined) continue;
      if (typeof value !== "string" || value.trim().length > limit) throw new IntakeError("Invalid filing confirmation or staff notes.", 422);
      changes[field] = value.trim();
    }
    const answers = readIntakeAnswers(item);
    const tasks = supplementalFilingTasks(String(item.data.formationState), String(item.data.legalBusinessType), asRecord(answers.filingAnswers) ?? {});
    let clearance = answers.supplementalClearance;
    if (body.supplementalClearance !== undefined) {
      const submitted = asRecord(body.supplementalClearance);
      if (!tasks.length || !submitted || submitted.confirmed !== true ||
          typeof submitted.reference !== "string" || !/^[A-Za-z0-9][A-Za-z0-9 ._:/-]{0,119}$/.test(submitted.reference.trim())) {
        throw new IntakeError("Confirm all supplemental requirements and enter a non-sensitive evidence reference.",422);
      }
      clearance = {version:SUPPLEMENTAL_REVIEW_VERSION,staffId,at:new Date().toISOString(),reference:submitted.reference.trim(),taskIds:tasks.map(t=>t.id)};
    }
    if (!Object.keys(changes).length && body.supplementalClearance === undefined) throw new IntakeError("No filing updates were supplied.", 400);
    const nextReview=changes.reviewStatus ?? item.data.reviewStatus;
    const nextFiling=changes.formationStatus ?? item.data.formationStatus;
    // Isolated initialized cases only; legacy and production workflows are unchanged.
    if(process.env.VERCEL_ENV==="preview"&&process.env.WIX_SITE_ID==="07296dba-b0ce-4e8f-a78a-328c809ca5c4"&&process.env.NEXT_PUBLIC_PHASE7_ISOLATED==="true"&&answers.staffFormationChecklist){
      if((nextReview==="APPROVED"||nextFiling==="FILED"||nextFiling==="ACCEPTED")&&!initializedChecklistGate(answers.staffFormationChecklist,["intake","agent","quote"]))throw new IntakeError("Complete the core intake, registered-agent and quote checklist with evidence before approval or filing.",409);
      if(changes.formationStatus==="ACCEPTED"&&item.data.formationStatus!=="ACCEPTED"&&(item.data.formationStatus!=="FILED"||!initializedChecklistGate(answers.staffFormationChecklist,["filing"])))throw new IntakeError("Record filing and complete its checklist evidence before acceptance.",409);
    }
    if(hasUnresolvedFollowUp(item)&&(nextReview!=="NEEDS_INFORMATION"||nextFiling!==item.data.formationStatus))throw new IntakeError("Resolve the open customer follow-up before changing review or filing status.",409);
    if (tasks.length && (nextReview==="APPROVED" || nextFiling==="FILED" || nextFiling==="ACCEPTED") && !supplementalClearanceValid(tasks,clearance)) {
      throw new IntakeError("Complete and attest to all applicable supplemental filing requirements before approval or filing.",409);
    }

    const status = changes.formationStatus ?? item.data.formationStatus;
    if (["FILED", "ACCEPTED"].some(value => value === status)) {
      const confirmation = changes.filingConfirmation ?? item.data.filingConfirmation;
      if (typeof confirmation !== "string" || !confirmation.trim()) {
        throw new IntakeError("Enter the jurisdiction's filing confirmation.", 422);
      }
    }
    const now = wixDate(new Date().toISOString());
    if (changes.formationStatus === "FILED" && !item.data.formationStartedAt) changes.formationStartedAt = now;
    if (changes.formationStatus === "ACCEPTED" && !item.data.formationCompletedAt) changes.formationCompletedAt = now;
    changes.updatedBy = staffId;
    const history=answers.staffHistory===undefined?[]:answers.staffHistory;
    if(!Array.isArray(history)||history.length>=200)throw new IntakeError("Staff activity history requires reconciliation.",409);
    changes.intakeAnswers=JSON.stringify({...answers,...(body.supplementalClearance!==undefined?{supplementalClearance:clearance}:{}),staffHistory:[...history,{id:randomUUID(),staffId,at:new Date().toISOString(),fields:[...Object.keys(changes).filter(k=>k!=="updatedBy"),...(body.supplementalClearance!==undefined?["supplementalClearance"]:[])],previousReviewStatus:item.data.reviewStatus??null,reviewStatus:changes.reviewStatus??item.data.reviewStatus??null,previousFormationStatus:item.data.formationStatus??null,formationStatus:changes.formationStatus??item.data.formationStatus??null}]});

    const saved = await patchIntake(item, { intakeStatus: "SUBMITTED" }, changes);
    return intakeJson({ filing: await filingDetail(saved) });
  } catch (error) {
    return intakeError(error);
  }
}

// A staff-only recovery action for PENDING events. Never resends a SENDING or
// REVIEW_REQUIRED event, because Wix may already have accepted it.
export async function POST(request: Request) {
  try {
    verifyIntakeOrigin(request);
    await requireFilingStaff();
    const parsed = await readJsonBody(request);
    const body = parsed.ok ? asRecord(parsed.value) : null;
    if (!body || body.action !== "dispatchApplicationAlert") throw new IntakeError("Invalid alert action.",400);
    const item = await getSubmittedApplication(body.applicationId);
    if (body.revision !== intakeRevision(item)) throw new IntakeError("The filing record changed. Reload before continuing.",409);
    if (submissionAlert(item)?.status !== "PENDING") throw new IntakeError("Only pending alerts can be dispatched. Check Wix history for uncertain alerts.",409);
    await dispatchSubmissionAlert(item);
    return intakeJson({ filing: await filingDetail(await getSubmittedApplication(item.id)) });
  } catch (error) { return intakeError(error); }
}
