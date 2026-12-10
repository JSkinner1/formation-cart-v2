import { readJsonBody } from "@/lib/api-request";
import {
  asRecord, findMemberIntake, insertMemberIntake, IntakeError, intakeError, intakeJson,
  requireIntakeMember, stableIntakeId, verifyIntakeOrigin, wixDate,
} from "@/lib/formation-cms";
import { ENTITY_TYPES, PACKAGE_DETAILS, PACKAGE_NAMES, STATES, type PackageName } from "@/lib/pricing";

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
    const result = existing ? { item: existing, created: false } : await insertMemberIntake(memberId, {
      formationState: state[0],
      selectedStateSnapshot: state[0],
      legalBusinessType: entity,
      packageIdSnapshot: packageId,
      packagePriceSnapshot: packagePrice,
      intakeAnswers: JSON.stringify({
        formationState: state[0], formationStateName: state[1], legalBusinessType: entity,
        packageName, packageId, packagePrice,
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
    const { item, created } = result;
    if (item.data.formationState !== state[0] || item.data.legalBusinessType !== entity || item.data.packageIdSnapshot !== packageId) {
      throw new IntakeError("An application already exists for this account. Resume it to continue.", 409);
    }
    return intakeJson({
      ok: true, recordId: item.id, memberId, stateCode: state[0], entityType: entity, packageName,
      status: item.data.intakeStatus, resumed: !created,
    });
  } catch (error) {
    return intakeError(error);
  }
}
