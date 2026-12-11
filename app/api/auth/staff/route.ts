import { memberAction } from "@/lib/member-auth";
import { readJsonBody } from "@/lib/api-request";
import { asRecord, IntakeError, intakeError, intakeJson, verifyIntakeOrigin } from "@/lib/formation-cms";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    verifyIntakeOrigin(request);
    const parsed = await readJsonBody(request);
    const body = parsed.ok ? asRecord(parsed.value) : null;
    if (!body || !["login", "recover", "verify"].includes(String(body.action))) {
      throw new IntakeError("Invalid staff authentication request.", 400);
    }
    return intakeJson(await memberAction(new URL(request.url).origin, { ...body, returnTo: "/admin/login" }, "staff"));
  } catch (error) {
    return intakeError(error);
  }
}
