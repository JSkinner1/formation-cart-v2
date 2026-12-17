import {getFormationRequirements,supplementalFilingTasks} from "./formation-requirements";
import {automaticFeePlan,customerFeeFacts,validateQuoteInputs,type StateEntityFeeRecord,type QuoteInputs} from "./fee-matrix";
import {PACKAGE_NAMES} from "./pricing";
import feeData from "../data/formation-fees.json";
export const CHECKLIST_VERSION="2026-12-17-v1";
export type Task={id:string;phase:"review"|"filing"|"delivery"|"post-formation";label:string;sources:string[];mandatory:boolean;amount:number|null;deadlineRule?:{anchor:string;days?:number}};
export function formationChecklist(state:string,entity:string,plan:string,answers:Record<string,unknown>={},facts:QuoteInputs={}):Task[]{
 const r=getFormationRequirements(state,entity);if(!r)throw Error("Unknown formation route");
 const rows:Task[]=[];
 const add=(id:string,phase:Task["phase"],label:string,sources:string[]=[],mandatory=true,amount:number|null=null)=>rows.push({id,phase,label,sources:[...new Set(sources.filter(s=>s.startsWith("https://")))],mandatory,amount});
 add("intake","review","Verify submitted questionnaire, legal name, authorized persons and official filing instructions",r.officialSources);
 add("agent","review","Verify legal registered agent, physical address, eligibility and documented consent",r.officialSources);
 const fee=(feeData.records as unknown as StateEntityFeeRecord[]).find(x=>x.stateCode===state&&x.entityType===entity);
 const p=automaticFeePlan(fee,validateQuoteInputs(facts).length?{}:customerFeeFacts(fee,facts));
 add("quote","review","Reconcile the saved quote with official fees and verify required evidence; unresolved charges must not be treated as zero",r.feeResearch?.sources??[]);
 for(const t of supplementalFilingTasks(state,entity,answers))add("supplemental-"+t.id,"review",t.label,[t.sourceUrl]);
 for(const [i,t] of (r.additionalRequirements??[]).entries())add("requirement-"+i,"review",t,r.officialSources,false);
 for(const t of p?.tasks??[]){add("conditional-"+t.id,t.deadline||t.id==="pa-proof"?"post-formation":"review",t.label,[t.sourceUrl],false);if(t.deadline)rows[rows.length-1].deadlineRule=t.deadline;}
 for(const line of p?.lineItems??[])add("fee-"+line.id,"review",line.label+(line.amount===null?" — verify rate and evidence":""),[line.sourceUrl],true,line.amount);
 add("filing","filing","Verify filing authorization and record filing reference; no real filing in preview",r.officialSources);
 add("acceptance","filing","Verify government acceptance evidence and original state document",r.officialSources);
 add("portfolio","delivery","Verify complete original document inventory and release premium formation portfolio");
 add("resources","delivery","Confirm actual package deliverables and approved resource access; no entitlement from simulated checkout");
 const selected=PACKAGE_NAMES.find(n=>n===plan||n.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-$/,"")===plan);
 if(selected==="Pro"||selected==="Creator & Influencer")add("pro","delivery","Verify Pro compliance, operating and financial resources are fulfilled");
 if(selected==="Creator & Influencer")add("creator","delivery","Verify creator sponsorship, rights and monetization resources are fulfilled");
 add("deadlines","post-formation","Confirm actual post-formation deadlines from official sources; do not infer dates",r.officialSources);
 return rows;
}
export function checklistSnapshot(state:string,entity:string,plan:string,answers:Record<string,unknown>,facts:QuoteInputs,at:string){return {version:CHECKLIST_VERSION,createdAt:at,tasks:formationChecklist(state,entity,plan,answers,facts),entries:{},history:[]};}
export type TaskEntry={status:"PENDING"|"COMPLETE"|"BLOCKED"|"NOT_APPLICABLE";note:string;evidence:string;dueDate:string;assignee:string;staffId:string;at:string};
export function validateTaskEntry(task:Task,input:Record<string,unknown>,staffId:string,at:string):TaskEntry{
 const status=input.status;
 if(status!=="PENDING"&&status!=="COMPLETE"&&status!=="BLOCKED"&&status!=="NOT_APPLICABLE")throw Error("Invalid task status.");
 function text(v:unknown,max:number){if(typeof v!=="string"||v.length>max)throw Error("Invalid task details.");return v.trim();}
 const note=text(input.note,500),evidence=text(input.evidence,250),dueDate=text(input.dueDate,10),assignee=text(input.assignee,100);
 if(dueDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||!Number.isFinite(Date.parse(dueDate))||new Date(dueDate).toISOString().slice(0,10)!==dueDate))throw Error("Use a verified calendar date.");
 if(status==="COMPLETE"&&!evidence)throw Error("Evidence is required.");
 if((status==="NOT_APPLICABLE"||status==="BLOCKED")&&!note)throw Error("Explain the reason.");
 if(status==="NOT_APPLICABLE"&&task.mandatory)throw Error("Core tasks cannot be skipped.");
 return {status,note,evidence,dueDate,assignee,staffId,at};
}

/** Existing legacy cases retain their previously approved workflow until a checklist is initialized. */
export function initializedChecklistGate(value:unknown,ids:string[]):boolean{
 if(value===undefined||value===null)return true;
 if(typeof value!=="object"||Array.isArray(value))return false;
 const r=value as {version?:unknown;tasks?:unknown;entries?:unknown};
 if(r.version!==CHECKLIST_VERSION||!Array.isArray(r.tasks)||!r.entries||typeof r.entries!=="object"||Array.isArray(r.entries))return false;
 const entries=r.entries as Record<string,Partial<TaskEntry>>;
 return ids.every(id=>r.tasks instanceof Array&&r.tasks.some(t=>t&&t.id===id)&&entries[id]?.status==="COMPLETE"&&typeof entries[id]?.evidence==="string"&&!!entries[id].evidence?.trim());
}
