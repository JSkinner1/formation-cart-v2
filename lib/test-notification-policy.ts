import {reminderDecision,type ReminderState,type ReminderKind} from "./reminder-policy";
export type TestEventKind="RECEIPT"|"WELCOME"|"REGISTRATION"|"APPLICATION"|"ADMIN_ORDER"|"ADMIN_SUBMITTED";
export type TestEvent={kind:TestEventKind;at:string;status:"SIMULATED";recipient:"CUSTOMER"|"ADMIN"};
export type TestHistory=Partial<Record<TestEventKind,TestEvent>>;
const kinds:TestEventKind[]=["RECEIPT","WELCOME","REGISTRATION","APPLICATION","ADMIN_ORDER","ADMIN_SUBMITTED"];
export function readTestHistory(value:unknown):TestHistory{
 if(typeof value!=="string")return {};
 const raw:unknown=JSON.parse(value);if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Invalid simulation notification history");
 const result:TestHistory={};
 for(const [k,v] of Object.entries(raw)){
  if(!kinds.includes(k as TestEventKind)||!v||typeof v!=="object")throw Error("Invalid simulation notification event");
  const e=v as TestEvent;
  if(e.kind!==k||e.status!=="SIMULATED"||e.recipient!==(k.startsWith("ADMIN_")?"ADMIN":"CUSTOMER")||typeof e.at!=="string"||!Number.isFinite(Date.parse(e.at)))throw Error("Invalid simulation notification event");
  result[e.kind]=e;
 }
 return result;
}
export function addTestEvent(history:TestHistory,kind:TestEventKind,at:string):TestHistory{
 if(history[kind])return history;
 if(!Number.isFinite(Date.parse(at)))throw Error("Invalid simulation event date");
 return {...history,[kind]:{kind,at,status:"SIMULATED",recipient:kind.startsWith("ADMIN_")?"ADMIN":"CUSTOMER"}};
}
export function simulateReminderHistory(history:TestHistory,state:ReminderState,now:number){
 if(state.payment!=="SIMULATED")throw Error("Only a simulated order may run the notification simulator");
 let next=history;
 for(const kind of ["REGISTRATION","APPLICATION"] as ReminderKind[]){
  const handled={...state.handled,...(next[kind]?{[kind]:"ACCEPTED_BY_WIX" as const}:{})};
  const decision=reminderDecision({...state,payment:"VERIFIED",handled},kind,now);
  if(decision.status==="DUE")next=addTestEvent(next,kind,new Date(now).toISOString());
 }
 return next;
}
export const testEventLabels:Record<TestEventKind,string>={RECEIPT:"Order receipt",WELCOME:"Welcome and account setup",REGISTRATION:"24-hour registration reminder",APPLICATION:"48-hour application reminder",ADMIN_ORDER:"Administrator order alert",ADMIN_SUBMITTED:"Administrator application alert"};
