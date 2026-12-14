import {readJsonBody} from "@/lib/api-request";
import {asRecord,IntakeError,intakeError,intakeJson,requireIntakeMember,verifyIntakeOrigin} from "@/lib/formation-cms";
import {staffAccess} from "@/lib/staff-access";
import {listVariableRequests,approveVariableRequest,variableQuotePreviewEnabled} from "@/lib/variable-quote-register";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function staff(){const id=await requireIntakeMember();if(staffAccess(id).role!=="administrator")throw new IntakeError("Staff access required.",403);if(!variableQuotePreviewEnabled())throw new IntakeError("Conditional quote preview is unavailable.",404);return id;}
export async function GET(request:Request){try{await staff();const offset=Number(new URL(request.url).searchParams.get("offset")??"0");if(!Number.isSafeInteger(offset)||offset<0||offset>100000)throw new IntakeError("Invalid page offset.",400);return intakeJson(await listVariableRequests(offset));}catch(e){return intakeError(e);}}
export async function POST(request:Request){try{verifyIntakeOrigin(request);const id=await staff();const parsed=await readJsonBody(request),body=parsed.ok?asRecord(parsed.value):null;if(!body||body.action!=="approve")throw new IntakeError("Invalid quote review.",400);return intakeJson({request:await approveVariableRequest(body,id)});}catch(e){return intakeError(e);}}
