import {getFormationRequirements} from "./formation-requirements";
import type {AssistantAnswer} from "./business-assistant";
export const discoveryOptions={
 owners:["Just me","Two or more owners","Not sure"],
 purpose:["For-profit business","Nonprofit mission","Not sure"],
 funding:["Self-funded or loans","Outside equity investors","Not sure"],
 management:["Owners manage the business","Appointed managers or board","Not sure"],
 goals:["Flexible ownership and operations","Issue shares and raise equity","Not sure"]
} as const;
export type DiscoveryKey=keyof typeof discoveryOptions;
export type Discovery=Partial<Record<DiscoveryKey,string>>;
export const discoveryKeys=Object.keys(discoveryOptions) as DiscoveryKey[];
export function validDiscovery(v:unknown):v is Discovery{return !!v&&typeof v==="object"&&!Array.isArray(v)&&Object.entries(v).every(([k,x])=>Object.hasOwn(discoveryOptions,k)&&typeof x==="string"&&(discoveryOptions[k as DiscoveryKey] as readonly string[]).includes(x));}
const prompts:Record<DiscoveryKey,string>={owners:"How many owners or members will your business have?",purpose:"Is your business intended to earn profits for its owners, or serve a nonprofit mission?",funding:"How do you expect to fund your business: your own funds or loans, or outside investors who receive equity?",management:"Who do you expect to manage day-to-day decisions?",goals:"Which matters most to you: flexible ownership and operations, or issuing shares and raising equity?"};
const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
function parseAnswer(key:DiscoveryKey,raw:string):string|undefined{
 const s=normalize(raw);
 const exact=discoveryOptions[key].find(x=>normalize(x)===s);if(exact)return exact;
 if(/^(not sure|unsure|i don t know|unknown|maybe)$/.test(s))return "Not sure";
 if(key==="owners"){
  if(/^(just me|myself|me|one|single|solo|only me|i am the only owner|i m the only owner)$/.test(s))return "Just me";
  const n=s.match(/^(?:i have |we have |there are )?(\d+)(?: owners?| members?| partners?| people)?$/)?.[1];if(n&&Number(n)>0)return Number(n)===1?"Just me":"Two or more owners";
  if(/^(two|three|four|multiple|me and my partner|me and a partner|two partners)$/.test(s))return "Two or more owners";
 }
 if(key==="purpose"){if(/^(for profit|profit|make money|for profit business)$/.test(s))return "For-profit business";if(/^(nonprofit|non profit|charity|charitable)$/.test(s))return "Nonprofit mission";}
 if(key==="funding"){if(/^(self funded|my own money|own money|loans|loan|bootstrapped|myself|personal funds)$/.test(s))return "Self-funded or loans";if(/^(investors|outside investors|venture capital|vc|equity|angel investors|raise capital)$/.test(s))return "Outside equity investors";}
 if(key==="management"){if(/^(me|myself|owners|members|we will|i will|owner managed|member managed)$/.test(s))return "Owners manage the business";if(/^(board|directors|manager|managers|manager managed)$/.test(s))return "Appointed managers or board";}
 if(key==="goals"){if(/^(flexibility|flexible|simple|simplicity)$/.test(s))return "Flexible ownership and operations";if(/^(shares|stock|equity|raise equity)$/.test(s))return "Issue shares and raise equity";}
}
export function discoveryIntent(raw:string){const s=normalize(raw);return /\b(llc|corp|corporation|nonprofit|non profit|entity|business type|business structure)\b/.test(s)&&/\b(not sure|unsure|which|should i|help me choose|decide|better|best|compare|vs|or)\b/.test(s);}
function next(d:Discovery):DiscoveryKey|undefined{return discoveryKeys.find(k=>!d[k]&&(d.purpose!=="Nonprofit mission"||!["funding","goals"].includes(k)));}
export function discoveryAnswer(prior:Discovery,raw:string,state?:string,consume=true):{answer:AssistantAnswer;discovery:Discovery}{
 const d={...prior};const pending=next(d);
 if(consume&&pending){const v=parseAnswer(pending,raw);if(v)d[pending]=v;}
 const key=next(d);
 const context=state?["LLC","Corporation","Nonprofit"].map(e=>getFormationRequirements(state,e)).filter(Boolean):[];
 const sources=[...new Set(context.flatMap(r=>r?.officialSources??[]))].slice(0,10);
 if(key){
  const acknowledgments:string[]=[];
  if(d.owners==="Just me")acknowledgments.push("You're planning a business with one owner. Both an LLC and a corporation can be worth comparing; owner count alone doesn't determine the answer.");
  if(d.owners==="Two or more owners")acknowledgments.push("With multiple owners, ownership arrangements and decision-making become especially important.");
  if(d.purpose==="Nonprofit mission")acknowledgments.push("A nonprofit mission changes the comparison; tax-exempt status is a separate determination.");
  if(d.funding==="Outside equity investors")acknowledgments.push("Equity investment makes share structure and investor expectations particularly relevant.");
  const ack=key==="purpose"||key==="funding"||key==="management"?acknowledgments.at(-1):undefined;
  return {discovery:d,answer:{mode:"guide",sources:[],text:[ack??(Object.keys(d).length?"Thanks — that helps narrow things down.":"I can help you work through that. Rather than guessing, let's start with your plans."),prompts[key]].join("\n\n"),discoveryPrompt:{key,options:[...discoveryOptions[key]]}}};
 }
 let direction:string;
 if(d.purpose==="Nonprofit mission")direction="A nonprofit corporation is worth exploring given your mission. Review eligibility, governance, restrictions on private benefit and separate tax-exemption requirements before deciding.";
 else if(d.funding==="Outside equity investors"||d.goals==="Issue shares and raise equity")direction="A corporation is worth examining first because you mentioned equity investors or issuing shares. An LLC may still be appropriate depending on the ownership and financing arrangement.";
 else if(d.purpose==="For-profit business"&&(d.funding==="Self-funded or loans"||d.goals==="Flexible ownership and operations"))direction="An LLC is worth exploring first because you want a for-profit business with flexible ownership or self-funding. A corporation is still an option depending on tax, management and future financing plans.";
 else direction="Your answers do not establish a clear preference yet. Compare both an LLC and a corporation, especially their ownership, financing and tax implications.";
 const mapped=context.map(r=>{const fields=r!.fields.filter(f=>/member|manager|share|stock|director|purpose|incorporator|governance/i.test(f.id+" "+f.label)).slice(0,4).map(f=>f.label);return r!.entity+": "+(fields.length?fields.join("; "):r!.filingDocument??"state-specific review");});
 return {discovery:d,answer:{mode:"guide",sources,text:[direction,"Your answers: "+discoveryKeys.filter(k=>d[k]).map(k=>d[k]).join(" · "),...(mapped.length?["Your selected jurisdiction's intake includes these relevant topics:\n"+mapped.join("\n")]:["Tell me your formation state if you want to compare its actual filing requirements."]),"This is educational guidance, not a legal or tax determination. You can choose either entity, compare their quotes, or consult a qualified adviser."].join("\n\n"),discoveryComplete:true}};
}
