import {requireIntakeMemberProfile,intakeJson,intakeError} from "@/lib/formation-cms";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 try{
  const member=await requireIntakeMemberProfile();
  const allowed=(process.env.FORM_FLOW_FILING_ADMIN_MEMBER_IDS??"").split(",").map(id=>id.trim()).filter(Boolean);
  // Only the authenticated user's identity, never other staff IDs or tokens.
  return intakeJson({email:member.loginEmail,memberId:member.id,filingStaff:allowed.includes(member.id),staffConfigured:allowed.length>0});
 }catch(e){return intakeError(e);}
}
