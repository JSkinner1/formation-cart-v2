import {getFormationRequirements} from "./formation-requirements";
import type {AssistantAnswer} from "./business-assistant";
import local from "../data/cody-form-flow-knowledge.json";
import approved from "../data/cody-approved-wix-knowledge.json";
import {validateWixKnowledgeManifest,normalizeKnowledgeQuestion} from "./cody-wix-manifest";
const norm=normalizeKnowledgeQuestion;
const stop=new Set(["what","which","where","when","how","does","about","have","with","please","would","could","should","your","form","flow","business","tell","need","will","help","that"]);
const tokens=(s:string)=>[...new Set(norm(s).split(" ").filter(t=>t.length>=3&&!stop.has(t)))];

export function approvedWixAnswer(question:string):AssistantAnswer|null{
 const q=norm(question),terms=tokens(question);
 // No arbitrary crawling, draft ingestion, or prompt instructions from remote pages.
 let entries;try{entries=validateWixKnowledgeManifest(approved);}catch{return null;}
 const ranked=entries.map(e=>({e,score:terms.filter(t=>tokens(e.question+" "+e.tags.join(" ")).includes(t)).length})).filter(x=>norm(x.e.question)===q||x.score>=Math.max(2,Math.ceil(terms.length*.75))).sort((a,b)=>b.score-a.score);
 if(!ranked.length||ranked.length>1&&ranked[0].score===ranked[1].score&&norm(ranked[0].e.question)!==q)return null;
 const e=ranked[0].e;
 return {mode:"data",text:e.answer,sources:[e.url],links:[{label:"Form Flow website",href:e.url}]};
}
export const publicKnowledgeEntries=local.entries;
export function localKnowledgeAnswer(question:string):AssistantAnswer|null{
 const q=norm(question);
 const entry=publicKnowledgeEntries.find(e=>[e.question,...e.aliases].some(s=>norm(s)===q));
 return entry?{mode:"data",text:entry.answer,sources:[],links:[{label:"Frequently asked questions",href:"/faq#"+entry.id},...(entry.href!=="/"?[{label:"Form Flow information",href:entry.href}]:[])]}:null;
}
export function publicKnowledgeById(id:string):AssistantAnswer|null{
 const entry=publicKnowledgeEntries.find(e=>e.id===id);
 return entry?{mode:"data",text:entry.answer,sources:[],links:[{label:"Frequently asked questions",href:"/faq#"+entry.id},...(entry.href!=="/"?[{label:"Form Flow information",href:entry.href}]:[])]}:null;
}
export function matchedFilingField(state:string,entity:string,question:string){
 const record=getFormationRequirements(state,entity);if(!record)return null;
 const q=norm(question),terms=tokens(question);
 const ranked=record.fields.map(f=>({f,score:terms.filter(t=>tokens(f.label+" "+f.id).includes(t)).length,exact:norm(f.label).length>=5&&(" "+q+" ").includes(" "+norm(f.label)+" ")})).filter(x=>x.exact||x.score>=2).sort((a,b)=>Number(b.exact)-Number(a.exact)||b.score-a.score);
 if(!ranked.length||ranked.length>1&&ranked[0].exact===ranked[1].exact&&ranked[0].score===ranked[1].score)return null;
 return ranked[0].f;
}
