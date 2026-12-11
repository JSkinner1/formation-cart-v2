import {staffAccess} from "@/lib/staff-access";
import {requireIntakeMemberProfile,intakeJson,intakeError} from "@/lib/formation-cms";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 try{
  const member=await requireIntakeMemberProfile();
  const { role, staffConfigured } = staffAccess(member.id);
  // Only the authenticated user's identity, never other staff IDs or tokens.
  return intakeJson({email:member.loginEmail,memberId:member.id,filingStaff:role === "administrator",staffConfigured});
 }catch(e){return intakeError(e);}
}
