import {STATES} from "./pricing";
export type AgentPlan={state:string;status:"NOT_OFFERED"|"PENDING_VERIFICATION";providerCandidate:string;consentReference:string;authorizationReference:string;renewalReviewDate:string;notes:string;staffId:string;at:string;appointed:false;firstYearServiceFee:null;autoRenewal:false};
export function validateAgentPlan(b:Record<string,unknown>,staffId:string,state:string,at:string):AgentPlan{
 if(!STATES.some(([s])=>s===state)||!["NOT_OFFERED","PENDING_VERIFICATION"].includes(String(b.status)))throw Error("Only unverified service planning is available.");
 function field(v:unknown,max:number){if(typeof v!=="string"||v.length>max)throw Error("Invalid plan field.");return v.trim();}
 const providerCandidate=field(b.providerCandidate,150),consentReference=field(b.consentReference,150),authorizationReference=field(b.authorizationReference,150),renewalReviewDate=field(b.renewalReviewDate,10),notes=field(b.notes,500);
 if(renewalReviewDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(renewalReviewDate)||!Number.isFinite(Date.parse(renewalReviewDate))||new Date(renewalReviewDate).toISOString().slice(0,10)!==renewalReviewDate))throw Error("Enter a valid review date.");
 return {state,status:b.status as AgentPlan["status"],providerCandidate,consentReference,authorizationReference,renewalReviewDate,notes,staffId,at,appointed:false,firstYearServiceFee:null,autoRenewal:false};
}
