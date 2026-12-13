import "server-only";
import {asRecord,IntakeError} from "@/lib/formation-cms";
import {normalizeCheckoutEmail} from "@/lib/checkout-handoff";
import {isStateCode,isEntityType,isPackageName} from "@/lib/pricing";
import {quoteFormation,validateQuoteInputs,type QuoteInputs,type StateEntityFeeRecord} from "@/lib/fee-matrix";
import {isFilingQuestionnaireReady} from "@/lib/formation-requirements";
import {paymentId,paymentCents} from "@/lib/payment-transactions";
import {verifyBoundCart,type BoundCheckout} from "@/lib/live-payment-policy";
import fees from "@/data/formation-fees.json";
const records=fees.records as unknown as StateEntityFeeRecord[];
export function prepareFormationPurchase(value:unknown){
 const body=asRecord(value),email=normalizeCheckoutEmail(body?.email),state=body?.stateCode,entity=body?.entityType,plan=body?.packageName;
 if(!email||typeof state!=="string"||!isStateCode(state)||typeof entity!=="string"||!isEntityType(entity)||typeof plan!=="string"||!isPackageName(plan)||validateQuoteInputs(body?.inputs??{}).length)throw new IntakeError("Choose a valid formation selection and checkout email.",400);
 const inputs=(body?.inputs??{}) as QuoteInputs,record=records.find(r=>r.stateCode===state&&r.entityType===entity);
 if(!record||record.status!=="verified"||!isFilingQuestionnaireReady(state,entity))throw new IntakeError("This formation path is not yet available for checkout.",409);
 const quote=quoteFormation(record,plan,inputs);
 if(!quote.ready||quote.provisional)throw new IntakeError("Complete all required pricing information.",409);
 const totalCents=Math.round(quote.total*100),packageCents=Math.round(quote.packagePrice*100),feeCents=Math.round(quote.remainingGovernmentFee*100);
 if(![totalCents,packageCents,feeCents].every(Number.isSafeInteger)||totalCents<=0||packageCents<=0||feeCents<0||packageCents+feeCents!==totalCents)throw new IntakeError("Quote totals could not be verified.",409);
 const items=[{name:plan+" formation service — "+entity+" ("+state+")",cents:packageCents},...(feeCents?[{name:"Remaining mandatory government formation fees — "+state,cents:feeCents}]:[])];
 return {email,state,entity,plan,inputs,quote,totalCents,currency:"USD" as const,items};
}
export type FormationPurchase=ReturnType<typeof prepareFormationPurchase>;
export function guestCartRequest(p:FormationPurchase,id:string){
 if(!paymentId(id))throw new IntakeError("Invalid checkout attempt.",400);
 return {customItems:p.items.map(i=>({name:{original:i.name},quantityInfo:{requestedQuantity:1,fixedQuantity:true},pricing:{price:{amount:(i.cents/100).toFixed(2)}},attributes:{itemType:{preset:"SERVICE"}}})),cart:{customerInfo:{email:p.email},note:"Form Flow "+id,source:{channelType:"WEB"},settings:{lockGiftCard:true,lockCouponCode:true,manualPaymentDisabled:true}}};
}
export function verifyGuestCalculation(p:FormationPurchase,cartId:string,response:unknown){
 const root=asRecord(response),cart=asRecord(root?.cart),summary=asRecord(root?.summary);
 const binding:BoundCheckout={cartId,email:p.email,totalCents:p.totalCents,currency:"USD",items:p.items};
 if(verifyBoundCart(binding,cart)!==null||cart?.orderPlaced!==false||cart.settings===undefined||asRecord(cart.settings)?.lockGiftCard!==true||asRecord(cart.settings)?.lockCouponCode!==true||asRecord(cart.settings)?.manualPaymentDisabled!==true||summary?.cartId!==cartId||!Array.isArray(cart.lineItems)||!Array.isArray(summary.lineItems)||cart.lineItems.length!==p.items.length||summary.lineItems.length!==p.items.length)throw new IntakeError("Provider cart did not match the reviewed quote.",409);
 if(["violations","spiViolations","discounts"].some(k=>summary[k]!==undefined&&(!Array.isArray(summary[k])||(summary[k] as unknown[]).length>0)))throw new IntakeError("Checkout has unreviewed adjustments.",409);
 const price=asRecord(summary.priceSummary);
 if(paymentCents(asRecord(price?.subtotal)?.amount)!==p.totalCents||paymentCents(asRecord(price?.total)?.amount)!==p.totalCents)throw new IntakeError("Provider total differs from your quote.",409);
 for(const field of ["tax","discount","delivery","additionalFees"])if(price?.[field]!==undefined&&paymentCents(asRecord(price[field])?.amount)!==0)throw new IntakeError("Checkout has unreviewed adjustments.",409);
 for(const expected of p.items){
  const found=cart.lineItems.filter(l=>asRecord(asRecord(l)?.name)?.original===expected.name),line=asRecord(found[0]),quantity=asRecord(line?.quantityInfo);
  const totals=summary.lineItems.filter(l=>asRecord(l)?.lineItemId===line?.id),total=asRecord(totals[0]);
  if(found.length!==1||!line||typeof line.id!=="string"||line.customLineItem!==true||quantity?.requestedQuantity!==1||quantity.fixedQuantity!==true||totals.length!==1||total?.quantity!==1||paymentCents(asRecord(total.totalPrice)?.amount)!==expected.cents)throw new IntakeError("Provider line items differ from your quote.",409);
 }
 return binding;
}
export function checkedGuestCheckoutUrl(value:unknown,host:string){
 try{if(typeof value!=="string")throw Error();const u=new URL(value);if(u.protocol!=="https:"||u.hostname!==host||u.username||u.password||u.port||u.hash)throw Error();return u.toString();}catch{throw new IntakeError("Unexpected Wix checkout destination.",409);}
}
