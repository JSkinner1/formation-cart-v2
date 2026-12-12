import "server-only";
import { randomUUID } from "node:crypto";
import { orderStage } from "@/lib/admin-workflow";
import { asRecord, IntakeError, findMemberIntake, readIntakeAnswers, stableIntakeId, wixDate, type IntakeItem } from "@/lib/formation-cms";
import { checkoutPreviewEnabled, normalizeCheckoutEmail, type CheckoutHandoff } from "@/lib/checkout-handoff";
import { isEntityType, isPackageName, isStateCode } from "@/lib/pricing";
import { validateQuoteInputs, type QuoteInputs } from "@/lib/fee-matrix";

const collection="formationOrderRegister";
export const orderIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Order={id:string;data:Record<string,unknown>};
const date=(v:unknown)=>typeof v==="string"?v:asRecord(v)?.$date;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const canonical=(v:unknown):unknown=>Array.isArray(v)?v.map(canonical):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)])):v;
const encode=(v:unknown)=>JSON.stringify(canonical(v));
function validRow(value:unknown):value is Order{
 const r=asRecord(value),d=asRecord(r?.data);
 return !!r&&typeof r.id==="string"&&orderIdPattern.test(r.id)&&!!d&&["TEST","LIVE"].includes(String(d.mode))&&typeof d.revisionToken==="string"&&orderIdPattern.test(d.revisionToken);
}
async function call(path:string,method:"POST"|"PATCH",body:unknown){
 const key=process.env.WIX_CMS_API_KEY,site=process.env.WIX_SITE_ID;
 if(process.env.WIX_CMS_LOCKED!=="true"||!key||!site)throw new IntakeError("Secure order storage is unavailable.",503);
 const r=await fetch("https://www.wixapis.com/wix-data/v2/items"+path,{method,headers:{Authorization:key,"wix-site-id":site,"Content-Type":"application/json"},body:JSON.stringify({dataCollectionId:collection,...asRecord(body)}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
 const data=await r.json().catch(()=>null);return {r,data};
}
async function query(filter:Record<string,unknown>,limit:number,offset=0){
 const {r,data}=await call("/query","POST",{query:{filter,sort:[{fieldName:"_id",order:"ASC"}],paging:{limit,offset}},consistentRead:true});
 if(!r.ok||!Array.isArray(data?.dataItems)||!data.dataItems.every(validRow))throw new IntakeError("Order records could not be verified.",502);
 return data.dataItems as Order[];
}
async function getOrder(id:string,mode:"TEST"|"LIVE"){
 if(!orderIdPattern.test(id))throw new IntakeError("Invalid order reference.",400);
 const rows=await query({_id:id,mode},2);
 if(rows.length>1||rows.some(row=>row.id!==id||row.data.mode!==mode))throw new IntakeError("Order identity could not be verified.",409);
 return rows[0]??null;
}
async function patch(row:Order,changes:Record<string,unknown>){
 const revisionToken=randomUUID(),values={...changes,revisionToken};
 const {r,data}=await call("/"+row.id,"PATCH",{patch:{dataItemId:row.id,fieldModifications:Object.entries(values).map(([fieldPath,value])=>({fieldPath,action:"SET_FIELD",setFieldOptions:{value}}))},condition:{filter:{mode:row.data.mode,revisionToken:row.data.revisionToken}}});
 if(!r.ok||!validRow(data?.dataItem)||data.dataItem.id!==row.id||data.dataItem.data.mode!==row.data.mode||!Object.entries(values).every(([k,v])=>same(data.dataItem.data[k],v)))throw new IntakeError("Order changed or update was not confirmed. Retry safely.",409);
 return data.dataItem as Order;
}
function checkoutMatches(row:Order,h:CheckoutHandoff){
 const d=row.data;
 return row.id===h.testReference.slice(5)&&d.title===h.testReference&&d.mode==="TEST"&&d.paymentStatus==="SIMULATED"&&d.customerEmail===h.email&&d.formationState===h.stateCode&&d.entityType===h.entityType&&d.packageName===h.packageName&&d.totalCents===h.totalCents&&d.currency==="USD"&&d.quoteInputs===encode(h.inputs);
}
export async function recordSimulatedOrder(h:CheckoutHandoff,quote:unknown){
 if(!checkoutPreviewEnabled()||!orderIdPattern.test(h.testReference.slice(5))||h.mode!=="simulation-only")throw new IntakeError("Test order unavailable.",403);
 const id=h.testReference.slice(5);
 const current=await getOrder(id,"TEST");
 if(current){
  if(!checkoutMatches(current,h)||current.data.quoteSnapshot!==encode(quote))throw new IntakeError("Checkout attempt conflicts with an existing test order.",409);
  return current;
 }
 const values={title:h.testReference,mode:"TEST",paymentStatus:"SIMULATED",registrationStatus:"AWAITING_REGISTRATION",applicationStatus:"NOT_STARTED",customerEmail:h.email,formationState:h.stateCode,entityType:h.entityType,packageName:h.packageName,totalCents:h.totalCents,currency:"USD",quoteInputs:encode(h.inputs),quoteSnapshot:encode(quote),memberId:"",applicationId:"",providerOrderId:"",providerEvidence:JSON.stringify({realPayment:false,receiptDelivery:"simulated"}),reminderHistory:"{}",createdAt:wixDate(new Date().toISOString()),revisionToken:randomUUID()};
 const {r,data}=await call("","POST",{dataItem:{id,data:values}});
 if(r.ok&&validRow(data?.dataItem)&&checkoutMatches(data.dataItem,h)&&data.dataItem.data.quoteSnapshot===values.quoteSnapshot)return data.dataItem as Order;
 const saved=await getOrder(id,"TEST");
 if(saved&&checkoutMatches(saved,h)&&saved.data.quoteSnapshot===values.quoteSnapshot)return saved;
 throw new IntakeError("The test order could not be saved. Retry the same checkout.",502);
}
export async function recoverSimulatedOrder(reference:unknown,memberId:string,loginEmail:unknown):Promise<CheckoutHandoff>{
 if(!checkoutPreviewEnabled())throw new IntakeError("Test checkout recovery is unavailable.",404);
 const email=normalizeCheckoutEmail(loginEmail);
 const ref=typeof reference==="string"?reference.trim():"";
 const unavailable=()=>new IntakeError("No matching test checkout is available for this signed-in account. Check your reference and checkout email.",404);
 if(!email||!ref.startsWith("TEST-")||!orderIdPattern.test(ref.slice(5)))throw unavailable();
 const row=await getOrder(ref.slice(5),"TEST");
 if(!row||row.data.title!==ref||row.data.customerEmail!==email||row.data.paymentStatus!=="SIMULATED")throw unavailable();
 const d=row.data,appId=stableIntakeId("application",memberId);
 const unclaimed=d.registrationStatus==="AWAITING_REGISTRATION"&&!d.memberId&&!d.applicationId;
 const owned=d.memberId===memberId&&d.applicationId===appId&&["LINKING","REGISTERED"].includes(String(d.registrationStatus));
 if(!unclaimed&&!owned)throw unavailable();
 const existing=await findMemberIntake(memberId);
 if(existing&&asRecord(readIntakeAnswers(existing).checkoutSimulation)?.reference!==ref)throw new IntakeError("This account already has another formation application. Your existing information has not been changed.",409);
 const state=d.formationState,entity=d.entityType,plan=d.packageName,total=d.totalCents;
 if(typeof state!=="string"||!isStateCode(state)||typeof entity!=="string"||!isEntityType(entity)||typeof plan!=="string"||!isPackageName(plan)||typeof total!=="number"||!Number.isSafeInteger(total)||total<=0||d.currency!=="USD")throw unavailable();
 let inputs:QuoteInputs;
 try{inputs=JSON.parse(String(d.quoteInputs));if(validateQuoteInputs(inputs).length)throw Error("invalid inputs");}catch{throw unavailable();}
 const h:CheckoutHandoff={mode:"simulation-only",email,stateCode:state,entityType:entity,packageName:plan,inputs,totalCents:total,testReference:ref,expiresAt:Date.now()+60*60*1000};
 if(!checkoutMatches(row,h))throw unavailable();
 return h;
}
export async function reserveSimulatedOrder(h:CheckoutHandoff,memberId:string){
 if(!checkoutPreviewEnabled())throw new IntakeError("Test order unavailable.",403);
 const row=await getOrder(h.testReference.slice(5),"TEST");
 if(!row||!checkoutMatches(row,h))throw new IntakeError("Checkout order could not be matched. Return to checkout.",409);
 const appId=stableIntakeId("application",memberId);
 if(row.data.memberId===memberId&&row.data.applicationId===appId&&["LINKING","REGISTERED"].includes(String(row.data.registrationStatus)))return row;
 if(row.data.registrationStatus!=="AWAITING_REGISTRATION"||row.data.memberId||row.data.applicationId)throw new IntakeError("This test order is already reserved for an account.",409);
 return patch(row,{registrationStatus:"LINKING",memberId,applicationId:appId});
}
export async function finishSimulatedOrder(h:CheckoutHandoff,memberId:string,item:IntakeItem){
 const row=await getOrder(h.testReference.slice(5),"TEST");
 if(!row||!checkoutMatches(row,h)||row.data.memberId!==memberId||row.data.applicationId!==item.id||item.data.memberId!==memberId||asRecord(readIntakeAnswers(item).checkoutSimulation)?.reference!==h.testReference)throw new IntakeError("Order linkage could not be confirmed.",409);
 if(row.data.registrationStatus==="REGISTERED")return;
 if(row.data.registrationStatus!=="LINKING")throw new IntakeError("Order reservation is unavailable.",409);
 await patch(row,{registrationStatus:"REGISTERED",applicationStatus:item.data.intakeStatus==="SUBMITTED"?"SUBMITTED":"DRAFT",registeredAt:wixDate(new Date().toISOString())});
}
export async function syncSubmittedOrder(item:IntakeItem){
 if(!checkoutPreviewEnabled()||item.data.intakeStatus!=="SUBMITTED")return;
 const sim=asRecord(readIntakeAnswers(item).checkoutSimulation);
 if(sim?.mode!=="simulation-only"||sim.realPayment!==false||typeof sim.reference!=="string"||!sim.reference.startsWith("TEST-"))return;
 const row=await getOrder(sim.reference.slice(5),"TEST");
 if(!row||row.data.title!==sim.reference||row.data.memberId!==item.data.memberId||row.data.applicationId!==item.id||row.data.registrationStatus!=="REGISTERED"||row.data.paymentStatus!=="SIMULATED")return;
 if(row.data.applicationStatus!=="SUBMITTED")await patch(row,{applicationStatus:"SUBMITTED",submittedAt:wixDate(new Date().toISOString())});
}
export async function listOrders(offset:number){
 // Preview and production always use disjoint scopes. Production order creation
 // must be wired to verified provider orders later; no simulator promotes a record.
 const mode=checkoutPreviewEnabled()?"TEST":"LIVE";
 const rows=await query({mode},26,offset);
 if(rows.some(row=>row.data.mode!==mode))throw new IntakeError("Order scope could not be verified.",502);
 const orders=await Promise.all(rows.slice(0,25).map(async row=>{
  const d=row.data;let applicationStatus=d.applicationStatus,linkVerified=false,reviewStatus:unknown=null,formationStatus:unknown=null;
  if(typeof d.memberId==="string"&&d.memberId&&typeof d.applicationId==="string"&&d.applicationId){
   try{const app=await findMemberIntake(d.memberId);const sim=app?asRecord(readIntakeAnswers(app).checkoutSimulation):null;
    if(app&&sim&&app.id===d.applicationId&&app.data.memberId===d.memberId&&mode==="TEST"&&sim.reference===d.title&&sim.realPayment===false){linkVerified=true;applicationStatus=app.data.intakeStatus;reviewStatus=app.data.reviewStatus??"PENDING_REVIEW";formationStatus=app.data.formationStatus??"NOT_FILED";}
   }catch{}
  }
  return {id:row.id,reference:d.title,mode,paymentStatus:mode==="TEST"?"SIMULATED":"UNVERIFIED",registrationStatus:d.registrationStatus,applicationStatus,linkVerified,workflowStage:orderStage({registrationStatus:d.registrationStatus,applicationStatus,linkVerified,reviewStatus,formationStatus}),email:d.customerEmail,state:d.formationState,entity:d.entityType,package:d.packageName,totalCents:d.totalCents,currency:d.currency,createdAt:date(d.createdAt),applicationId:linkVerified?d.applicationId:null};
 }));
 return {orders,nextOffset:rows.length>25?offset+25:null,mode};
}
