import {asRecord,IntakeError,intakeError,intakeJson,verifyIntakeOrigin} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
import {studioEnabled,createWebsiteProject,customerWebsiteProject} from "@/lib/website-studio";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(){return intakeJson({enabled:studioEnabled(),livePayments:false});}
export async function POST(request:Request){try{verifyIntakeOrigin(request);const p=await readJsonBody(request),b=p.ok?asRecord(p.value):null;if(!b)throw new IntakeError("Invalid project request.",400);return intakeJson(b.action==="create"?await createWebsiteProject(b):await customerWebsiteProject(b),b.action==="create"?201:200);}catch(e){return intakeError(e);}}
