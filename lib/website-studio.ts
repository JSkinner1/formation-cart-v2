import "server-only";
import {randomUUID,randomBytes,createHash,timingSafeEqual} from "node:crypto";
import {asRecord,IntakeError,requireIntakeMember,findMemberIntake} from "./formation-cms";
import {staffAccess} from "./staff-access";
import {testAccountDesignation,dispatchWebsiteProjectMail} from "./formation-orders";
import {phase7StudioMail} from "./website-studio-email-policy";
import {after} from "next/server";
import {websiteStages,parseWebsiteBrief,newWebsiteProject,transitionWebsiteProject,type WebsiteStage,type Project} from "./website-studio-policy";
const collection="websiteProjectRegister",site="07296dba-b0ce-4e8f-a78a-328c809ca5c4";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
type Row={id:string;data:{mode:"TEST";title:string;status:WebsiteStage;accessHash:string;revisionToken:string;payload:string;ownerMemberId?:string;formationApplicationId?:string}};
export function studioEnabled(){return process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="obsidian-phase7-integration"&&process.env.NEXT_PUBLIC_PHASE7_ISOLATED==="true"&&process.env.WIX_SITE_ID===site&&process.env.WIX_CMS_LOCKED==="true"&&process.env.FORM_FLOW_WEBSITE_STUDIO_ENABLED==="true"&&process.env.FORM_FLOW_LIVE_CHECKOUT_ENABLED==="false"&&process.env.FORM_FLOW_PAID_ACTIVATION_ENABLED==="false"&&!!process.env.WIX_CMS_API_KEY;}
function requireEnabled(){if(!studioEnabled())throw new IntakeError("Website studio test storage is not enabled.",503);}
async function call(path:string,method:"POST"|"PATCH",body:Record<string,unknown>){requireEnabled();const r=await fetch("https://www.wixapis.com/wix-data/v2/items"+path,{method,headers:{Authorization:process.env.WIX_CMS_API_KEY!,"wix-site-id":site,"Content-Type":"application/json"},body:JSON.stringify({dataCollectionId:collection,...body}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});const data=await r.json().catch(()=>null);if(!r.ok)throw new IntakeError("Project storage was not confirmed.",[409,412,428].includes(r.status)?409:502);return data;}
function valid(v:unknown):v is Row{const r=asRecord(v),d=asRecord(r?.data);return !!r&&typeof r.id==="string"&&uuid.test(r.id)&&!!d&&d.mode==="TEST"&&d.title==="WEB-TEST-"+r.id&&websiteStages.includes(d.status as WebsiteStage)&&typeof d.revisionToken==="string"&&uuid.test(d.revisionToken)&&typeof d.accessHash==="string"&&/^[a-f0-9]{64}$/.test(d.accessHash)&&typeof d.payload==="string";}
function payload(r:Row):Project{try{const p=JSON.parse(r.data.payload);if(!asRecord(p)||!asRecord(p.brief)||!Array.isArray(p.history)||typeof p.proposalVersion!=="number"||typeof p.handoff!=="string")throw Error();return p as Project;}catch{throw new IntakeError("Project record requires reconciliation.",409);}}
function view(r:Row){return {id:r.id,reference:r.data.title,status:r.data.status,revision:r.data.revisionToken,project:payload(r),test:true,realPayment:false,publicationEnabled:false,linkedToFormation:!!r.data.formationApplicationId};}
async function query(filter:Record<string,unknown>,limit:number,offset=0){const data=await call("/query","POST",{query:{filter:{...filter,mode:"TEST"},sort:[{fieldName:"_id",order:"ASC"}],paging:{limit,offset}},consistentRead:true});if(!Array.isArray(data?.dataItems)||!data.dataItems.every(valid))throw new IntakeError("Project records could not be verified.",502);return data.dataItems as Row[];}
async function get(id:unknown){if(typeof id!=="string"||!uuid.test(id))throw new IntakeError("Project not found.",404);const rows=await query({_id:id},2);if(rows.length!==1||rows[0].id!==id)throw new IntakeError("Project not found.",404);return rows[0];}
// Email triggers read the committed history again; a later successful transition must not
// erase an earlier notification. Explicit reconciliation is revision-checked and per event.
async function notifyCommitted(id:string,index:number,expected?:Project["history"][number],requiredRevision?:string){
 const config=phase7StudioMail(process.env);
 if(!config||config.project!==id)return {status:"DISABLED_OR_NOT_SELECTED",events:[]};
 try{const current=await get(id);if(requiredRevision&&current.data.revisionToken!==requiredRevision)return {status:"PROJECT_CHANGED",events:[]};const v=view(current),event=v.project.history[index];
  if(!event||(expected&&(event.stage!==expected.stage||event.at!==expected.at||event.actor!==expected.actor)))return {status:"NO_COMMITTED_EVENT",events:[]};
  return await dispatchWebsiteProjectMail({...v,ownerMemberId:current.data.ownerMemberId??""},index);
 }catch{return {status:"REVIEW_REQUIRED",events:[]};}
}
function scheduleNotice(r:Row){
 const config=phase7StudioMail(process.env);
 if(config&&config.project===r.id&&config.owner===r.data.ownerMemberId){
  try{const history=payload(r).history,index=history.length-1,event=history[index];if(event)after(async()=>{await notifyCommitted(r.id,index,event);});}catch{/* Saved project remains authoritative; staff can reconcile the committed event. */}
 }
}
function authorize(r:Row,token:unknown){if(typeof token!=="string"||!/^[a-f0-9]{64}$/.test(token)||!timingSafeEqual(Buffer.from(hash(token),"hex"),Buffer.from(r.data.accessHash,"hex")))throw new IntakeError("Project not found.",404);}
async function staff(){requireEnabled();const member=await requireIntakeMember();if(staffAccess(member).role!=="administrator")throw new IntakeError("Staff access required.",403);}
export async function createWebsiteProject(body:Record<string,unknown>){
 requireEnabled();
 // Test-only creation is restricted to designated signed-in test customers or staff.
 // Staff can create an independent project for a standalone prospect without opening registration.
 const member=await requireIntakeMember(),role=staffAccess(member).role,application=role==="administrator"?null:await findMemberIntake(member);
 if(role!=="administrator"&&await testAccountDesignation(application)!=="TEST_CUSTOMER")throw new IntakeError("Use a designated test account or staff-assisted inquiry.",403);
 let brief;try{brief=parseWebsiteBrief(body);}catch(e){throw new IntakeError(e instanceof Error?e.message:"Invalid project brief.",422);}
 const id=randomUUID(),token=randomBytes(32).toString("hex");
 const values={title:"WEB-TEST-"+id,mode:"TEST",status:"REQUESTED",accessHash:hash(token),revisionToken:randomUUID(),ownerMemberId:role==="administrator"?"":member,formationApplicationId:brief.formationAddOn&&application?application.id:"",payload:JSON.stringify(newWebsiteProject(brief,new Date().toISOString()))};
 const d=await call("","POST",{dataItem:{id,data:values}});if(!valid(d?.dataItem)||d.dataItem.id!==id||!Object.entries(values).every(([k,v])=>d.dataItem.data[k]===v))throw new IntakeError("Project creation was not confirmed.",502);
 scheduleNotice(d.dataItem);
 return {view:view(d.dataItem),accessToken:token};
}
async function customerMember(){const member=await requireIntakeMember();if(staffAccess(member).role==="administrator"||await testAccountDesignation(await findMemberIntake(member))!=="TEST_CUSTOMER")throw new IntakeError("Use a designated test customer account.",403);return member;}
export async function myWebsiteProjects(){requireEnabled();const member=await customerMember(),rows=await query({ownerMemberId:member},26);if(rows.some(r=>r.data.ownerMemberId!==member))throw new IntakeError("Project ownership could not be verified.",403);return {projects:rows.slice(0,25).map(view),more:rows.length>25};}
export async function customerWebsiteProject(body:Record<string,unknown>){const r=await get(body.id);if(typeof body.accessToken==="string"&&body.accessToken){authorize(r,body.accessToken);}else{const member=await customerMember();if(r.data.ownerMemberId!==member)throw new IntakeError("Project not found.",404);}if(body.action==="read")return view(r);return change(r,"customer",body);}
export async function staffWebsiteProjects(offset:number){await staff();if(!Number.isSafeInteger(offset)||offset<0||offset>10000)throw new IntakeError("Invalid offset.",400);const rows=await query({},26,offset);return {projects:rows.slice(0,25).map(view),next:rows.length>25?offset+25:null};}
export async function staffWebsiteProject(body:Record<string,unknown>){await staff();const r=await get(body.id);
 if(body.action==="reconcileTestEmail"){
  if(body.revision!==r.data.revisionToken)throw new IntakeError("Project changed. Refresh before updating.",409);
  if(typeof body.eventIndex!=="number"||!Number.isSafeInteger(body.eventIndex)||body.eventIndex<0)throw new IntakeError("Invalid event index.",400);
  return notifyCommitted(r.id,body.eventIndex,undefined,r.data.revisionToken);
 }
 return body.action==="read"?view(r):change(r,"staff",body);}
async function change(r:Row,actor:"staff"|"customer",body:Record<string,unknown>){if(body.revision!==r.data.revisionToken)throw new IntakeError("Project changed. Refresh before updating.",409);let result;try{result=transitionWebsiteProject(r.data.status,payload(r),actor,body,new Date().toISOString());}catch(e){throw new IntakeError(e instanceof Error?e.message:"Invalid project update.",422);}
 const values={status:result.status,payload:JSON.stringify(result.project),revisionToken:randomUUID()};const d=await call("/"+r.id,"PATCH",{patch:{dataItemId:r.id,fieldModifications:Object.entries(values).map(([fieldPath,value])=>({fieldPath,action:"SET_FIELD",setFieldOptions:{value}}))},condition:{filter:{mode:"TEST",revisionToken:r.data.revisionToken,status:r.data.status}}});if(!valid(d?.dataItem)||d.dataItem.id!==r.id||!Object.entries(values).every(([k,v])=>d.dataItem.data[k]===v))throw new IntakeError("Project update was not confirmed.",409);scheduleNotice(d.dataItem);return view(d.dataItem);}
