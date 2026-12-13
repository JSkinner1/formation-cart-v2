import {asRecord,IntakeError} from "@/lib/formation-cms";
export function paymentCents(value:unknown):number{
 if(typeof value!=="string"||!/^\d+(?:\.\d{1,2})?$/.test(value))return -1;
 const n=Math.round(Number(value)*100);
 return Number.isSafeInteger(n)?n:-1;
}
export function paymentId(value:unknown):value is string{return typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);}

/** Transaction evidence only: never grants fulfillment or proves bank settlement. */
export function inspectOrderTransactions(data:unknown,orderId:string,expectedTotal:number,orderStatus:string){
 const record=asRecord(asRecord(data)?.orderTransactions);
 if(!record||record.orderId!==orderId||!Array.isArray(record.payments)||!Array.isArray(record.refunds)||!Number.isSafeInteger(Math.round(expectedTotal*100))||expectedTotal<=0)throw new IntakeError("Order transaction evidence could not be verified.",409);
 const payments=new Map<string,{amount:number;status:string;refunded:number}>();
 let captured=0,refunded=0,pending=false,chargeback=false,review=false;
 const statuses=["APPROVED","PENDING","PENDING_MERCHANT","CANCELED","DECLINED","REFUNDED","PARTIALLY_REFUNDED","AUTHORIZED","VOIDED"];
 for(const raw of record.payments){
  const p=asRecord(raw),id=p?.id,status=p?.status,amount=paymentCents(asRecord(p?.amount)?.amount);
  if(!paymentId(id)||payments.has(id)||typeof status!=="string"||!statuses.includes(status)||amount<=0)throw new IntakeError("Invalid or duplicate payment evidence.",409);
  payments.set(id,{amount,status,refunded:0});
  if(["APPROVED","REFUNDED","PARTIALLY_REFUNDED"].includes(status))captured+=amount;
  if(["PENDING","PENDING_MERCHANT","AUTHORIZED"].includes(status))pending=true;
  const regular=asRecord(p?.regularPaymentDetails);
  if(Array.isArray(regular?.chargebacks)&&regular.chargebacks.length)chargeback=true;
  if(!regular||regular.offlinePayment!==false||(!regular.gatewayTransactionId&&!regular.providerTransactionId))review=true;
 }
 const refunds=new Set<string>(),refundReferences=new Set<string>();
 for(const raw of record.refunds){
  const r=asRecord(raw);
  if(!r||!paymentId(r.id)||refunds.has(r.id)||!Array.isArray(r.transactions))throw new IntakeError("Invalid or duplicate refund evidence.",409);
  refunds.add(r.id);
  for(const rawTx of r.transactions){
   const t=asRecord(rawTx),paymentId=t?.paymentId,status=t?.refundStatus,amount=paymentCents(asRecord(t?.amount)?.amount);
   const payment=typeof paymentId==="string"?payments.get(paymentId):undefined;
   if(!payment||amount<=0||typeof status!=="string"||!["PENDING","SUCCEEDED","FAILED","SCHEDULED","STARTED"].includes(status))throw new IntakeError("Refund could not be matched to a payment.",409);
   const reference=typeof t?.gatewayRefundId==="string"&&t.gatewayRefundId?t.gatewayRefundId:typeof t?.providerRefundId==="string"&&t.providerRefundId?t.providerRefundId:null;
   if(reference){if(refundReferences.has(reference))throw new IntakeError("Duplicate refund transaction evidence.",409);refundReferences.add(reference);}
   if(status==="SUCCEEDED"){
    if(!["APPROVED","REFUNDED","PARTIALLY_REFUNDED"].includes(payment.status))throw new IntakeError("Refund refers to an uncaptured payment.",409);
    payment.refunded+=amount;refunded+=amount;
    if(payment.refunded>payment.amount)throw new IntakeError("Refund exceeds its recorded payment.",409);
    if(!reference||t?.externalRefund!==false)review=true;
   }else if(status!=="FAILED")pending=true;
  }
 }
 for(const p of payments.values()){
  if((p.status==="REFUNDED"&&p.refunded!==p.amount)||(p.status==="PARTIALLY_REFUNDED"&&(p.refunded<=0||p.refunded>=p.amount))||(p.status==="APPROVED"&&p.refunded!==0))review=true;
 }
 if(!Number.isSafeInteger(captured)||!Number.isSafeInteger(refunded)||refunded>captured)throw new IntakeError("Transaction totals require reconciliation.",409);
 const net=captured-refunded,target=Math.round(expectedTotal*100);
 let evidence="REVIEW_REQUIRED";
 if(!chargeback&&!review&&!pending){
  if(captured===target&&refunded===0&&orderStatus==="PAID")evidence="MATCHED_RECORDED_PAYMENT";
  else if(captured===target&&refunded===captured&&orderStatus==="FULLY_REFUNDED")evidence="MATCHED_RECORDED_REFUND";
  else if(captured===target&&refunded>0&&refunded<captured&&orderStatus==="PARTIALLY_REFUNDED")evidence="MATCHED_PARTIAL_REFUND";
  else if(net>0&&net<target&&refunded===0&&orderStatus==="PARTIALLY_PAID")evidence="MATCHED_PARTIAL_PAYMENT";
  else if(captured===0&&refunded===0&&["NOT_PAID","CANCELED","DECLINED"].includes(orderStatus))evidence="NO_RECORDED_PAYMENT";
 }
 return {evidence,capturedAmount:captured/100,refundedAmount:refunded/100,netAmount:net/100,transactionCount:payments.size,refundCount:refunds.size,pending,chargeback,currency:"USD",realPaymentVerified:false};
}
