import {testAccountDesignation} from "@/lib/formation-orders";
import { staffAccess } from "@/lib/staff-access";
import { checkoutSummary } from "@/lib/checkout-summary";
import { reminderDecision } from "@/lib/reminder-policy";
import { asRecord, IntakeError, intakeError, intakeJson, queryIntakeItems, requireIntakeMember } from "@/lib/formation-cms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const pageSize = 25;

export async function GET(request: Request) {
  try {
    const staffId = await requireIntakeMember();
    if (staffAccess(staffId).role !== "administrator") throw new IntakeError("Staff access is required.", 403);
    const offset = Number(new URL(request.url).searchParams.get("offset") ?? "0");
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) throw new IntakeError("Invalid page offset.", 400);
    const rows = await queryIntakeItems({ intakeStatus: "DRAFT" }, pageSize + 1, offset);
    if (rows.some(row => row.data.intakeStatus !== "DRAFT")) throw new IntakeError("Unable to verify onboarding results.", 502);
    const applications = await Promise.all(rows.slice(0, pageSize).map(async item => {
      const d = item.data;
      const payment = checkoutSummary(item);
      return { id: item.id, accountDesignation:await testAccountDesignation(item), businessName: typeof d.businessName === "string" ? d.businessName : null,
        email: typeof d.customerEmail === "string" ? d.customerEmail : null,
        state: d.formationState, entity: d.legalBusinessType, package: d.packageIdSnapshot,
        progress: typeof d.applicationProgress === "number" ? Math.min(100, Math.max(0,d.applicationProgress)) : 0,
        checkout: payment, reminderStatus:reminderDecision({payment:payment.status==="SIMULATED"?"SIMULATED":"UNVERIFIED",paidAt:null,registration:"COMPLETE",registeredAt:null,application:"DRAFT",handled:{}},"APPLICATION",Date.now()).status, updatedAt: asRecord(d.updatedAt)?.$date ?? d.updatedAt ?? null };
    }));
    return intakeJson({ applications, nextOffset: rows.length > pageSize ? offset + pageSize : null });
  } catch (error) { return intakeError(error); }
}
