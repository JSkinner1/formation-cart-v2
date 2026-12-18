"use client";
import {useEffect,useRef,useState} from "react";
import {applyWebsiteCodyProposals,codyFieldGuides,codyFieldsForStage,codyNextField,codyValue,websiteCodyReply,type CodyField,type CodyProposal} from "@/lib/website-cody";
import type {Brief} from "@/lib/website-studio-policy";
import "../business-assistant.css";

type Turn={user:string;answer:string};
export default function WebsiteCody({brief,stage,onChange,busy}:{brief:Brief;stage:number;onChange:(brief:Brief)=>void;busy:boolean}){
 const [open,setOpen]=useState(false),[expanded,setExpanded]=useState(false),[input,setInput]=useState(""),[focus,setFocus]=useState<CodyField>("goals"),[turns,setTurns]=useState<Turn[]>([]),[pending,setPending]=useState<CodyProposal[]>([]),[selected,setSelected]=useState<CodyField[]>([]),[error,setError]=useState("");
 const launcher=useRef<HTMLButtonElement>(null),composer=useRef<HTMLTextAreaElement>(null),bottom=useRef<HTMLDivElement>(null),lastStage=useRef(stage);
 useEffect(()=>{if(lastStage.current!==stage){lastStage.current=stage;if(!pending.length){const next=codyFieldsForStage(brief,stage)[0];if(next)setFocus(next);}}},[stage,brief,pending.length]);
 useEffect(()=>{if(open&&!pending.length)composer.current?.focus({preventScroll:true});},[open,pending.length]);
 useEffect(()=>{if(open)bottom.current?.scrollIntoView({block:"nearest"});},[turns,pending,open]);
 function append(user:string,answer:string){setTurns(t=>[...t.slice(-29),{user,answer}]);}
 function close(){setOpen(false);setExpanded(false);requestAnimationFrame(()=>launcher.current?.focus());}
 function send(message:string){if(busy||pending.length||!message.trim())return;const result=websiteCodyReply(message,brief,focus);setInput("");setError("");append(result.blocked?"Private information omitted":message,result.text);if(result.focus)setFocus(result.focus);if(result.proposals.length){setPending(result.proposals);setSelected(result.proposals.map(p=>p.key));}}
 function discard(){setPending([]);setSelected([]);setError("");append("Discard proposed answers","No changes were made to your brief. You can continue chatting or edit the form directly.");}
 function approve(){if(busy)return;try{const accepted=pending.filter(p=>selected.includes(p.key)),next=applyWebsiteCodyProposals(brief,accepted);onChange(next);const nextField=codyNextField(next,accepted[accepted.length-1].key);if(nextField)setFocus(nextField);append("Approve selected answers","Your approved answers are now in the intake and Live Project Brief. Nothing has been submitted. "+(nextField?codyFieldGuides[nextField].prompt:"Review your intake before saving."));setPending([]);setSelected([]);setError("");}catch(e){setError(e instanceof Error?e.message:"Review the proposed answers again.");}}
 const fields=Object.entries(codyFieldGuides) as [CodyField,(typeof codyFieldGuides)[CodyField]][];
 return <aside className={"ff-ai so-cody"+(open?" ff-ai-open":"")+(expanded?" ff-ai-expanded":"")} aria-label="Cody website consultation" onKeyDown={e=>{if(e.key==="Escape"&&open)close();}}>
 {!open?<button ref={launcher} className="ff-ai-launch" type="button" aria-expanded="false" onClick={()=>setOpen(true)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 13v-2a9 9 0 0 1 18 0v2M3 13h3v6H4a1 1 0 0 1-1-1v-5Zm18 0h-3v6h2a1 1 0 0 0 1-1v-5Zm-3 6c0 2-2 3-5 3"/></svg><span><small>Need assistance?</small><strong>Ask Cody</strong></span><span aria-hidden="true">›</span></button>:
 <section className="ff-ai-panel" role="region" aria-label="Cody website conversation">
  <header className="ff-ai-header"><span className="ff-ai-avatar" aria-hidden="true">C</span><div className="ff-ai-identity"><strong>Cody</strong><small>Website project consultant · Guided assistance</small></div><div className="ff-ai-header-actions"><button type="button" aria-label={expanded?"Restore panel":"Expand panel"} onClick={()=>setExpanded(v=>!v)}>{expanded?"↙":"↗"}</button><button type="button" aria-label="Minimize Cody" onClick={close}>−</button></div></header>
  <div className="ff-ai-body">
   <div className="ff-ai-welcome"><strong>Let’s plan your website.</strong><p>Tell me about your idea or ask for recommendations. I’ll prepare answers for your approval. Your developer reviews the final brief.</p><small>Local guided consultation; no external AI model or chat storage. Never enter credentials or private identifiers.</small></div>
   <label>Discuss a project topic<select aria-label="Cody project topic" value={focus} disabled={Boolean(pending.length)||busy} onChange={e=>{const key=e.target.value as CodyField;setFocus(key);append("Discuss "+codyFieldGuides[key].label,codyFieldGuides[key].prompt);}}>{fields.map(([key,def])=><option key={key} value={key}>{def.label}</option>)}</select></label>
   {!turns.length&&<p>{codyFieldGuides[focus].prompt}</p>}
   <div className="ff-ai-choices"><button type="button" disabled={Boolean(pending.length)||busy} onClick={()=>send("Suggest pages for my website")}>Suggest pages</button><button type="button" disabled={Boolean(pending.length)||busy} onClick={()=>send("Recommend website features")}>Suggest features</button><button type="button" disabled={Boolean(pending.length)||busy} onClick={()=>send("Suggest a design direction")}>Design guidance</button><button type="button" disabled={Boolean(pending.length)||busy} onClick={()=>send("Guide me")}>Guide me</button></div>
   <div role="log" aria-label="Website consultation conversation" aria-live="polite">{turns.map((t,i)=><div className="ff-ai-turn" key={i}><div className="ff-ai-user">{t.user}</div><div className="ff-ai-message"><p>{t.answer}</p></div></div>)}</div>
   {pending.length>0&&<section className="ff-ai-message" aria-label="Review Cody's proposed answers"><strong>Review proposed answers</strong><p>Only selected answers will update your intake. Review any replacement before approving.</p>{pending.map(p=><label key={p.key}><input type="checkbox" checked={selected.includes(p.key)} onChange={e=>setSelected(v=>e.target.checked?[...v,p.key]:v.filter(k=>k!==p.key))}/>{codyFieldGuides[p.key].label}<small>Current: {codyValue(p.key,p.before)}</small><p>Proposed: {codyValue(p.key,p.value)}</p></label>)}<button type="button" disabled={!selected.length||busy} onClick={approve}>Approve selected answers</button> <button type="button" onClick={discard}>Discard suggestions</button>{error&&<p role="alert">{error}</p>}</section>}
   <div ref={bottom}/>
  </div>
  <footer className="ff-ai-footer"><form onSubmit={e=>{e.preventDefault();send(input);}}><textarea ref={composer} aria-label="Ask Cody about your website" placeholder={pending.length?"Approve or discard suggestions first":"Tell Cody about your project…"} value={input} maxLength={1600} disabled={Boolean(pending.length)||busy} onChange={e=>setInput(e.target.value)}/><button type="submit" disabled={!input.trim()||Boolean(pending.length)||busy} aria-label="Send">↑</button></form><small>Answers enter your brief only after approval; submission remains your decision.</small></footer>
 </section>}
 </aside>;
}
