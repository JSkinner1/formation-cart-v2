import "server-only";
import { createHash } from "node:crypto";
import { asRecord, IntakeError, findMemberIntake, readIntakeAnswers, requireIntakeMember, type IntakeItem } from "@/lib/formation-cms";
import { isFilingQuestionnaireReady } from "@/lib/formation-requirements";
import { quoteFormation, validateQuoteInputs, type QuoteInputs, type StateEntityFeeRecord } from "@/lib/fee-matrix";
import { PACKAGE_NAMES } from "@/lib/pricing";
import feeRegister from "@/data/formation-fees.json";
const records=feeRegister.records as unknown as StateEntityFeeRecord[];
function canonical(value:unknown):string {
  if (Array.isArray(value)) return "["+value.map(canonical).join(",")+"]";
  if (value && typeof value==="object") return "{"+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>JSON.stringify(key)+":"+canonical(v)).join(",")+"}";
  return JSON.stringify(value) ?? "null";
}
export function reviewStoredQuote(item:IntakeItem) {
  const data=item.data;
  if(data.intakeStatus!=="SUBMITTED"||data.reviewConfirmed!==true||typeof data.submissionConfirmationId!=="string"||!data.submissionConfirmationId) throw new IntakeError("Complete and submit your business application before checkout.",409);
  const stateCode=String(data.formationState),entityType=String(data.legalBusinessType);
  if(!isFilingQuestionnaireReady(stateCode,entityType))throw new IntakeError("Official filing requirements are still under review.",409);
  const packageName=PACKAGE_NAMES.find(name=>name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")===data.packageIdSnapshot);
  const snapshot=asRecord(readIntakeAnswers(item).pricingSnapshot);
  if(!packageName||!snapshot||snapshot.version!==1||snapshot.stateCode!==stateCode||snapshot.entityType!==entityType||snapshot.packageName!==packageName||!asRecord(snapshot.quote))throw new IntakeError("A saved verified quote is required. Contact support to review pricing for this submitted application.",409);
  if(validateQuoteInputs(snapshot.inputs).length)throw new IntakeError("Saved pricing inputs require review.",409);
  const record=records.find(r=>r.stateCode===stateCode&&r.entityType===entityType);
  const quote=quoteFormation(record,packageName,snapshot.inputs as QuoteInputs);
  if(record?.status!=="verified"||!quote.ready||quote.provisional)throw new IntakeError("Pricing cannot be verified for checkout.",409);
  if(canonical(snapshot.quote)!==canonical(quote)||data.packagePriceSnapshot!==quote.packagePrice||data.stateFilingFeeSnapshot!==quote.governmentFee||data.totalAmountSnapshot!==quote.total)throw new IntakeError("Your saved quote no longer matches verified pricing. Contact support for a revised quote before payment.",409);
  const fingerprint=createHash("sha256").update(canonical({applicationId:item.id,memberId:data.memberId,stateCode,entityType,packageName,inputs:snapshot.inputs,quote})).digest("hex");
  return {applicationId:item.id,reference:data.submissionConfirmationId,stateCode,entityType,packageName,quote,fingerprint,currency:"USD",paymentStatus:"NOT_COLLECTED",checkoutEnabled:false};
}
export async function getCheckoutReview(){
 const member=await requireIntakeMember();const item=await findMemberIntake(member);
 if(!item)throw new IntakeError("Start a business application first.",404);
 return reviewStoredQuote(item);
}
