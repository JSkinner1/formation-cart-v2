export const websiteKinds=["Business website","E-commerce","Creator website","Portfolio","Booking website","Redesign","Custom platform"] as const;
export const relationshipKinds=["B2C","B2B","B2B2C"] as const;
export const websiteStages=["REQUESTED","PROPOSED","SCOPE_APPROVED","BUILDING","REVIEW","REVISION_REQUESTED","ACCEPTED","HANDOFF_READY","COMPLETE"] as const;
export type WebsiteStage=typeof websiteStages[number];
export const websiteProjectIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function websiteStaffAction(status:WebsiteStage){
 const next:Record<WebsiteStage,string>={REQUESTED:"Review brief",PROPOSED:"Awaiting scope approval",SCOPE_APPROVED:"Start simulated build",BUILDING:"Prepare preview",REVIEW:"Awaiting preview review",REVISION_REQUESTED:"Review revision request",ACCEPTED:"Prepare test handoff",HANDOFF_READY:"Awaiting handoff acknowledgement",COMPLETE:"Complete"};
 return next[status]??"";
}
// Supplemental discovery fields extend the existing brief payload; omitted fields on earlier records remain valid.
export const websiteDetailDefinitions={
 "businessActivity": {
  "label": "Products, services and business activity",
  "title": "What does your business offer?",
  "max": 700,
  "placeholder": "Describe your products, services or creative work (optional)."
 },
 "content": {
  "label": "Website content and copy",
  "title": "What content should we include?",
  "max": 700,
  "placeholder": "Page copy, product information, contact details, languages, or help needed with writing (optional)."
 },
 "commerce": {
  "label": "Online store requirements",
  "title": "How should your online store work?",
  "max": 700,
  "placeholder": "Product types, approximate catalog size, shipping, pickup, subscriptions or existing payment provider — no credentials."
 },
 "booking": {
  "label": "Booking requirements",
  "title": "How should customers book with you?",
  "max": 650,
  "placeholder": "Services, appointment durations, locations, availability, cancellations or deposits (optional)."
 },
 "accounts": {
  "label": "Member account requirements",
  "title": "What should members be able to do?",
  "max": 650,
  "placeholder": "User roles, gated content, memberships, customer dashboards or account access (optional)."
 },
 "integrations": {
  "label": "Systems and integration requirements",
  "title": "What systems should your site connect to?",
  "max": 700,
  "placeholder": "CRM, email, forms, analytics, calendars, inventory or existing tools — no passwords, tokens or API keys."
 },
 "domainHosting": {
  "label": "Domain, hosting and existing website",
  "title": "Do you already have a website or domain?",
  "max": 650,
  "placeholder": "Current public website URL, domain, host or preferred platform; new build or migration — no login details."
 },
 "accessibility": {
  "label": "Accessibility, search and privacy needs",
  "title": "How should people find and use your site?",
  "max": 650,
  "placeholder": "Search goals, languages, accessibility, geographic audience, privacy or consent requirements (optional)."
 },
 "budget": {
  "label": "Estimated project budget",
  "title": "What budget are you working with?",
  "max": 200,
  "placeholder": "An estimated range or “not sure yet” — this is not a quote or commitment."
 },
 "timeline": {
  "label": "Target launch and project schedule",
  "title": "When would you like to launch?",
  "max": 300,
  "placeholder": "Target launch date, deadline, important milestones or a flexible schedule (optional)."
 },
 "acceptance": {
  "label": "Acceptance and revision expectations",
  "title": "What would a successful website look like?",
  "max": 650,
  "placeholder": "Must-have outcomes, acceptance checks and revision expectations; scope will be agreed separately."
 },
 "handoffSupport": {
  "label": "Handover and ongoing support",
  "title": "What support will you need after launch?",
  "max": 650,
  "placeholder": "Account ownership, training, updates, ongoing support or maintenance preferences — no access credentials."
 }
} as const;
export type WebsiteDetailKey=keyof typeof websiteDetailDefinitions;
export type Brief={kind:string;relationship:string;formationAddOn:boolean;business:string;goals:string;audience:string;pages:string;features:string;style:string;assets:string;sponsor:string}&Partial<Record<WebsiteDetailKey,string>>;
export function websiteDetailKeys(brief:Brief):WebsiteDetailKey[]{
 const intent=brief.kind+" "+brief.features+" "+brief.pages;
 return (Object.keys(websiteDetailDefinitions) as WebsiteDetailKey[]).filter(key=>{
  // Retain a previously answered conditional question when the selected features change.
  if(brief[key]?.trim())return true;
  if(key==="commerce")return /e-commerce|online store|\bshop\b|\bpayments?\b|storefront|subscription/i.test(intent);
  if(key==="booking")return /booking|appointments?|scheduling|reservations?/i.test(intent);
  if(key==="accounts")return /member accounts?|memberships?|customer accounts?|user accounts?|login|log in|dashboard|gated content/i.test(intent);
  return true;
 });
}
// Eight stable topic stages. Split only long topics into short, context-linked screens.
export const websiteIntakeStages=["Your vision","Your business","Website structure","Functionality","Creative direction","Infrastructure","Project expectations","Final review"] as const;
export type WebsiteIntakeScreen={id:string;stage:number;title:string;keys:(keyof Brief)[]};
export function websiteIntakeScreens(brief:Brief):WebsiteIntakeScreen[]{
 const conditional=websiteDetailKeys(brief).filter(key=>["commerce","booking","accounts"].includes(key));
 return [
  {id:"goals",stage:0,title:"What are you building?",keys:["goals","kind","business"]},
  {id:"business",stage:1,title:"Tell us about your business.",keys:["businessActivity","audience"]},
  {id:"relationship",stage:1,title:"Who are we building for?",keys:["relationship",...(brief.relationship==="B2B2C"?["sponsor" as const]:[]),"formationAddOn"]},
  {id:"structure",stage:2,title:"What should your website include?",keys:["pages","content"]},
  {id:"features",stage:3,title:"What should your website do?",keys:["features"]},
  ...(conditional.length?[{id:"feature-details",stage:3,title:"Let’s define how it works.",keys:conditional}]:[]),
  {id:"creative",stage:4,title:"How should it look and feel?",keys:["style","assets"]},
  {id:"infrastructure",stage:5,title:"What should your site connect to?",keys:["domainHosting","integrations","accessibility"]},
  {id:"expectations",stage:6,title:"What are your project expectations?",keys:["budget","timeline"]},
  {id:"handoff",stage:6,title:"What does success look like?",keys:["acceptance","handoffSupport"]},
  {id:"review",stage:7,title:"Review your project",keys:[]}
 ];
}
// One deterministic, allowlisted presentation of the brief; shared by the live summary and saved record.
const websiteBriefLabels:Record<keyof Brief,string>={
 kind:"Website type",relationship:"Customer relationship",formationAddOn:"Formation add-on interest",business:"Project name",goals:"Website purpose and goals",audience:"Target audience",pages:"Requested pages",features:"Requested functionality",style:"Design direction",assets:"Available assets",sponsor:"Sponsoring organization",
 ...(Object.fromEntries(Object.entries(websiteDetailDefinitions).map(([key,definition])=>[key,definition.label])) as Record<WebsiteDetailKey,string>)
};
const websiteBriefGroups:{title:string;keys:(keyof Brief)[]}[]=[
 {title:"Your vision",keys:["goals","kind","business"]},
 {title:"Your business",keys:["businessActivity","audience","relationship","sponsor","formationAddOn"]},
 {title:"Website structure",keys:["pages","content"]},
 {title:"Functionality",keys:["features","commerce","booking","accounts"]},
 {title:"Creative direction",keys:["style","assets"]},
 {title:"Infrastructure",keys:["domainHosting","integrations","accessibility"]},
 {title:"Project expectations",keys:["budget","timeline","acceptance","handoffSupport"]}
];
export function websiteBriefSections(brief:Brief){
 const applicable=new Set<keyof Brief>(websiteDetailKeys(brief));
 return websiteBriefGroups.map(group=>({title:group.title,rows:group.keys.filter(key=>(key!=="sponsor"||brief.relationship==="B2B2C"||Boolean(brief.sponsor?.trim()))&&(!(key in websiteDetailDefinitions)||applicable.has(key))).map(key=>{
  const value=brief[key];
  const text=key==="relationship"?(({B2C:"My own business or project",B2B:"An established organization",B2B2C:"A sponsored participant"} as Record<string,string>)[String(value)]??""):key==="formationAddOn"?(value===true?"Interested":value===false?"Not requested":""):typeof value==="string"?value.trim():"";
  return {key,label:websiteBriefLabels[key],value:text};
 })}));
}
export function websiteBriefReceipt(brief:Brief,reference:string,submittedAt?:string){
 return ["WEBSITE DESIGN & DEVELOPMENT STUDIO","PROJECT BRIEF — TEST RECORD","Reference: "+reference,...(submittedAt?["Submitted: "+submittedAt]:[]),"Customer-requested specification, not an approved scope, quote, contract or development authorization. No payment or publication has occurred.",...websiteBriefSections(brief).map(section=>section.title.toUpperCase()+"\n"+section.rows.map(row=>row.label+": "+(row.value||"Not supplied")).join("\n"))].join("\n\n")+"\n";
}
export type Project={brief:Brief;proposal:string;proposalVersion:number;previewUrl:string;revisionRequest:string;handoff:string;history:{stage:WebsiteStage;at:string;actor:"staff"|"customer";proposalVersion?:number;scope?:string;preview?:string;revisionRequest?:string}[]};
function field(v:unknown,max:number,required=false){if(typeof v!=="string"||v.length>max||(required&&!v.trim()))throw Error("Complete the required fields within the character limits.");return v.trim();}
export function parseWebsiteBrief(b:Record<string,unknown>):Brief{
 if(!websiteKinds.includes(b.kind as typeof websiteKinds[number])||!relationshipKinds.includes(b.relationship as typeof relationshipKinds[number])||typeof b.formationAddOn!=="boolean")throw Error("Choose a valid service and customer type.");
 const details:Partial<Record<WebsiteDetailKey,string>>={};
 for(const key of Object.keys(websiteDetailDefinitions) as WebsiteDetailKey[]){if(b[key]!==undefined)details[key]=field(b[key],websiteDetailDefinitions[key].max);}
 return {kind:String(b.kind),relationship:String(b.relationship),formationAddOn:b.formationAddOn,business:field(b.business,100,true),goals:field(b.goals,1200,true),audience:field(b.audience,500),pages:field(b.pages,600),features:field(b.features,600),style:field(b.style,600),assets:field(b.assets,400),sponsor:field(b.sponsor,200,b.relationship==="B2B2C"),...details};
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
