import {createHash} from "node:crypto";
import {websiteProjectIdPattern,type Project,type WebsiteStage} from "./website-studio-policy";
const site="07296dba-b0ce-4e8f-a78a-328c809ca5c4";
export const correspondenceVersion="correspondence-v1";
export type StudioMailAudience="customer"|"admin";
type Copy={subject:string;title:string;message:string;action:string};
const customer:Record<WebsiteStage,Copy>={
 REQUESTED:{subject:"Welcome to Website Studio",title:"Welcome to the Studio.",message:"Your vision is in motion. We’ve received your project brief and look forward to bringing your vision to life. Next, the studio will review your goals and prepare a proposed scope for your approval. Use your secure workspace to follow progress, share feedback and review your deliverables when ready. No development, charge or publication is authorized by this receipt.",action:"View your project"},
 PROPOSED:{subject:"Your website scope is ready to review",title:"Your next step: review the scope.",message:"The studio has prepared a proposed scope. Review the current version and approve it only when you are satisfied.",action:"Review your scope"},
 SCOPE_APPROVED:{subject:"Your scope approval was recorded",title:"A clear direction.",message:"Your scope approval is recorded. The studio can prepare the simulated build.",action:"View your project"},
 BUILDING:{subject:"Your website development update",title:"Your project is taking shape.",message:"The studio has recorded the start of simulated development. Follow the project in your workspace.",action:"View project progress"},
 REVIEW:{subject:"Your website preview is ready",title:"Take a closer look.",message:"A test preview is ready for your review. Open your secure project to view the current preview, accept it, or request changes.",action:"Review the preview"},
 REVISION_REQUESTED:{subject:"Your website revision request was received",title:"Your feedback is with us.",message:"Your revision request was recorded for the studio. We will review it before a new preview is shared.",action:"View your project"},
 ACCEPTED:{subject:"Your website preview acceptance was recorded",title:"Your preview is accepted.",message:"Your acceptance was recorded. The studio can now prepare the test handoff.",action:"View your project"},
 HANDOFF_READY:{subject:"Your website handoff is ready",title:"Ready for handover.",message:"Your test handoff inventory is available in your secure project. Review it and acknowledge receipt when ready. No ownership transfer or publication has occurred.",action:"Review your handoff"},
 COMPLETE:{subject:"Your website project simulation is complete",title:"Your project is complete.",message:"Your test handoff acknowledgement was recorded. This completes the simulation; no real payment, publication or ownership transfer occurred.",action:"View your project"}
};
const admin:Partial<Record<WebsiteStage,Copy>>={
 REQUESTED:{subject:"New website brief awaiting review",title:"A new brief is ready.",message:"A test customer submitted a website project brief. Review the brief in the private queue and prepare the proposed scope.",action:"Open project queue"},
 SCOPE_APPROVED:{subject:"Website scope approved — next action",title:"Scope approval received.",message:"The customer approved the current scope. Confirm the project details before starting the simulated build.",action:"Open project queue"},
 REVISION_REQUESTED:{subject:"Website revision requested",title:"Customer feedback received.",message:"A test customer requested changes to the current preview. Review the revision in the secure project.",action:"Open project queue"},
 ACCEPTED:{subject:"Website preview accepted — prepare handoff",title:"Preview acceptance received.",message:"The customer accepted the test preview. Prepare the handoff inventory for review.",action:"Open project queue"},
 COMPLETE:{subject:"Website handoff acknowledged",title:"Project simulation complete.",message:"The customer acknowledged the test handoff. Review the record and close any remaining internal tasks; no real transfer occurred.",action:"Open project queue"}
};
const actors:Record<WebsiteStage,"customer"|"staff">={REQUESTED:"customer",PROPOSED:"staff",SCOPE_APPROVED:"customer",BUILDING:"staff",REVIEW:"staff",REVISION_REQUESTED:"customer",ACCEPTED:"customer",HANDOFF_READY:"staff",COMPLETE:"customer"};
export type CommittedWebsiteMailProject={id:string;reference:string;status:WebsiteStage;test:boolean;ownerMemberId:string;project:Pick<Project,"history">};
export type WebsiteEmailEvent={key:string;audience:StudioMailAudience;stage:WebsiteStage;reference:string;projectId:string;index:number;at:string;copy:Copy};
export function websiteEmailEvents(v:CommittedWebsiteMailProject,index:number):WebsiteEmailEvent[]{
 const h=v?.project?.history;
 if(v?.test!==true||!websiteProjectIdPattern.test(v.id)||v.reference!=="WEB-TEST-"+v.id||!v.ownerMemberId||!Array.isArray(h)||h.length<1||h.length>100||!Number.isSafeInteger(index)||index<0||index>=h.length||h[h.length-1]?.stage!==v.status)return [];
 const last=h[index];if(!last||!Object.prototype.hasOwnProperty.call(actors,last.stage)||last.actor!==actors[last.stage]||typeof last.at!=="string"||!Number.isFinite(Date.parse(last.at)))return [];
 const out:WebsiteEmailEvent[]=[];
 for(const audience of ["customer","admin"] as const){const copy=(audience==="customer"?customer:admin)[last.stage];if(!copy)continue;
 const key=createHash("sha256").update(JSON.stringify(["website-email-v1",v.id,index,last.stage,last.at,audience])).digest("hex");
 out.push({key,audience,stage:last.stage,reference:v.reference,projectId:v.id,index,at:new Date(last.at).toISOString(),copy});}
 return out;
}
const email=(v:unknown):v is string=>typeof v==="string"&&v.length<=254&&/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(v)&&v===v.trim().toLowerCase();
export function phase7StudioMail(env:Record<string,string|undefined>){
 if(env.PHASE7_STUDIO_MAIL_ENABLED!=="true"||env.PHASE7_STUDIO_MAIL_DESIGN!==correspondenceVersion||env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!=="obsidian-phase7-integration"||env.NEXT_PUBLIC_PHASE7_ISOLATED!=="true"||env.WIX_SITE_ID!==site||env.WIX_CMS_LOCKED!=="true"||env.FORM_FLOW_WEBSITE_STUDIO_ENABLED!=="true"||env.FORM_FLOW_LIVE_CHECKOUT_ENABLED!=="false"||env.FORM_FLOW_PAID_ACTIVATION_ENABLED!=="false"||!env.WIX_CMS_API_KEY)return null;
 try{const c=JSON.parse(env.PHASE7_STUDIO_MAIL||"{}");if(!c||typeof c!=="object"||!email(c.customer)||!email(c.admin)||c.customer===c.admin||typeof c.project!=="string"||!websiteProjectIdPattern.test(c.project)||typeof c.order!=="string"||!websiteProjectIdPattern.test(c.order)||typeof c.owner!=="string"||!websiteProjectIdPattern.test(c.owner))return null;
 return {customer:c.customer as string,admin:c.admin as string,project:c.project as string,order:c.order as string,owner:c.owner as string,site,key:env.WIX_CMS_API_KEY};}catch{return null;}
}
export function studioMailMatches(config:NonNullable<ReturnType<typeof phase7StudioMail>>,v:CommittedWebsiteMailProject,identity:{order:string;owner:string;customer:string;verified:boolean}){
 return v.test===true&&v.id===config.project&&v.reference==="WEB-TEST-"+v.id&&v.ownerMemberId===config.owner&&identity.verified===true&&identity.owner===config.owner&&identity.order===config.order&&identity.customer===config.customer;
}

