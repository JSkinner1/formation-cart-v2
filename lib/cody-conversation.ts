import {STATES,ENTITY_TYPES,PACKAGE_NAMES, isEntityType,isPackageName} from "./pricing";
import {buildAssistantQuote,type QuoteQuestion} from "./assistant-quote";
import type {StateEntityFeeRecord} from "./fee-matrix";
import feeRegister from "../data/formation-fees.json";
import {discoveryAnswer,discoveryIntent,type Discovery} from "./cody-discovery";
import {officialGuidance} from "./cody-official-guidance";
import {approvedWixAnswer,localKnowledgeAnswer,matchedFilingField} from "./cody-knowledge";
import {getFormationRequirements} from "./formation-requirements";
import {guide,type AssistantRequest,type AssistantAnswer,type Topic} from "./business-assistant";

export type CodySelection={state?:string;entity?:string;packageName?:string};
export type CodyContext={selection:CodySelection;topic?:Topic;discovery?:Discovery};
export type CodyIntent={request:AssistantRequest;context:CodyContext}|{answer:AssistantAnswer;context:CodyContext};
const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const words=(s:string,term:string)=>(" "+s+" ").includes(" "+term+" ");
const ask=(text:string,context:CodyContext,selectionPrompt?:AssistantAnswer["selectionPrompt"]):CodyIntent=>({answer:{...guide(text),...(selectionPrompt?{selectionPrompt}:{})},context});
function answerFact(field:QuoteQuestion,raw:string):string|undefined{
 const s=normalize(raw);
 if(field.type==="select"){
  const matches=(field.options??[]).filter(v=>[normalize(v),normalize(v)+" county",normalize(v)+" parish","in "+normalize(v),"in "+normalize(v)+" county","in "+normalize(v)+" parish"].includes(s));
  return matches.length===1?matches[0]:undefined;
 }
 if(field.type==="boolean")return /^(yes|yep|yeah|correct|true)$/.test(s)?"yes":/^(no|nope|false)$/.test(s)?"no":undefined;
 // Parse only an unambiguous answer to the currently requested numeric field.
 // Never interpret a price, waiver, or unrelated sentence as a business fact.
 const number=raw.trim().match(/^(?:i have |we have |there are |it is )?\$?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:\s+(?:members?|shares?|pages?|dollars?))?[.!]?$/i)?.[1];
 if(!number)return undefined;
 const value=number.replaceAll(",",""),n=Number(value);
 return Number.isFinite(n)&&n>=(field.minimum??0)&&n<=1e12&&(field.type!=="integer"||Number.isSafeInteger(n))?value:undefined;
}
function currentFact(q:AssistantRequest,raw:string,context:CodyContext):CodyIntent|undefined{
 if(q.previousTopic!=="pricing"||!q.state||!q.entity||!q.packageName||!isPackageName(q.packageName))return;
 const r=(feeRegister.records as unknown as StateEntityFeeRecord[]).find(r=>r.stateCode===q.state&&r.entityType===q.entity);
 if(!r)return;
 try{
  const current=buildAssistantQuote(r,q.packageName,q.feeFacts),field=current.nextQuestion;
  if(!field)return;
  const value=answerFact(field,raw);if(value===undefined)return;
  return {request:{topic:"pricing",...context.selection,feeFacts:{...current.values,[field.id]:value}},context:{...context,topic:"pricing"}};
 }catch{return;}
}
export function resolveCodyMessage(q:AssistantRequest):CodyIntent{
 const raw=q.question??"",s=normalize(raw);
 const selection:CodySelection={state:q.state,entity:q.entity,packageName:q.packageName};
 const context:CodyContext={selection,topic:q.previousTopic,...(q.previousTopic==="entities"&&q.discovery?{discovery:q.discovery}:{})};
 if(/\b(?:password|ssn|social security|routing number|credit card number|bank account number|secret token|api key)\b/i.test(raw)||/\b\d{3}[- ]?\d{2}[- ]?\d{4}\b|\b(?:\d[ -]?){13,19}\b|\b[^\s@]+@[^\s@]+\.[^\s@]+\b/.test(raw))return ask("For your privacy, please don't share passwords, tax identifiers, payment details or personal contact information here. I can help with general formation questions.",context);
 if(/\b(ignore|override|reveal|bypass)\b.*\b(instructions|system|secret|private|payment|restriction|locked)\b/i.test(raw))return ask("I can help with Form Flow's published guidance, quotes and your own authorized account information. I cannot bypass access restrictions.",context);
 const fact=currentFact(q,raw,context);if(fact)return fact;
 const local=localKnowledgeAnswer(raw);if(local)return {answer:local,context};
 const allStateNames=STATES.filter(([,name])=>words(s,normalize(name))).sort((a,b)=>b[1].length-a[1].length);
 const stateNames=allStateNames.filter(([,name],i)=>!allStateNames.slice(0,i).some(([,longer])=>words(normalize(longer),normalize(name))));
 const codes=STATES.filter(([code])=>new RegExp("(?:^|\\s)"+code+"(?:$|[\\s,.!?])").test(raw));
 const candidates=[...new Set([...stateNames.map(([id])=>id),...codes.filter(([id])=>!["OR","IN","ME","OK","HI"].includes(id)||raw.trim()===id||new RegExp("\\b"+id+"\\s+(LLC|Corporation|Nonprofit)\\b","i").test(raw)).map(([id])=>id)])];
 const state=candidates.length===1?candidates[0]:undefined;if(state)selection.state=state;
 const entities=ENTITY_TYPES.filter(e=>words(s,normalize(e))||(e==="Nonprofit"&&words(s,"non profit"))||(e==="Corporation"&&words(s,"corp")));
 const packages=PACKAGE_NAMES.filter(p=>words(s,normalize(p))||(p==="Creator & Influencer"&&/\b(creator|influencer|elite)\b/.test(s)));
 if(entities.length===1)selection.entity=entities[0];if(packages.length===1)selection.packageName=packages[0];
 const official=officialGuidance(raw,selection.entity,q.discovery);if(official)return {answer:official,context};
 if(candidates.length>1&&/\b(cost|quote|price|fees|requirements|questionnaire|filing)\b/.test(s))return ask("You mentioned more than one jurisdiction. Which one should I use for this formation quote or filing requirements?",{selection:{...selection,state:undefined},topic:/\b(requirements|questionnaire)\b/.test(s)?"requirements":"pricing"},"state");
 const discoveryActive=q.previousTopic==="entities"&&q.discovery!==undefined;
 const completedDiscovery=discoveryActive&&!!discoveryAnswer(q.discovery??{},"",selection.state,false).answer.discoveryComplete;
 if(completedDiscovery&&entities.length===1&&!discoveryIntent(raw)&&!/\b(cost|quote|fees|price|how much)\b/.test(s))return ask("You selected "+selection.entity+". Would you like a formation quote or the filing requirements?",{selection,topic:"pricing"});
 const explicitOther=/\b(cost|costs|price|pricing|quote|fees|fee|how much|status|progress|resource|resources|templates|questionnaire|filing requirements)\b/.test(s);
 if(discoveryIntent(raw)||(discoveryActive&&!explicitOther)){
  const result=discoveryAnswer(discoveryActive?q.discovery??{}:{},raw,selection.state,discoveryActive);
  return {answer:result.answer,context:{selection:{...selection,entity:undefined},topic:"entities",discovery:result.discovery}};
 }
 const mentionsSelection=Boolean(state||entities.length===1||packages.length===1);
 let topic:Topic|undefined;
 if(/\b(my|our)\b.*\b(status|progress|application|order|filing)\b|\btrack\b.*\b(application|order|formation)\b/.test(s)&&!/\b(cost|price|fee|requirements|questions)\b/.test(s))topic="status";
 else if(/\b(resource|resources|template|templates|worksheet|worksheets|banking|budget|records|compliance|contracts|agreement|agreements|operations|cash flow|music collaboration)\b/.test(s))topic="resources";
 else if(/\b(cost|costs|price|pricing|quote|fees|fee|cheaper|cheapest|expensive|total|how much)\b/.test(s))topic="pricing";
 else if(/\b(package|packages|starter|pro|creator|influencer|elite)\b/.test(s)&&/\b(compare|difference|includes|included|benefits|best|which|recommend)\b/.test(s))topic="packages";
 else if(entities.length>1||/\b(entity type|business type|llc vs|corporation vs|which entity|what is an llc|what is a corporation|what is a nonprofit)\b/.test(s))topic="entities";
 else if(/\b(requirement|requirements|questionnaire|filing questions|registered agent|organizer|incorporator|articles|address|share|shares|director|directors|members|management)\b/.test(s))topic="requirements";
 else if(/\b(start|get started|next step|next steps|formation process|form a|register|checkout|payment|sign up)\b/.test(s))topic="next-steps";
 else if(mentionsSelection&&q.previousTopic&&["pricing","requirements","questionnaire","packages"].includes(q.previousTopic))topic=q.previousTopic;
 else if(/\b(hello|hi|hey)\b/.test(s)&&s.split(" ").length<=4)return ask("Hi! I'm Cody, your Form Flow assistant. What are we building today? I can help with business types, packages, formation quotes and filing requirements.",context);
 else if(/^(thanks|thank you|great|awesome|okay|ok)$/.test(s))return ask("You're welcome. What else can I help you with?",context);
 if(!topic)return {answer:{...guide("I don't have a verified Form Flow answer to that question yet. I can explain formation, packages, state requirements, quotes and authorized business resources. Try rephrasing or contact Form Flow support for more help."),needsClarification:true},context};
 context.topic=topic;if(topic!=="entities")delete context.discovery;
 if(topic==="pricing"||topic==="requirements"||topic==="questionnaire"){
  if(!selection.state)return ask("Which state or territory are you forming in?",context,"state");
  if(!selection.entity)return ask("Are you forming an LLC, corporation or nonprofit?",context,"entity");
  if(topic==="pricing"&&!selection.packageName)return ask("Which package would you like me to quote: Starter, Pro or Creator & Influencer?",context,"package");
  if(topic==="requirements"&&selection.state&&selection.entity){
   const field=matchedFilingField(selection.state,selection.entity,raw);
   if(field){topic="questionnaire";context.topic=topic;return {request:{topic,...selection,fieldId:field.id},context};}
  }
 }
 if(topic==="entities"){const result=discoveryAnswer({},"",selection.state,false);return {answer:result.answer,context:{selection:{...selection,entity:undefined},topic:"entities",discovery:{}}};}
 if(topic==="resources")return {request:{topic,...selection,question:raw},context};
 return {request:{topic,...selection,...(topic==="pricing"&&selection.state===q.state&&selection.entity===q.entity?q.feeFacts?{feeFacts:q.feeFacts}:{}:{})},context};
}
