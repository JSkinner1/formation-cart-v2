import {websiteDetailDefinitions,websiteIntakeScreens,websiteKinds,type Brief,type WebsiteDetailKey} from "./website-studio-policy";
export type CodyField=keyof Brief;
type Answer=string|boolean;
type FieldGuide={label:string;prompt:string;max:number;aliases:string[]};
const base:Record<string,FieldGuide>={
 goals:{label:"Website purpose and goals",prompt:"What do you want your website to help you accomplish? For example, attract clients, sell products, or showcase your work.",max:1200,aliases:["goals","goal","website purpose","purpose","what are you building"]},
 kind:{label:"Website type",prompt:"Is this a business website, online store, creator website, portfolio, booking website, redesign or custom platform?",max:100,aliases:["kind","website type","site type","type"]},
 business:{label:"Project name",prompt:"What is your business, brand or project called?",max:100,aliases:["business","business name","project name","brand name","company name","name"]},
 relationship:{label:"Customer relationship",prompt:"Is this your own business or project, an established organization, or a sponsored participant?",max:100,aliases:["relationship","customer relationship","who are we building for"]},
 formationAddOn:{label:"Formation add-on interest",prompt:"Are you interested in business formation as well? Yes or no — interest only, with no charge or commitment.",max:10,aliases:["formation","formation add-on","formation add-on interest"]},
 sponsor:{label:"Sponsoring organization",prompt:"What organization is sponsoring your website project?",max:200,aliases:["sponsor","sponsoring organization"]},
 audience:{label:"Target audience",prompt:"Who is the website for? Tell me about your ideal visitors.",max:500,aliases:["audience","target audience","customers"]},
 pages:{label:"Requested pages",prompt:"Which pages do you need? I can recommend a starting list if you ask.",max:600,aliases:["pages","requested pages","website pages"]},
 features:{label:"Requested functionality",prompt:"What should visitors be able to do? For example, book, purchase, contact you, subscribe or sign in.",max:600,aliases:["features","functionality","requested functionality","website features"]},
 style:{label:"Design direction",prompt:"What look and feel do you like? Share colors, mood, typography or public reference sites.",max:600,aliases:["style","design","design direction","design preferences"]},
 assets:{label:"Available assets",prompt:"Do you have a logo, photographs, written copy or other materials? Describe them without uploading credentials.",max:400,aliases:["assets","available assets","brand assets","logo"]}
};
const aliases:Record<WebsiteDetailKey,string[]>={businessActivity:["business activity","products","services","offerings"],content:["content","copy","website content"],commerce:["commerce","online store requirements","store details","ecommerce details"],booking:["booking","booking requirements","appointments"],accounts:["accounts","member accounts","member account requirements"],integrations:["integrations","systems","integration requirements"],domainHosting:["domain","hosting","domain hosting","existing website"],accessibility:["accessibility","seo","privacy","languages"],budget:["budget","estimated budget","project budget"],timeline:["timeline","launch","launch date","deadline"],acceptance:["acceptance","success","revisions"],handoffSupport:["handover","handoff","support","maintenance"]};
export const codyFieldGuides:Record<CodyField,FieldGuide>={...base,...Object.fromEntries(Object.entries(websiteDetailDefinitions).map(([k,d])=>[k,{label:d.label,prompt:d.title+" "+d.placeholder,max:d.max,aliases:aliases[k as WebsiteDetailKey]}]))} as Record<CodyField,FieldGuide>;
const fieldKeys=Object.keys(codyFieldGuides) as CodyField[];
const aliasMap=new Map(fieldKeys.flatMap(k=>[k.toLowerCase(),codyFieldGuides[k].label.toLowerCase(),...codyFieldGuides[k].aliases].map(a=>[a,k] as const)));
export type CodyProposal={key:CodyField;before:Answer;value:Answer};
export type CodyReply={text:string;proposals:CodyProposal[];focus?:CodyField;blocked?:boolean};
const current=(brief:Brief,k:CodyField):Answer=>brief[k]??"";
export function codyValue(key:CodyField,value:Answer){if(key==="formationAddOn")return value===true?"Interested":"Not requested";if(key==="relationship")return ({B2C:"My own business or project",B2B:"An established organization",B2B2C:"A sponsored participant"} as Record<string,string>)[String(value)]??String(value);return String(value)||"Not supplied";}
function sensitive(text:string){return /\b\d{3}[- ]?\d{2}[- ]?\d{4}\b|\b(?:\d[ -]?){13,19}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:password|passcode|api[ -]?key|access token|secret key|recovery code|card number)\s*[:=]\s*[^\s]+/i.test(text);}
function normalized(key:CodyField,value:Answer):Answer{
 if(!Object.prototype.hasOwnProperty.call(codyFieldGuides,key))throw Error("Unknown project field.");
 if(key==="formationAddOn"){if(typeof value==="boolean")return value;if(/^(yes|y|interested|true|i am interested)$/i.test(value.trim()))return true;if(/^(no|n|not interested|false|no thanks)$/i.test(value.trim()))return false;throw Error("Please answer yes or no for formation interest.");}
 if(typeof value!=="string"||!value.trim())throw Error("Enter a nonempty answer.");
 const v=value.trim();if(v.length>codyFieldGuides[key].max)throw Error(codyFieldGuides[key].label+" is too long. Please shorten it.");
 if(sensitive(v))throw Error("Please remove private identifiers, payment details or credentials.");
 if(key==="kind"){const exact=websiteKinds.find(k=>k.toLowerCase()===v.toLowerCase());if(exact)return exact;const lower=v.toLowerCase();if(/^(e[ -]?commerce|online (store|shop)|shop|store)$/.test(lower))return "E-commerce";if(/^(booking|appointment(s)?|scheduling)$/.test(lower))return "Booking website";if(/^(creator|influencer|artist|music)$/.test(lower))return "Creator website";if(/^(business|small business|business site)$/.test(lower))return "Business website";if(/^(redesign|rebuild|migration)$/.test(lower))return "Redesign";if(/^(custom|web app|platform)$/.test(lower))return "Custom platform";throw Error("Choose a supported website type: "+websiteKinds.join(", ")+".");}
 if(key==="relationship"){if(/^(b2c|my own (business|business or project)|myself|own business|individual|personal project)$/i.test(v))return "B2C";if(/^(b2b|an established organization|established organization|organization|company)$/i.test(v))return "B2B";if(/^(b2b2c|a sponsored participant|sponsored participant|sponsored)$/i.test(v))return "B2B2C";throw Error("Choose your own business, an established organization, or a sponsored participant.");}
 return v;
}
function proposal(brief:Brief,key:CodyField,value:Answer):CodyProposal|null{const next=normalized(key,value),before=current(brief,key);return next===before?null:{key,before,value:next};}
export function applyWebsiteCodyProposals(brief:Brief,proposals:CodyProposal[]):Brief{
 if(proposals.length<1||proposals.length>fieldKeys.length||new Set(proposals.map(p=>p.key)).size!==proposals.length)throw Error("Select at least one distinct proposed answer.");
 const next={...brief};
 for(const p of proposals){if(!Object.prototype.hasOwnProperty.call(codyFieldGuides,p.key)||current(brief,p.key)!==p.before)throw Error("Your intake changed after this suggestion. Dismiss it and ask Cody again.");const value=normalized(p.key,p.value);Object.assign(next,{[p.key]:value});}
 return next;
}
export function codyFieldsForStage(brief:Brief,stage:number){return websiteIntakeScreens(brief).filter(page=>page.stage===stage).flatMap(page=>page.keys);}
export function codyNextField(brief:Brief,field:CodyField){const order=websiteIntakeScreens(brief).flatMap(page=>page.keys);const i=order.indexOf(field);return i<0?order[0]:order[i+1];}
function recommendedPages(brief:Brief){
 const context=(brief.kind+" "+brief.goals+" "+brief.businessActivity+" "+brief.features).toLowerCase();
 if(/e-commerce|online store|shop|sell products/.test(context))return "Home, Shop, About, Contact, Shipping & returns";
 if(/booking|appointment|salon|barber|clinic|consultant/.test(context))return "Home, Services, Booking, About, Contact, FAQs";
 if(/creator|portfolio|artist|photograph|music|design studio/.test(context))return "Home, About, Portfolio, Contact, Media kit";
 if(/custom platform|member account|membership/.test(context))return "Home, Features, About, Contact, Help, Member area";
 return "Home, About, Services, Contact, FAQs";
}
function recommendedFeatures(brief:Brief){
 const context=(brief.kind+" "+brief.goals+" "+brief.businessActivity+" "+brief.pages).toLowerCase();
 if(/e-commerce|online store|shop|sell products/.test(context))return "Online store, Payments, Contact form, Inventory, Order confirmations";
 if(/booking|appointment|salon|barber|clinic|consultant/.test(context))return "Appointments, Contact form, Calendar integration, Booking confirmations";
 if(/creator|portfolio|artist|photograph|music/.test(context))return "Portfolio gallery, Contact form, Newsletter, Social media links";
 if(/custom platform|member accounts|membership/.test(context))return "Member accounts, Contact form, Role-based access, Notifications";
 return "Contact form, Responsive navigation, Analytics, Search optimization";
}
function suggestion(brief:Brief,key:CodyField,value:Answer,text:string):CodyReply{const p=proposal(brief,key,value);return {text:p?text+" Review the proposed answer before applying it.":"That is already in your project brief. You can edit it directly.",proposals:p?[p]:[],focus:key};}
export function websiteCodyReply(input:string,brief:Brief,focus:CodyField):CodyReply{
 const text=input.trim();const no=(text:string,focus?:CodyField):CodyReply=>({text,proposals:[],focus});
 if(!text)return no("Tell me what you want to build, or ask for a recommendation.");
 if(text.length>1600)return no("Please use a shorter message (up to 1,600 characters).");
 if(sensitive(text))return {text:"Please do not enter private identifiers, card details, passwords, tokens or API keys. Describe the requirement without those details.",proposals:[],blocked:true};
 try{
  const segments=text.split(/[;\n]+/).map(v=>v.trim()).filter(Boolean),explicit:CodyProposal[]=[];let matched=0;
  for(const segment of segments){
   const m=segment.match(/^([\w -]{1,70})\s*:\s*(.+)$/s)||segment.match(/^(?:set|change|update)\s+([\w -]{1,70})\s+(?:to|as)\s+(.+)$/is);
   if(!m)continue;const key=aliasMap.get(m[1].trim().toLowerCase());if(!key)continue;matched++;const p=proposal(brief,key,m[2]);if(p){const existing=explicit.findIndex(x=>x.key===key);if(existing>=0)explicit[existing]=p;else explicit.push(p);}
  }
  if(matched){if(matched!==segments.length)return no("I recognized some fields but not every part. Please separate each answer using labels, such as “Project name: Studio North; Pages: Home, Contact”.");return {text:explicit.length?"I’ve prepared your requested updates. Check each one and approve the answers you want to keep.":"Those answers already match your brief.",proposals:explicit,focus:explicit.at(-1)?.key??focus};}
  const lower=text.toLowerCase();const asking=/\?|^(what|how|which|why|can you|should i|suggest|recommend|help me|do i need|explain)\b/i.test(text);
  if(/^(hello|hi|hey|start|start over|walk me through|guide me|help|what can you do)[.!? ]*$/i.test(text))return no("I can guide you through your website specification, suggest relevant pages and features, and prepare edits from what you tell me. Nothing changes until you approve it. "+codyFieldGuides[focus].prompt,focus);
  if(/^(skip|next question|not sure|i don.t know|unsure)[.!? ]*$/i.test(text)){const next=codyNextField(brief,focus);return no(next?"No problem. Leave that answer open for your developer. "+codyFieldGuides[next].prompt:"You’ve reached the end of the guided questions. Review the intake before saving.",next);}
  if(asking&&/\bpages?\b|site map|sitemap|website structure/.test(lower))return suggestion(brief,"pages",recommendedPages(brief),"Based on the website type and goals, here is a starting page structure. We can refine it together; it is not a final scope.");
  if(asking&&/\bfeatures?\b|functionalit|what should .* do|integrat.* recommend/.test(lower))return suggestion(brief,"features",recommendedFeatures(brief),"These features are a starting point for your project. Your developer will confirm feasibility and any platform costs.");
  if(asking&&/design|style|color|look and feel|typography/.test(lower))return suggestion(brief,"style",brief.kind==="Creator website"||brief.kind==="Portfolio"?"Editorial, Minimal, Creative, imagery-led":"Minimal, Modern, clear typography and visual hierarchy","I recommend a restrained design direction as a starting point. Add brand colors and reference sites if you have them.");
  if(asking&&/website type|kind of (site|website)|which type|what type/.test(lower))return no("A business website introduces services; an online store sells products; a booking site schedules appointments; a portfolio or creator site presents work; a custom platform supports advanced workflows. "+codyFieldGuides.kind.prompt,"kind");
  if(asking&&/budget|price|cost|quote|pay|charge/.test(lower))return no("Your budget helps the studio scope the work. Website development pricing is not determined here; the developer will review the requirements and prepare a separate proposal. Tell me an estimated budget or leave it open.","budget");
  if(asking&&/timeline|deadline|launch|how long/.test(lower))return no("Launch timing depends on the scope, supplied assets, approvals, integrations and testing. Give a preferred date or flexible timeframe; no delivery date is promised.","timeline");
  if(asking&&/domain|hosting|platform|wix|github|vercel|migration/.test(lower))return no("A domain is your public address; hosting runs the site. Share whether you already own a domain, have a public website, or prefer a platform. We can plan provider ownership and invitations later. Never share login credentials.","domainHosting");
  if(asking&&/seo|accessib|privacy|search|mobile|language/.test(lower))return no("Consider mobile usability, accessible navigation, readable text, descriptive images, page titles, search visibility, language needs and privacy/consent requirements. Tell me your priorities. Your developer will validate implementation.","accessibility");
  if(asking&&/content|copy|logo|assets|photo|image/.test(lower))return no("Prepare your business description, service or product details, contact information, images you have rights to use, and any existing brand assets. Identify what needs writing or sourcing; don't share private credentials.",/logo|assets|photo|image/.test(lower)?"assets":"content");
  if(asking&&/booking|appointment/.test(lower))return no("Tell me what customers book, duration, location, availability, cancellation preferences and whether deposits are needed. The studio will confirm the system and costs.","booking");
  if(asking&&/e-commerce|ecommerce|store|shipping|inventory/.test(lower))return no("Tell me product types, approximate catalog size, shipping/pickup, inventory and payment requirements. Payment setup and provider credentials are handled securely later.","commerce");
  if(asking&&/membership|member accounts|customer accounts|login/.test(lower))return no("Describe member roles, gated content, account sign-up, permissions and what members need to access. Your developer will design secure authentication and access rules.","accounts");
  if(asking&&/ownership|handover|handoff|maintenance|support|revisions/.test(lower))return no("You can request training, maintenance, ownership and handover documentation. The developer will agree on revisions, deliverables and any ongoing support in the formal proposal.","handoffSupport");
  if(asking&&/submit|build.* for me|process|what happens|ai/.test(lower))return no("Cody helps prepare the brief. You review and save it yourself; a human developer reviews your requested scope, proposes terms, builds, tests, and delivers the project. I do not authorize payment, publication or development.");
  if(asking)return no("I can help with the project brief and general website planning, but I do not have a live AI model or web search here. Try asking about pages, features, design, hosting, content, budget or support, or answer this question: "+codyFieldGuides[focus].prompt,focus);
  const name=text.match(/\b(?:my )?(?:business|brand|company|project)(?: name)?\s+(?:is called|is named|name is)\s+([^,;.!\n]+?)(?=\s+and\s+|[,;.!\n]|$)/i);
  if(focus==="goals"){
   const inferredKind=/\b(e[ -]?commerce|online (?:store|shop))\b/i.test(text)?"E-commerce":/\bportfolio (website|site)\b/i.test(text)?"Portfolio":/\b(booking|appointment) (website|site)\b/i.test(text)?"Booking website":/\b(creator|influencer) (website|site)\b/i.test(text)?"Creator website":/\bwebsite redesign\b|\bredesign (?:my|our|the) website\b/i.test(text)?"Redesign":/\bcustom (platform|web app)\b/i.test(text)?"Custom platform":/\bbusiness (website|site)\b/i.test(text)?"Business website":null;
   if(name||inferredKind){const proposed=[proposal(brief,"goals",text),inferredKind?proposal(brief,"kind",inferredKind):null,name?proposal(brief,"business",name[1]):null].filter((p):p is CodyProposal=>Boolean(p));return {text:proposed.length?"I’ve identified your stated project details. Review each proposed answer before applying it.":"Those details are already in your intake.",proposals:proposed,focus:"goals"};}
  }
  return suggestion(brief,focus,text,"I’ve prepared that as your "+codyFieldGuides[focus].label.toLowerCase()+".");
 }catch(e){return no(e instanceof Error?e.message:"Please clarify your answer.",focus);}
}
