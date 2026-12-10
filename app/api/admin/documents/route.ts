import { requireDocumentStaff, uploadClientDocument, listStaffDocuments, updateStaffDocument, stageReplacement } from "@/lib/client-documents";
import { IntakeError, intakeError, intakeJson, verifyIntakeOrigin } from "@/lib/formation-cms";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    verifyIntakeOrigin(request);
    const staffId = await requireDocumentStaff();
    const length = Number(request.headers.get("content-length") ?? "0");
    if (!Number.isSafeInteger(length) || length <= 0 || length > 3 * 1024 * 1024 + 65536) throw new IntakeError("Upload a PDF up to 3 MB.", 413);
    const form = await request.formData();
    return intakeJson(form.has("replaceId") ? await stageReplacement(staffId,form) : await uploadClientDocument(staffId, form), 201);
  } catch (error) { return intakeError(error); }
}

export async function GET(request: Request) {
  try {
    await requireDocumentStaff();
    const params = new URL(request.url).searchParams;
    const offset = Number(params.get("offset") ?? "0");
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) throw new IntakeError("Invalid document page.", 400);
    return intakeJson(await listStaffDocuments(params.get("applicationId") || "", offset));
  } catch (error) { return intakeError(error); }
}
export async function PATCH(request: Request) {
  try {
    verifyIntakeOrigin(request);
    const staffId = await requireDocumentStaff();
    const length = Number(request.headers.get("content-length") ?? "0");
    if (!Number.isSafeInteger(length) || length < 0 || length > 16384) throw new IntakeError("Invalid update.", 413);
    const body = await request.json().catch(() => null);
    return intakeJson(await updateStaffDocument(staffId,body));
  } catch (error) { return intakeError(error); }
}
