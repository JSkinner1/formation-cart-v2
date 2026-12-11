import "server-only";
import { createHash } from "node:crypto";
import { asRecord, IntakeError, findMemberIntake, readIntakeAnswers, requireIntakeMember, intakeRevision, patchIntake, wixDate, type IntakeItem } from "@/lib/formation-cms";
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

/** Recover only missing fixed-fee snapshots. Never replace existing or variable pricing. */
export function missingQuoteProposal(item:IntakeItem){
 const d=item.data,answers=readIntakeAnswers(item);
 if(d.intakeStatus!=="SUBMITTED"||d.reviewConfirmed!==true||typeof d.submissionConfirmationId!=="string"||!d.submissionConfirmationId||d.formationStatus!=="NOT_FILED"||d.reviewStatus!=="PENDING_REVIEW")throw new IntakeError("Pricing recovery is not available for this application. Contact support.",409);
 if(answers.pricingSnapshot!=null||answers.demoCheckoutAttempt!=null||answers.checkoutAttempt!=null||d.filingConfirmation)throw new IntakeError("Existing pricing or filing history requires staff review.",409);
 const stateCode=String(d.formationState),entityType=String(d.legalBusinessType);
 const packageName=PACKAGE_NAMES.find(name=>name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")===d.packageIdSnapshot);
 const record=records.find(r=>r.stateCode===stateCode&&r.entityType===entityType);
 if(!packageName||!isFilingQuestionnaireReady(stateCode,entityType)||record?.status!=="verified"||record.requiredInputs?.length||!record.components.every(c=>"amount" in c && !("conditionInput" in c)&&!("resolution" in c)&&!("calculation" in c)&&!("units" in c)&&!("amountByCounty" in c)))throw new IntakeError("This application requires staff review of state-specific pricing.",409);
 const quote=quoteFormation(record,packageName,{});
 if(!quote.ready||quote.provisional)throw new IntakeError("Pricing cannot be verified.",409);
 for(const [key,expected] of [["packagePriceSnapshot",quote.packagePrice],["stateFilingFeeSnapshot",quote.governmentFee],["totalAmountSnapshot",quote.total]] as const){{
   const saved=d[key];
   // Older Wix CMS records can contain decimal strings. Accept only an exact
   // nonnegative monetary equivalent, not arbitrary coercion or rounding.
   const amount=typeof saved==="string"&&/^\d+(?:\.\d{1,2})?$/.test(saved)?Number(saved):saved;
   if(saved!=null&&(typeof amount!=="number"||!Number.isFinite(amount)||amount!==expected))throw new IntakeError("Older saved amounts require staff review.",409);
 }}
 const snapshot={version:1,stateCode,entityType,packageName,inputs:{},quote};
 const fingerprint=createHash("sha256").update(canonical({applicationId:item.id,memberId:d.memberId,revision:intakeRevision(item),snapshot})).digest("hex");
 return {applicationId:item.id,reference:d.submissionConfirmationId,stateCode,entityType,packageName,quote,fingerprint,snapshot,currency:"USD",paymentStatus:"NOT_COLLECTED",checkoutEnabled:false,recoveryRequired:true};
}
export async function getMissingQuote(){
 const item=await findMemberIntake(await requireIntakeMember());
 if(!item)throw new IntakeError("Application not found.",404);
 const {snapshot,...proposal}=missingQuoteProposal(item);
 return proposal;
}
export async function confirmMissingQuote(fingerprint:unknown){
 const member=await requireIntakeMember(),item=await findMemberIntake(member);
 if(!item)throw new IntakeError("Application not found.",404);
 const proposal=missingQuoteProposal(item);
 if(fingerprint!==proposal.fingerprint)throw new IntakeError("The proposed quote changed. Reload and review it again.",409);
 const answers=readIntakeAnswers(item);
 const now=new Date().toISOString();
 const updated=await patchIntake(item,{memberId:member,intakeStatus:"SUBMITTED",formationStatus:"NOT_FILED",reviewStatus:"PENDING_REVIEW"},{packagePriceSnapshot:proposal.quote.packagePrice,stateFilingFeeSnapshot:proposal.quote.governmentFee,totalAmountSnapshot:proposal.quote.total,pricingSnapshotAt:wixDate(now),intakeAnswers:JSON.stringify({...answers,pricingSnapshot:proposal.snapshot,pricingRecovery:{at:now,method:"member-confirmed-fixed-fee-recovery"}})});
 return reviewStoredQuote(updated);
}
