import {asRecord,IntakeError} from "@/lib/formation-cms";
import {normalizeCheckoutEmail} from "@/lib/checkout-handoff";
import {inspectOrderTransactions,paymentCents,paymentId} from "@/lib/payment-transactions";
export type BoundCheckout={cartId:string;email:string;totalCents:number;currency:"USD";items:{name:string;cents:number}[];providerOrderId?:string};
export type LivePaymentStatus="VERIFIED"|"UNVERIFIED"|"REFUNDED"|"DISPUTED"|"REVIEW_REQUIRED";
function invalid():never{throw new IntakeError("Provider order does not match the original formation checkout.",409);}
export function validateBoundCheckout(binding:BoundCheckout){
 if(!paymentId(binding.cartId)||normalizeCheckoutEmail(binding.email)!==binding.email||binding.currency!=="USD"||!Number.isSafeInteger(binding.totalCents)||binding.totalCents<=0||!Array.isArray(binding.items)||!binding.items.length||binding.items.length>3||binding.items.some(i=>!i||typeof i.name!=="string"||!i.name||!Number.isSafeInteger(i.cents)||i.cents<=0)||new Set(binding.items.map(i=>i.name)).size!==binding.items.length||binding.items.reduce((n,i)=>n+i.cents,0)!==binding.totalCents)invalid();
}
export function verifyBoundCart(binding:BoundCheckout,cart:unknown){
 validateBoundCheckout(binding);
 const c=asRecord(cart),customer=asRecord(c?.customerInfo),business=asRecord(c?.businessInfo),settings=asRecord(c?.settings);
 if(!c||c.id!==binding.cartId||c.demo!==false||settings?.demoOverride===true||customer?.openAccess===true||normalizeCheckoutEmail(customer?.email)!==binding.email||business?.currencyCode!=="USD"||asRecord(c.paymentInfo)?.currencyCode&&asRecord(c.paymentInfo)?.currencyCode!=="USD")invalid();
 if(c.orderPlaced!==true){if(c.orderId||binding.providerOrderId)invalid();return null;}
 if(!paymentId(c.orderId)||!paymentId(c.purchaseFlowId)||binding.providerOrderId&&binding.providerOrderId!==c.orderId)invalid();
 return {orderId:c.orderId,flowId:c.purchaseFlowId};
}
export function verifyLivePayment(binding:BoundCheckout,cart:unknown,order:unknown,transactions:unknown){
 const link=verifyBoundCart(binding,cart);
 const o=asRecord(order),buyer=asRecord(o?.buyerInfo),prices=asRecord(o?.priceSummary);
 if(!link||!o||o.id!==link.orderId||o.demo!==false||o.purchaseFlowId!==link.flowId||normalizeCheckoutEmail(buyer?.email)!==binding.email||!paymentId(buyer?.contactId)||o.currency!=="USD"||paymentCents(asRecord(prices?.total)?.amount)!==binding.totalCents||!Array.isArray(o.lineItems)||o.lineItems.length!==binding.items.length)invalid();
 for(const expected of binding.items){
  const matches=o.lineItems.filter(raw=>asRecord(asRecord(raw)?.productName)?.original===expected.name);
  const item=asRecord(matches[0]);
  if(matches.length!==1||item?.quantity!==1||paymentCents(asRecord(item.price)?.amount)!==expected.cents||paymentCents(asRecord(item.totalPriceAfterTax)?.amount)!==expected.cents||item.paymentOption!=="FULL_PAYMENT_ONLINE")invalid();
 }
 for(const field of ["shipping","tax","discount","totalAdditionalFees"]){if(prices?.[field]!==undefined&&paymentCents(asRecord(prices[field])?.amount)!==0)invalid();}
 if(typeof o.paymentStatus!=="string")invalid();
 const tx=inspectOrderTransactions(transactions,link.orderId,binding.totalCents/100,o.paymentStatus);
 const payments=asRecord(asRecord(transactions)?.orderTransactions)?.payments;
 const providerRefs=new Set<string>();
 if(!Array.isArray(payments))invalid();
 for(const raw of payments){
  const p=asRecord(raw),regular=asRecord(p?.regularPaymentDetails),amount=asRecord(p?.amount);
  if(amount?.currency!==undefined&&amount.currency!=="USD"||p?.currency!==undefined&&p.currency!=="USD")invalid();
  const ids=[regular?.providerTransactionId,regular?.gatewayTransactionId].filter((v):v is string=>typeof v==="string"&&!!v);
  for(const id of new Set(ids)){if(providerRefs.has(id))invalid();providerRefs.add(id);}
 }
 let status:LivePaymentStatus="REVIEW_REQUIRED";
 if(tx.chargeback)status="DISPUTED";
 else if(tx.evidence==="MATCHED_RECORDED_REFUND"||tx.evidence==="MATCHED_PARTIAL_REFUND")status="REFUNDED";
 else if(tx.evidence==="MATCHED_RECORDED_PAYMENT"&&o.status==="APPROVED")status="VERIFIED";
 else if(tx.evidence==="NO_RECORDED_PAYMENT"||tx.evidence==="MATCHED_PARTIAL_PAYMENT"||tx.pending)status="UNVERIFIED";
 return {status,orderId:link.orderId,contactId:buyer!.contactId as string,providerPaymentStatus:o.paymentStatus,recordedCents:Math.round(tx.netAmount*100),refundCents:Math.round(tx.refundedAmount*100),transactionCount:tx.transactionCount,bankSettlementVerified:false};
}
