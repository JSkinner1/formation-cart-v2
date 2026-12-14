import {customerSupplementalList,uploadSupplemental} from "@/lib/client-documents";
import {intakeJson,intakeError,IntakeError,verifyIntakeOrigin,requireIntakeMember} from "@/lib/formation-cms";
import {readPdfFormBody} from "@/lib/api-request";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:Request){try{return intakeJson(await customerSupplementalList(new URL(request.url).searchParams.get("requestId")??""));}catch(e){return intakeError(e);}}
export async function POST(request:Request){try{
 verifyIntakeOrigin(request);
 await requireIntakeMember();
 const parsed=await readPdfFormBody(request);
 if(!parsed.ok)throw new IntakeError("Choose a valid PDF form up to 3 MB.",parsed.status);
 return intakeJson(await uploadSupplemental(parsed.value),201);
}catch(e){return intakeError(e);}}
