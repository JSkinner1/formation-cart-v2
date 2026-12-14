import {getFormationRequirements} from "./formation-requirements";
import type {AssistantAnswer} from "./business-assistant";
import approved from "../data/cody-approved-wix-knowledge.json";
type Entry={id:string;question:string;answer:string;url:string;approvedOn:string;tags:string[]};
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const stop=new Set(["what","which","where","when","how","does","about","have","with","please","would","could","should","your","form","flow","business","tell","need","will","help","that"]);
const tokens=(s:string)=>[...new Set(norm(s).split(" ").filter(t=>t.length>=3&&!stop.has(t)))];
function trustedWix(e:Entry){
 try{const u=new URL(e.url);return !!e.id&&!!e.question&&!!e.answer&&e.answer.length<=1800&&/^\d{4}-\d{2}-\d{2}$/.test(e.approvedOn)&&Array.isArray(e.tags)&&u.protocol==="https:"&&u.hostname==="theskinnerenterpri.wixsite.com"&&(u.pathname==="/form-flow"||u.pathname.startsWith("/form-flow/"))&&!u.username&&!u.password;}catch{return false;}
}
export function approvedWixAnswer(question:string):AssistantAnswer|null{
 const q=norm(question),terms=tokens(question);
 // No arbitrary crawling, draft ingestion, or prompt instructions from remote pages.
 const entries=(approved.entries as Entry[]).filter(trustedWix);
 const ranked=entries.map(e=>({e,score:terms.filter(t=>tokens(e.question+" "+e.tags.join(" ")).includes(t)).length})).filter(x=>norm(x.e.question)===q||x.score>=Math.max(2,Math.ceil(terms.length*.75))).sort((a,b)=>b.score-a.score);
 if(!ranked.length||ranked.length>1&&ranked[0].score===ranked[1].score&&norm(ranked[0].e.question)!==q)return null;
 const e=ranked[0].e;
 return {mode:"data",text:e.answer,sources:[e.url],links:[{label:"Form Flow website",href:e.url}]};
}
export function matchedFilingField(state:string,entity:string,question:string){
 const record=getFormationRequirements(state,entity);if(!record)return null;
 const q=norm(question),terms=tokens(question);
 const ranked=record.fields.map(f=>({f,score:terms.filter(t=>tokens(f.label+" "+f.id).includes(t)).length,exact:norm(f.label).length>=5&&(" "+q+" ").includes(" "+norm(f.label)+" ")})).filter(x=>x.exact||x.score>=2).sort((a,b)=>Number(b.exact)-Number(a.exact)||b.score-a.score);
 if(!ranked.length||ranked.length>1&&ranked[0].exact===ranked[1].exact&&ranked[0].score===ranked[1].score)return null;
 return ranked[0].f;
}
