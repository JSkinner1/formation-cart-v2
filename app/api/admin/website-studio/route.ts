import {asRecord,IntakeError,intakeError,intakeJson,verifyIntakeOrigin} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
import {staffWebsiteProjects,staffWebsiteProject} from "@/lib/website-studio";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:Request){try{return intakeJson(await staffWebsiteProjects(Number(new URL(request.url).searchParams.get("offset")??"0")));}catch(e){return intakeError(e);}}
export async function POST(request:Request){try{verifyIntakeOrigin(request);const p=await readJsonBody(request),b=p.ok?asRecord(p.value):null;if(!b)throw new IntakeError("Invalid project update.",400);return intakeJson(await staffWebsiteProject(b));}catch(e){return intakeError(e);}}
