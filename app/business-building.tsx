"use client";
import {useState} from "react";
import GlassTower from "@/app/glass-tower";
import SignatureHQ from "./glass/signature-hq";
import ReferenceBuilding from "@/app/reference-building";
export type BuildingDesign="reference"|"glass"|"classic";
import ClassicBuilding from "@/app/classic-building";
import {businessProgress,type ProgressInput} from "@/lib/business-progress";
export default function BusinessBuilding({input,compact=false,classic=false,design,signature=false}:{input:ProgressInput;compact?:boolean;classic?:boolean;design?:BuildingDesign;signature?:boolean}){
 const progress=businessProgress(input);
 const selectedDesign=design??(classic||process.env.NEXT_PUBLIC_FORM_FLOW_CLASSIC_BUILDING==="true"?"classic":process.env.NEXT_PUBLIC_FORM_FLOW_BUILDING_DESIGN==="glass"?"glass":"reference");
 const [paused,setPaused]=useState(false),[selectedFloor,setSelectedFloor]=useState<number|null>(null),[expanded,setExpanded]=useState(false);
 const finished=progress.completed===6&&progress.stage==="FORMATION_COMPLETE";
 const animated=progress.milestones.some(m=>m.state==="current"||m.state==="attention");
 const descriptions={complete:"Completed",current:"Current step",pending:"Upcoming",attention:"Action required"};
 const selected=selectedFloor===null?null:progress.milestones[selectedFloor];
 const destination=selectedFloor===0?"/notifications":selectedFloor===1?"/dashboard":selectedFloor===2?"#application":selectedFloor===3&&input.reviewStatus==="NEEDS_INFORMATION"?"#action-required":selectedFloor===5&&progress.completed===6?"/documents":"/notifications";
 return <section className={"ff-building-card"+(compact?" ff-building-compact":"")+(paused?" ff-building-paused":"")+(finished?" ff-building-finished":"")} aria-label="Business formation milestones" data-signature={signature?"true":undefined} data-expanded={signature?expanded:undefined}>
  <div className="ff-building-heading"><div><p className="ff-building-kicker">YOUR BUSINESS, BUILT STEP BY STEP</p><h2>{finished?"Congratulations! Your business is formed.":"We’re building your business."}</h2></div><span className={"ff-customer-status ff-customer-"+progress.tone}>{progress.status}</span></div>
  {signature&&<button type="button" className="phase7-progress-toggle" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?"Hide milestone details":"View building progress"} · {progress.completed}/6</button>}
  <div className="ff-building-layout">
   <div className={"ff-building-art ff-building-"+progress.tone}>
    {signature?<SignatureHQ progress={progress} onInspect={setSelectedFloor}/>:selectedDesign==="classic"?<ClassicBuilding progress={progress}/>:selectedDesign==="glass"?<GlassTower progress={progress}/>:<ReferenceBuilding progress={progress}/>}
    <p className="ff-building-count"><strong>{progress.completed}</strong> of 6 milestones complete</p>
    {animated&&<button type="button" className="ff-building-motion" onClick={()=>setPaused(p=>!p)}>{paused?"Resume animation":"Pause animation"}</button>}
   </div>
   <div className="ff-building-checklist">{signature&&<div className="phase7-ring" role="img" aria-label={progress.completed+" of six milestones complete"}><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="39" fill="none" stroke="currentColor" opacity=".15" strokeWidth="7"/><circle cx="50" cy="50" r="39" fill="none" stroke="var(--customer-color,#43b785)" strokeWidth="7" strokeLinecap="round" strokeDasharray={(2*Math.PI*39*progress.completed/6)+" "+(2*Math.PI*39)} transform="rotate(-90 50 50)"/><text x="50" y="55" textAnchor="middle" fill="currentColor" fontSize="17">{Math.round(progress.completed/6*100)}%</text></svg></div>}{finished&&<div className="ff-building-award"><span>✓</span><strong>BUSINESS FORMED</strong><p>All six formation milestones are complete.</p></div>}<ol className="ff-building-milestones">{progress.milestones.map((m,i)=><li key={m.label} className={"ff-milestone ff-milestone-"+m.state} aria-current={m.state==="current"?"step":undefined}><span className="ff-milestone-marker" aria-hidden="true">{m.state==="complete"?"✓":m.state==="attention"?"!":i+1}</span><div>{signature?<button type="button" className="phase7-floor-inspect" aria-pressed={selectedFloor===i} onClick={()=>setSelectedFloor(selectedFloor===i?null:i)}>{m.label}</button>:<strong>{m.label}</strong>}<small>{m.detail}</small><span className="ff-milestone-state">{descriptions[m.state]}</span></div></li>)}</ol>{signature&&selected&&<section className="phase7-floor-detail" aria-label="Selected milestone"><strong>{selected.label}</strong><p>{selected.detail}</p><small>{descriptions[selected.state]}</small><a className="ff-portal-button outline" href={destination}>Open related workspace</a><button type="button" className="phase7-floor-inspect" onClick={()=>setSelectedFloor(null)}>Close details</button></section>}</div>
  </div>
  {progress.test&&<p className="ff-building-note">Development preview: the checkout milestone represents a simulation, not a real payment.</p>}
  {!progress.test&&input.checkoutStatus==="NOT_COLLECTED"&&<p className="ff-building-note">Payment has not been collected. Formation milestones reflect the information recorded in your account.</p>}
 </section>;
}
