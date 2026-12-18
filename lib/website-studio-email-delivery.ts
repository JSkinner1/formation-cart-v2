import type {WebsiteEmailEvent} from "./website-studio-email-policy";
export type WebsiteDeliveryState="NOT_DISPATCHED"|"SENDING"|"ACCEPTED_BY_WIX"|"REVIEW_REQUIRED";
type Reservation={acquired:true;token:string}|{acquired:false;state:WebsiteDeliveryState};
export type WebsiteMailPort={
 reserve(event:WebsiteEmailEvent):Promise<Reservation>;
 send(event:WebsiteEmailEvent,token:string):Promise<{accepted:boolean;transmissionId?:string}>;
 settle(event:WebsiteEmailEvent,token:string,state:"ACCEPTED_BY_WIX"|"REVIEW_REQUIRED",transmissionId?:string):Promise<boolean>;
};
// Reserve before the network call. An ambiguous reservation or send is never retried automatically.
export async function deliverWebsiteEvent(event:WebsiteEmailEvent,port:WebsiteMailPort):Promise<WebsiteDeliveryState>{
 let reservation:Reservation;try{reservation=await port.reserve(event);}catch{return "REVIEW_REQUIRED";}
 if(!reservation.acquired)return reservation.state;
 let state:"ACCEPTED_BY_WIX"|"REVIEW_REQUIRED"="REVIEW_REQUIRED",id:string|undefined;
 try{const r=await port.send(event,reservation.token);if(r.accepted&&typeof r.transmissionId==="string"&&r.transmissionId.length>0&&r.transmissionId.length<=200){state="ACCEPTED_BY_WIX";id=r.transmissionId;}}catch{/* No automatic retry, even after a timeout. */}
 try{return await port.settle(event,reservation.token,state,id)?state:"REVIEW_REQUIRED";}catch{return "REVIEW_REQUIRED";}
}
