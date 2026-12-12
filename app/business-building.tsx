"use client";
import {useState} from "react";
import GlassTower from "@/app/glass-tower";
import ReferenceBuilding from "@/app/reference-building";
export type BuildingDesign="reference"|"glass"|"classic";
import ClassicBuilding from "@/app/classic-building";
import {businessProgress,type ProgressInput} from "@/lib/business-progress";
export default function BusinessBuilding({input,compact=false,classic=false,design}:{input:ProgressInput;compact?:boolean;classic?:boolean;design?:BuildingDesign}){
 const progress=businessProgress(input);
 const selectedDesign=design??(classic||process.env.NEXT_PUBLIC_FORM_FLOW_CLASSIC_BUILDING==="true"?"classic":process.env.NEXT_PUBLIC_FORM_FLOW_BUILDING_DESIGN==="glass"?"glass":"reference");
 const [paused,setPaused]=useState(false);
 const finished=progress.completed===6&&progress.stage==="FORMATION_COMPLETE";
 const animated=progress.milestones.some(m=>m.state==="current"||m.state==="attention");
 const descriptions={complete:"Completed",current:"Current step",pending:"Upcoming",attention:"Action required"};
 return <section className={"ff-building-card"+(compact?" ff-building-compact":"")+(paused?" ff-building-paused":"")+(finished?" ff-building-finished":"")} aria-label="Business formation milestones">
  <div className="ff-building-heading"><div><p className="ff-building-kicker">YOUR BUSINESS, BUILT STEP BY STEP</p><h2>{finished?"Congratulations! Your business is formed.":"We’re building your business."}</h2></div><span className={"ff-customer-status ff-customer-"+progress.tone}>{progress.status}</span></div>
  <div className="ff-building-layout">
   <div className={"ff-building-art ff-building-"+progress.tone}>
    {selectedDesign==="classic"?<ClassicBuilding progress={progress}/>:selectedDesign==="glass"?<GlassTower progress={progress}/>:<ReferenceBuilding progress={progress}/>}
    <p className="ff-building-count"><strong>{progress.completed}</strong> of 6 milestones complete</p>
    {animated&&<button type="button" className="ff-building-motion" onClick={()=>setPaused(p=>!p)}>{paused?"Resume animation":"Pause animation"}</button>}
   </div>
   <div className="ff-building-checklist">{finished&&<div className="ff-building-award"><span>✓</span><strong>BUSINESS FORMED</strong><p>All six formation milestones are complete.</p></div>}<ol className="ff-building-milestones">{progress.milestones.map((m,i)=><li key={m.label} className={"ff-milestone ff-milestone-"+m.state} aria-current={m.state==="current"?"step":undefined}><span className="ff-milestone-marker" aria-hidden="true">{m.state==="complete"?"✓":m.state==="attention"?"!":i+1}</span><div><strong>{m.label}</strong><small>{m.detail}</small><span className="ff-milestone-state">{descriptions[m.state]}</span></div></li>)}</ol></div>
  </div>
  {progress.test&&<p className="ff-building-note">Development preview: the checkout milestone represents a simulation, not a real payment.</p>}
  {!progress.test&&input.checkoutStatus==="NOT_COLLECTED"&&<p className="ff-building-note">Payment has not been collected. Formation milestones reflect the information recorded in your account.</p>}
 </section>;
}
