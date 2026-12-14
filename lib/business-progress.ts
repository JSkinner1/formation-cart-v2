import {filingStage} from "./admin-workflow";
export type ProgressInput={accountReady:boolean;checkoutStatus:"SIMULATED"|"NOT_COLLECTED"|"VERIFIED";applicationStatus?:string;reviewStatus?:string|null;formationStatus?:string|null;portfolioReady?:boolean};
export type MilestoneState="complete"|"current"|"pending"|"attention";
export function businessProgress(input:ProgressInput){
 const test=input.checkoutStatus==="SIMULATED",paid=input.checkoutStatus==="VERIFIED";
 const submitted=input.accountReady&&input.applicationStatus==="SUBMITTED";
 const stage=submitted?filingStage(input.reviewStatus??"PENDING_REVIEW",input.formationStatus??"NOT_FILED"):input.accountReady&&input.applicationStatus==="DRAFT"?"APPLICATION_PROGRESS":!input.accountReady&&(test||paid)?"ACCOUNT_SETUP":"CHECK_REQUIRED";
 const ready=stage==="READY_REVIEW",processing=stage==="FORMATION_PROCESSING",complete=stage==="FORMATION_COMPLETE",attention=stage==="ACTION_REQUIRED";
 const deliveryPending=complete&&input.portfolioReady===false;
 const reviewed=submitted&&input.reviewStatus==="APPROVED";
 const filed=submitted&&["FILED","ACCEPTED","REJECTED"].includes(input.formationStatus??"");
 const state=(done:boolean,current:boolean,alert=false):MilestoneState=>alert?"attention":done?"complete":current?"current":"pending";
 const milestones=[
 {label:test?"Test checkout":paid?"Payment received":"Payment",state:state(test||paid,false),detail:test?"Simulated — no charge":paid?"Verified payment":"Not collected"},
 {label:"Account setup",state:state(input.accountReady,stage==="ACCOUNT_SETUP"),detail:input.accountReady?"Account linked":"Create your account"},
 {label:"Application",state:state(submitted,stage==="APPLICATION_PROGRESS"),detail:submitted?"Information submitted":"Complete your business information"},
 {label:"Application review",state:state((reviewed||filed)&&input.reviewStatus!=="NEEDS_INFORMATION",ready,attention&&input.reviewStatus==="NEEDS_INFORMATION"),detail:ready?"Our team will review your information":reviewed?"Review approved":"Review"},
 {label:"Formation processing",state:state(filed&&input.formationStatus!=="REJECTED",processing&&!filed,attention&&input.formationStatus==="REJECTED"),detail:filed&&input.formationStatus!=="REJECTED"?"Filing submitted":"Prepare and submit the filing"},
 {label:input.portfolioReady===undefined?"Business formed":"Business portfolio",state:state(complete&&!deliveryPending,deliveryPending||processing&&filed),detail:deliveryPending?"Acceptance recorded — preparing verified document delivery":complete?input.portfolioReady?"Government acceptance recorded; portfolio released":"Government filing accepted":"Await government acceptance"}
 ];
 const status=stage==="ACCOUNT_SETUP"?"Awaiting account setup":stage==="APPLICATION_PROGRESS"?"Application in progress":ready?"Ready for review":processing?"Formation processing":complete?deliveryPending?"Accepted — preparing your portfolio":"Formation complete":attention?"Action required":"Status requires review";
 const tone:"blue"|"orange"|"green"|"red"|"neutral"=stage==="ACCOUNT_SETUP"?"blue":stage==="APPLICATION_PROGRESS"||processing||deliveryPending?"orange":ready||complete?"green":attention?"red":"neutral";
 return {stage,status,tone,milestones,completed:milestones.filter(m=>m.state==="complete").length,test};
}
