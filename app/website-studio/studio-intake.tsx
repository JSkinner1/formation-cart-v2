"use client";
import {useState,useRef,useEffect,type ReactNode} from "react";
import {websiteKinds,relationshipKinds,websiteDetailDefinitions,websiteDetailKeys,websiteIntakeScreens,websiteIntakeStages,type WebsiteDetailKey,type Brief} from "@/lib/website-studio-policy";
import s from "./studio.module.css";
const stages=["Project","Goals","Features","Design","Review"];
const relationLabels:Record<string,string>={B2C:"My own business or project",B2B:"An established organization",B2B2C:"A sponsored participant"};
const fieldLabels:Record<keyof Brief,string>={kind:"Website type",relationship:"Customer relationship",formationAddOn:"Formation add-on interest",business:"Business / project name",goals:"Goals and intended outcomes",audience:"Target audience",pages:"Requested pages",features:"Functionality and integrations",style:"Design preferences",assets:"Available assets (describe only)",sponsor:"Sponsoring organization, if applicable",...(Object.fromEntries(Object.entries(websiteDetailDefinitions).map(([key,definition])=>[key,definition.label])) as Record<WebsiteDetailKey,string>)};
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
   {step===4&&<><dl className={s.review}>{(Object.keys(fieldLabels) as (keyof Brief)[]).filter(k=>(k!=="sponsor"||brief.sponsor.trim())&&(!(k in websiteDetailDefinitions)||Boolean(brief[k]))).map(k=><div key={k}><dt>{fieldLabels[k]}</dt><dd>{k==="relationship"?relationLabels[brief.relationship]:typeof brief[k]==="boolean"?(brief[k]?"Interested":"Not selected"):brief[k]||"Not supplied"}</dd></div>)}</dl><p className={s.note}>Use synthetic information only. The studio saves a private test brief; pricing and actual development are not authorized.</p></>}
   {error&&<p role="alert" className={s.error}>{error}</p>}
   <div className={s.actions}>{step>0&&<button type="button" disabled={busy} onClick={()=>go(step-1)}>← Back</button>}<button className={s.primary} disabled={busy||(step===4&&!enabled)} type="submit">{step===4?"Save test project brief":"Continue →"}</button></div>
  </form>
 </div>
}


/** Customer-only spatial presentation. Same Brief fields, eight topical stages and existing submission action. */
export function spatialStepIds(_brief:Brief){return [...websiteIntakeStages];}
export function SpatialIntake({brief,onChange,onSave,busy,enabled,onStepChange,status}:{brief:Brief;onChange:(b:Brief)=>void;onSave:()=>void;busy:boolean;enabled:boolean|null;onStepChange?:(step:number)=>void;status?:ReactNode}){
 const [id,setId]=useState("goals"),[error,setError]=useState("");const head=useRef<HTMLHeadingElement>(null),moved=useRef(false);
 const screens=websiteIntakeScreens(brief),index=Math.max(0,screens.findIndex(page=>page.id===id)),screen=screens[index],step=screen.stage,total=websiteIntakeStages.length;
 const siblings=screens.filter(page=>page.stage===step),part=siblings.findIndex(page=>page.id===screen.id)+1;
 useEffect(()=>{if(!screens.some(page=>page.id===id))setId("features");},[id,brief]);
 useEffect(()=>{if(moved.current)head.current?.focus({preventScroll:true});},[id]);
 useEffect(()=>{onStepChange?.(step);},[step,onStepChange]);
 function set<K extends keyof Brief>(k:K,v:Brief[K]){onChange({...brief,[k]:v});setError("");}
 function go(next:string){moved.current=true;setId(next);setError("");window.scrollTo({top:0,behavior:"auto"});}
 function validate(key:keyof Brief){if(key==="goals"&&!brief.goals.trim())return "Tell us a little about the website you want to build.";if(key==="business"&&!brief.business.trim())return "Enter your project name.";if(key==="sponsor"&&brief.relationship==="B2B2C"&&!brief.sponsor.trim())return "Enter the sponsoring organization.";return "";}
 function advance(){if(screen.id==="review"){for(const page of screens){for(const key of page.keys){const problem=validate(key);if(problem){go(page.id);setError(problem);return;}}}onSave();return;}for(const key of screen.keys){const problem=validate(key);if(problem){setError(problem);return;}}go(screens[index+1].id);}
 function input(k:"business"|"sponsor"|"audience"|"goals",max:number,placeholder:string){return <input className={s.spatialInput} id={"studio-"+k} aria-label={fieldLabels[k]} value={brief[k]} maxLength={max} placeholder={placeholder} onChange={e=>set(k,e.target.value)}/>;}
 function area(k:"pages"|"features"|"style"|"assets",max:number,placeholder:string){return <textarea className={s.spatialInput} id={"studio-"+k} aria-label={fieldLabels[k]} rows={2} value={brief[k]} maxLength={max} placeholder={placeholder} onChange={e=>set(k,e.target.value)}/>;}
 function suggestions(k:"pages"|"features"|"style",options:string[]){const selected=brief[k].split(",").map(v=>v.trim()).filter(Boolean);return <div className={s.chips} aria-label={"Suggestions for "+fieldLabels[k]}>{options.map(v=><button key={v} type="button" aria-pressed={selected.includes(v)} onClick={()=>{const next=(selected.includes(v)?selected.filter(x=>x!==v):[...selected,v]).join(", ");if(next.length<=600)set(k,next);}}>{selected.includes(v)?"✓ ":""}{v}</button>)}</div>;}
 function control(k:keyof Brief){
  if(k==="goals")return input("goals",1200,"e.g., a business website, product site, or campaign site");
  if(k==="kind")return <select className={s.spatialInput} id="studio-kind" aria-label="Website type" value={brief.kind} onChange={e=>set("kind",e.target.value)}>{websiteKinds.map(k=><option key={k}>{k}</option>)}</select>;
  if(k==="business")return input("business",100,"e.g., Studio North");
  if(k==="relationship")return <select className={s.spatialInput} id="studio-relationship" aria-label="Customer relationship" value={brief.relationship} onChange={e=>set("relationship",e.target.value)}>{relationshipKinds.map(k=><option key={k} value={k}>{relationLabels[k]}</option>)}</select>;
  if(k==="sponsor")return input("sponsor",200,"Organization name");
  if(k==="formationAddOn")return <label className={s.spatialToggle}><input type="checkbox" checked={brief.formationAddOn} onChange={e=>set("formationAddOn",e.target.checked)}/><span>Formation add-on interest <small>Optional. No charge or commitment.</small></span></label>;
  if(k==="audience")return input("audience",500,"Who is your ideal visitor? (optional)");
  if(k==="pages")return area("pages",600,"Choose suggestions or list your own pages (optional)");
  if(k==="features")return area("features",600,"Choose suggestions or describe custom functionality (optional)");
  if(k==="style")return area("style",600,"Colors, mood, typography or design references (optional)");
  if(k==="assets")return area("assets",400,"Logo, photographs, copy, existing domain — describe only (optional)");
  const detail=websiteDetailDefinitions[k as WebsiteDetailKey];if(!detail)return null;
  return <textarea className={s.spatialInput} id={"studio-"+k} aria-label={detail.label} rows={2} value={brief[k as WebsiteDetailKey]??""} maxLength={detail.max} placeholder={detail.placeholder} onChange={e=>set(k as WebsiteDetailKey,e.target.value)}/>;
 }
 return <div className={s.spatialQuestion+(screen.id!=="review"?" "+s.spatialGrouped:"")} data-intake-step={step} data-spatial-question={screen.id} data-stage-part={part}>
  <div className={s.spatialProgress}><span aria-label={"Stage "+(step+1)+" of "+total}>{String(step+1).padStart(2,"0")} <span>/ {String(total).padStart(2,"0")}</span><small className={s.spatialStageLabel}>{websiteIntakeStages[step]}{siblings.length>1?" · "+part+"/"+siblings.length:""}</small></span><div className={s.spatialTrack} aria-hidden="true"><span style={{width:((step+1)/total*100)+"%"}}/></div></div>
  <h2 ref={head} tabIndex={-1}>{screen.title}</h2>
  <form className={s.spatialForm} onSubmit={e=>{e.preventDefault();if(!busy)advance();}}>
   {screen.keys.map(k=><div key={k} className={s.spatialField} data-studio-field={k}>{k==="formationAddOn"?control(k):<><label htmlFor={"studio-"+k}>{fieldLabels[k]}{["goals","business","sponsor"].includes(k)?" *":""}</label>{control(k)}{k==="pages"?suggestions("pages",pageOptions):k==="features"?suggestions("features",featureOptions):k==="style"?suggestions("style",styleOptions):null}</>}</div>)}
   {screen.id==="review"&&<><dl className={s.review}>{(Object.keys(fieldLabels) as (keyof Brief)[]).filter(k=>(k!=="sponsor"||brief.relationship==="B2B2C"||brief.sponsor.trim())&&(!(k in websiteDetailDefinitions)||websiteDetailKeys(brief).includes(k as WebsiteDetailKey))).map(k=><div key={k}><dt>{fieldLabels[k]}</dt><dd>{k==="relationship"?relationLabels[brief.relationship]:typeof brief[k]==="boolean"?(brief[k]?"Interested":"Not selected"):brief[k]||"Not supplied"}</dd></div>)}</dl><p className={s.spatialNote}>Use synthetic information only. The studio saves a private test brief; pricing and actual development are not authorized.</p></>}
   {error&&<p role="alert" className={s.spatialNote}>{error}</p>}
   <div className={s.spatialActions}>{index>0&&<button className={s.spatialBack} type="button" disabled={busy} onClick={()=>go(screens[index-1].id)}>← Back</button>}<button className={s.spatialContinue} disabled={busy||(screen.id==="review"&&!enabled)} type="submit">{screen.id==="review"?"Save test project brief":"Continue →"}</button></div>
   {status}
  </form>
 </div>;
}
