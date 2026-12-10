import { readJsonBody } from "@/lib/api-request";
import {
  asRecord, findMemberIntake, insertMemberIntake, IntakeError, intakeError, intakeJson,
  requireIntakeMember, stableIntakeId, verifyIntakeOrigin, wixDate, patchIntake, readIntakeAnswers,
} from "@/lib/formation-cms";
import { ENTITY_TYPES, PACKAGE_DETAILS, PACKAGE_NAMES, STATES, type PackageName } from "@/lib/pricing";

import feeRegister from "@/data/formation-fees.json";
import { quoteFormation, validateQuoteInputs, type StateEntityFeeRecord, type QuoteInputs } from "@/lib/fee-matrix";
const records = feeRegister.records as unknown as StateEntityFeeRecord[];
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    verifyIntakeOrigin(request);
    const memberId = await requireIntakeMember();
    const parsed = await readJsonBody(request);
    if (!parsed.ok) throw new IntakeError("Invalid formation selection.", parsed.status);
    const body = asRecord(parsed.value);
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
      if (!record || record.status !== "verified" || !quote.ready || quote.provisional) throw new IntakeError("Complete a verified formation quote before saving pricing.", 409);
      snapshot = {version:1, stateCode:state[0],entityType:entity,packageName,inputs:body.inputs,quote};
      pricing = {packagePriceSnapshot:quote.packagePrice,stateFilingFeeSnapshot:quote.governmentFee,totalAmountSnapshot:quote.total,pricingSnapshotAt:now};
    }
    const result = existing ? { item: existing, created: false } : await insertMemberIntake(memberId, {
      formationState: state[0],
      selectedStateSnapshot: state[0],
      legalBusinessType: entity,
      packageIdSnapshot: packageId,
      packagePriceSnapshot: packagePrice,
      ...pricing,
      intakeAnswers: JSON.stringify({
        formationState: state[0], formationStateName: state[1], legalBusinessType: entity,
        packageName, packageId, packagePrice,
        ...(snapshot ? { pricingSnapshot:snapshot } : {}),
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
      if (JSON.stringify(prior.pricingSnapshot) !== JSON.stringify(snapshot)) {
        item = await patchIntake(item,{memberId,intakeStatus:"DRAFT"},{...pricing,intakeAnswers:JSON.stringify({...prior,pricingSnapshot:snapshot})});
      }
    }
    return intakeJson({
      pricingSaved: !!readIntakeAnswers(item).pricingSnapshot,
      ok: true, recordId: item.id, memberId, stateCode: state[0], entityType: entity, packageName,
      status: item.data.intakeStatus, resumed: !created,
    });
  } catch (error) {
    return intakeError(error);
  }
}
