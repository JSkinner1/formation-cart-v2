import {startDemoCheckout,reconcileDemoCheckout} from "@/lib/demo-checkout";
import {intakeError,intakeJson,verifyIntakeOrigin,asRecord,IntakeError} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
export const runtime="nodejs";
export async function POST(request:Request){
 try{verifyIntakeOrigin(request);const parsed=await readJsonBody(request);const body=parsed.ok?asRecord(parsed.value):null;if(!body)throw new IntakeError("Invalid demo checkout request.",400);
 if(body.action==="start")return intakeJson(await startDemoCheckout(body.fingerprint));
 if(body.action==="reconcile")return intakeJson(await reconcileDemoCheckout());
 throw new IntakeError("Unknown demo checkout action.",400);
 }catch(error){return intakeError(error);}
}
