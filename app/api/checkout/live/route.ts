import {randomUUID,createHash} from "node:crypto";
import {cookies} from "next/headers";
import {seal,unseal} from "@/lib/wix-session";
import {asRecord,verifyIntakeOrigin,intakeError,intakeJson,IntakeError} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
import {prepareFormationPurchase} from "@/lib/guest-purchase";
import {requireLiveCheckoutConfiguration,startBoundGuestCheckout,orderIdPattern} from "@/lib/formation-orders";
export const runtime="nodejs";
const name="form_flow_live_checkout";
type Attempt={id:string;fingerprint:string;expiresAt:number};
export async function POST(request:Request){
 try{
  verifyIntakeOrigin(request);requireLiveCheckoutConfiguration();
  const parsed=await readJsonBody(request),body=parsed.ok?asRecord(parsed.value):null;
  if(!body||!["review","start"].includes(String(body.action)))throw new IntakeError("Invalid checkout request.",400);
  const p=prepareFormationPurchase(body);
  const fingerprint=createHash("sha256").update(JSON.stringify(p)).digest("hex"),store=await cookies();
  let prior:Attempt|null=null;
  try{const v=unseal<Attempt>(store.get(name)?.value??"");if(orderIdPattern.test(v.id)&&v.expiresAt>Date.now())prior=v;}catch{}
  if(body.action==="review"){
   if(prior&&prior.fingerprint!==fingerprint)throw new IntakeError("A different checkout is already open in this browser. Resolve it before starting another.",409);
   const attempt=prior??{id:randomUUID(),fingerprint,expiresAt:Date.now()+3600000};
   store.set(name,seal(attempt),{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:3600});
   return intakeJson({reference:"ORDER-"+attempt.id,quote:p.quote,totalCents:p.totalCents,currency:"USD",fingerprint,paymentVerified:false});
  }
  if(!prior||prior.fingerprint!==fingerprint||body.fingerprint!==fingerprint||body.confirm!==true)throw new IntakeError("Review and confirm the latest quote before checkout.",409);
  return intakeJson(await startBoundGuestCheckout(prior.id,p));
 }catch(error){return intakeError(error);}
}
