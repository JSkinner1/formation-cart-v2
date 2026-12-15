import {readJsonBody} from "@/lib/api-request";
import {requireIntakeMember,verifyIntakeOrigin,intakeJson,intakeError} from "@/lib/formation-cms";
import {addressLookupConfigured,suggestAddresses,verifyStreet} from "@/lib/address-provider";
import {obj,US_REGIONS} from "@/lib/address-entry";
export const runtime="nodejs";
const budget=new Map<string,{start:number;count:number}>();
function allowed(id:string){const now=Date.now();for(const [k,v] of budget)if(now-v.start>=60000)budget.delete(k);if(budget.size>=1000&&!budget.has(id))return false;const v=budget.get(id)??{start:now,count:0};if(v.count>=40)return false;v.count++;budget.set(id,v);return true;}
export async function POST(request:Request){
 try{
  verifyIntakeOrigin(request);const member=await requireIntakeMember();
  if(!allowed(member))return intakeJson({error:"Too many address lookups. Try again shortly."},429);
  const parsed=await readJsonBody(request);if(!parsed.ok)return intakeJson({error:"Invalid address request."},parsed.status);
  const body=obj(parsed.value),state=typeof body.state==="string"?body.state:"";
  if(body.action==="availability")return intakeJson({enabled:addressLookupConfigured()});
  if(!addressLookupConfigured())return intakeJson({error:"Address search is not enabled. Enter your address manually for staff review."},503);
  if(state&&!US_REGIONS.some(([c])=>c===state))return intakeJson({error:"Select a valid state."},422);
  if(body.action==="suggest"){
   const q=typeof body.query==="string"?body.query.trim():"";
   if(q.length<5||q.length>200)return intakeJson({suggestions:[]});
   return intakeJson({suggestions:await suggestAddresses(q,state,body.streetOnly===true)});
  }
  if(body.action==="verify")return intakeJson({check:await verifyStreet(body.address,state||undefined,body.streetOnly===true)});
  return intakeJson({error:"Unknown address action."},400);
 }catch(error){return intakeError(error);}
}
