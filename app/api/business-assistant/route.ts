import {readJsonBody} from "@/lib/api-request";
import {asRecord,findMemberIntake,IntakeError,intakeError,intakeJson,requireIntakeMember,verifyIntakeOrigin} from "@/lib/formation-cms";
import {checkoutPreviewEnabled} from "@/lib/checkout-handoff";
import {businessProgress} from "@/lib/business-progress";
import {releasedPortfolio} from "@/lib/client-documents";
import {testAccountDesignation} from "@/lib/formation-orders";
import {resolveCodyMessage,type CodyContext} from "@/lib/cody-conversation";
import {getResourceCatalog,getCodyResourceAnswer} from "@/lib/resource-library";
import {groundedPreviewAvailable,groundedPreviewConfigured,groundedPreviewAnswer} from "@/lib/cody-grounded-preview";
import {staffAccess} from "@/lib/staff-access";
import {parseAssistantRequest,publicAssistantAnswer,guide,likelySensitive,approvedSyntheticQuestion,aiSystemPrompt} from "@/lib/business-assistant";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const enabled=()=>checkoutPreviewEnabled();
const aiReady=()=>enabled()&&process.env.FORM_FLOW_AI_STAFF_PREVIEW==="true"&&process.env.FORM_FLOW_AI_BUDGET_CONFIRMED==="true"&&Boolean(process.env.VERCEL_OIDC_TOKEN)&&process.env.FORM_FLOW_AI_MODEL==="openai/gpt-5-mini";
const usage=new Map<string,{start:number,count:number}>();
function reserve(id:string){const now=Date.now();for(const [k,v] of usage)if(now-v.start>=3600000)usage.delete(k);const v=usage.get(id)??{start:now,count:0};if(v.count>=10||(!usage.has(id)&&usage.size>=100))throw new IntakeError("AI preview limit reached. Use guided answers.",429);v.count++;usage.set(id,v);}
export async function GET(){
 let staff=false;
 if(aiReady())try{staff=staffAccess(await requireIntakeMember()).role==="administrator";}catch{/* unauthenticated or unavailable: fail closed */}
 return intakeJson({enabled:enabled(),aiStaffPreview:staff,groundedPreview:await groundedPreviewAvailable(),paidAccessEnabled:false});
}
export async function POST(request:Request){try{
 if(!enabled())throw new IntakeError("Assistant preview is unavailable.",404);
 verifyIntakeOrigin(request);
 const parsed=await readJsonBody(request);let q=parsed.ok?parseAssistantRequest(parsed.value):null;
 if(!q)throw new IntakeError("Choose a valid assistant topic and selection.",400);
 let context:CodyContext|undefined;
 const reply=(answer:ReturnType<typeof guide>)=>intakeJson({answer:{...answer,...(context?{conversation:context}:{})}});
 if(q.topic==="conversation"){
  const resolved=resolveCodyMessage(q);context=resolved.context;
  if("answer" in resolved){if(resolved.answer.needsClarification&&q.consent===true&&groundedPreviewConfigured())return reply(await groundedPreviewAnswer(q.question!,true));return reply(resolved.answer);}
  q=resolved.request;
 }
 if(q.topic==="personalize"){
  const item=await findMemberIntake(await requireIntakeMember());
  const businessName=typeof item?.data.businessName==="string"?item.data.businessName.trim().slice(0,250):"";
  return reply({...guide(businessName?"Your business builder is ready.":"Choose a business name in your application to personalize Cody."),...(businessName?{businessName}:{})});
 }
 if(q.topic==="status"){
  const member=await requireIntakeMember(),item=await findMemberIntake(member);
  if(!item)return reply(guide("No linked formation application was found. Open your dashboard for next steps.",[{label:"Dashboard",href:"/dashboard"}]));
  const d=item.data,designation=await testAccountDesignation(item);
  const str=(v:unknown)=>typeof v==="string"?v:undefined;
  let portfolioReady:boolean|undefined;
  if(d.formationStatus==="ACCEPTED"){try{portfolioReady=Boolean(await releasedPortfolio(item));}catch{portfolioReady=false;}}
  const progress=businessProgress({accountReady:true,checkoutStatus:designation==="TEST_CUSTOMER"?"SIMULATED":"NOT_COLLECTED",applicationStatus:str(d.intakeStatus),reviewStatus:str(d.reviewStatus),formationStatus:str(d.formationStatus),portfolioReady});
  return reply({...guide(["Status: "+progress.status,...progress.milestones.map(m=>m.label+": "+m.detail+" ("+m.state+")"),designation==="TEST_CUSTOMER"?"Verified test account; no real payment.":"Payment not confirmed by this assistant.","Open your dashboard for details or contact staff."].join("\n"),[{label:"Dashboard",href:"/dashboard"}]),mode:"data"});
 }
 if(q.topic==="resources"){
  if(context&&q.question){const resource=await getCodyResourceAnswer(q.question);return reply(guide(resource.text,resource.links));}
  const catalog=await getResourceCatalog();
  return reply(guide("Available preview resources:\n"+catalog.resources.filter(r=>r.available).map(r=>r.title).join("\n")+"\nPaid resources remain locked until verified payment access is enabled.",[{label:"Dashboard and resources",href:"/dashboard"}]));
 }
 if(q.topic!=="general"){
  try{return reply(publicAssistantAnswer(q));}catch(e){if(q.topic==="pricing")throw new IntakeError(e instanceof Error?e.message:"Invalid quote details.",422);throw e;}
 }
 if(!aiReady())return intakeJson({answer:guide("Generative AI is not enabled yet. Use the guided formation, price and questionnaire topics.")});
 const member=await requireIntakeMember();if(staffAccess(member).role!=="administrator")throw new IntakeError("Generative AI is restricted to authorized preview staff.",403);
 if(!q.consent||likelySensitive(q.question!)||!approvedSyntheticQuestion(q.question!))throw new IntakeError("Use a generic synthetic question and confirm external AI processing. Do not include private information.",422);
 reserve(member);
 const res=await fetch("https://ai-gateway.vercel.sh/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+process.env.VERCEL_OIDC_TOKEN,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.FORM_FLOW_AI_MODEL,messages:[{role:"system",content:aiSystemPrompt()},{role:"user",content:q.question}],max_completion_tokens:700,stream:false}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 const data=await res.json().catch(()=>null),choice=Array.isArray(data?.choices)?asRecord(data.choices[0]):null,msg=asRecord(choice?.message);
 if(!res.ok||typeof msg?.content!=="string"||!msg.content.trim())throw new IntakeError("AI response unavailable. Try guided assistance.",503);
 return intakeJson({answer:{mode:"ai",sources:[],text:msg.content.trim().slice(0,4000)+"\n\nAI-generated educational guidance. Confirm decisions with Form Flow staff or a qualified adviser."}});
}catch(e){return intakeError(e);}}
