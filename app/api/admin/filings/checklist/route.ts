import {asRecord,IntakeError,intakeError,intakeJson,intakeRevision,patchIntake,queryIntakeItems,readIntakeAnswers,requireIntakeMember,verifyIntakeOrigin} from "@/lib/formation-cms";
import {staffAccess} from "@/lib/staff-access";
import {testAccountDesignation} from "@/lib/formation-orders";
import {formationChecklist,CHECKLIST_VERSION,validateTaskEntry} from "@/lib/formation-checklist";
import {readJsonBody} from "@/lib/api-request";
import type {QuoteInputs} from "@/lib/fee-matrix";
export const runtime="nodejs";
async function authorized(id:unknown){
 const staff=await requireIntakeMember();
 if(staffAccess(staff).role!=="administrator")throw new IntakeError("Staff access required.",403);
 if(process.env.VERCEL_ENV!=="preview"||process.env.WIX_SITE_ID!=="07296dba-b0ce-4e8f-a78a-328c809ca5c4"||process.env.NEXT_PUBLIC_PHASE7_ISOLATED!=="true")throw new IntakeError("Isolated checklist preview unavailable.",404);
 if(typeof id!=="string"||!id||id.length>256)throw new IntakeError("Application not found.",404);
 const rows=await queryIntakeItems({_id:id,intakeStatus:"SUBMITTED"},2),item=rows[0];
 if(rows.length!==1||item.id!==id||item.data.intakeStatus!=="SUBMITTED"||await testAccountDesignation(item)!=="TEST_CUSTOMER")throw new IntakeError("Verified test application required.",404);
 const answers=readIntakeAnswers(item),stored=asRecord(answers.staffFormationChecklist);
 const facts=(asRecord(asRecord(answers.feeSelection)?.facts)??asRecord(asRecord(answers.pricingSnapshot)?.inputs)??{}) as QuoteInputs;
 const generated=formationChecklist(String(item.data.formationState),String(item.data.legalBusinessType),String(item.data.packageIdSnapshot),asRecord(answers.filingAnswers)??{},facts);
 const tasks=stored?.version===CHECKLIST_VERSION&&Array.isArray(stored.tasks)?stored.tasks as typeof generated:generated;
 const entries=stored?.version===CHECKLIST_VERSION?asRecord(stored.entries)??{}:{};
 return {staff,item,answers,stored,tasks,entries};
}
export async function GET(request:Request){try{const a=await authorized(new URL(request.url).searchParams.get("applicationId"));return intakeJson({version:CHECKLIST_VERSION,revision:intakeRevision(a.item),tasks:a.tasks,entries:a.entries,history:a.stored?.history??[],agentInterest:asRecord(a.answers.registeredAgentInterest)??null,agentPlan:asRecord(a.answers.staffRegisteredAgentPlan)??null});}catch(e){return intakeError(e);}}
export async function PATCH(request:Request){try{
 verifyIntakeOrigin(request);const p=await readJsonBody(request),b=p.ok?asRecord(p.value):null;if(!b)throw new IntakeError("Invalid checklist update.",400);
 const a=await authorized(b.applicationId);if(b.revision!==intakeRevision(a.item))throw new IntakeError("Application changed. Reload before saving.",409);
 if(b.action==="agentPlan"){
 const {validateAgentPlan}=await import("@/lib/registered-agent-plan");
 let plan;try{plan=validateAgentPlan(b,a.staff,String(a.item.data.formationState),new Date().toISOString());}catch(e){throw new IntakeError(e instanceof Error?e.message:"Invalid plan.",422);}
 const prior=asRecord(a.answers.staffRegisteredAgentPlan),history=Array.isArray(prior?.history)?prior.history:[];if(history.length>=100)throw new IntakeError("Agent plan history requires reconciliation.",409);
 const agentPlan={...plan,history:[...history,plan]};
 const saved=await patchIntake(a.item,{intakeStatus:"SUBMITTED",memberId:a.item.data.memberId},{intakeAnswers:JSON.stringify({...a.answers,staffRegisteredAgentPlan:agentPlan}),updatedBy:a.staff});
 return intakeJson({version:CHECKLIST_VERSION,revision:intakeRevision(saved),tasks:a.tasks,entries:a.entries,history:a.stored?.history??[],agentInterest:asRecord(a.answers.registeredAgentInterest)??null,agentPlan});
 }
 const task=a.tasks.find(t=>t.id===b.taskId);if(!task)throw new IntakeError("Task not found.",404);
 let entry;try{entry=validateTaskEntry(task,b,a.staff,new Date().toISOString());}catch(e){throw new IntakeError(e instanceof Error?e.message:"Invalid task.",422);}
 if(entry.status==="COMPLETE"&&task.id==="acceptance"&&a.item.data.formationStatus!=="ACCEPTED")throw new IntakeError("Acceptance is not recorded.",409);
 if(entry.status==="COMPLETE"&&task.id==="filing"&&!["FILED","ACCEPTED"].includes(String(a.item.data.formationStatus)))throw new IntakeError("Filing is not recorded.",409);
 if(entry.status==="COMPLETE"&&task.id==="portfolio"){const {releasedPortfolio}=await import("@/lib/client-documents");if(!await releasedPortfolio(a.item))throw new IntakeError("Verified portfolio release required.",409);}
 const history=Array.isArray(a.stored?.history)?a.stored.history:[];if(history.length>=250)throw new IntakeError("Checklist history needs reconciliation.",409);
 const entries={...a.entries,[task.id]:entry};
 const stored={version:CHECKLIST_VERSION,tasks:a.tasks,entries,history:[...history,{taskId:task.id,...entry}]};
 const saved=await patchIntake(a.item,{intakeStatus:"SUBMITTED",memberId:a.item.data.memberId},{intakeAnswers:JSON.stringify({...a.answers,staffFormationChecklist:stored}),updatedBy:a.staff});
 return intakeJson({version:CHECKLIST_VERSION,revision:intakeRevision(saved),tasks:a.tasks,entries,history:stored.history,agentInterest:asRecord(a.answers.registeredAgentInterest)??null,agentPlan:asRecord(a.answers.staffRegisteredAgentPlan)??null});
 }catch(e){return intakeError(e);}}
