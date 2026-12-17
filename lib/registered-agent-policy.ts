import {STATES} from "./pricing";
export type AgentRecord={state:string;legalName:string;physicalAddress:string;authorizationReference:string;consentReference:string;verifiedAt:string;validUntil:string;renewalTerms:string};
export function eligibleAgent(state:string,record:AgentRecord|undefined,now=Date.now()){
 if(!STATES.some(([s])=>s===state)||!record||record.state!==state||![record.legalName,record.physicalAddress,record.authorizationReference,record.consentReference,record.renewalTerms].every(v=>typeof v==="string"&&v.trim())||/\bP\.?\s*O\.?\s*Box\b/i.test(record.physicalAddress))return false;
 const verified=Date.parse(record.verifiedAt),expires=Date.parse(record.validUntil);
 return Number.isFinite(verified)&&Number.isFinite(expires)&&verified<=now&&expires>now;
}
// No approved legal agent arrangement has been provided. Never invent one.
export const verifiedAgentRegister:AgentRecord[]=[];
export function registeredAgentAvailability(state:string){
 const available=eligibleAgent(state,verifiedAgentRegister.find(r=>r.state===state));
 return {state,available,interestOnly:!available,firstYearServiceFee:available?0:null,governmentFeesIncluded:false,automaticRenewal:false};
}
