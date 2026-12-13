import { listOrders,reconcileLiveOrder,orderIdPattern,simulateOrderNotifications } from "@/lib/formation-orders";
import {readJsonBody} from "@/lib/api-request";
import { requireIntakeMember, IntakeError, intakeError, intakeJson,verifyIntakeOrigin,asRecord } from "@/lib/formation-cms";
import { staffAccess } from "@/lib/staff-access";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 try{
 const member=await requireIntakeMember();
 if(staffAccess(member).role!=="administrator")throw new IntakeError("Staff access required.",403);
 const offset=Number(new URL(request.url).searchParams.get("offset")??"0");
 if(!Number.isSafeInteger(offset)||offset<0||offset>100000)throw new IntakeError("Invalid order page.",400);
 return intakeJson(await listOrders(offset));
 }catch(error){return intakeError(error);}
}

export async function POST(request:Request){try{verifyIntakeOrigin(request);const member=await requireIntakeMember();if(staffAccess(member).role!=="administrator")throw new IntakeError("Staff access required.",403);const parsed=await readJsonBody(request),body=parsed.ok?asRecord(parsed.value):null;if(!body||typeof body.id!=="string"||!orderIdPattern.test(body.id))throw new IntakeError("Invalid order action.",400);if(body.action==="simulateNotifications")return intakeJson(await simulateOrderNotifications(body.id,body.hours));if(body.action!=="reconcile")throw new IntakeError("Invalid order action.",400);return intakeJson(await reconcileLiveOrder(body.id));}catch(error){return intakeError(error);}}
