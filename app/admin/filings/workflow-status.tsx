import {workflowStages,type WorkflowStage} from "@/lib/admin-workflow";
export default function WorkflowStatus({stage}:{stage:WorkflowStage}){
 const status=workflowStages[stage]??workflowStages.CHECK_REQUIRED;
 return <span className={"ff-workflow-status ff-tone-"+status.tone}><i aria-hidden="true"/>{status.label}</span>;
}
