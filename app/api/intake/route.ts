import { verifyVariableHandoff } from "@/lib/variable-quote-register";
import { reserveSimulatedOrder, finishSimulatedOrder, testAccountDesignation } from "@/lib/formation-orders";
import { readJsonBody } from "@/lib/api-request";
import {
  asRecord, findMemberIntake, insertMemberIntake, IntakeError, intakeError, intakeJson,
  requireIntakeMember, requireIntakeMemberProfile, stableIntakeId, verifyIntakeOrigin, wixDate, patchIntake, readIntakeAnswers,
} from "@/lib/formation-cms";
import { ENTITY_TYPES, PACKAGE_DETAILS, PACKAGE_NAMES, STATES, type PackageName } from "@/lib/pricing";

import feeRegister from "@/data/formation-fees.json";
import { quoteFormation, validateQuoteInputs, simulationQuoteEligible, customerFeeFacts, automaticFeePlan, type StateEntityFeeRecord, type QuoteInputs } from "@/lib/fee-matrix";
import { readCheckoutHandoff, clearCheckoutHandoff, normalizeCheckoutEmail, checkoutPreviewEnabled } from "@/lib/checkout-handoff";
import { isFilingQuestionnaireReady } from "@/lib/formation-requirements";
const records = feeRegister.records as unknown as StateEntityFeeRecord[];
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    verifyIntakeOrigin(request);
    const memberId = await requireIntakeMember();
    const parsed = await readJsonBody(request);
    if (!parsed.ok) throw new IntakeError("Invalid formation selection.", parsed.status);
    let body = asRecord(parsed.value);
    const isClaim = body?.claimSimulation === true;
    const handoff = isClaim ? await readCheckoutHandoff() : null;
    if (isClaim) {
      if (!checkoutPreviewEnabled() || !handoff) throw new IntakeError("Your checkout preview expired. Return to checkout to start again.", 409);
      const profile = await requireIntakeMemberProfile();
      if (profile.id !== memberId || normalizeCheckoutEmail(profile.loginEmail) !== handoff.email) throw new IntakeError("Sign in using the same email address you entered at checkout.", 403);
      body = { stateCode: handoff.stateCode, entityType: handoff.entityType, packageName: handoff.packageName, inputs: handoff.inputs };
    }
    const state = STATES.find(([code]) => code === body?.stateCode);
    const entity = ENTITY_TYPES.find(type => type === body?.entityType);
    const packageName: PackageName | undefined = PACKAGE_NAMES.find(name => name === body?.packageName);
    if (!state || !entity || !packageName) throw new IntakeError("Choose a supported formation state, business type, and package.", 400);

    const packageId = packageName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const existing = await findMemberIntake(memberId);
    const packagePrice = Number(PACKAGE_DETAILS[packageName].price);
    const now = wixDate(new Date().toISOString());
    let pricing: Record<string, unknown> = {};
    let snapshot: Record<string, unknown> | undefined;
    if (body?.inputs !== undefined) {
      const errors = validateQuoteInputs(body.inputs);
      if (errors.length) throw new IntakeError("Invalid formation quote inputs.", 422);
      const record = records.find(r => r.stateCode === state[0] && r.entityType === entity);
      const quote = quoteFormation(record, packageName, body.inputs as QuoteInputs);
      const variableApproved=handoff?.variableQuoteRevision ? await verifyVariableHandoff(handoff) : false;
      if (!quote.ready || !record || (handoff ? (handoff.variableQuoteRevision ? !variableApproved : !simulationQuoteEligible(record, quote, body.inputs as QuoteInputs)) : (record.status !== "verified" || quote.provisional))) throw new IntakeError("Complete a verified formation quote before saving pricing.", 409);
      if (handoff && (!isFilingQuestionnaireReady(state[0], entity) || Math.round(quote.total * 100) !== handoff.totalCents)) throw new IntakeError("The checkout quote changed. Please review your selection again.", 409);
      snapshot = {version:1, stateCode:state[0],entityType:entity,packageName,inputs:body.inputs,quote,...(handoff?.variableQuoteRevision?{variableQuoteRevision:handoff.variableQuoteRevision,variableQuoteId:handoff.testReference.slice(5)}:{})};
      pricing = {packagePriceSnapshot:quote.packagePrice,stateFilingFeeSnapshot:quote.governmentFee,totalAmountSnapshot:quote.total,pricingSnapshotAt:now};
    }
    let feeSelection:Record<string,unknown>|undefined;
    const suppliedFacts=handoff?handoff.inputs:body?.feeFacts;
    if(suppliedFacts!==undefined){
      if(validateQuoteInputs(suppliedFacts).length)throw new IntakeError("Invalid business facts.",422);
      const feeRecord=records.find(r=>r.stateCode===state[0]&&r.entityType===entity);
      if(feeRecord?.automation){const facts=customerFeeFacts(feeRecord,suppliedFacts as QuoteInputs);feeSelection={facts,plan:automaticFeePlan(feeRecord,facts)};}
    }
    const simulation = handoff ? {mode:"simulation-only",reference:handoff.testReference,email:handoff.email,totalCents:handoff.totalCents,realPayment:false,receiptDelivery:"simulated"} : undefined;
    if (handoff && existing) {
      const prior = readIntakeAnswers(existing);
      const priorSimulation = asRecord(prior.checkoutSimulation);
      if ((existing.data.customerEmail && normalizeCheckoutEmail(existing.data.customerEmail) !== handoff.email) || (priorSimulation && priorSimulation.reference !== handoff.testReference) || (existing.data.intakeStatus !== "DRAFT" && priorSimulation?.reference !== handoff.testReference) || (prior.pricingSnapshot && JSON.stringify(prior.pricingSnapshot) !== JSON.stringify(snapshot))) throw new IntakeError("This account already has a different formation record. Its information has not been changed.", 409);
    }
    if(handoff)await reserveSimulatedOrder(handoff,memberId);
    const result = existing ? { item: existing, created: false } : await insertMemberIntake(memberId, {
      formationState: state[0],
      selectedStateSnapshot: state[0],
      legalBusinessType: entity,
      packageIdSnapshot: packageId,
      packagePriceSnapshot: packagePrice,
      ...pricing,
      ...(handoff ? {customerEmail:handoff.email} : {}),
      intakeAnswers: JSON.stringify({
        formationState: state[0], formationStateName: state[1], legalBusinessType: entity,
        packageName, packageId, packagePrice,
        ...(snapshot ? { pricingSnapshot:snapshot } : {}),
        ...(feeSelection ? {feeSelection} : {}),
        ...(simulation ? {checkoutSimulation:simulation} : {}),
        customerId: memberId,
        applicationId: stableIntakeId("application", memberId),
        businessId: stableIntakeId("business", stableIntakeId("application", memberId)),
      }),
      intakeFormVersion: "formation-cart-v2",
      intakeStatus: "DRAFT",
      intakeProcess: "FORMATION",
      createdAt: now,
      updatedAt: now,
    });
    let { item } = result;
    const { created } = result;
    if (item.data.formationState !== state[0] || item.data.legalBusinessType !== entity || item.data.packageIdSnapshot !== packageId) {
      throw new IntakeError("An application already exists for this account. Resume it to continue.", 409);
    }
    // Never mutate a submitted application. A same-selection draft may receive a newly verified quote.
    if (!created && snapshot && item.data.intakeStatus === "DRAFT") {
      const prior = readIntakeAnswers(item);
      if (handoff) {
        const priorSimulation = asRecord(prior.checkoutSimulation);
        if ((item.data.customerEmail && normalizeCheckoutEmail(item.data.customerEmail) !== handoff.email) || (priorSimulation && priorSimulation.reference !== handoff.testReference) || (prior.pricingSnapshot && JSON.stringify(prior.pricingSnapshot) !== JSON.stringify(snapshot))) throw new IntakeError("An existing application differs from this checkout. Its information has not been changed.", 409);
      }
      if (JSON.stringify(prior.pricingSnapshot) !== JSON.stringify(snapshot) || (simulation && (!prior.checkoutSimulation || !item.data.customerEmail))) {
        item = await patchIntake(item,{memberId,intakeStatus:"DRAFT"},{...pricing,...(handoff ? {customerEmail:handoff.email} : {}),intakeAnswers:JSON.stringify({...prior,pricingSnapshot:snapshot,...(simulation ? {checkoutSimulation:simulation} : {})})});
      }
    }
    if(!created&&feeSelection&&item.data.intakeStatus==="DRAFT"){
      const prior=readIntakeAnswers(item);
      if(JSON.stringify(prior.feeSelection)!==JSON.stringify(feeSelection))item=await patchIntake(item,{memberId,intakeStatus:"DRAFT"},{intakeAnswers:JSON.stringify({...prior,feeSelection})});
    }
    if (handoff) {
      const linked = asRecord(readIntakeAnswers(item).checkoutSimulation);
      if (linked?.reference !== handoff.testReference || linked.realPayment !== false || normalizeCheckoutEmail(item.data.customerEmail) !== handoff.email) throw new IntakeError("Checkout details could not be linked securely. Please retry.", 409);
      await finishSimulatedOrder(handoff,memberId,item);
      await clearCheckoutHandoff();
    }
    return intakeJson({
      simulationLinked: Boolean(handoff),
      accountDesignation: await testAccountDesignation(item),
      pricingSaved: !!readIntakeAnswers(item).pricingSnapshot,
      ok: true, recordId: item.id, memberId, stateCode: state[0], entityType: entity, packageName,
      status: item.data.intakeStatus, resumed: !created,
    });
  } catch (error) {
    return intakeError(error);
  }
}
