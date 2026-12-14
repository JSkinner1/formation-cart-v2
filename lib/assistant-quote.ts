import { PACKAGE_NAMES, PACKAGE_DETAILS, type PackageName } from "./pricing";
import { automaticFeePlan, customerFeeFacts, quoteFormation, simulationQuoteEligible, validateQuoteInputs, type StateEntityFeeRecord, type QuoteInputs, type QuoteResult } from "./fee-matrix";

export type QuoteQuestion={id:string;label:string;type:"select"|"boolean"|"integer"|"decimal";options?:string[];minimum?:number;requiredWhen?:string;help?:string;target:"base"|"detail";invert?:boolean};
export type AssistantQuoteHandoff={stateCode:string;entityType:string;packageName:PackageName;quoteInputs:Record<string,string>;detailInputs:Record<string,string>};
export type AssistantQuoteView={fields:QuoteQuestion[];nextQuestion?:QuoteQuestion;values:Record<string,string>;handoff:AssistantQuoteHandoff;href:string;quote:QuoteResult;plan:ReturnType<typeof automaticFeePlan>;status:"ready"|"facts-required"|"staff-review"|"test-estimate";alternatives:{packageName:PackageName;packagePrice:number;total:number|null;provisional:boolean}[]};

const units:Record<string,{id:string;label:string;type:"integer"|"decimal"}>={members:{id:"members",label:"Number of LLC members",type:"integer"},authorized_shares:{id:"authorizedShares",label:"Total authorized shares across all classes",type:"integer"},authorized_capital:{id:"authorizedCapital",label:"Aggregate authorized capital ($)",type:"decimal"},document_pages:{id:"documentPages",label:"Number of document pages for county recording",type:"integer"}};
const conditions:Record<string,{label:string;help?:string;invert?:boolean}>={
 politicalAssociation:{label:"Is this nonprofit a political association?"},
 wvBusinessRegistrationFeeApplies:{label:"Does the West Virginia business registration fee apply?",help:"Confirm whether business activity or a statutory exemption affects this charge."},
 md501TaxExempt:{label:"Will this Maryland nonprofit operate under IRS section 501(c)(3), (4), or (6)?"},
 laSupplementalInitialReportRequired:{label:"Will the Louisiana initial report identify its first managers or members?",invert:true,help:"If no, a supplemental report is required."},
 tnCountyDataProcessingFeeApplies:{label:"Does the Tennessee county charge the Register of Deeds data-processing fee?",help:"Generally applies except Morgan, Scott and Sevier counties."}
};
export function assistantQuoteFields(record:StateEntityFeeRecord):QuoteQuestion[]{
 const fields:QuoteQuestion[]=[];
 const add=(f:QuoteQuestion)=>{if(!fields.some(x=>x.id===f.id))fields.push(f);};
 const mapped=record.automation?.customerInputs??record.requiredInputs??[];
 for(const f of mapped){
  const extra=f as typeof f & {label?:string;reason?:string};
  // Unverified third-party amounts and legal determinations are never customer inputs.
  if(!record.automation&&record.status!=="verified")continue;
  const type=f.options?.length?"select":f.type==="boolean"?"boolean":f.type==="integer"?"integer":["decimal","currency"].includes(f.type)?"decimal":null;
  if(!type)continue;
  const county=["county","parish"].includes(f.type);
  add({id:f.id,label:extra.label??f.id.replaceAll("-"," "),type,options:f.options,minimum:f.minimum??(type==="integer"?1:0),requiredWhen:f.requiredWhen,help:extra.reason,target:"detail"});
  if(county&&!f.options?.length)fields.pop();
 }
 if(!record.automation){
  for(const c of record.components){
   if("units" in c&&units[c.units]){const u=units[c.units];const help=u.id==="authorizedCapital"?(record.stateCode==="NV"?"Total par value; count each no-par share as $1.":record.stateCode==="MD"?"For no-par shares use $20 each; otherwise total par value.":record.stateCode==="OK"?"For no-par shares use $50 each; otherwise total authorized par value.":undefined):undefined;add({...u,target:"base",minimum:1,help});}
   if("conditionInput" in c&&conditions[c.conditionInput])add({id:c.conditionInput,type:"boolean",target:"base",...conditions[c.conditionInput]});
   if("amountByCounty" in c)add({id:"county",label:"Applicable registered-office county",type:"select",options:Object.keys(c.amountByCounty),target:"base"});
  }
 }
 return fields;
}
export function questionVisible(field:QuoteQuestion,values:Record<string,string>){if(!field.requiredWhen)return true;const [id,v]=field.requiredWhen.split("=");return values[id]===v||(v==="true"&&values[id]==="yes")||(v==="false"&&values[id]==="no");}
export function assistantQuoteInput(record:StateEntityFeeRecord,raw:unknown){
 if(raw===undefined)raw={};
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Invalid quote facts.");
 const input=raw as Record<string,unknown>,fields=assistantQuoteFields(record);
 if(Object.keys(input).some(k=>!fields.some(f=>f.id===k)))throw Error("Only applicable business facts are allowed; staff prices cannot be supplied.");
 const values:Record<string,string>={},quoteInputs:Record<string,string>={},detailInputs:Record<string,string>={},details:Record<string,string|number|boolean>={};
 const base:Record<string,string|number|boolean>={};
 for(const f of fields){
  if(!questionVisible(f,values))continue;
  const v=input[f.id];if(v===undefined||v==="")continue;
  if(typeof v!=="string"||v.length>100)throw Error("Invalid "+f.label);
  let parsed:string|number|boolean;
  if(f.type==="select"){if(!f.options?.includes(v))throw Error("Choose a valid "+f.label);parsed=v;}
  else if(f.type==="boolean"){if(v!=="yes"&&v!=="no")throw Error("Choose yes or no.");parsed=f.invert?v==="no":v==="yes";}
  else{if(!/^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/.test(v))throw Error("Enter a valid "+f.label);parsed=Number(v);if(!Number.isFinite(parsed)||parsed<(f.minimum??0)||parsed>1e12||(f.type==="integer"&&!Number.isSafeInteger(parsed)))throw Error("Enter a valid "+f.label);}
  values[f.id]=v;
  if(f.target==="base"){base[f.id]=parsed;quoteInputs[f.id]=v;}
  else {details[f.id]=parsed;detailInputs[f.id]=v;if(record.automation?.locationInput===f.id){base.county=parsed;quoteInputs.county=v;}}
 }
 const facts={...base,...(Object.keys(details).length?{details}:{})} as QuoteInputs;
 if(validateQuoteInputs(facts).length)throw Error("Check the applicable business facts.");
 return {facts:customerFeeFacts(record,facts),values,quoteInputs,detailInputs,fields};
}
export function buildAssistantQuote(record:StateEntityFeeRecord,packageName:PackageName,raw:unknown):AssistantQuoteView{
 const input=assistantQuoteInput(record,raw),quote=quoteFormation(record,packageName,input.facts),plan=automaticFeePlan(record,input.facts);
 const nextQuestion=input.fields.find(f=>questionVisible(f,input.values)&&input.values[f.id]===undefined);
 const unanswered=Boolean(nextQuestion);
 const status=quote.ready?(quote.provisional?(simulationQuoteEligible(record,quote,input.facts)?"test-estimate":"staff-review"):"ready"):(unanswered||Boolean(plan?.missingFacts.length)?"facts-required":"staff-review");
 const href="/?"+new URLSearchParams({state:record.stateCode,entityType:record.entityType,package:packageName,assistantQuote:"1"});
 const alternatives=PACKAGE_NAMES.map(name=>{const q=quoteFormation(record,name,input.facts);return {packageName:name,packagePrice:Number(PACKAGE_DETAILS[name].price),total:q.ready&&(!q.provisional||simulationQuoteEligible(record,q,input.facts))?q.total:null,provisional:q.ready&&q.provisional};});
 return {fields:input.fields,...(status==="facts-required"&&nextQuestion?{nextQuestion}:{}),values:input.values,handoff:{stateCode:record.stateCode,entityType:record.entityType,packageName,quoteInputs:input.quoteInputs,detailInputs:input.detailInputs},href,quote,plan,status,alternatives};
}
