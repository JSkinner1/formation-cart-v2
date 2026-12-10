import { clientDocumentUrl, listClientDocuments } from "@/lib/client-documents";
import { IntakeError, intakeError, intakeJson } from "@/lib/formation-cms";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    if (params.has("id")) {
      const url = await clientDocumentUrl(params.get("id") || "", params.get("view") === "1");
      return new Response(null, { status: 303, headers: { Location: url, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
    }
    const offset = Number(params.get("offset") ?? "0");
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) throw new IntakeError("Invalid document page.", 400);
    return intakeJson(await listClientDocuments(offset));
  } catch (error) { return intakeError(error); }
}
