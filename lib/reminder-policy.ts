// Pure reminder policy. A verified order adapter must supply CURRENT evidence;
// no browser session, intake record, or simulated checkout proves payment.
export type ReminderKind = "REGISTRATION" | "APPLICATION";
export type ReminderOutcome = "WAITING" | "DUE" | "COMPLETE" | "INELIGIBLE" | "ALREADY_HANDLED";
export type ReminderState = {
 payment: "VERIFIED" | "SIMULATED" | "UNVERIFIED" | "REFUNDED" | "DISPUTED";
 paidAt: string | null;
 registration: "INCOMPLETE" | "COMPLETE" | "UNKNOWN";
 registeredAt: string | null;
 application: "NOT_STARTED" | "DRAFT" | "SUBMITTED" | "UNKNOWN";
 handled: Partial<Record<ReminderKind, "SENDING" | "ACCEPTED_BY_WIX" | "REVIEW_REQUIRED">>;
};
const hour=60*60*1000;
export const reminderHours={REGISTRATION:24,APPLICATION:48} as const;
export function reminderDecision(state:ReminderState,kind:ReminderKind,now:number):{status:ReminderOutcome;dueAt:string|null}{
 const none=(status:ReminderOutcome)=>({status,dueAt:null});
 if(state.payment!=="VERIFIED"||!Number.isFinite(now)||state.application==="SUBMITTED")return none(state.application==="SUBMITTED"?"COMPLETE":"INELIGIBLE");
 if(kind==="REGISTRATION"&&state.registration==="COMPLETE")return none("COMPLETE");
 if(kind==="REGISTRATION"&&state.registration!=="INCOMPLETE")return none("INELIGIBLE");
 if(kind==="APPLICATION"&&(state.registration!=="COMPLETE"||!["DRAFT","NOT_STARTED"].includes(state.application)))return none("INELIGIBLE");
 const paid=Date.parse(state.paidAt??"");
 const registered=Date.parse(state.registeredAt??"");
 if(!Number.isFinite(paid)||paid>now)return none("INELIGIBLE");
 if(kind==="APPLICATION"&&(!Number.isFinite(registered)||registered<paid||registered>now))return none("INELIGIBLE");
 if(state.handled[kind])return none("ALREADY_HANDLED");
 const due=(kind==="REGISTRATION"?paid:registered)+reminderHours[kind]*hour;
 return {status:now>=due?"DUE":"WAITING",dueAt:new Date(due).toISOString()};
}
