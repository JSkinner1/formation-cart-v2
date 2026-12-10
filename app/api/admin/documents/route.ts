import { requireDocumentStaff, uploadClientDocument } from "@/lib/client-documents";
import { IntakeError, intakeError, intakeJson, verifyIntakeOrigin } from "@/lib/formation-cms";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    verifyIntakeOrigin(request);
    const staffId = await requireDocumentStaff();
    const length = Number(request.headers.get("content-length") ?? "0");
    if (!Number.isSafeInteger(length) || length <= 0 || length > 3 * 1024 * 1024 + 65536) throw new IntakeError("Upload a PDF up to 3 MB.", 413);
    const form = await request.formData();
    return intakeJson(await uploadClientDocument(staffId, form), 201);
  } catch (error) { return intakeError(error); }
}
