import { recoverSimulatedOrder } from "@/lib/formation-orders";
import { checkoutPreviewEnabled, writeCheckoutHandoff } from "@/lib/checkout-handoff";
import { requireIntakeMemberProfile, asRecord, IntakeError, intakeError, intakeJson, verifyIntakeOrigin } from "@/lib/formation-cms";
import { readJsonBody } from "@/lib/api-request";
export const runtime="nodejs";
export async function POST(request:Request){
 try{
 if(!checkoutPreviewEnabled())throw new IntakeError("Test checkout recovery is unavailable.",404);
 verifyIntakeOrigin(request);
 const member=await requireIntakeMemberProfile();
 const parsed=await readJsonBody(request);
 if(!parsed.ok)throw new IntakeError("Invalid recovery request.",parsed.status);
 const h=await recoverSimulatedOrder(asRecord(parsed.value)?.reference,member.id,member.loginEmail);
 await writeCheckoutHandoff(h);
 return intakeJson({recovered:true});
 }catch(error){return intakeError(error);}
}
