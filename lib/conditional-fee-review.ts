import { officialPuertoRicoEvidence } from "./isolated-notification-policy";
import { automaticFeePlan, customerFeeFacts, quoteFormation, validateQuoteInputs, type StateEntityFeeRecord, type QuoteInputs, type PackageName, type QuoteResult } from "./fee-matrix";

export type StaffFeeField = {id:string;label:string;type:string;options?:string[];minimum?:number;required?:boolean;requiredWhen?:string};
type ReadyQuote = Extract<QuoteResult,{ready:true}>;

const names:Record<string,string>={
 "newspaper-publication-quote":"Full publisher price (all insertions)",
 "stock-par-value-type":"Official stock calculator type",
 "authorized-stock-details":"Prepared certificate stock details (JSON object)",
 "certificate-page-count":"Prepared certificate page count",
 "official-calculator-result":"Official full incorporation fee",
 "recorded-document-page-count":"Prepared recording page count",
 "parish-recorder-fee-quote":"Full parish recorder charge",
 "weekly-newspaper-quote":"Weekly newspaper total",
 "daily-newspaper-quote":"Daily newspaper total",
 "general-circulation-newspaper-quote":"First newspaper total",
 "legal-journal-quote":"Second qualifying newspaper total",
 "single-newspaper-county-confirmation":"Confirmed only one general-circulation newspaper",
 "pr-registry-fee-outcome":"Official registry charge outcome",
 "pr-registry-fee-quote":"Confirmed additional registry charge",
 "pr-nonprofit-filing-route":"Official nonprofit fee or waiver determination",
};
export function reviewFeeFields(record:StateEntityFeeRecord|undefined):StaffFeeField[]{
 if(record?.status!=="incomplete"||!record.automation)return [];
 const customerIds=new Set(record.automation.customerInputs.map(f=>f.id));
 return (record.requiredInputs??[]).filter(f=>!customerIds.has(f.id)&&!["acc-approval-notice-route","crop-county-of-venue"].includes(f.id)).map(f=>({...f,label:names[f.id]??f.id}));
}

export function prepareVariableRequest(record:StateEntityFeeRecord|undefined,input:QuoteInputs){
 if(!record||record.status!=="incomplete"||!record.automation||validateQuoteInputs(input).length)throw Error("Choose a valid conditional fee route.");
 const facts=customerFeeFacts(record,input);
 const plan=automaticFeePlan(record,facts);
 if(!plan||plan.missingFacts.length)throw Error("Complete the applicable business facts before requesting review.");
 return {facts,plan,ruleVersion:record.automation.version,reviewedOn:record.lastReviewedOn};
}

export function resolveVariableRequest(record:StateEntityFeeRecord,packageName:PackageName,facts:QuoteInputs,provided:unknown,evidence:unknown,now=Date.now()):{quote:ReadyQuote;inputs:QuoteInputs;evidence:{reference:string;sourceUrl:string;expiresAt:string};ruleVersion:string;reviewedOn:string}{
 const prepared=prepareVariableRequest(record,facts);
 if(!provided||typeof provided!=="object"||Array.isArray(provided)||!evidence||typeof evidence!=="object"||Array.isArray(evidence))throw Error("Provide staff-confirmed pricing and evidence.");
 const raw=provided as Record<string,unknown>,ev=evidence as Record<string,unknown>;
 if(typeof ev.reference!=="string"||!ev.reference.trim()||ev.reference.length>160||typeof ev.sourceUrl!=="string"||ev.sourceUrl.length>1000||typeof ev.expiresAt!=="string")throw Error("Provide a non-sensitive evidence reference, source URL and expiry.");
 let source:URL;try{source=new URL(ev.sourceUrl);}catch{throw Error("Invalid evidence source.");}
 if(source.protocol!=="https:"||source.username||source.password||source.port||source.hash)throw Error("Use a valid HTTPS evidence source.");
 if(record.stateCode==="PR"&&!officialPuertoRicoEvidence(source))throw Error("Puerto Rico requires an official Department of State or government source and an order-specific evidence reference.");
 const expires=Date.parse(ev.expiresAt);
 if(!Number.isFinite(expires)||expires<=now||expires>now+30*86400000)throw Error("Evidence expiry must be within the next 30 days.");
 const fields=reviewFeeFields(record);
 if(Object.keys(raw).some(k=>!fields.some(f=>f.id===k)))throw Error("Staff inputs cannot override customer facts or derived routing.");
 const details={...prepared.facts.details};
 if(record.stateCode==="AZ")details["acc-approval-notice-route"]=["Maricopa","Pima"].includes(prepared.facts.county??"")?"online-database":"newspaper";
 if(record.stateCode==="PA"&&details["registered-office-method"]==="CROP")details["crop-county-of-venue"]=prepared.facts.county!;
 for(const f of fields){
  if(f.requiredWhen){const [parent,value]=f.requiredWhen.split("=");const parentValue=raw[parent]??details[parent];if(String(parentValue??"")!==value){if(raw[f.id]!==undefined)throw Error("Remove inapplicable fee inputs.");continue;}}
  const v=raw[f.id];if(v===undefined){if(f.required||f.requiredWhen)throw Error("Missing staff confirmation: "+f.label);continue;}
  if(f.options){if(typeof v!=="string"||!f.options.includes(v))throw Error("Invalid "+f.label);details[f.id]=v;}
  else if(f.type==="boolean"){if(typeof v!=="boolean")throw Error("Invalid "+f.label);details[f.id]=v;}
  else if(f.type==="integer"||f.type==="currency"){if(typeof v!=="number"||!Number.isFinite(v)||v<(f.minimum??(f.type==="integer"?1:0))||v>1e12||(f.type==="integer"&&!Number.isSafeInteger(v))||(f.type==="currency"&&Math.abs(v*100-Math.round(v*100))>1e-6))throw Error("Invalid "+f.label);details[f.id]=v;}
  else if(f.type==="object"){if(typeof v!=="string"||v.length>3000)throw Error("Invalid "+f.label);let parsed:unknown;try{parsed=JSON.parse(v);}catch{throw Error("Invalid stock detail JSON.");}if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)||!Object.keys(parsed).length)throw Error("Stock detail object is required.");details[f.id]=v;}
  else throw Error("Unsupported staff fee field.");
 }
 if(record.stateCode==="DE"){
  const structure=prepared.facts.details?.["stock-structure"];
  if(structure!=="multiple-classes"&&details["stock-par-value-type"]!==structure)throw Error("Official calculator type must match the selected stock structure.");
  const stock=JSON.parse(String(details["authorized-stock-details"]));
  if(structure==="par-value"&&(stock.shares!==details["authorized-stock-count"]||stock.parValue!==details["stock-par-value"]))throw Error("Prepared stock details must match customer facts.");
  if(structure==="no-par-value"&&stock.shares!==details["no-par-stock-count"])throw Error("Prepared share count must match customer facts.");
  if(structure==="multiple-classes"&&(!Array.isArray(stock.classes)||!stock.classes.length))throw Error("Prepared multiple-class details must be supplied.");
 }
 if(record.stateCode==="PR"&&record.entityType==="Nonprofit"&&details["pr-nonprofit-filing-route"]==="statutory-waiver-confirmed"&&details["nonprofit-purpose-category"]==="other")throw Error("Waiver eligibility does not match the supplied nonprofit purpose.");
 const inputs:QuoteInputs={...prepared.facts,details};
 if(validateQuoteInputs(inputs).length)throw Error("Invalid staff quote inputs.");
 const quote=quoteFormation(record,packageName,inputs);
 if(!quote.ready)throw Error("Unresolved mandatory charges: "+quote.missingInputs.join(", "));
 return {quote,inputs,evidence:{reference:ev.reference.trim(),sourceUrl:source.toString(),expiresAt:new Date(expires).toISOString()},ruleVersion:prepared.ruleVersion,reviewedOn:prepared.reviewedOn};
}
