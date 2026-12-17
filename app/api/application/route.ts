import { randomUUID } from "node:crypto";
import {checklistSnapshot} from "@/lib/formation-checklist";
import type {QuoteInputs} from "@/lib/fee-matrix";
import { syncSubmittedOrder,testAccountDesignation,dispatchCommittedLifecycleEmail } from "@/lib/formation-orders";
import { checkoutSummary } from "@/lib/checkout-summary";
import { newSubmissionAlert, dispatchSubmissionAlert } from "@/lib/admin-application-alert";
import { readJsonBody } from "@/lib/api-request";
import { isFieldVisible } from "@/lib/filing-schema";
import { applicableFeeAddress } from "@/lib/address-entry";
import { addressLookupConfigured,verifyStreet } from "@/lib/address-provider";
import {
  getFormationRequirements, isFilingQuestionnaireReady, validateFilingAnswers,
} from "@/lib/formation-requirements";
import {
  asRecord, findMemberIntake, IntakeError, intakeError, intakeJson, intakeRevision,
  patchIntake, readIntakeAnswers, requireIntakeMember, stableIntakeId, verifyIntakeOrigin, wixDate, type IntakeItem,
} from "@/lib/formation-cms";

export const runtime = "nodejs";

const contactFields = ["businessName", "customerName", "customerEmail", "customerPhone"] as const;
const legacyFields = ["businessPurpose", "ownershipStructure", "registeredAgentPreference", "einStatus"] as const;
const fields = [...contactFields, ...legacyFields];
const steps = ["BUSINESS_DETAILS", "FILING_DETAILS", "REVIEW"];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function applicationView(item: IntakeItem) {
  const { data, id } = item;
  const prior = readIntakeAnswers(item);
  const details = asRecord(prior.entityDetails);
  return {
    id,
    applicationId: id,
    customerId: data.memberId,
    businessId: stableIntakeId("business", id),
    revision: intakeRevision(item),
    state: data.formationState,
    entity: data.legalBusinessType,
    package: data.packageIdSnapshot,
    status: data.intakeStatus,
    progress: data.applicationProgress ?? 0,
    applicationStep: data.applicationStep ?? "BUSINESS_DETAILS",
    confirmation: data.submissionConfirmationId ?? null,
    formationStatus: data.formationStatus ?? null,
    reviewStatus: data.reviewStatus ?? null,
    filingConfirmation: data.filingConfirmation ?? null,
    pricingSnapshot: asRecord(prior.pricingSnapshot)?.quote ?? null,
    checkout: checkoutSummary(item),
    accountDesignation: await testAccountDesignation(item),
    filingAnswers: asRecord(prior.filingAnswers) ?? {},
    registeredAgentInterest: asRecord(prior.registeredAgentInterest)?.requested===true,
    entityDetails: Object.fromEntries(["management", "owners", "address", "agent", "governance"].map(key => [
      key, typeof details?.[key] === "string" ? details[key] : "",
    ])),
    ...Object.fromEntries(fields.map(field => [field, typeof data[field] === "string" ? data[field] : ""])),
  };
}

export async function GET() {
  try {
    const item = await findMemberIntake(await requireIntakeMember());
    return intakeJson({ application: item ? await applicationView(item) : null });
  } catch (error) {
    return intakeError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    verifyIntakeOrigin(request);
    const memberId = await requireIntakeMember();
    const item = await findMemberIntake(memberId);
    if (!item) throw new IntakeError("Start a formation application first.", 404);
    const parsed = await readJsonBody(request);
    if (!parsed.ok) throw new IntakeError("Invalid application details.", parsed.status);
    const body = asRecord(parsed.value);
    if (!body || (body.submit !== undefined && typeof body.submit !== "boolean")) {
      throw new IntakeError("Invalid application details.", 400);
    }
    const submit = body.submit === true;
    const { data } = item;

    // A retried submission returns the same receipt without changing submitted data.
    if (submit && data.intakeStatus === "SUBMITTED" && typeof data.submissionConfirmationId === "string") {
      try{await syncSubmittedOrder(item);await dispatchCommittedLifecycleEmail(item,"APPLICATION_SUBMITTED",data.submissionConfirmationId);}catch{/* Staff can reconcile; do not duplicate a reserved notification. */}
      return intakeJson({ application: await applicationView(item) });
    }
    if (data.intakeStatus !== "DRAFT") throw new IntakeError("This application is no longer editable.", 409);
    if (body.revision !== intakeRevision(item)) throw new IntakeError("The application changed. Reload before saving again.", 409);

    const jurisdiction = String(data.formationState);
    const entity = String(data.legalBusinessType);
    const requirements = getFormationRequirements(jurisdiction, entity);
    const ready = isFilingQuestionnaireReady(jurisdiction, entity);
    if (submit && !ready) throw new IntakeError("The official filing questionnaire for this jurisdiction and entity is still under review.", 409);

    const prior = readIntakeAnswers(item);
    const changes: Record<string, unknown> = {};
    const fieldErrors: Record<string, string> = {};
    let coreComplete = 0;
    for (const field of fields) {
      const supplied = body[field];
      const before = data[field];
      const limit = field === "businessPurpose" ? 2000 : 250;
      if (supplied !== undefined && (typeof supplied !== "string" || supplied.trim().length > limit)) {
        fieldErrors[field] = "Enter a valid value.";
        continue;
      }
      if (typeof supplied === "string" && supplied !== before) changes[field] = supplied.trim();
      const value = changes[field] ?? before;
      if ((contactFields as readonly string[]).includes(field)) {
        if (typeof value === "string" && value.trim()) coreComplete++;
        else if (submit) fieldErrors[field] = "This field is required.";
      }
    }
    const email = changes.customerEmail ?? data.customerEmail;
    if ((submit || changes.customerEmail !== undefined) && typeof email === "string" && email && !emailPattern.test(email)) {
      fieldErrors.customerEmail = "Enter a valid email address.";
    }

    let filingAnswers = asRecord(prior.filingAnswers) ?? {};
    const hasFilingBusinessName = requirements?.fields.some(field => field.id === "businessName");
    if (body.filingAnswers !== undefined || submit) {
      let input = body.filingAnswers === undefined ? filingAnswers : body.filingAnswers;
      const suppliedAnswers = asRecord(input);
      if (suppliedAnswers && hasFilingBusinessName) {
        const name = changes.businessName ?? data.businessName;
        input = { ...suppliedAnswers, businessName: typeof name === "string" ? name : "" };
      }
      const result = validateFilingAnswers(jurisdiction, entity, input, { complete: submit });
      filingAnswers = result.answers;
      Object.assign(fieldErrors, result.errors);
    } else if (hasFilingBusinessName && typeof changes.businessName === "string" && Object.hasOwn(filingAnswers, "businessName")) {
      filingAnswers = { ...filingAnswers, businessName: changes.businessName };
    }
    if (submit && body.reviewConfirmed !== true) fieldErrors.reviewConfirmed = "Confirm that you reviewed your application.";
    if (Object.keys(fieldErrors).length) {
      return intakeJson({ error: "Check the highlighted application fields.", fieldErrors }, 422);
    }

    const links = { customerId: memberId, applicationId: item.id, businessId: stableIntakeId("business", item.id) };
    const updatedAnswers: Record<string, unknown> = { ...prior, ...links, filingAnswers };
    if(body.registeredAgentInterest!==undefined){if(typeof body.registeredAgentInterest!=="boolean")throw new IntakeError("Invalid registered agent interest.",422);updatedAnswers.registeredAgentInterest={requested:body.registeredAgentInterest,state:jurisdiction,status:"INTEREST_ONLY",appointed:false,at:new Date().toISOString()};}
    const requiredVisible = requirements?.fields.filter(field => field.required && isFieldVisible(field, filingAnswers)) ?? [];
    const missing = ready ? validateFilingAnswers(jurisdiction, entity, filingAnswers, { complete: true }).errors : {};
    const completedFilingFields = requiredVisible.filter(field => !Object.hasOwn(missing, field.id)).length;
    changes.applicationProgress = Math.floor(coreComplete / contactFields.length * 50 +
      (ready && requiredVisible.length ? completedFilingFields / requiredVisible.length * 49 : 0));
    changes.applicationStep = typeof body.applicationStep === "string" && steps.includes(body.applicationStep)
      ? body.applicationStep : data.applicationStep ?? "BUSINESS_DETAILS";
    changes.updatedBy = "form-flow-server";
    if (submit && requirements) {
      const applicable=applicableFeeAddress(jurisdiction,entity,filingAnswers);
      if(applicable){
        const result=addressLookupConfigured()?await verifyStreet(applicable.address,jurisdiction,true):{status:"review",county:null,countyFips:null,physicalCounty:false,message:"Address provider is not enabled; staff must reconcile the physical county."};
        updatedAnswers.feeAddressCheck={field:applicable.field,...result,checkedAt:new Date().toISOString()};
      }
      const now = new Date();
      if(process.env.VERCEL_ENV==="preview"&&process.env.WIX_SITE_ID==="07296dba-b0ce-4e8f-a78a-328c809ca5c4"&&process.env.NEXT_PUBLIC_PHASE7_ISOLATED==="true"&&!prior.staffFormationChecklist){const facts=(asRecord(asRecord(prior.feeSelection)?.facts)??asRecord(asRecord(prior.pricingSnapshot)?.inputs)??{}) as QuoteInputs;updatedAnswers.staffFormationChecklist=checklistSnapshot(jurisdiction,entity,String(data.packageIdSnapshot),filingAnswers,facts,now.toISOString());}
      const filingId = stableIntakeId("filing", item.id);
      const confirmation = `FF-${now.getUTCFullYear()}-${randomUUID().toUpperCase()}`;
      updatedAnswers.administratorSubmissionAlert = newSubmissionAlert(item, confirmation, now.toISOString());
      updatedAnswers.filingRecord = {
        ...links, id: filingId, confirmation,
        jurisdiction, entity, submittedAt: now.toISOString(),
        filingDocument: requirements.filingDocument, officialSources: requirements.officialSources,
        questionnaireReviewedAt: requirements.reviewedAt,
      };
      Object.assign(changes, {
        intakeStatus: "SUBMITTED",
        applicationStep: "SUBMITTED",
        applicationProgress: 100,
        reviewConfirmed: true,
        submittedAt: wixDate(now.toISOString()),
        submissionConfirmationId: confirmation,
        formationRecordId: filingId,
        reviewStatus: "PENDING_REVIEW",
        formationStatus: "NOT_FILED",
      });
    }
    // Keep older answers and administrative data in the existing document.
    changes.intakeAnswers = JSON.stringify(updatedAnswers);
    try {
      const saved = await patchIntake(item, { memberId, intakeStatus: "DRAFT" }, changes);
      if (submit) {
        // Notification failure never changes a successfully saved submission into a customer error.
        try { await dispatchSubmissionAlert(saved); } catch { /* Staff can reconcile the stored event. */ }
        try{await syncSubmittedOrder(saved);await dispatchCommittedLifecycleEmail(saved,"APPLICATION_SUBMITTED",String(saved.data.submissionConfirmationId));}catch{/* Staff can reconcile; no notification failure invalidates submission. */}
      }
      return intakeJson({ application: await applicationView(saved) });
    } catch (error) {
      if (submit && error instanceof IntakeError && error.status === 409) {
        const current = await findMemberIntake(memberId);
        if (current?.id === item.id && current.data.intakeStatus === "SUBMITTED" && typeof current.data.submissionConfirmationId === "string") {
          return intakeJson({ application: await applicationView(current) });
        }
      }
      throw error;
    }
  } catch (error) {
    return intakeError(error);
  }
}
