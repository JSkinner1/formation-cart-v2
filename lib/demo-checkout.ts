import "server-only";
import { staffAccess } from "@/lib/staff-access";
import { randomUUID } from "node:crypto";
import { asRecord, findMemberIntake, IntakeError, patchIntake, readIntakeAnswers, requireIntakeMember, type IntakeItem } from "@/lib/formation-cms";
import { reviewStoredQuote } from "@/lib/checkout-review";
import {inspectOrderTransactions as inspectDemoTransactions} from "@/lib/payment-transactions";

type Review=ReturnType<typeof reviewStoredQuote>;
type Transport=(path:string,method:"GET"|"POST",body?:unknown)=>Promise<any>;
const liveSite="234363f8-e614-4be8-bace-d44acccb3a8d";
function configuration(){
 const site=process.env.WIX_SITE_ID, isolated=process.env.FORM_FLOW_ISOLATED_CHECKOUT_SITE_ID, key=process.env.WIX_CHECKOUT_TEST_API_KEY, host=process.env.FORM_FLOW_DEMO_CHECKOUT_HOST;
 if(process.env.FORM_FLOW_DEMO_CHECKOUT_ENABLED!=="true"||!site||!isolated||site!==isolated||site===liveSite||!key||!host||!/^[a-z0-9.-]+$/i.test(host))throw new IntakeError("Isolated demo checkout is not configured.",503);
 return {site,key,host:host.toLowerCase()};
}
async function staffApplication(){
 const memberId=await requireIntakeMember();
 if(staffAccess(memberId).role !== "administrator")throw new IntakeError("Staff-only checkout testing.",403);
 const config=configuration();
 const item=await findMemberIntake(memberId);
 if(!item)throw new IntakeError("Create a synthetic staff test application first.",404);
 return {memberId,item,config};
}
function transport(config:ReturnType<typeof configuration>):Transport{
 return async(path,method,body)=>{
  const r=await fetch("https://www.wixapis.com"+path,{method,headers:{Authorization:config.key,"wix-site-id":config.site,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok||!data)throw new IntakeError("Wix demo checkout request could not be confirmed. Staff reconciliation required.",502);
  return data;
 };
}
function cents(value:unknown):number{
 if(typeof value!=="string"||!/^\d+(?:\.\d{1,2})?$/.test(value))return -1;
 const n=Math.round(Number(value)*100);
 return Number.isSafeInteger(n)?n:-1;
}
function expectedItems(review:Review){
 return [{name:review.packageName+" formation service — "+review.entityType+" ("+review.stateCode+")",amount:review.quote.packagePrice},...(review.quote.remainingGovernmentFee>0?[{name:"Remaining mandatory government formation fees — "+review.stateCode,amount:review.quote.remainingGovernmentFee}]:[])];
}
export function demoCartRequest(memberId:string,review:Review,attemptId:string){
 return {customItems:expectedItems(review).map(i=>({name:{original:i.name},quantityInfo:{requestedQuantity:1,fixedQuantity:true},pricing:{price:{amount:i.amount.toFixed(2)}},attributes:{itemType:{preset:"SERVICE"}}})),cart:{customerInfo:{memberId},note:"Form Flow DEMO "+attemptId,source:{channelType:"WEB"},settings:{demoOverride:true,lockGiftCard:true,lockCouponCode:true,manualPaymentDisabled:true}}};
}
function guid(value:unknown):value is string{return typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);}
function verifyCart(cart:any,memberId:string,cartId?:string){
 if(!guid(cart?.id)||(cartId&&cart.id!==cartId)||cart.demo!==true||cart.settings?.demoOverride!==true||cart.customerInfo?.memberId!==memberId||cart.customerInfo?.openAccess===true||cart.businessInfo?.currencyCode!=="USD"||cart.paymentInfo?.currencyCode&&cart.paymentInfo.currencyCode!=="USD")throw new IntakeError("Wix did not confirm the owned USD demo cart.",409);
}
export function verifyDemoCalculation(data:any,memberId:string,cartId:string,review:Review){
 const cart=data?.cart,summary=data?.summary;
 verifyCart(cart,memberId,cartId);
 if(cart.orderPlaced===true||cart.orderId||summary?.cartId!==cartId||!Array.isArray(cart.lineItems)||!Array.isArray(summary?.lineItems)||summary.violations?.length||summary.spiViolations?.length||summary.discounts?.length)throw new IntakeError("Wix cart is not available for checkout.",409);
 const expected=expectedItems(review),price=summary.priceSummary;
 if(cart.lineItems.length!==expected.length||summary.lineItems.length!==expected.length||cents(price?.subtotal?.amount)!==Math.round(review.quote.total*100)||cents(price?.total?.amount)!==Math.round(review.quote.total*100))throw new IntakeError("Wix checkout total differs from the reviewed quote.",409);
 for(const field of ["tax","discount","delivery","additionalFees"]){if(price?.[field]!==undefined&&cents(price[field]?.amount)!==0)throw new IntakeError("Wix checkout includes an unreviewed adjustment.",409);}
 for(const item of expected){
  const lines=cart.lineItems.filter((l:any)=>l.name?.original===item.name);
  if(lines.length!==1)throw new IntakeError("Wix cart items do not match the reviewed quote.",409);
  const line=lines[0],matches=summary.lineItems.filter((l:any)=>l.lineItemId===line.id);
  if(line.customLineItem!==true||line.quantityInfo?.requestedQuantity!==1||line.quantityInfo?.fixedQuantity!==true||matches.length!==1||matches[0].quantity!==1||cents(matches[0].totalPrice?.amount)!==Math.round(item.amount*100))throw new IntakeError("Wix cart item price or quantity differs.",409);
 }
 return {total:review.quote.total};
}
function checkedUrl(value:unknown,host:string){
 try{if(typeof value!=="string")throw Error();const u=new URL(value);if(u.protocol!=="https:"||u.hostname!==host||u.username||u.password||u.port)throw Error();return u.toString();}catch{throw new IntakeError("Unexpected Wix checkout destination.",409);}
}
export function classifyDemoOrder(cart:any,order:any,memberId:string,cartId:string,expectedTotal:number){
 verifyCart(cart,memberId,cartId);
 if(cart.orderPlaced!==true||!guid(cart.orderId)||!guid(cart.purchaseFlowId)||order?.id!==cart.orderId||order.demo!==true||order.purchaseFlowId!==cart.purchaseFlowId||order.buyerInfo?.memberId!==memberId||order.currency!=="USD"||cents(order.priceSummary?.total?.amount)!==Math.round(expectedTotal*100))throw new IntakeError("Demo order could not be matched to this application.",409);
 const statuses=["NOT_PAID","PENDING","PENDING_MERCHANT","PARTIALLY_PAID","PAID","PARTIALLY_REFUNDED","FULLY_REFUNDED","CANCELED","DECLINED"];
 if(!statuses.includes(order.paymentStatus))throw new IntakeError("Unknown demo payment status.",409);
 return {orderId:order.id,orderNumber:typeof order.number==="string"?order.number:null,demoPaymentStatus:order.paymentStatus,demo:true,realPaymentVerified:false};
}
export {inspectOrderTransactions as inspectDemoTransactions} from "@/lib/payment-transactions";
async function saveAttempt(item:IntakeItem,attempt:Record<string,unknown>){
 return patchIntake(item,{memberId:item.data.memberId,intakeStatus:"SUBMITTED"},{intakeAnswers:JSON.stringify({...readIntakeAnswers(item),demoCheckoutAttempt:attempt})});
}
export async function startDemoCheckout(fingerprint:unknown){
 const {memberId,item,config}=await staffApplication();
 const review=reviewStoredQuote(item);
 if(fingerprint!==review.fingerprint)throw new IntakeError("Review current pricing first.",409);
 const previous=asRecord(readIntakeAnswers(item).demoCheckoutAttempt);
 const call=transport(config);
 if(previous){
  if(previous.fingerprint!==fingerprint||previous.status!=="READY"||!guid(previous.cartId))throw new IntakeError("A prior demo checkout requires reconciliation. No second cart will be created.",409);
  const calculated=await call("/ecom/v2/carts/"+previous.cartId+"/calculate","POST",{refreshCart:true});
  verifyDemoCalculation(calculated,memberId,previous.cartId,review);
  const url=await call("/ecom/v2/carts/"+previous.cartId+"/get-checkout-url","POST",{currencyCode:"USD"});
  return {demo:true,checkoutUrl:checkedUrl(url.checkoutUrl,config.host),cartId:previous.cartId};
 }
 // Reserve before calling Wix. If a network failure is ambiguous, the reservation remains
 // and a second cart cannot be created automatically.
 const attempt={id:randomUUID(),fingerprint:review.fingerprint,status:"PREPARING",createdAt:new Date().toISOString(),total:review.quote.total,currency:"USD"};
 const reserved=await saveAttempt(item,attempt);
 const created=await call("/ecom/v2/carts","POST",demoCartRequest(memberId,review,attempt.id));
 verifyCart(created.cart,memberId);
 if(created.cart.orderPlaced===true||created.cart.orderId)throw new IntakeError("Unexpected demo cart status.",409);
 const cartId=created.cart.id as string;
 const bound=await saveAttempt(reserved,{...attempt,status:"CART_CREATED",cartId});
 const calculated=await call("/ecom/v2/carts/"+cartId+"/calculate","POST",{refreshCart:true});
 verifyDemoCalculation(calculated,memberId,cartId,review);
 const url=await call("/ecom/v2/carts/"+cartId+"/get-checkout-url","POST",{currencyCode:"USD"});
 const checkoutUrl=checkedUrl(url.checkoutUrl,config.host);
 await saveAttempt(bound,{...attempt,status:"READY",cartId});
 return {demo:true,checkoutUrl,cartId};
}
export async function reconcileDemoCheckout(){
 const {memberId,item,config}=await staffApplication();
 const attempt=asRecord(readIntakeAnswers(item).demoCheckoutAttempt);
 if(!attempt||!guid(attempt.cartId)||typeof attempt.total!=="number")throw new IntakeError("No bound demo cart. Staff reconciliation required.",409);
 const call=transport(config);
 const {cart}=await call("/ecom/v2/carts/"+attempt.cartId,"GET");
 verifyCart(cart,memberId,attempt.cartId);
 if(cart.orderPlaced!==true)return {demo:true,demoPaymentStatus:"NOT_PLACED",realPaymentVerified:false};
 if(!guid(cart.orderId))throw new IntakeError("Demo order reference is unavailable.",409);
 const {order}=await call("/ecom/v1/orders/"+cart.orderId,"GET");
 const orderResult=classifyDemoOrder(cart,order,memberId,attempt.cartId,attempt.total);
 const transactions=await call("/ecom/v1/payments/orders/"+orderResult.orderId,"GET");
 const evidence=inspectDemoTransactions(transactions,orderResult.orderId,attempt.total,orderResult.demoPaymentStatus);
 const result={...orderResult,transactions:evidence};
 // This is a test result only. Never set production payment status or authorize filing.
 await saveAttempt(item,{...attempt,status:"ORDER_OBSERVED",result,checkedAt:new Date().toISOString()});
 return result;
}
