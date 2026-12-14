import {readJsonBody} from "@/lib/api-request";
import {asRecord,findMemberIntake,IntakeError,intakeError,intakeJson,requireIntakeMember,verifyIntakeOrigin} from "@/lib/formation-cms";
import {checkoutPreviewEnabled} from "@/lib/checkout-handoff";
import {testAccountDesignation} from "@/lib/formation-orders";
import {getResourceCatalog} from "@/lib/resource-library";
import {staffAccess} from "@/lib/staff-access";
import {parseAssistantRequest,publicAssistantAnswer,guide,likelySensitive,aiSystemPrompt} from "@/lib/business-assistant";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const enabled=()=>checkoutPreviewEnabled();
const aiReady=()=>enabled()&&process.env.FORM_FLOW_AI_STAFF_PREVIEW==="true"&&process.env.FORM_FLOW_AI_BUDGET_CONFIRMED==="true"&&Boolean(process.env.AI_GATEWAY_API_KEY||process.env.VERCEL_OIDC_TOKEN)&&process.env.FORM_FLOW_AI_MODEL==="openai/gpt-5-mini";
const usage=new Map<string,{start:number,count:number}>();
function reserve(id:string){const now=Date.now();for(const [k,v] of usage)if(now-v.start>=3600000)usage.delete(k);const v=usage.get(id)??{start:now,count:0};if(v.count>=10||(!usage.has(id)&&usage.size>=100))throw new IntakeError("AI preview limit reached. Use guided answers.",429);v.count++;usage.set(id,v);}
export async function GET(){return intakeJson({enabled:enabled(),aiStaffPreview:aiReady(),paidAccessEnabled:false});}
export async function POST(request:Request){try{
 if(!enabled())throw new IntakeError("Assistant preview is unavailable.",404);
 verifyIntakeOrigin(request);
 const parsed=await readJsonBody(request),q=parsed.ok?parseAssistantRequest(parsed.value):null;
 if(!q)throw new IntakeError("Choose a valid assistant topic and selection.",400);
 if(q.topic==="status"){
  const member=await requireIntakeMember(),item=await findMemberIntake(member);
  if(!item)return intakeJson({answer:guide("No linked formation application was found. Open your dashboard for next steps.",[{label:"Dashboard",href:"/dashboard"}])});
  const d=item.data,designation=await testAccountDesignation(item);
  const label=(v:unknown,allowed:Record<string,string>)=>typeof v==="string"&&Object.hasOwn(allowed,v)?allowed[v]:"Not confirmed";
  return intakeJson({answer:{...guide(["Application: "+label(d.intakeStatus,{DRAFT:"Draft",SUBMITTED:"Submitted"}),"Review: "+label(d.reviewStatus,{PENDING_REVIEW:"Pending review",APPROVED:"Approved",ACTION_REQUIRED:"Action required"}),"Filing: "+label(d.formationStatus,{NOT_FILED:"Not filed",FILED:"Filed",ACCEPTED:"Accepted"}),designation==="TEST_CUSTOMER"?"Verified test account; no real payment.":"Payment not confirmed by this assistant.","Open your dashboard for details or contact staff."].join("\n"),[{label:"Dashboard",href:"/dashboard"}]),mode:"data"}});
 }
 if(q.topic==="resources"){
  const catalog=await getResourceCatalog();
  return intakeJson({answer:guide("Available preview resources:\n"+catalog.resources.filter(r=>r.available).map(r=>r.title).join("\n")+"\nPaid resources remain locked until verified payment access is enabled.",[{label:"Dashboard and resources",href:"/dashboard"}])});
 }
 if(q.topic!=="general")return intakeJson({answer:publicAssistantAnswer(q)});
 if(!aiReady())return intakeJson({answer:guide("Generative AI is not enabled yet. Use the guided formation, price and questionnaire topics.")});
 const member=await requireIntakeMember();if(staffAccess(member).role!=="administrator")throw new IntakeError("Generative AI is restricted to authorized preview staff.",403);
 if(!q.consent||likelySensitive(q.question!))throw new IntakeError("Use a generic synthetic question and confirm external AI processing. Do not include private information.",422);
 reserve(member);
 const res=await fetch("https://ai-gateway.vercel.sh/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+(process.env.AI_GATEWAY_API_KEY||process.env.VERCEL_OIDC_TOKEN),"Content-Type":"application/json"},body:JSON.stringify({model:process.env.FORM_FLOW_AI_MODEL,messages:[{role:"system",content:aiSystemPrompt()},{role:"user",content:q.question}],max_completion_tokens:700,stream:false}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 const data=await res.json().catch(()=>null),choice=Array.isArray(data?.choices)?asRecord(data.choices[0]):null,msg=asRecord(choice?.message);
 if(!res.ok||typeof msg?.content!=="string"||!msg.content.trim())throw new IntakeError("AI response unavailable. Try guided assistance.",503);
 return intakeJson({answer:{mode:"ai",sources:[],text:msg.content.trim().slice(0,4000)+"\n\nAI-generated educational guidance. Confirm decisions with Form Flow staff or a qualified adviser."}});
}catch(e){return intakeError(e);}}
