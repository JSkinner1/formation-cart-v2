import "server-only";
import { randomUUID } from "node:crypto";
import {buildMail} from "@/lib/phase7-mail";
import {buildFormationCorrespondence,buildStudioCorrespondence} from "@/lib/notification-correspondence";
import {correspondenceVersion,phase7StudioMail,studioMailMatches,websiteEmailEvents,type CommittedWebsiteMailProject} from "@/lib/website-studio-email-policy";
import {deliverWebsiteEvent,type WebsiteMailPort,type WebsiteDeliveryState} from "@/lib/website-studio-email-delivery";
import {phase7Mail,approvedTestMail,lifecycleEventKey,type LifecycleMailKind,type TestMailKind,type TestMailState} from "@/lib/isolated-notification-policy";
import {addTestEvent,readTestHistory,simulateReminderHistory,type TestHistory} from "@/lib/test-notification-policy";
import type {ReminderState} from "@/lib/reminder-policy";
import { orderStage } from "@/lib/admin-workflow";
import { asRecord, IntakeError, findMemberIntake, readIntakeAnswers, stableIntakeId, wixDate, type IntakeItem } from "@/lib/formation-cms";
import { checkoutPreviewEnabled, normalizeCheckoutEmail, type CheckoutHandoff } from "@/lib/checkout-handoff";
import { isEntityType, isPackageName, isStateCode } from "@/lib/pricing";
import { validateQuoteInputs, type QuoteInputs } from "@/lib/fee-matrix";
import {verifyBoundCart,verifyLivePayment,validateBoundCheckout,type BoundCheckout} from "@/lib/live-payment-policy";
import {guestCartRequest,verifyGuestCalculation,checkedGuestCheckoutUrl,type FormationPurchase} from "@/lib/guest-purchase";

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
function variableRevision(row:Order):string|undefined{try{const e=JSON.parse(String(row.data.providerEvidence));return typeof e.variableQuoteRevision==="string"?e.variableQuoteRevision:undefined;}catch{return undefined;}}
function checkoutMatches(row:Order,h:CheckoutHandoff){
 const d=row.data;
 return variableRevision(row)===h.variableQuoteRevision&&row.id===h.testReference.slice(5)&&d.title===h.testReference&&d.mode==="TEST"&&d.paymentStatus==="SIMULATED"&&d.customerEmail===h.email&&d.formationState===h.stateCode&&d.entityType===h.entityType&&d.packageName===h.packageName&&d.totalCents===h.totalCents&&d.currency==="USD"&&d.quoteInputs===encode(h.inputs);
}

type PreviewEvent=TestMailKind|"WELCOME"|"DOCUMENT_READY"|"REGISTRATION_REMINDER"|"APPLICATION_REMINDER";
async function sendPreviewNotice(row:Order,kind:PreviewEvent,eventKey:string):Promise<Order>{
 const config=phase7Mail(process.env),d=row.data;
 if(!config||row.id!==config.order||d.title!=="TEST-"+row.id||d.mode!=="TEST"||d.paymentStatus!=="SIMULATED"||d.customerEmail!==config.customer)return row;
 if(kind==="REGISTRATION_REMINDER"&&(d.registrationStatus!=="AWAITING_REGISTRATION"||d.memberId||d.applicationId))return row;
 if(!["RECEIPT","ADMIN_ORDER","REGISTRATION_REMINDER"].includes(kind)&&(d.registrationStatus!=="REGISTERED"||!d.memberId||!d.applicationId))return row;
 if(["DOCUMENT_READY","APPLICATION_SUBMITTED","ADMIN_APPLICATION","FORMATION_COMPLETE","ACTION_REQUIRED"].includes(kind)&&d.applicationStatus!=="SUBMITTED")return row;
 if(kind==="APPLICATION_REMINDER"&&d.applicationStatus!=="DRAFT")return row;
 let evidence;
 try{evidence=asRecord(JSON.parse(String(d.providerEvidence)));}catch{return row;}
 if(!evidence||evidence.realPayment!==false||evidence.receiptDelivery!=="simulated")return row;
 const existing=asRecord(evidence.testEmailDispatch)??{};
 if(existing[eventKey]||Object.keys(existing).length>=100)return row;
 const id=randomUUID(),event={kind,eventId:"FFTEST-"+id,status:"SENDING",triggeredAt:new Date().toISOString()};
 const update=(status:string,transmissionId?:string)=>({providerEvidence:JSON.stringify({...evidence,testEmailDispatch:{...existing,[eventKey]:{...event,status,transmissionId}}})});
 let reserved:Order;
 try{reserved=await patch(row,update("SENDING"));}catch{return row;}
 let status="REVIEW_REQUIRED",transmissionId:string|undefined;
 try{
 const detail=kind==="RECEIPT"||kind==="ADMIN_ORDER"?"Simulated total: $"+(Number(d.totalCents)/100).toFixed(2)+" USD · Charged: $0.00":"";
 const emailTransmission=(process.env.PHASE7_FORMATION_MAIL_DESIGN===correspondenceVersion?buildFormationCorrespondence:buildMail)(kind,kind.startsWith("ADMIN_")?config.admin:config.customer,detail);
 const response=await fetch("https://www.wixapis.com/emails/transmissions/v1/email-transmissions/send",{method:"POST",headers:{Authorization:config.key,"wix-site-id":config.site,"Content-Type":"application/json"},body:JSON.stringify({emailTransmission,idempotencyKey:id}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
 const t=(await response.json().catch(()=>null))?.emailTransmission;
 if(response.ok&&t?.id&&["ACCEPTED","PROCESSED"].includes(t.status)){status="ACCEPTED_BY_WIX";transmissionId=t.id;}
 else console.warn("Test Site email requires review",kind,response.status);
 }catch{/* Do not retry uncertain sends. */}
 try{return await patch(reserved,update(status,transmissionId));}catch{return reserved;}
}

// Isolated notification test, separate from simulated order/payment history.
// No dispatch unless the deployment has been explicitly armed for this one order.
async function dispatchIsolatedTestEmail(row:Order,kind:TestMailKind,eventKey:string=kind):Promise<Order>{
 if(process.env.NEXT_PUBLIC_PHASE7_ISOLATED==="true")return sendPreviewNotice(row,kind,eventKey);
 const config=approvedTestMail(process.env,row,kind);
 if(!config)return row;
 let evidence:Record<string,unknown>|null=null;
 try{evidence=asRecord(JSON.parse(String(row.data.providerEvidence)));}catch{return row;}
 if(!evidence||evidence.realPayment!==false||evidence.receiptDelivery!=="simulated")return row;
 const existing=asRecord(evidence.testEmailDispatch)??{};
 if(existing[eventKey]||Object.keys(existing).length>=100)return row;
 // Resolve the existing, explicitly approved test contact. No creation or fallback.
 try{
  const response=await fetch("https://www.wixapis.com/contacts/v4/contacts/"+config.contactId,{headers:{Authorization:config.key,"wix-site-id":config.site},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(4000)});
  const contact=(await response.json().catch(()=>null))?.contact;
  if(!response.ok||contact?.id!==config.contactId||normalizeCheckoutEmail(contact?.primaryInfo?.email)!==config.recipient){console.warn("Isolated test email contact check rejected",{kind,status:response.status});return row;}
 }catch{console.warn("Isolated test email contact check unavailable",{kind});return row;}
 const token="FFTEST-"+randomUUID();
 const event={kind,eventId:token,correlationToken:token,status:"SENDING" as TestMailState,triggeredAt:new Date().toISOString()};
 let reserved:Order;
 try{reserved=await patch(row,{providerEvidence:JSON.stringify({...evidence,testEmailDispatch:{...existing,[eventKey]:event}})});}catch{return row;}
 let status:TestMailState="REVIEW_REQUIRED";
 try{
  const response=await fetch(config.url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contactId:config.contactId,event:kind,eventId:token,correlationToken:token,test:true}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(4000)});
  if(response.ok)status="ACCEPTED_BY_WIX";
  else console.warn("Isolated test email webhook rejected",{kind,status:response.status});
 }catch{/* ambiguous outcome; do not retry */}
 try{return await patch(reserved,{providerEvidence:JSON.stringify({...evidence,testEmailDispatch:{...existing,[eventKey]:{...event,status}}})});}catch{return reserved;}
}

/** Report only a committed lifecycle event for the single authorized synthetic order.
 * No production dispatch or implicit authorization is introduced by this adapter.
 * Check the current owned application before sending and reserve the exact event
 * in the order's existing revision-conditional evidence register.
 */
export async function dispatchCommittedLifecycleEmail(item:IntakeItem,kind:LifecycleMailKind,expected:string):Promise<void>{
 if(!phase7Mail(process.env)&&(process.env.VERCEL_ENV!=="preview"||process.env.FORM_FLOW_TEST_EMAILS_ENABLED!=="true"||process.env.FORM_FLOW_TEST_CUSTOMER_LIFECYCLE_EMAILS_ENABLED!=="true"))return;
 const memberId=item.data.memberId;
 if(typeof memberId!=="string"||!memberId||typeof expected!=="string")return;
 const current=await findMemberIntake(memberId);
 if(!current||current.id!==item.id||await testAccountDesignation(current)!=="TEST_CUSTOMER")return;
 const answers=readIntakeAnswers(current);
 const eventKey=lifecycleEventKey(kind,current.data,answers,expected);
 if(!eventKey)return;
 const sim=asRecord(answers.checkoutSimulation);
 const ref=typeof sim?.reference==="string"?sim.reference:"";
 const row=await getOrder(ref.slice(5),"TEST");
 if(!row||row.data.title!==ref||row.data.memberId!==memberId||row.data.applicationId!==current.id||row.data.registrationStatus!=="REGISTERED"||row.data.applicationStatus!=="SUBMITTED"||row.data.customerEmail!==sim?.email||normalizeCheckoutEmail(current.data.customerEmail)!==normalizeCheckoutEmail(row.data.customerEmail))return;
 const notified=await dispatchIsolatedTestEmail(row,kind,eventKey);
 if(kind==="FORMATION_COMPLETE")await sendPreviewNotice(notified,"DOCUMENT_READY","DOCUMENT_READY:"+expected);
 if(kind==="APPLICATION_SUBMITTED"){
  const fresh=await getOrder(row.id,"TEST");
  if(fresh&&fresh.data.memberId===memberId&&fresh.data.applicationId===current.id)await dispatchIsolatedTestEmail(fresh,"ADMIN_APPLICATION","ADMIN_APPLICATION:"+expected);
 }
}

export function isolatedTestEmailStatus(row:Order,kind:TestMailKind):TestMailState|"NOT_DISPATCHED"{
 try{const state=JSON.parse(String(row.data.providerEvidence))?.testEmailDispatch?.[kind]?.status;return ["SENDING","ACCEPTED_BY_WIX","REVIEW_REQUIRED"].includes(state)?state:"NOT_DISPATCHED";}catch{return "NOT_DISPATCHED";}
}

async function dispatchCheckoutTestEmails(row:Order){
 await dispatchIsolatedTestEmail(row,"RECEIPT");
 const current=await getOrder(row.id,"TEST");
 if(!current||current.data.customerEmail!==row.data.customerEmail||current.data.title!==row.data.title)return row;
 return dispatchIsolatedTestEmail(current,"ADMIN_ORDER");
}
export async function recordSimulatedOrder(h:CheckoutHandoff,quote:unknown){
 if(!checkoutPreviewEnabled()||!orderIdPattern.test(h.testReference.slice(5))||h.mode!=="simulation-only")throw new IntakeError("Test order unavailable.",403);
 const id=h.testReference.slice(5);
 const current=await getOrder(id,"TEST");
 if(current){
  if(!checkoutMatches(current,h)||current.data.quoteSnapshot!==encode(quote))throw new IntakeError("Checkout attempt conflicts with an existing test order.",409);
  return dispatchCheckoutTestEmails(current);
 }
 const values={title:h.testReference,mode:"TEST",paymentStatus:"SIMULATED",registrationStatus:"AWAITING_REGISTRATION",applicationStatus:"NOT_STARTED",customerEmail:h.email,formationState:h.stateCode,entityType:h.entityType,packageName:h.packageName,totalCents:h.totalCents,currency:"USD",quoteInputs:encode(h.inputs),quoteSnapshot:encode(quote),memberId:"",applicationId:"",providerOrderId:"",providerEvidence:JSON.stringify({realPayment:false,receiptDelivery:"simulated",...(h.variableQuoteRevision?{variableQuoteRevision:h.variableQuoteRevision}:{})}),reminderHistory:JSON.stringify(addTestEvent(addTestEvent({},"RECEIPT",new Date().toISOString()),"ADMIN_ORDER",new Date().toISOString())),createdAt:wixDate(new Date().toISOString()),revisionToken:randomUUID()};
 const {r,data}=await call("","POST",{dataItem:{id,data:values}});
 if(r.ok&&validRow(data?.dataItem)&&checkoutMatches(data.dataItem,h)&&data.dataItem.data.quoteSnapshot===values.quoteSnapshot)return dispatchCheckoutTestEmails(data.dataItem as Order);
 const saved=await getOrder(id,"TEST");
 if(saved&&checkoutMatches(saved,h)&&saved.data.quoteSnapshot===values.quoteSnapshot)return dispatchCheckoutTestEmails(saved);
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
 const h:CheckoutHandoff={mode:"simulation-only",email,stateCode:state,entityType:entity,packageName:plan,inputs,totalCents:total,testReference:ref,...(variableRevision(row)?{variableQuoteRevision:variableRevision(row)}:{}),expiresAt:Date.now()+60*60*1000};
 if(!checkoutMatches(row,h))throw unavailable();
 return h;
}
// A designation is a display classification, not a payment or access entitlement.
// Only the private order register and server-created linked intake can prove it.
export async function testAccountDesignation(item:IntakeItem|null):Promise<"TEST_CUSTOMER"|"UNCONFIRMED_SIMULATION"|"UNCLASSIFIED">{
 if(!item)return "UNCLASSIFIED";
 const sim=asRecord(readIntakeAnswers(item).checkoutSimulation);
 if(!sim)return "UNCLASSIFIED";
 const member=item.data.memberId,ref=sim.reference;
 if(item.data.createdBy!=="form-flow-server"||typeof member!=="string"||!member||item.id!==stableIntakeId("application",member)||sim.mode!=="simulation-only"||sim.realPayment!==false||sim.receiptDelivery!=="simulated"||typeof ref!=="string"||!ref.startsWith("TEST-")||!orderIdPattern.test(ref.slice(5)))return "UNCONFIRMED_SIMULATION";
 try{
  const row=await getOrder(ref.slice(5),"TEST");
  const d=row?.data;
  if(!d||d.title!==ref||d.paymentStatus!=="SIMULATED"||d.registrationStatus!=="REGISTERED"||d.memberId!==member||d.applicationId!==item.id||d.customerEmail!==sim.email||d.totalCents!==sim.totalCents||d.currency!=="USD"||d.formationState!==item.data.formationState||d.entityType!==item.data.legalBusinessType||typeof d.packageName!=="string"||d.packageName.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")!==item.data.packageIdSnapshot)return "UNCONFIRMED_SIMULATION";
  return "TEST_CUSTOMER";
 }catch{return "UNCONFIRMED_SIMULATION";}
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
 if(row.data.registrationStatus==="REGISTERED"){await sendPreviewNotice(await dispatchIsolatedTestEmail(row,"ADMIN_REGISTRATION"),"WELCOME","WELCOME");return;}
 if(row.data.registrationStatus!=="LINKING")throw new IntakeError("Order reservation is unavailable.",409);
 const registered=await patch(row,{registrationStatus:"REGISTERED",applicationStatus:item.data.intakeStatus==="SUBMITTED"?"SUBMITTED":"DRAFT",registeredAt:wixDate(new Date().toISOString()),reminderHistory:JSON.stringify(addTestEvent(readTestHistory(row.data.reminderHistory),"WELCOME",new Date().toISOString()))});
 await sendPreviewNotice(await dispatchIsolatedTestEmail(registered,"ADMIN_REGISTRATION"),"WELCOME","WELCOME");
}
export async function syncSubmittedOrder(item:IntakeItem){
 if(!checkoutPreviewEnabled()||item.data.intakeStatus!=="SUBMITTED")return;
 const sim=asRecord(readIntakeAnswers(item).checkoutSimulation);
 if(sim?.mode!=="simulation-only"||sim.realPayment!==false||typeof sim.reference!=="string"||!sim.reference.startsWith("TEST-"))return;
 const row=await getOrder(sim.reference.slice(5),"TEST");
 if(!row||row.data.title!==sim.reference||row.data.memberId!==item.data.memberId||row.data.applicationId!==item.id||row.data.registrationStatus!=="REGISTERED"||row.data.paymentStatus!=="SIMULATED")return;
 if(row.data.applicationStatus!=="SUBMITTED")await patch(row,{applicationStatus:"SUBMITTED",submittedAt:wixDate(new Date().toISOString()),reminderHistory:JSON.stringify(addTestEvent(readTestHistory(row.data.reminderHistory),"ADMIN_SUBMITTED",new Date().toISOString()))});
}
// The production checkout gate also requires paid-account activation to be deployed.
function liveCheckoutConfig(){
 const site=process.env.WIX_SITE_ID,key=process.env.WIX_CART_WRITE_API_KEY,host=process.env.FORM_FLOW_LIVE_CHECKOUT_HOST;
 if(process.env.VERCEL_ENV!=="production"||process.env.FORM_FLOW_LIVE_CHECKOUT_ENABLED!=="true"||process.env.FORM_FLOW_PAID_ACTIVATION_ENABLED!=="true"||process.env.FORM_FLOW_LIVE_RECONCILIATION_ENABLED!=="true"||!process.env.WIX_ORDER_READ_API_KEY||site!=="234363f8-e614-4be8-bace-d44acccb3a8d"||!key||!host||!/^[a-z0-9.-]+$/.test(host))throw new IntakeError("Live checkout is not enabled. No payment or order was initiated.",503);
 return {site,key,host};
}
export function requireLiveCheckoutConfiguration(){liveCheckoutConfig();}
async function cartPost(config:ReturnType<typeof liveCheckoutConfig>,path:string,body:unknown){
 const response=await fetch("https://www.wixapis.com"+path,{method:"POST",headers:{Authorization:config.key,"wix-site-id":config.site,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 const result=await response.json().catch(()=>null);
 if(!response.ok||!result)throw new IntakeError("Checkout setup requires reconciliation. No second cart will be created automatically.",502);
 return result;
}
export async function startBoundGuestCheckout(id:string,p:FormationPurchase){
 const config=liveCheckoutConfig();
 if(!orderIdPattern.test(id))throw new IntakeError("Invalid checkout attempt.",400);
 const snapshot=encode(p.quote),inputSnapshot=encode(p.inputs);
 let row=await getOrder(id,"LIVE");
 if(row){
  if(row.data.customerEmail!==p.email||row.data.formationState!==p.state||row.data.entityType!==p.entity||row.data.packageName!==p.plan||row.data.totalCents!==p.totalCents||row.data.quoteSnapshot!==snapshot||row.data.quoteInputs!==inputSnapshot||row.data.paymentStatus!=="UNVERIFIED")throw new IntakeError("Checkout changed. Review your original order.",409);
  const evidence=asRecord(JSON.parse(String(row.data.providerEvidence)));
  if(evidence?.phase!=="READY")throw new IntakeError("An earlier checkout attempt requires staff reconciliation. No second cart was created.",409);
  const binding=readBinding(row);
  const calculated=await cartPost(config,"/ecom/v2/carts/"+binding.cartId+"/calculate",{refreshCart:true});
  verifyGuestCalculation(p,binding.cartId,calculated);
  const url=await cartPost(config,"/ecom/v2/carts/"+binding.cartId+"/get-checkout-url",{currencyCode:"USD"});
  return {reference:row.data.title,checkoutUrl:checkedGuestCheckoutUrl(url.checkoutUrl,config.host),totalCents:p.totalCents,paymentVerified:false};
 }
 const values={title:"ORDER-"+id,mode:"LIVE",paymentStatus:"UNVERIFIED",registrationStatus:"AWAITING_REGISTRATION",applicationStatus:"NOT_STARTED",customerEmail:p.email,formationState:p.state,entityType:p.entity,packageName:p.plan,totalCents:p.totalCents,currency:p.currency,quoteInputs:inputSnapshot,quoteSnapshot:snapshot,memberId:"",applicationId:"",providerOrderId:"",providerEvidence:JSON.stringify({source:"SERVER_CART_V1",phase:"PREPARING"}),reminderHistory:"{}",createdAt:wixDate(new Date().toISOString()),revisionToken:randomUUID()};
 const reserved=await call("","POST",{dataItem:{id,data:values}});
 if(!reserved.r.ok||!validRow(reserved.data?.dataItem)||reserved.data.dataItem.id!==id||!Object.entries(values).every(([k,v])=>same(reserved.data.dataItem.data[k],v)))throw new IntakeError("Checkout reservation could not be confirmed. No cart was created.",409);
 row=reserved.data.dataItem as Order;
 const created=await cartPost(config,"/ecom/v2/carts",guestCartRequest(p,id));
 const cartId=created.cart?.id;
 if(typeof cartId!=="string"||!orderIdPattern.test(cartId))throw new IntakeError("Checkout cart identity was not confirmed.",409);
 const binding:BoundCheckout={cartId,email:p.email,totalCents:p.totalCents,currency:"USD",items:p.items};
 if(verifyBoundCart(binding,created.cart)!==null||created.cart.orderPlaced!==false)throw new IntakeError("Checkout cart could not be safely bound.",409);
 row=await patch(row,{providerEvidence:JSON.stringify({source:"SERVER_CART_V1",phase:"CART_CREATED",binding})});
 const calculated=await cartPost(config,"/ecom/v2/carts/"+cartId+"/calculate",{refreshCart:true});
 verifyGuestCalculation(p,cartId,calculated);
 const url=await cartPost(config,"/ecom/v2/carts/"+cartId+"/get-checkout-url",{currencyCode:"USD"});
 const checkoutUrl=checkedGuestCheckoutUrl(url.checkoutUrl,config.host);
 await patch(row,{providerEvidence:JSON.stringify({source:"SERVER_CART_V1",phase:"READY",binding})});
 return {reference:row.data.title,checkoutUrl,totalCents:p.totalCents,paymentVerified:false};
}
// Only a server-created, previously priced checkout can supply a binding.
function readBinding(row:Order):BoundCheckout{
 const d=row.data;
 let evidence:Record<string,unknown>|null=null;
 try{evidence=asRecord(JSON.parse(String(d.providerEvidence)));}catch{}
 const binding=asRecord(evidence?.binding);
 if(d.mode!=="LIVE"||evidence?.source!=="SERVER_CART_V1"||!binding||binding.email!==d.customerEmail||binding.totalCents!==d.totalCents||binding.currency!==d.currency||!orderIdPattern.test(String(binding.cartId)))throw new IntakeError("This order has no trusted checkout binding.",409);
 const checked={...binding,providerOrderId:d.providerOrderId||undefined} as BoundCheckout;
 validateBoundCheckout(checked);return checked;
}
function reconciliationConfig(){
 const site=process.env.WIX_SITE_ID,key=process.env.WIX_ORDER_READ_API_KEY;
 if(process.env.VERCEL_ENV!=="production"||process.env.FORM_FLOW_LIVE_RECONCILIATION_ENABLED!=="true"||site!=="234363f8-e614-4be8-bace-d44acccb3a8d"||!key)throw new IntakeError("Live reconciliation is not enabled.",503);
 return {site,key};
}
async function providerGet(config:ReturnType<typeof reconciliationConfig>,path:string){
 const r=await fetch("https://www.wixapis.com"+path,{method:"GET",headers:{Authorization:config.key,"wix-site-id":config.site,"Content-Type":"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 const body=await r.json().catch(()=>null);
 if(!r.ok||!body)throw new IntakeError("Provider evidence is unavailable; no payment has been confirmed.",502);
 return body;
}
export async function reconcileLiveOrder(id:string){
 const config=reconciliationConfig(),row=await getOrder(id,"LIVE");
 if(!row)throw new IntakeError("Live order not found.",404);
 const binding=readBinding(row),checkedAt=new Date().toISOString();
 const cart=(await providerGet(config,"/ecom/v2/carts/"+binding.cartId)).cart;
 const linked=verifyBoundCart(binding,cart);
 if(!linked)return {status:"UNVERIFIED",orderId:null,bankSettlementVerified:false};
 const other=await query({mode:"LIVE",providerOrderId:linked.orderId},2);
 if(other.some(o=>o.id!==row.id))throw new IntakeError("Provider order is already associated with another checkout.",409);
 const order=(await providerGet(config,"/ecom/v1/orders/"+linked.orderId)).order;
 const transactions=await providerGet(config,"/ecom/v1/payments/orders/"+linked.orderId);
 const current=(await providerGet(config,"/ecom/v1/orders/"+linked.orderId)).order;
 if(!same(order,current))throw new IntakeError("Provider order changed during reconciliation. Refresh and try again.",409);
 const result=verifyLivePayment(binding,cart,current,transactions);
 const {providerOrderId:ignored,...stableBinding}=binding;
 // Record observations, not bank settlement or authorization to send mail.
 const prior=asRecord(JSON.parse(String(row.data.providerEvidence)));
 const paidAt=result.status==="VERIFIED"?(row.data.paidAt||wixDate(checkedAt)):row.data.paidAt;
 const changes={providerOrderId:result.orderId,paymentStatus:result.status,providerEvidence:JSON.stringify({source:"SERVER_CART_V1",phase:"READY",binding:stableBinding,observation:{...result,checkedAt}}),...(paidAt?{paidAt}:{})};
 await patch(row,changes);
 return {status:result.status,orderId:result.orderId,bankSettlementVerified:false};
}
function eventDate(value:unknown){const d=date(value);return typeof d==="string"&&Number.isFinite(Date.parse(d))?d:null;}
export async function simulateOrderNotifications(id:string,hours:unknown){
 if(!checkoutPreviewEnabled())throw new IntakeError("Notification simulation is available only in preview.",404);
 if(typeof hours!=="number"||![0,24,48,72].includes(hours))throw new IntakeError("Select a valid simulation clock.",400);
 const row=await getOrder(id,"TEST");if(!row||row.data.paymentStatus!=="SIMULATED")throw new IntakeError("Simulated order not found.",404);
 const d=row.data,created=eventDate(d.createdAt),registered=eventDate(d.registeredAt);
 if(!created)throw new IntakeError("Order timestamp unavailable.",409);
 let registration:ReminderState["registration"]="UNKNOWN",application:ReminderState["application"]="UNKNOWN";
 if(d.registrationStatus==="AWAITING_REGISTRATION"&&!d.memberId&&!d.applicationId){registration="INCOMPLETE";application="NOT_STARTED";}
 else if(d.registrationStatus==="REGISTERED"&&typeof d.memberId==="string"){
  const item=await findMemberIntake(d.memberId);
  if(item&&item.id===d.applicationId&&await testAccountDesignation(item)==="TEST_CUSTOMER"){
   registration="COMPLETE";application=item.data.intakeStatus==="SUBMITTED"?"SUBMITTED":item.data.intakeStatus==="DRAFT"?"DRAFT":"UNKNOWN";
  }
 }
 let history=readTestHistory(d.reminderHistory);
 history=addTestEvent(addTestEvent(history,"RECEIPT",created),"ADMIN_ORDER",created);
 if(registration==="COMPLETE"&&registered)history=addTestEvent(history,"WELCOME",registered);
 const submitted=eventDate(d.submittedAt);
 if(application==="SUBMITTED"&&submitted)history=addTestEvent(history,"ADMIN_SUBMITTED",submitted);
 const now=Date.now()+hours*3600000;
 const next=simulateReminderHistory(history,{payment:"SIMULATED",paidAt:created,registration,registeredAt:registered,application,handled:{}},now);
 if(JSON.stringify(next)!==d.reminderHistory)await patch(row,{reminderHistory:JSON.stringify(next)});
 return {events:Object.values(next),simulatedAt:new Date(now).toISOString(),realEmailSent:false};
}
export async function customerTestNotificationHistory(item:IntakeItem):Promise<TestHistory>{
 if(!checkoutPreviewEnabled()||await testAccountDesignation(item)!=="TEST_CUSTOMER")return {};
 const ref=String(asRecord(readIntakeAnswers(item).checkoutSimulation)?.reference);
 const row=await getOrder(ref.slice(5),"TEST");
 if(!row||row.data.memberId!==item.data.memberId||row.data.applicationId!==item.id||row.data.registrationStatus!=="REGISTERED"||row.data.paymentStatus!=="SIMULATED")return {};
 return readTestHistory(row.data.reminderHistory);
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
    if(app&&sim&&app.id===d.applicationId&&app.data.memberId===d.memberId&&mode==="TEST"&&sim.reference===d.title&&sim.realPayment===false&&await testAccountDesignation(app)==="TEST_CUSTOMER"){linkVerified=true;applicationStatus=app.data.intakeStatus;reviewStatus=app.data.reviewStatus??"PENDING_REVIEW";formationStatus=app.data.formationStatus??"NOT_FILED";}
   }catch{}
  }
  return {id:row.id,reference:d.title,mode,notificationEvents:mode==="TEST"?Object.values(readTestHistory(d.reminderHistory)):[],accountDesignation:mode==="TEST"?(d.registrationStatus==="REGISTERED"&&linkVerified?"TEST_CUSTOMER":d.registrationStatus==="AWAITING_REGISTRATION"?"TEST_CHECKOUT":"UNCONFIRMED_SIMULATION"):"UNCLASSIFIED",paymentStatus:mode==="TEST"?"SIMULATED":(["VERIFIED","REFUNDED","DISPUTED","REVIEW_REQUIRED"].includes(String(d.paymentStatus))?d.paymentStatus:"UNVERIFIED"),reconciliationAvailable:mode==="LIVE"&&process.env.FORM_FLOW_LIVE_RECONCILIATION_ENABLED==="true",registrationStatus:d.registrationStatus,applicationStatus,linkVerified,workflowStage:mode==="LIVE"&&d.paymentStatus!=="VERIFIED"?"CHECK_REQUIRED":orderStage({registrationStatus:d.registrationStatus,applicationStatus,linkVerified,reviewStatus,formationStatus}),email:d.customerEmail,state:d.formationState,entity:d.entityType,package:d.packageName,totalCents:d.totalCents,currency:d.currency,createdAt:date(d.createdAt),applicationId:linkVerified?d.applicationId:null};
 }));
 return {orders,nextOffset:rows.length>25?offset+25:null,mode};
}


// Recover only missed events of the configured, authenticated owner
// simulation. Existing conditional reservation prevents replay of attempted mail.
export async function reconcileOwnerSimulationEmails(item:IntakeItem,loginEmail:unknown){
 if(process.env.VERCEL_ENV!=="preview"||process.env.FORM_FLOW_OWNER_SIMULATION_ENABLED!=="true"||process.env.FORM_FLOW_TEST_EMAILS_ENABLED!=="true"||normalizeCheckoutEmail(loginEmail)!==normalizeCheckoutEmail(process.env.FORM_FLOW_TEST_EMAIL_RECIPIENT))return;
 if(await testAccountDesignation(item)!=="TEST_CUSTOMER")return;
 const sim=asRecord(readIntakeAnswers(item).checkoutSimulation),ref=sim?.reference;
 if(typeof ref!=="string"||ref!=="TEST-"+process.env.FORM_FLOW_TEST_EMAIL_ORDER_ID)return;
 const row=await getOrder(ref.slice(5),"TEST");
 if(!row||row.data.memberId!==item.data.memberId||row.data.applicationId!==item.id||normalizeCheckoutEmail(row.data.customerEmail)!==normalizeCheckoutEmail(loginEmail))return;
 await dispatchCheckoutTestEmails(row);
 const registered=await getOrder(row.id,"TEST");
 if(registered&&registered.data.memberId===item.data.memberId&&registered.data.applicationId===item.id)await dispatchIsolatedTestEmail(registered,"ADMIN_REGISTRATION");
 const confirmation=item.data.submissionConfirmationId;
 if(item.data.intakeStatus==="SUBMITTED"&&typeof confirmation==="string"){
  await syncSubmittedOrder(item);
  await dispatchCommittedLifecycleEmail(item,"APPLICATION_SUBMITTED",confirmation);
 }
}
export async function customerTestEmailEvidence(item:IntakeItem){
 if(!checkoutPreviewEnabled()||await testAccountDesignation(item)!=="TEST_CUSTOMER")return {};
 const ref=asRecord(readIntakeAnswers(item).checkoutSimulation)?.reference;
 if(typeof ref!=="string"||!ref.startsWith("TEST-"))return {};
 const row=await getOrder(ref.slice(5),"TEST");
 if(!row||row.data.memberId!==item.data.memberId||row.data.applicationId!==item.id)return {};
 const confirmation=item.data.submissionConfirmationId;
 const submissionKey=typeof confirmation==="string"?"APPLICATION_SUBMITTED:"+confirmation:"";
 const evidence=asRecord(JSON.parse(String(row.data.providerEvidence)))??{};
 const events=asRecord(evidence.testEmailDispatch)??{};
 return {receipt:asRecord(events.RECEIPT)?.status,submission:asRecord(events[submissionKey])?.status};
}


/** Independent Website Studio test dispatch. Only a selected project, member, order and two
 * approved inboxes may use the already-established isolated Wix transmission route. */
export async function dispatchWebsiteProjectMail(v:CommittedWebsiteMailProject,index:number){
 const config=phase7StudioMail(process.env);
 if(!config||v.id!==config.project||v.ownerMemberId!==config.owner)return {status:"DISABLED_OR_NOT_SELECTED" as const,events:[]};
 const events=websiteEmailEvents(v,index);
 if(!events.length)return {status:"NO_COMMITTED_EVENT" as const,events:[]};
 try{
  const app=await findMemberIntake(config.owner);
  if(!app||app.data.memberId!==config.owner||await testAccountDesignation(app)!=="TEST_CUSTOMER"||normalizeCheckoutEmail(app.data.customerEmail)!==config.customer)return {status:"IDENTITY_UNVERIFIED" as const,events:[]};
  const sim=asRecord(readIntakeAnswers(app).checkoutSimulation);
  if(sim?.reference!=="TEST-"+config.order||sim.email!==config.customer)return {status:"IDENTITY_UNVERIFIED" as const,events:[]};
  async function current(){
   const row=await getOrder(config!.order,"TEST"),d=row?.data;
   if(!row||!d||d.title!=="TEST-"+config!.order||d.paymentStatus!=="SIMULATED"||d.registrationStatus!=="REGISTERED"||d.memberId!==config!.owner||d.applicationId!==app!.id||typeof d.customerEmail!=="string"||!studioMailMatches(config!,v,{order:row.id,owner:String(d.memberId),customer:d.customerEmail,verified:true}))return null;
   let evidence;try{evidence=asRecord(JSON.parse(String(d.providerEvidence)));}catch{return null;}
   if(!evidence||evidence.realPayment!==false||evidence.receiptDelivery!=="simulated")return null;
   const ledger:Record<string,unknown>|null=evidence.websiteEmailDispatch===undefined?{}:asRecord(evidence.websiteEmailDispatch);
   if(!ledger||Object.keys(ledger).length>200)return null;
   return {row,evidence,ledger};
  }
  const port:WebsiteMailPort={
   async reserve(event){
    const c=await current();if(!c)return {acquired:false,state:"NOT_DISPATCHED"};
    const prior=asRecord(c.ledger[event.key]);
    if(Object.prototype.hasOwnProperty.call(c.ledger,event.key)){
     const state=prior?.status;return {acquired:false,state:(["SENDING","ACCEPTED_BY_WIX","REVIEW_REQUIRED"].includes(String(state))?state:"REVIEW_REQUIRED") as WebsiteDeliveryState};
    }
    if(Object.keys(c.ledger).length>=200)return {acquired:false,state:"REVIEW_REQUIRED"};
    const token=randomUUID(),entry={project:v.id,index:event.index,stage:event.stage,audience:event.audience,token,status:"SENDING",reservedAt:new Date().toISOString()};
    await patch(c.row,{providerEvidence:JSON.stringify({...c.evidence,websiteEmailDispatch:{...c.ledger,[event.key]:entry}})});
    return {acquired:true,token};
   },
   async send(event,token){
    const emailTransmission=buildStudioCorrespondence(event,event.audience==="admin"?config.admin:config.customer);
    const response=await fetch("https://www.wixapis.com/emails/transmissions/v1/email-transmissions/send",{method:"POST",headers:{Authorization:config.key,"wix-site-id":config.site,"Content-Type":"application/json"},body:JSON.stringify({emailTransmission,idempotencyKey:token}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
    const t=(await response.json().catch(()=>null))?.emailTransmission;
    return {accepted:response.ok&&["ACCEPTED","PROCESSED"].includes(t?.status),transmissionId:typeof t?.id==="string"?t.id:undefined};
   },
   async settle(event,token,status,transmissionId){
    const c=await current(),entry=asRecord(c?.ledger[event.key]);
    if(!c||!entry||entry.token!==token||entry.status!=="SENDING")return false;
    // A concurrent Formation write can invalidate this CAS. The persisted SENDING reservation
    // remains a review-required lock, never a reason to transmit again.
    await patch(c.row,{providerEvidence:JSON.stringify({...c.evidence,websiteEmailDispatch:{...c.ledger,[event.key]:{...entry,status,transmissionId,settledAt:new Date().toISOString()}}})});
    return true;
   }
  };
  const results=[];
  for(const event of events)results.push({audience:event.audience,state:await deliverWebsiteEvent(event,port)});
  return {status:"PROCESSED" as const,events:results};
 }catch{return {status:"REVIEW_REQUIRED" as const,events:[]};}
}
