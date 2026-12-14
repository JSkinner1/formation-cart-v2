import "server-only";
import {randomUUID} from "node:crypto";
import {dispatchCommittedLifecycleEmail} from "./formation-orders";
import {checkoutPreviewEnabled} from "./checkout-handoff";
import {asRecord,IntakeError,intakeRevision,patchIntake,readIntakeAnswers,type IntakeItem} from "./formation-cms";
import {followUpCategories,followUpResponses,type FollowUpCategory,type FollowUpResponse,type FollowUpView,type FollowUpSnapshot} from "./follow-up-schema";

type Stored=FollowUpView&{createdBy:string;resolvedBy?:string};
const validDate=(v:unknown)=>typeof v==="string"&&Number.isFinite(Date.parse(v));
function parse(value:unknown):Stored|null{
 if(value===undefined||value===null)return null;
 const r=asRecord(value);
 if(!r||typeof r.id!=="string"||!/^[a-f0-9-]{36}$/.test(r.id)||typeof r.category!=="string"||!Object.hasOwn(followUpCategories,r.category)||typeof r.instructions!=="string"||r.instructions.length>500||typeof r.createdBy!=="string"||!validDate(r.createdAt)||!["OPEN","RESPONDED","RESOLVED"].includes(String(r.status)))throw new IntakeError("Follow-up record requires staff reconciliation.",409);
 if(r.response!==undefined&&(typeof r.response!=="string"||!Object.hasOwn(followUpResponses,r.response)||!validDate(r.respondedAt)))throw new IntakeError("Follow-up response requires reconciliation.",409);
 if(r.status==="RESPONDED"&&!r.response||r.status==="OPEN"&&r.response||r.status==="RESOLVED"&&(!validDate(r.resolvedAt)||typeof r.resolvedBy!=="string"))throw new IntakeError("Follow-up state requires reconciliation.",409);
 return r as Stored;
}
function view(r:Stored|null):FollowUpView|null{
 if(!r)return null;
 return {id:r.id,category:r.category,instructions:r.instructions,status:r.status,createdAt:r.createdAt,...(r.response?{response:r.response,respondedAt:r.respondedAt}:{}),...(r.resolvedAt?{resolvedAt:r.resolvedAt}:{})};
}
export function requireFollowUpPreview(){if(!checkoutPreviewEnabled())throw new IntakeError("Follow-up preview is unavailable.",404);}
export function followUpSnapshot(item:IntakeItem):FollowUpSnapshot{
 const data=item.data;
 return {revision:intakeRevision(item),reviewStatus:String(data.reviewStatus??"PENDING_REVIEW"),formationStatus:String(data.formationStatus??"NOT_FILED"),followUp:view(parse(readIntakeAnswers(item).customerFollowUp))};
}
export function hasUnresolvedFollowUp(item:IntakeItem){const r=parse(readIntakeAnswers(item).customerFollowUp);return Boolean(r&&r.status!=="RESOLVED");}
function requireCurrent(item:IntakeItem,body:Record<string,unknown>){
 if(item.data.intakeStatus!=="SUBMITTED")throw new IntakeError("Follow-up requires a submitted application.",409);
 if(body.revision!==intakeRevision(item))throw new IntakeError("The application changed. Refresh the request before continuing.",409);
 if(item.data.formationStatus==="ACCEPTED")throw new IntakeError("Accepted formations are not editable through the formation follow-up workflow.",409);
}
function validInstructions(v:unknown){
 if(v===undefined)return "";
 if(typeof v!=="string"||v.trim().length>500||/[<>]|https?:\/\/|\b\d{3}[- ]?\d{2}[- ]?\d{4}\b|\b(?:\d[ -]?){13,19}\b|\b[^\s@]+@[^\s@]+\.[^\s@]+\b/i.test(v))throw new IntakeError("Use a short, non-sensitive instruction. Do not include personal identifiers, links or document contents.",422);
 return v.trim();
}
export async function staffFollowUp(item:IntakeItem,staffId:string,body:Record<string,unknown>){
 requireFollowUpPreview();requireCurrent(item,body);
 const answers=readIntakeAnswers(item),current=parse(answers.customerFollowUp),history=answers.customerFollowUpHistory??[];
 if(!Array.isArray(history)||history.length>=30)throw new IntakeError("Follow-up history requires reconciliation.",409);
 let next:Stored;let nextReview=item.data.reviewStatus;
 if(body.action==="open"){
  if(Object.keys(body).some(k=>!["action","applicationId","revision","category","instructions"].includes(k)))throw new IntakeError("Unexpected follow-up fields.",400);
  if(current&&current.status!=="RESOLVED")throw new IntakeError("Resolve the current request before creating another.",409);
  if(typeof body.category!=="string"||!Object.hasOwn(followUpCategories,body.category))throw new IntakeError("Choose a follow-up category.",422);
  next={id:randomUUID(),category:body.category as FollowUpCategory,instructions:validInstructions(body.instructions),status:"OPEN",createdAt:new Date().toISOString(),createdBy:staffId};
  nextReview="NEEDS_INFORMATION";
 }else if(body.action==="resolve"){
  if(Object.keys(body).some(k=>!["action","applicationId","revision","requestId","confirmed"].includes(k)))throw new IntakeError("Unexpected follow-up fields.",400);
  if(!current||current.id!==body.requestId||current.status==="RESOLVED")throw new IntakeError("Active follow-up no longer matches.",409);
  if(body.confirmed!==true)throw new IntakeError("Confirm that staff obtained and reviewed the actual required information.",422);
  next={...current,status:"RESOLVED",resolvedAt:new Date().toISOString(),resolvedBy:staffId};
  if(nextReview==="NEEDS_INFORMATION")nextReview="PENDING_REVIEW";
 }else throw new IntakeError("Invalid staff follow-up action.",400);
 const saved=await patchIntake(item,{intakeStatus:"SUBMITTED"},{reviewStatus:nextReview,updatedBy:staffId,intakeAnswers:JSON.stringify({...answers,customerFollowUp:next,customerFollowUpHistory:body.action==="open"&&current?[...history,current]:history})});
 if(body.action==="open"){try{await dispatchCommittedLifecycleEmail(saved,"ACTION_REQUIRED",next.id);}catch{/* Follow-up is already saved; no automatic retry of an ambiguous dispatch. */}}
 return followUpSnapshot(saved);
}
export async function customerFollowUp(item:IntakeItem,memberId:string,body:Record<string,unknown>){
 requireFollowUpPreview();requireCurrent(item,body);
 if(Object.keys(body).some(k=>!["action","revision","requestId","response"].includes(k))||body.action!=="respond")throw new IntakeError("Invalid follow-up response.",400);
 const answers=readIntakeAnswers(item),current=parse(answers.customerFollowUp);
 if(!current||current.id!==body.requestId||current.status!=="OPEN"||item.data.reviewStatus!=="NEEDS_INFORMATION")throw new IntakeError("This request is no longer open. Refresh to see its current status.",409);
 if(typeof body.response!=="string"||!Object.hasOwn(followUpResponses,body.response))throw new IntakeError("Choose one of the available response options.",422);
 const next:Stored={...current,status:"RESPONDED",response:body.response as FollowUpResponse,respondedAt:new Date().toISOString()};
 const saved=await patchIntake(item,{memberId,intakeStatus:"SUBMITTED"},{updatedBy:"form-flow-server",intakeAnswers:JSON.stringify({...answers,customerFollowUp:next})});
 return followUpSnapshot(saved);
}
