import {staffPortfolio,releaseStaffPortfolio} from "@/lib/client-documents";
import {asRecord,IntakeError,intakeError,intakeJson,verifyIntakeOrigin} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:Request){try{return intakeJson(await staffPortfolio(new URL(request.url).searchParams.get("applicationId")??""));}catch(e){return intakeError(e);}}
export async function POST(request:Request){try{verifyIntakeOrigin(request);const p=await readJsonBody(request),body=p.ok?asRecord(p.value):null;if(!body)throw new IntakeError("Invalid portfolio release.",400);return intakeJson(await releaseStaffPortfolio(body));}catch(e){return intakeError(e);}}
