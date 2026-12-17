"use client";
import {useState,useRef,useEffect} from "react";
import {websiteKinds,relationshipKinds,type Brief} from "@/lib/website-studio-policy";
import s from "./studio.module.css";
const stages=["Project","Goals","Features","Design","Review"];
const relationLabels:Record<string,string>={B2C:"My own business or project",B2B:"An established organization",B2B2C:"A sponsored participant"};
const fieldLabels:Record<keyof Brief,string>={kind:"Website type",relationship:"Customer relationship",formationAddOn:"Formation add-on interest",business:"Business / project name",goals:"Goals and intended outcomes",audience:"Target audience",pages:"Requested pages",features:"Functionality and integrations",style:"Design preferences",assets:"Available assets (describe only)",sponsor:"Sponsoring organization, if applicable"};
const titles=["Let’s build something extraordinary.","What’s your vision for your website?","What should your website be able to do?","Let’s define your digital identity.","Review your project"];
const descriptions=["Choose a service and tell us a little about your project.","Help us understand your audience and the outcome you want.","Choose a few starting points or describe a custom requirement.","Share your creative direction and the materials you have.","Confirm the brief before sending it to our test studio."];
const pageOptions=["Home","About","Services","Contact","Portfolio","Shop","Booking","Blog"];
const featureOptions=["Contact form","Online store","Appointments","Member accounts","Payments","Newsletter","Analytics","Integrations"];
const styleOptions=["Minimal","Editorial","Luxury","Bold","Creative","Modern"];
export default function StudioIntake({brief,onChange,onSave,busy,enabled,onStepChange}:{brief:Brief;onChange:(b:Brief)=>void;onSave:()=>void;busy:boolean;enabled:boolean|null;onStepChange?:(step:number)=>void}){
 const [step,setStep]=useState(0),[error,setError]=useState("");const head=useRef<HTMLHeadingElement>(null),moved=useRef(false);
 useEffect(()=>{if(moved.current)head.current?.focus();},[step]);
 function set<K extends keyof Brief>(k:K,v:Brief[K]){onChange({...brief,[k]:v});setError("");}
 function go(n:number){moved.current=true;setStep(n);onStepChange?.(n);setError("");}
 function validate(n:number){if(n===0&&(!brief.business.trim()||(brief.relationship==="B2B2C"&&!brief.sponsor.trim())))return "Enter your project name and, for a sponsored project, the organization.";if(n===1&&!brief.goals.trim())return "Tell us at least one goal for your website.";return "";}
 function advance(){const problem=validate(step);if(problem){setError(problem);return;}go(Math.min(4,step+1));}
 function submit(){for(let i=0;i<4;i++){const problem=validate(i);if(problem){go(i);setError(problem);return;}}onSave();}
 function input(k:"business"|"sponsor"|"audience",max:number,placeholder:string,required=false){return <label className={s.field}><span>{fieldLabels[k]}{required&&<span className={s.required}> *</span>}</span><input id={"studio-"+k} aria-label={fieldLabels[k]} value={brief[k]} maxLength={max} placeholder={placeholder} required={required} onChange={e=>set(k,e.target.value)}/></label>}
 function area(k:"goals"|"pages"|"features"|"style"|"assets",max:number,placeholder:string,required=false){return <label className={s.field}><span>{fieldLabels[k]}{required&&<span className={s.required}> *</span>}</span><textarea id={"studio-"+k} aria-label={fieldLabels[k]} rows={2} value={brief[k]} maxLength={max} placeholder={placeholder} required={required} onChange={e=>set(k,e.target.value)}/></label>}
 function suggestions(k:"pages"|"features"|"style",options:string[]){const selected=brief[k].split(",").map(v=>v.trim());return <div className={s.chips} aria-label={"Suggestions for "+fieldLabels[k]}>{options.map(v=><button key={v} type="button" aria-pressed={selected.includes(v)} onClick={()=>{const items=selected.filter(Boolean);const next=(items.includes(v)?items.filter(x=>x!==v):[...items,v]).join(", ");if(next.length<=600)set(k,next);}}>{selected.includes(v)?"✓ ":""}{v}</button>)}</div>}
 return <div className={s.intake} data-intake-step={step}>
  <ol className={s.steps} aria-label="Website intake progress">{stages.map((v,i)=><li key={v} aria-current={i===step?"step":undefined}><button type="button" disabled={busy||i>step} onClick={()=>go(i)}><span>{i<step?"✓":String(i+1).padStart(2,"0")}</span>{v}</button></li>)}</ol>
  <div className={s.track} aria-hidden="true"><span style={{width:(step+1)*20+"%"}}/></div>
  <div className={s.stepHeading}><p>STEP {String(step+1).padStart(2,"0")} / 05</p><h2 ref={head} tabIndex={-1}>{titles[step]}</h2><p>{step>0&&brief.business.trim()?<><strong className={s.projectName}>{brief.business.trim()}</strong>{" · "}</>:null}{descriptions[step]}</p></div>
  <form onSubmit={e=>{e.preventDefault();if(step===4)submit();else advance();}} className={s.form}>
   {step===0&&<><label className={s.field}>Website type<select value={brief.kind} onChange={e=>set("kind",e.target.value)}>{websiteKinds.map(k=><option key={k}>{k}</option>)}</select></label>{input("business",100,"e.g. Studio North",true)}<label className={s.field}>Customer relationship<select value={brief.relationship} onChange={e=>set("relationship",e.target.value)}>{relationshipKinds.map(k=><option key={k} value={k}>{relationLabels[k]}</option>)}</select></label>{brief.relationship==="B2B2C"&&input("sponsor",200,"Organization name",true)}<label className={s.toggle}><input type="checkbox" checked={brief.formationAddOn} onChange={e=>set("formationAddOn",e.target.checked)}/><span><strong>Formation add-on interest</strong><small>Optional. No charge or commitment.</small></span></label></>}
   {step===1&&<>{area("goals",1200,"e.g. attract clients, showcase work, sell products",true)}{input("audience",500,"Who is your ideal visitor?")}</>}
   {step===2&&<><div>{suggestions("pages",pageOptions)}{area("pages",600,"Choose suggestions or list your own pages")}</div><div>{suggestions("features",featureOptions)}{area("features",600,"Choose suggestions or describe custom functionality")}</div></>}
   {step===3&&<><div>{suggestions("style",styleOptions)}{area("style",600,"Colors, mood, typography or design references")}</div>{area("assets",400,"Logo, photographs, copy, existing domain — describe only")}</>}
   {step===4&&<><dl className={s.review}>{(Object.keys(fieldLabels) as (keyof Brief)[]).filter(k=>k!=="sponsor"||brief.sponsor.trim()).map(k=><div key={k}><dt>{fieldLabels[k]}</dt><dd>{k==="relationship"?relationLabels[brief.relationship]:typeof brief[k]==="boolean"?(brief[k]?"Interested":"Not selected"):brief[k]||"Not supplied"}</dd></div>)}</dl><p className={s.note}>Use synthetic information only. The studio saves a private test brief; pricing and actual development are not authorized.</p></>}
   {error&&<p role="alert" className={s.error}>{error}</p>}
   <div className={s.actions}>{step>0&&<button type="button" disabled={busy} onClick={()=>go(step-1)}>← Back</button>}<button className={s.primary} disabled={busy||(step===4&&!enabled)} type="submit">{step===4?"Save test project brief":"Continue →"}</button></div>
  </form>
 </div>
}
