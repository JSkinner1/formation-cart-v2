import {staffAccess} from "@/lib/staff-access";
import {testAccountDesignation} from "@/lib/formation-orders";
import {checkoutPreviewEnabled} from "@/lib/checkout-handoff";
import {requireIntakeMemberProfile,intakeJson,intakeError,findMemberIntake} from "@/lib/formation-cms";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 try{
  const member=await requireIntakeMemberProfile();
  const { role, staffConfigured } = staffAccess(member.id);
  // Only the authenticated user's identity, never other staff IDs or tokens.
  let accountDesignation:string=role==="administrator"?"ADMIN":"UNCLASSIFIED";
  if(role!=="administrator"&&checkoutPreviewEnabled()){
   try{accountDesignation=await testAccountDesignation(await findMemberIntake(member.id));}catch{accountDesignation="UNCONFIRMED_SIMULATION";}
  }
  return intakeJson({email:member.loginEmail,memberId:member.id,filingStaff:role === "administrator",staffConfigured,accountDesignation});
 }catch(e){return intakeError(e);}
}
