import {memberAction} from "@/lib/member-auth";
import {readJsonBody} from "@/lib/api-request";
import {asRecord,intakeJson,intakeError,IntakeError,verifyIntakeOrigin} from "@/lib/formation-cms";
export const runtime="nodejs";
export async function POST(request:Request){
 try{verifyIntakeOrigin(request);const parsed=await readJsonBody(request);const body=parsed.ok?asRecord(parsed.value):null;if(!body)throw new IntakeError("Invalid authentication request.",400);
 return intakeJson(await memberAction(new URL(request.url).origin,body));
 }catch(e){return intakeError(e);}
}
