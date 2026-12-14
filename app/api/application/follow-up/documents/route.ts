import {customerSupplementalList,uploadSupplemental} from "@/lib/client-documents";
import {intakeJson,intakeError,IntakeError,verifyIntakeOrigin} from "@/lib/formation-cms";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:Request){try{return intakeJson(await customerSupplementalList(new URL(request.url).searchParams.get("requestId")??""));}catch(e){return intakeError(e);}}
export async function POST(request:Request){try{verifyIntakeOrigin(request);const length=Number(request.headers.get("content-length")??0);if(!Number.isSafeInteger(length)||length<=0||length>3*1024*1024+65536)throw new IntakeError("Choose a PDF up to 3 MB.",413);return intakeJson(await uploadSupplemental(await request.formData()),201);}catch(e){return intakeError(e);}}
