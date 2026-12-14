"use client";
import {useEffect,useState,useRef} from "react";
import {usePathname} from "next/navigation";
import {STATES,ENTITY_TYPES,PACKAGE_NAMES} from "@/lib/pricing";
import type {AssistantQuoteView} from "@/lib/assistant-quote";
import type {AssistantAnswer,Topic} from "@/lib/business-assistant";
import "./business-assistant.css";
// Keep staff test options in sync with the server's allowlist without bundling filing records.
const staffQuestions=["How can a new business organize its operating procedures?","What categories should a startup budget include?","How can a business prepare to compare bank accounts?","How can a small business organize its formation and operating records?"];
function visible(field:{requiredWhen?:string},values:Record<string,string>){if(!field.requiredWhen)return true;const [id,v]=field.requiredWhen.split("=");return values[id]===v||(v==="true"&&values[id]==="yes")||(v==="false"&&values[id]==="no");}
const usd=(n:number)=>"$"+n.toFixed(2);
function QuoteCard({view,active,values,setValues,onRecalculate,busy}:{view:AssistantQuoteView;active:boolean;values:Record<string,string>;setValues:(v:Record<string,string>)=>void;onRecalculate:()=>void;busy:boolean}){
 const q=view.quote,dirty=JSON.stringify(values)!==JSON.stringify(view.values);
 function handoff(){try{sessionStorage.setItem("form-flow:assistant-quote:v1",JSON.stringify({...view.handoff,expiresAt:Date.now()+30*60*1000}));}catch{/* Selection remains in URL; review will ask again. */}}
 return <section className="ff-ai-quote"><strong>{view.handoff.stateCode} · {view.handoff.entityType} · {view.handoff.packageName}</strong>
 {active&&view.fields.length>0&&<form onSubmit={e=>{e.preventDefault();onRecalculate();}}>{view.fields.filter(f=>visible(f,values)).map(f=><label key={f.id}>{f.label}{f.type==="select"||f.type==="boolean"?<select disabled={busy} value={values[f.id]??""} onChange={e=>setValues({...values,[f.id]:e.target.value})}><option value="">Choose an option</option>{(f.type==="boolean"?["yes","no"]:f.options??[]).map(v=><option key={v} value={v}>{v==="yes"?"Yes":v==="no"?"No":v}</option>)}</select>:<input disabled={busy} type="number" min={f.minimum??0} step={f.type==="integer"?1:"any"} value={values[f.id]??""} onChange={e=>setValues({...values,[f.id]:e.target.value})}/>}
 {f.help&&<small>{f.help}</small>}</label>)}<button disabled={busy}>Calculate updated quote</button></form>}
 {q.ready&&(view.status==="ready"||view.status==="test-estimate")?<dl>{q.lineItems.map(i=><div key={i.id}><dt>{i.label}</dt><dd>{usd(i.amount)}</dd></div>)}<div><dt>Government fees</dt><dd>{usd(q.governmentFee)}</dd></div><div><dt>Included fee coverage</dt><dd>−{usd(q.includedCoverage)}</dd></div><div><dt>Package service price</dt><dd>{usd(q.packagePrice)}</dd></div><div className="ff-ai-total"><dt>{view.status==="test-estimate"?"Test estimate":"Calculated total"}</dt><dd>{usd(q.total)}</dd></div></dl>:<><p>Final total pending.</p>{view.plan&&<dl>{view.plan.lineItems.map(i=><div key={i.id}><dt>{i.label}</dt><dd>{i.amount!==null?usd(i.amount):i.estimate!==undefined?usd(i.estimate)+" estimate":"Pending"}</dd></div>)}</dl>}</>}
 <details><summary>Compare packages for these facts</summary><dl>{view.alternatives.map(p=><div key={p.packageName}><dt>{p.packageName}</dt><dd>{p.total===null?usd(p.packagePrice)+" base; total pending":usd(p.total)+(p.provisional?" test estimate":" total")}</dd></div>)}</dl></details>
 {active&&(dirty?<small>Recalculate to continue with your updated answers.</small>:<a className="ff-ai-continue" href={view.href} onClick={handoff}>{view.status==="ready"||view.status==="test-estimate"?"Continue with this quote":view.status==="facts-required"?"Continue on the formation page":"Continue to staff quote review"}</a>)}
 </section>;
}
const choices:[Topic,string][]=[["entities","Compare business types"],["packages","Compare packages"],["pricing","Calculate formation costs"],["requirements","State filing requirements"],["next-steps","Help me get started"],["status","Check my formation progress"],["resources","Explore my business resources"]];
type ChatEntry={label:string;answer:AssistantAnswer};
export default function BusinessAssistant(){
 const path=usePathname(),[enabled,setEnabled]=useState(false),[ai,setAi]=useState(false),[open,setOpen]=useState(false),[expanded,setExpanded]=useState(false);
 const [state,setState]=useState(""),[entity,setEntity]=useState(""),[pkg,setPkg]=useState(""),[question,setQuestion]=useState(""),[staffQuestion,setStaffQuestion]=useState(""),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[messages,setMessages]=useState<ChatEntry[]>([]),[error,setError]=useState(""),[fields,setFields]=useState<{id:string;label:string}[]>([]),[fieldId,setFieldId]=useState(""),[feeFacts,setFeeFacts]=useState<Record<string,string>>({}),[lastTopic,setLastTopic]=useState<Topic|undefined>(),[business,setBusiness]=useState(""),[nickname,setNickname]=useState(""),[personal,setPersonal]=useState(false);
 const requestEpoch=useRef(0),composer=useRef<HTMLTextAreaElement>(null),launcher=useRef<HTMLButtonElement>(null),bottom=useRef<HTMLDivElement>(null);
 const supported=path==="/"||["/dashboard","/resources","/documents","/notifications"].includes(path);
 const accountPage=path!=="/"&&supported;
 useEffect(()=>{let live=true;if(!supported)return;fetch("/api/business-assistant",{cache:"no-store"}).then(r=>r.json()).then(d=>{if(live){setEnabled(d.enabled===true);setAi(d.aiStaffPreview===true)}}).catch(()=>{if(live)setEnabled(false)});return()=>{live=false};},[path,open,supported]);
 // Public and account contexts never share a transcript. Within a page, minimize preserves it.
 useEffect(()=>{requestEpoch.current++;setBusy(false);setMessages([]);setQuestion("");setStaffQuestion("");setConsent(false);setError("");setFields([]);setFieldId("");setFeeFacts({});setLastTopic(undefined);setBusiness("");setNickname("");setPersonal(false);setState("");setEntity("");setPkg("");if(!supported)setOpen(false);},[path,supported]);
 useEffect(()=>{if(open&&!busy)composer.current?.focus({preventScroll:true});},[open,busy]);
 useEffect(()=>{if(open)bottom.current?.scrollIntoView({block:"nearest"});},[messages,busy,open]);
 function clear(){requestEpoch.current++;setBusy(false);setMessages([]);setQuestion("");setError("");setFields([]);setFieldId("");setFeeFacts({});setLastTopic(undefined);}
 function close(){setOpen(false);setExpanded(false);requestAnimationFrame(()=>launcher.current?.focus());}
 function changeSelection(kind:"state"|"entity"|"package",v:string){if(kind==="state")setState(v);if(kind==="entity")setEntity(v);if(kind==="package")setPkg(v);setFields([]);setFieldId("");setFeeFacts({});}
 async function ask(topic:Topic,label:string,typed?:string){
  if(busy)return;
  const epoch=++requestEpoch.current;setBusy(true);setError("");
  const selection={...(state?{state}:{}),...(entity?{entity}:{}),...(pkg?{packageName:pkg}:{})};
  try{
   const body={topic,...selection,...(topic==="general"?{question:staffQuestion,consent}:topic==="conversation"?{question:typed,previousTopic:lastTopic,feeFacts}:topic==="questionnaire"&&fieldId?{fieldId}:topic==="pricing"?{feeFacts}:{})};
   const r=await fetch("/api/business-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});const d=await r.json();if(epoch!==requestEpoch.current)return;
   if(r.status===401){setMessages(m=>[...m.slice(-29),{label,answer:{mode:"guide",text:"Please sign in to view your own application or business resources.",sources:[],links:[{label:"Sign in",href:"/login?returnTo=%2Fdashboard"}]}}]);return;}
   if(!r.ok||!d.answer)throw Error(d.error||"Cody is temporarily unavailable.");
   const a=d.answer as AssistantAnswer;
   if(topic==="personalize"){setBusiness(a.businessName??"");setPersonal(Boolean(a.businessName));return;}
   if(a.conversation){const sel=a.conversation.selection;setState(sel.state??"");setEntity(sel.entity??"");setPkg(sel.packageName??"");setLastTopic(a.conversation.topic);if(sel.state!==state||sel.entity!==entity)setFeeFacts({});}
   else if(topic!=="general")setLastTopic(topic);
   if(a.quoteView)setFeeFacts(a.quoteView.values);
   if(a.fields){setFields(a.fields);setFieldId("");}
   setMessages(m=>[...m.slice(-29),{label,answer:a}]);if(topic==="general"){setStaffQuestion("");setConsent(false);}
  }catch(e){if(epoch===requestEpoch.current)setError(e instanceof Error?e.message:"Cody is temporarily unavailable.");}finally{if(epoch===requestEpoch.current)setBusy(false);}
 }
 function send(){const text=question.trim();if(text.length<3||busy)return;setQuestion("");void ask("conversation",text,text);}
 if(!enabled||!supported)return null;
 const displayName=nickname.trim()||"Cody";
 return <aside className={"ff-ai"+(open?" ff-ai-open":"")+(expanded?" ff-ai-expanded":"")} aria-label="Cody, Form Flow assistant" onKeyDown={e=>{if(e.key==="Escape"&&open)close();}}>
 {!open?<button ref={launcher} className="ff-ai-launch" type="button" onClick={()=>setOpen(true)} aria-expanded={false}><span className="ff-ai-avatar">C</span><span><strong>Ask Cody</strong><small>Your Form Flow assistant</small></span><span aria-hidden="true">↗</span></button>:
 <section className="ff-ai-panel" role="region" aria-label="Cody conversation">
 <header className="ff-ai-header"><span className="ff-ai-avatar">C</span><div className="ff-ai-identity"><strong>{displayName}</strong><small>Form Flow Guide · AI assistant</small>{personal&&business&&<small className="ff-ai-business">Building {business}</small>}</div><div className="ff-ai-header-actions"><button type="button" title={expanded?"Restore panel":"Expand panel"} aria-label={expanded?"Restore panel":"Expand panel"} onClick={()=>setExpanded(v=>!v)}>{expanded?"↙":"↗"}</button><button type="button" aria-label="Minimize Cody" title="Minimize" onClick={close}>−</button></div></header>
 <div className="ff-ai-body">
 <div className="ff-ai-welcome"><strong>Hi, I'm Cody.</strong><p>I'm your personal Form Flow assistant. Whether you're starting your first business or building your next one, I'm here to help. What are we building today?</p><small>AI-assisted guidance, not legal or tax advice. Please don't share private identifiers.</small></div>
 {accountPage&&<details className="ff-ai-personal"><summary>Make Cody your business builder (optional)</summary><button type="button" disabled={busy} onClick={()=>void ask("personalize","Personalize Cody")}>Use my saved business name</button>{personal&&business&&<p>Your {business} business builder</p>}<label>Assistant nickname (this page only)<input maxLength={30} value={nickname} onChange={e=>setNickname(e.target.value)} placeholder="Cody"/></label><button type="button" onClick={()=>{setPersonal(false);setBusiness("");setNickname("");}}>Reset personalization</button></details>}
 <details className="ff-ai-context"><summary>Formation details {state&&entity?"· "+state+" "+entity:"(optional)"}</summary><div className="ff-ai-select"><label>Jurisdiction<select value={state} disabled={busy} onChange={e=>changeSelection("state",e.target.value)}><option value="">Choose state or territory</option>{STATES.map(([s,n])=><option key={s} value={s}>{n}</option>)}</select></label><label>Entity<select value={entity} disabled={busy} onChange={e=>changeSelection("entity",e.target.value)}><option value="">Choose entity</option>{ENTITY_TYPES.map(n=><option key={n}>{n}</option>)}</select></label><label>Package<select value={pkg} disabled={busy} onChange={e=>changeSelection("package",e.target.value)}><option value="">Choose package</option>{PACKAGE_NAMES.map(n=><option key={n}>{n}</option>)}</select></label></div></details>
 {!messages.length&&<div className="ff-ai-choices">{choices.filter(([t])=>accountPage||!["status","resources"].includes(t)).map(([t,l])=><button key={t} type="button" disabled={busy} onClick={()=>void ask(t==="pricing"?"conversation":t,l,t==="pricing"?"How much will my formation cost?":undefined)}>{l}</button>)}</div>}
 <div className="ff-ai-thread" aria-live="polite" aria-relevant="additions text">{messages.map((m,i)=><div key={i} className="ff-ai-turn"><div className="ff-ai-user">{m.label}</div><div className="ff-ai-message"><small>{displayName} · {m.answer.mode==="data"?"Form Flow data":m.answer.mode==="ai"?"AI test":"Form Flow guidance"}</small><p>{m.answer.text}</p>{m.answer.quoteView&&<QuoteCard view={m.answer.quoteView} active={i===messages.length-1&&m.answer.quoteView.handoff.stateCode===state&&m.answer.quoteView.handoff.entityType===entity&&m.answer.quoteView.handoff.packageName===pkg} values={feeFacts} setValues={setFeeFacts} onRecalculate={()=>void ask("pricing","Updated formation quote")} busy={busy}/>}
 {m.answer.sources.length>0&&<details><summary>Official references ({m.answer.sources.length})</summary>{m.answer.sources.map((s,j)=><a key={s} href={s} target="_blank" rel="noreferrer">Filing reference {j+1}</a>)}</details>}{m.answer.links?.map(l=><a key={l.href} href={l.href}>{l.label}</a>)}</div></div>)}
 {busy&&<p role="status">Cody is checking…</p>}{error&&<p role="alert">{error}</p>}</div>
 {fields.length>0&&<div className="ff-ai-fields"><label>Questionnaire field help<select disabled={busy} value={fieldId} onChange={e=>setFieldId(e.target.value)}><option value="">Choose a field</option>{fields.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label><button disabled={busy||!fieldId} type="button" onClick={()=>void ask("questionnaire","Explain "+(fields.find(f=>f.id===fieldId)?.label??"field"))}>Explain field</button></div>}
 {ai&&<details><summary>Staff-only model test</summary><form onSubmit={e=>{e.preventDefault();void ask("general",staffQuestion);}}><label>Test question<select required value={staffQuestion} onChange={e=>setStaffQuestion(e.target.value)}><option value="">Select a synthetic test question</option>{staffQuestions.map(q=><option key={q}>{q}</option>)}</select></label><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> Synthetic question only; I consent to external AI processing.</label><button disabled={busy||!consent||!staffQuestion}>Ask AI</button></form></details>}
 <div ref={bottom}/></div>
 <footer className="ff-ai-footer"><form onSubmit={e=>{e.preventDefault();send();}}><textarea ref={composer} aria-label="Message Cody" rows={2} maxLength={800} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask Cody about your business…" onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send();}}}/><button aria-label="Send message" disabled={busy||question.trim().length<3} type="submit">↑</button></form><div><small>Form Flow knowledge preview · No live payments</small><button type="button" disabled={busy} onClick={clear}>New chat</button></div></footer>
 </section>}</aside>;
}
