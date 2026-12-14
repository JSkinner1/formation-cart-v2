import {staffFollowUp,followUpSnapshot,requireFollowUpPreview} from "@/lib/application-follow-up";
import {asRecord,IntakeError,intakeError,intakeJson,queryIntakeItems,requireIntakeMember,verifyIntakeOrigin} from "@/lib/formation-cms";
import {staffAccess} from "@/lib/staff-access";
import {readJsonBody} from "@/lib/api-request";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function staff(){requireFollowUpPreview();const id=await requireIntakeMember();if(staffAccess(id).role!=="administrator")throw new IntakeError("Filing staff access is required.",403);return id;}
async function submitted(id:unknown){if(typeof id!=="string"||!id||id.length>256)throw new IntakeError("Valid application ID required.",400);const [item]=await queryIntakeItems({_id:id,intakeStatus:"SUBMITTED"},1);if(!item||item.id!==id||item.data.intakeStatus!=="SUBMITTED")throw new IntakeError("Submitted application not found.",404);return item;}
export async function GET(request:Request){try{await staff();return intakeJson(followUpSnapshot(await submitted(new URL(request.url).searchParams.get("applicationId"))));}catch(e){return intakeError(e);}}
export async function POST(request:Request){try{verifyIntakeOrigin(request);const id=await staff(),parsed=await readJsonBody(request),body=parsed.ok?asRecord(parsed.value):null;if(!body)throw new IntakeError("Invalid follow-up action.",400);return intakeJson(await staffFollowUp(await submitted(body.applicationId),id,body));}catch(e){return intakeError(e);}}
