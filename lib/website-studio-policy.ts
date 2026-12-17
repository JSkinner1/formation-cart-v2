export const websiteKinds=["Business website","E-commerce","Creator website","Portfolio","Booking website","Redesign","Custom platform"] as const;
export const relationshipKinds=["B2C","B2B","B2B2C"] as const;
export const websiteStages=["REQUESTED","PROPOSED","SCOPE_APPROVED","BUILDING","REVIEW","REVISION_REQUESTED","ACCEPTED","HANDOFF_READY","COMPLETE"] as const;
export type WebsiteStage=typeof websiteStages[number];
export type Brief={kind:string;relationship:string;formationAddOn:boolean;business:string;goals:string;audience:string;pages:string;features:string;style:string;assets:string;sponsor:string};
export type Project={brief:Brief;proposal:string;proposalVersion:number;previewUrl:string;revisionRequest:string;handoff:string;history:{stage:WebsiteStage;at:string;actor:"staff"|"customer";proposalVersion?:number;scope?:string;preview?:string;revisionRequest?:string}[]};
function field(v:unknown,max:number,required=false){if(typeof v!=="string"||v.length>max||(required&&!v.trim()))throw Error("Complete the required fields within the character limits.");return v.trim();}
export function parseWebsiteBrief(b:Record<string,unknown>):Brief{
 if(!websiteKinds.includes(b.kind as typeof websiteKinds[number])||!relationshipKinds.includes(b.relationship as typeof relationshipKinds[number])||typeof b.formationAddOn!=="boolean")throw Error("Choose a valid service and customer type.");
 return {kind:String(b.kind),relationship:String(b.relationship),formationAddOn:b.formationAddOn,business:field(b.business,100,true),goals:field(b.goals,1200,true),audience:field(b.audience,500),pages:field(b.pages,600),features:field(b.features,600),style:field(b.style,600),assets:field(b.assets,400),sponsor:field(b.sponsor,200,b.relationship==="B2B2C")};
}
export function newWebsiteProject(brief:Brief,at:string):Project{return {brief,proposal:"",proposalVersion:0,previewUrl:"",revisionRequest:"",handoff:"",history:[{stage:"REQUESTED",at,actor:"customer"}]};}
export function validPreviewUrl(value:unknown){const raw=field(value,500,true),u=new URL(raw);if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash||u.search||!u.hostname.includes(".")||/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname))throw Error("Use a safe HTTPS preview URL without credentials or tokens.");return u.toString();}
export function transitionWebsiteProject(status:WebsiteStage,p:Project,actor:"staff"|"customer",b:Record<string,unknown>,at:string):{status:WebsiteStage;project:Project}{
 let next:WebsiteStage;let update:Partial<Project>={};const action=b.action;
 if(actor==="staff"&&action==="propose"&&["REQUESTED","PROPOSED"].includes(status)){next="PROPOSED";update={proposal:field(b.proposal,4000,true),proposalVersion:p.proposalVersion+1};}
 else if(actor==="customer"&&action==="approveScope"&&status==="PROPOSED"&&b.confirmed===true&&b.proposalVersion===p.proposalVersion){next="SCOPE_APPROVED";}
 else if(actor==="staff"&&action==="start"&&status==="SCOPE_APPROVED"&&b.confirmed===true){next="BUILDING";}
 else if(actor==="staff"&&action==="preview"&&["BUILDING","REVISION_REQUESTED"].includes(status)){next="REVIEW";update={previewUrl:validPreviewUrl(b.previewUrl),revisionRequest:""};}
 else if(actor==="customer"&&action==="requestRevision"&&status==="REVIEW"){next="REVISION_REQUESTED";update={revisionRequest:field(b.revisionRequest,1500,true)};}
 else if(actor==="customer"&&action==="acceptPreview"&&status==="REVIEW"&&b.confirmed===true){next="ACCEPTED";}
 else if(actor==="staff"&&action==="handoff"&&status==="ACCEPTED"&&b.confirmed===true){next="HANDOFF_READY";update={handoff:field(b.handoff,4000,true)};}
 else if(actor==="customer"&&action==="acknowledge"&&status==="HANDOFF_READY"&&b.confirmed===true){next="COMPLETE";}
 else throw Error("This action is not available at the current project stage.");
 if(p.history.length>=100)throw Error("Project history requires staff review.");
 return {status:next,project:{...p,...update,history:[...p.history,{stage:next,at,actor,...(action==="propose"?{proposalVersion:update.proposalVersion,scope:update.proposal}:action==="approveScope"?{proposalVersion:p.proposalVersion}:action==="preview"?{preview:update.previewUrl}:action==="requestRevision"?{revisionRequest:update.revisionRequest}:{})}]}};
}
