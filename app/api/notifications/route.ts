import {listNotifications,markNotificationRead} from "@/lib/client-notifications";
import {reconcileOwnerSimulationEmails} from "@/lib/formation-orders";
import {asRecord,intakeError,intakeJson,IntakeError,verifyIntakeOrigin,requireIntakeMemberProfile,findMemberIntake} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){try{return intakeJson(await listNotifications());}catch(e){return intakeError(e);}}
export async function PATCH(request:Request){try{verifyIntakeOrigin(request);const parsed=await readJsonBody(request);if(!parsed.ok)throw new IntakeError("Invalid notification update.",parsed.status);return intakeJson(await markNotificationRead(asRecord(parsed.value)?.id));}catch(e){return intakeError(e);}}

export async function POST(request:Request){
 try{
  verifyIntakeOrigin(request);
  if(process.env.VERCEL_ENV!=="preview"||process.env.FORM_FLOW_OWNER_SIMULATION_ENABLED!=="true")return intakeJson({ok:true});
  const member=await requireIntakeMemberProfile();
  const item=await findMemberIntake(member.id);
  if(item)await reconcileOwnerSimulationEmails(item,member.loginEmail);
  return intakeJson({ok:true});
 }catch(e){return intakeError(e);}
}
