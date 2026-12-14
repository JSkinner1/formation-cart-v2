import "server-only";
import {createHash,randomBytes,randomUUID,timingSafeEqual} from "node:crypto";
import {asRecord,IntakeError,wixDate} from "./formation-cms";
import {checkoutPreviewEnabled,normalizeCheckoutEmail,type CheckoutHandoff} from "./checkout-handoff";
import {isEntityType,isPackageName,isStateCode} from "./pricing";
import {validateQuoteInputs,type QuoteInputs,type StateEntityFeeRecord,type PackageName} from "./fee-matrix";
import {prepareVariableRequest,resolveVariableRequest,reviewFeeFields} from "./conditional-fee-review";
import data from "../data/formation-fees.json";

const collection="formationQuoteRequests";
const records=data.records as unknown as StateEntityFeeRecord[];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
type Row={id:string;data:Record<string,unknown>};
type Payload={facts:QuoteInputs;ruleVersion:string;reviewedOn:string;review?:ReturnType<typeof resolveVariableRequest>&{staffId:string;approvedAt:string};acceptedAt?:string};
export function variableQuotePreviewEnabled(){return checkoutPreviewEnabled()&&process.env.FORM_FLOW_VARIABLE_QUOTE_PREVIEW_ENABLED==="true"&&process.env.FORM_FLOW_QUOTE_STORAGE_LOCKED==="true";}
function enabled(){if(!variableQuotePreviewEnabled())throw new IntakeError("Conditional quote request preview is not enabled.",503);}
function recordFor(row:Row){const r=records.find(r=>r.stateCode===row.data.formationState&&r.entityType===row.data.entityType&&r.status==="incomplete");if(!r)throw new IntakeError("Fee route requires reconciliation.",409);return r;}
function payload(row:Row):Payload{try{const p=JSON.parse(String(row.data.payload));if(!asRecord(p)||!asRecord(p.facts)||validateQuoteInputs(p.facts).length||typeof p.ruleVersion!=="string"||typeof p.reviewedOn!=="string")throw Error();return p;}catch{throw new IntakeError("Quote record requires reconciliation.",409);}}
function validRow(v:unknown):v is Row{const x=asRecord(v),d=asRecord(x?.data);return !!x&&typeof x.id==="string"&&uuid.test(x.id)&&!!d&&d.mode==="TEST"&&["REQUESTED","APPROVED","ACCEPTED"].includes(String(d.status))&&typeof d.revisionToken==="string"&&uuid.test(d.revisionToken)&&typeof d.accessHash==="string"&&/^[0-9a-f]{64}$/.test(d.accessHash);}
async function call(path:string,method:"POST"|"PATCH",body:Record<string,unknown>){
 enabled();const key=process.env.WIX_CMS_API_KEY,site=process.env.WIX_SITE_ID;
 if(process.env.WIX_CMS_LOCKED!=="true"||!key||!site)throw new IntakeError("Secure quote storage unavailable.",503);
 const r=await fetch("https://www.wixapis.com/wix-data/v2/items"+path,{method,headers:{Authorization:key,"wix-site-id":site,"Content-Type":"application/json"},body:JSON.stringify({dataCollectionId:collection,...body}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
 const result=await r.json().catch(()=>null);if(!r.ok)throw new IntakeError("Quote storage request was not confirmed.",[409,428].includes(r.status)?409:502);return result;
}
async function query(filter:Record<string,unknown>,limit=25,offset=0){const d=await call("/query","POST",{query:{filter:{...filter,mode:"TEST"},sort:[{fieldName:"_id",order:"ASC"}],paging:{limit,offset}},consistentRead:true});if(!Array.isArray(d?.dataItems)||!d.dataItems.every(validRow))throw new IntakeError("Quote records could not be verified.",502);return d.dataItems as Row[];}
async function get(id:unknown){if(typeof id!=="string"||!uuid.test(id))throw new IntakeError("Quote request not found.",404);const rows=await query({_id:id},2);if(rows.length!==1||rows[0].id!==id)throw new IntakeError("Quote request not found.",404);return rows[0];}
async function patch(row:Row,changes:Record<string,unknown>){const values:Record<string,unknown>={...changes,revisionToken:randomUUID()};const d=await call("/"+row.id,"PATCH",{patch:{dataItemId:row.id,fieldModifications:Object.entries(values).map(([fieldPath,value])=>({fieldPath,action:"SET_FIELD",setFieldOptions:{value}}))},condition:{filter:{mode:"TEST",revisionToken:row.data.revisionToken,status:row.data.status}}});if(!validRow(d?.dataItem)||d.dataItem.id!==row.id||!Object.entries(values).every(([k,v])=>JSON.stringify(d.dataItem.data[k])===JSON.stringify(v)))throw new IntakeError("Quote changed or update not confirmed.",409);return d.dataItem as Row;}
function activeReview(row:Row,p:Payload){const r=recordFor(row);if(!p.review||p.ruleVersion!==r.automation?.version||p.reviewedOn!==r.lastReviewedOn||p.review.ruleVersion!==p.ruleVersion||p.review.reviewedOn!==p.reviewedOn||Date.parse(p.review.evidence.expiresAt)<=Date.now())return null;return p.review;}
function view(row:Row,staff=false){const p=payload(row),r=recordFor(row),review=activeReview(row,p);return {id:row.id,revision:row.data.revisionToken,status:row.data.status,mode:"TEST",stateCode:row.data.formationState,entityType:row.data.entityType,packageName:row.data.packageName,facts:p.facts,plan:prepareVariableRequest(r,p.facts).plan,quote:review?.quote??null,expiresAt:review?.evidence.expiresAt??null,acceptedAt:p.acceptedAt??null,checkoutEnabled:false,realPayment:false,...(staff?{email:row.data.customerEmail,staffFields:reviewFeeFields(r),review:p.review??null}: {})};}
function authorize(row:Row,token:unknown){if(typeof token!=="string"||!/^[0-9a-f]{64}$/.test(token)||!timingSafeEqual(Buffer.from(hash(token),"hex"),Buffer.from(String(row.data.accessHash),"hex")))throw new IntakeError("Quote request not found.",404);}
export async function createVariableRequest(body:Record<string,unknown>){enabled();const state=body.stateCode,entity=body.entityType,plan=body.packageName,email=normalizeCheckoutEmail(body.email);
 if(typeof state!=="string"||!isStateCode(state)||typeof entity!=="string"||!isEntityType(entity)||typeof plan!=="string"||!isPackageName(plan)||!email||validateQuoteInputs(body.inputs??{}).length)throw new IntakeError("Choose valid business facts and contact email.",400);
 const r=records.find(r=>r.stateCode===state&&r.entityType===entity);
 let prepared:ReturnType<typeof prepareVariableRequest>;try{prepared=prepareVariableRequest(r,(body.inputs??{}) as QuoteInputs);}catch(e){throw new IntakeError(e instanceof Error?e.message:"Invalid fee route.",422);}
 const id=randomUUID(),token=randomBytes(32).toString("hex"),p:Payload={facts:prepared.facts,ruleVersion:prepared.ruleVersion,reviewedOn:prepared.reviewedOn};
 const values={title:"QUOTE-"+id,mode:"TEST",status:"REQUESTED",formationState:state,entityType:entity,packageName:plan,customerEmail:email,accessHash:hash(token),payload:JSON.stringify(p),revisionToken:randomUUID(),createdAt:wixDate(new Date().toISOString())};
 const d=await call("","POST",{dataItem:{id,data:values}});if(!validRow(d?.dataItem)||d.dataItem.id!==id||!Object.entries(values).every(([k,v])=>JSON.stringify(d.dataItem.data[k])===JSON.stringify(v)))throw new IntakeError("Quote request creation was not confirmed.",502);
 return {request:view(d.dataItem),accessToken:token};
}
export async function readVariableRequest(id:unknown,token:unknown){const row=await get(id);authorize(row,token);return view(row);}
export async function acceptVariableRequest(id:unknown,token:unknown,revision:unknown,confirm:unknown){const row=await get(id);authorize(row,token);const p=payload(row);if(row.data.revisionToken!==revision||row.data.status!=="APPROVED"||confirm!==true||!activeReview(row,p))throw new IntakeError("Review the current, unexpired quote before accepting.",409);return view(await patch(row,{status:"ACCEPTED",payload:JSON.stringify({...p,acceptedAt:new Date().toISOString()})}));}
export async function listVariableRequests(offset:number){const rows=await query({},26,offset);return {requests:rows.slice(0,25).map(r=>view(r,true)),nextOffset:rows.length>25?offset+25:null};}
export async function approveVariableRequest(body:Record<string,unknown>,staffId:string){const row=await get(body.id);if(row.data.revisionToken!==body.revision||!["REQUESTED","APPROVED"].includes(String(row.data.status))||body.confirmed!==true)throw new IntakeError("Reload the request and confirm the evidence.",409);
 const r=recordFor(row),p=payload(row);if(p.ruleVersion!==r.automation?.version||p.reviewedOn!==r.lastReviewedOn)throw new IntakeError("Fee rules changed. Request a new review.",409);
 let resolved:ReturnType<typeof resolveVariableRequest>;try{resolved=resolveVariableRequest(r,row.data.packageName as PackageName,p.facts,body.details,body.evidence);}catch(e){throw new IntakeError(e instanceof Error?e.message:"Unresolved fee.",422);}
 return view(await patch(row,{status:"APPROVED",payload:JSON.stringify({...p,review:{...resolved,staffId,approvedAt:new Date().toISOString()}})}),true);
}

const canonical=(v:unknown):string=>JSON.stringify(Array.isArray(v)?v.map(x=>JSON.parse(canonical(x))):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,JSON.parse(canonical(x))])):v??null);
function checkedAccepted(row:Row,revision:unknown){
 const p=payload(row),review=activeReview(row,p),r=recordFor(row),d=row.data;
 const email=normalizeCheckoutEmail(d.customerEmail),state=d.formationState,entity=d.entityType,plan=d.packageName;
 if(d.status!=="ACCEPTED"||d.revisionToken!==revision||!review||typeof p.acceptedAt!=="string"||!Number.isFinite(Date.parse(p.acceptedAt))||!email||typeof state!=="string"||!isStateCode(state)||typeof entity!=="string"||!isEntityType(entity)||typeof plan!=="string"||!isPackageName(plan))throw new IntakeError("An accepted, current quote is required.",409);
 const staffDetails=Object.fromEntries(reviewFeeFields(r).filter(f=>review.inputs.details?.[f.id]!==undefined).map(f=>[f.id,review.inputs.details![f.id]]));
 let verified:ReturnType<typeof resolveVariableRequest>;
 try{verified=resolveVariableRequest(r,plan,p.facts,staffDetails,review.evidence);}catch{throw new IntakeError("Accepted pricing requires staff reconciliation.",409);}
 if(canonical(verified.quote)!==canonical(review.quote)||canonical(verified.inputs)!==canonical(review.inputs))throw new IntakeError("Accepted pricing no longer matches the fee rules.",409);
 const totalCents=Math.round(verified.quote.total*100);
 if(!Number.isSafeInteger(totalCents)||totalCents<=0)throw new IntakeError("Invalid reviewed total.",409);
 const handoff:CheckoutHandoff={mode:"simulation-only",email,stateCode:state,entityType:entity,packageName:plan,inputs:verified.inputs,totalCents,testReference:"TEST-"+row.id,variableQuoteRevision:String(d.revisionToken),expiresAt:Math.min(Date.now()+3600000,Date.parse(review.evidence.expiresAt))};
 return {handoff,quote:verified.quote};
}
export async function acceptedVariableCheckout(id:unknown,token:unknown,revision:unknown){
 const row=await get(id);authorize(row,token);return checkedAccepted(row,revision);
}
export async function verifyVariableHandoff(h:CheckoutHandoff){
 if(!h.variableQuoteRevision)return false;
 const row=await get(h.testReference.slice(5));
 const {handoff:expected}=checkedAccepted(row,h.variableQuoteRevision);
 return expected.email===h.email&&expected.stateCode===h.stateCode&&expected.entityType===h.entityType&&expected.packageName===h.packageName&&expected.totalCents===h.totalCents&&canonical(expected.inputs)===canonical(h.inputs);
}
