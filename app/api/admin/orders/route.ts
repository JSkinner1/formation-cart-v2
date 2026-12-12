import { listOrders } from "@/lib/formation-orders";
import { requireIntakeMember, IntakeError, intakeError, intakeJson } from "@/lib/formation-cms";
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
