// Display-only workflow status. Neither a color nor a stage proves payment.
export const workflowStages={
 ACCOUNT_SETUP:{label:"Awaiting account setup",tone:"blue",group:"Customer onboarding"},
 APPLICATION_PROGRESS:{label:"Application in progress",tone:"orange",group:"Customer onboarding"},
 READY_REVIEW:{label:"Ready for review",tone:"emerald",group:"Administrator processing"},
 FORMATION_PROCESSING:{label:"Formation processing",tone:"violet",group:"Administrator processing"},
 ACTION_REQUIRED:{label:"Action required",tone:"red",group:"Follow-up"},
 FORMATION_COMPLETE:{label:"Formation complete",tone:"emerald",group:"Completed"},
 CHECK_REQUIRED:{label:"Status requires review",tone:"slate",group:"Follow-up"}
} as const;
export type WorkflowStage=keyof typeof workflowStages;
export function filingStage(review:unknown,formation:unknown):WorkflowStage{
 if(!["PENDING_REVIEW","NEEDS_INFORMATION","APPROVED"].includes(String(review))||!["NOT_FILED","FILED","ACCEPTED","REJECTED"].includes(String(formation)))return "CHECK_REQUIRED";
 if(review==="NEEDS_INFORMATION"||formation==="REJECTED")return "ACTION_REQUIRED";
 if(formation==="ACCEPTED")return "FORMATION_COMPLETE";
 if(formation==="FILED"||review==="APPROVED")return "FORMATION_PROCESSING";
 return "READY_REVIEW";
}
export function orderStage(order:{registrationStatus:unknown;applicationStatus:unknown;linkVerified:boolean;reviewStatus?:unknown;formationStatus?:unknown}):WorkflowStage{
 if(order.registrationStatus==="AWAITING_REGISTRATION"&&order.applicationStatus==="NOT_STARTED"&&!order.linkVerified)return "ACCOUNT_SETUP";
 if(order.registrationStatus==="LINKING")return "ACCOUNT_SETUP";
 if(order.registrationStatus!=="REGISTERED"||!order.linkVerified)return "CHECK_REQUIRED";
 if(order.applicationStatus==="DRAFT"||order.applicationStatus==="NOT_STARTED")return "APPLICATION_PROGRESS";
 if(order.applicationStatus==="SUBMITTED")return filingStage(order.reviewStatus,order.formationStatus);
 return "CHECK_REQUIRED";
}
