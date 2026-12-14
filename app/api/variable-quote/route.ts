import {readJsonBody} from "@/lib/api-request";
import {asRecord,IntakeError,intakeError,intakeJson,verifyIntakeOrigin} from "@/lib/formation-cms";
import {createVariableRequest,readVariableRequest,acceptVariableRequest,variableQuotePreviewEnabled} from "@/lib/variable-quote-register";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){return intakeJson({enabled:variableQuotePreviewEnabled(),checkoutEnabled:false});}
export async function POST(request:Request){try{
 verifyIntakeOrigin(request);if(!variableQuotePreviewEnabled())throw new IntakeError("Conditional quote preview is unavailable.",404);
 const parsed=await readJsonBody(request),body=parsed.ok?asRecord(parsed.value):null;
 if(!body)throw new IntakeError("Invalid quote request.",400);
 if(body.action==="create")return intakeJson(await createVariableRequest(body),201);
 if(body.action==="read")return intakeJson({request:await readVariableRequest(body.id,body.accessToken)});
 if(body.action==="accept")return intakeJson({request:await acceptVariableRequest(body.id,body.accessToken,body.revision,body.confirmed)});
 throw new IntakeError("Invalid quote action.",400);
}catch(e){return intakeError(e);}}
