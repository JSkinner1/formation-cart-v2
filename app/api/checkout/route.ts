import {getCheckoutReview} from "@/lib/checkout-review";
import {intakeError,intakeJson,IntakeError,verifyIntakeOrigin,asRecord} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){try{return intakeJson(await getCheckoutReview());}catch(error){return intakeError(error);}}
export async function POST(request:Request){
 try{
  verifyIntakeOrigin(request);
  const review=await getCheckoutReview();
  const parsed=await readJsonBody(request);
  const body=parsed.ok?asRecord(parsed.value):null;
  if(!body||body.fingerprint!==review.fingerprint)throw new IntakeError("Review the latest verified pricing before continuing.",409);
  // Intentionally no payment, cart creation, or external redirect until isolated checkout and order reconciliation pass.
  throw new IntakeError("Payment processing is not enabled yet. No payment or order was initiated.",503);
 }catch(error){return intakeError(error);}
}
