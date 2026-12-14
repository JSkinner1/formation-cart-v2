import { requireDocumentStaff, uploadClientDocument, listStaffDocuments, updateStaffDocument, stageReplacement } from "@/lib/client-documents";
import { IntakeError, intakeError, intakeJson, verifyIntakeOrigin } from "@/lib/formation-cms";
import {readPdfFormBody,readJsonBody} from "@/lib/api-request";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    verifyIntakeOrigin(request);
    const staffId = await requireDocumentStaff();
    const parsed=await readPdfFormBody(request);
    if(!parsed.ok)throw new IntakeError("Choose a valid PDF form up to 3 MB.",parsed.status);
    const form=parsed.value;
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
    const parsed=await readJsonBody(request,16384);
    if(!parsed.ok)throw new IntakeError("Invalid update.",parsed.status);
    const body=parsed.value;
    return intakeJson(await updateStaffDocument(staffId,body));
  } catch (error) { return intakeError(error); }
}
