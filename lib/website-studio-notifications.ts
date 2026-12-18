import {createHash} from "node:crypto";
import type {WebsiteStage,Project} from "./website-studio-policy";
const websiteProjectIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type WebsiteProjectDestination=`/website-studio?project=${string}`;
export type WebsiteNotice={id:string;title:string;message:string;destination:WebsiteProjectDestination;date:string;read:boolean};
type ProjectView={id:string;reference:string;test:boolean;status:WebsiteStage;project:Pick<Project,"history">};
const lifecycle:Record<WebsiteStage,{actor:"staff"|"customer";title:string;message:string}>={
 REQUESTED:{actor:"customer",title:"Website brief received",message:"Your test website brief was received for studio review. This is not an approved scope or payment."},
 PROPOSED:{actor:"staff",title:"Website scope proposal ready",message:"The studio prepared a proposed scope. Open your project to review the current version."},
 SCOPE_APPROVED:{actor:"customer",title:"Website scope approved",message:"Your scope approval was recorded. The studio can prepare the simulated build."},
 BUILDING:{actor:"staff",title:"Website development started",message:"The studio recorded the start of simulated development."},
 REVIEW:{actor:"staff",title:"Website preview ready",message:"A test preview was made available. Open your project to check the current preview and review status."},
 REVISION_REQUESTED:{actor:"customer",title:"Website revision request received",message:"Your requested revision was received for studio review."},
 ACCEPTED:{actor:"customer",title:"Website preview accepted",message:"Your preview acceptance was recorded. The studio can prepare the test handoff."},
 HANDOFF_READY:{actor:"staff",title:"Website handoff ready",message:"The test handoff inventory is available in your secure project. No ownership transfer or publication occurred."},
 COMPLETE:{actor:"customer",title:"Website project simulation complete",message:"Your test project handoff was acknowledged. No real payment or website publication occurred."}
};
// Input must be an already-authorized, server-read project view. Never use client-supplied history.
export function websiteProjectNotices(projects:ProjectView[],readIds:Iterable<string>=[]):WebsiteNotice[]{
 const read=new Set(readIds),out:WebsiteNotice[]=[];
 for(const v of projects){
  if(!v||v.test!==true||!websiteProjectIdPattern.test(v.id)||v.reference!=="WEB-TEST-"+v.id||!Array.isArray(v.project?.history))continue;
  const history=v.project.history;
  for(let i=0;i<history.length;i++){
   const h=history[i];
   if(!h||!Object.prototype.hasOwnProperty.call(lifecycle,h.stage)||h.actor!==lifecycle[h.stage].actor||typeof h.at!=="string"||!Number.isFinite(Date.parse(h.at)))continue;
   const event=lifecycle[h.stage],id=createHash("sha256").update(JSON.stringify(["website-studio",v.id,i,h.stage,h.at])).digest("hex");
   out.push({id,title:event.title,message:event.message+" Project reference: "+v.reference+".",destination:`/website-studio?project=${v.id}`,date:new Date(h.at).toISOString(),read:read.has(id)});
  }
 }
 // The project API is bounded to 25 owner-scoped records; cap recent notices independently.
 return out.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,100);
}
