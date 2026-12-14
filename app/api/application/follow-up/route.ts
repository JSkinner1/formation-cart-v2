import {customerFollowUp,followUpSnapshot,requireFollowUpPreview} from "@/lib/application-follow-up";
import {asRecord,findMemberIntake,IntakeError,intakeError,intakeJson,requireIntakeMember,verifyIntakeOrigin} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function ownedSubmitted(){requireFollowUpPreview();const member=await requireIntakeMember(),item=await findMemberIntake(member);if(!item||item.data.intakeStatus!=="SUBMITTED")throw new IntakeError("No submitted application found.",404);return {member,item};}
export async function GET(){try{const {item}=await ownedSubmitted();return intakeJson(followUpSnapshot(item));}catch(e){return intakeError(e);}}
export async function POST(request:Request){try{verifyIntakeOrigin(request);const {member,item}=await ownedSubmitted();const parsed=await readJsonBody(request),body=parsed.ok?asRecord(parsed.value):null;if(!body)throw new IntakeError("Invalid follow-up response.",400);return intakeJson(await customerFollowUp(item,member,body));}catch(e){return intakeError(e);}}
