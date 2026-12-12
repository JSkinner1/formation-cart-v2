"use client";
import {useState} from "react";
import {businessProgress,type ProgressInput} from "@/lib/business-progress";
export default function BusinessBuilding({input,compact=false}:{input:ProgressInput;compact?:boolean}){
 const progress=businessProgress(input);
 const [paused,setPaused]=useState(false);
 const animated=progress.milestones.some(m=>m.state==="current"||m.state==="attention");
 const descriptions={complete:"Completed",current:"Current step",pending:"Upcoming",attention:"Action required"};
 return <section className={"ff-building-card"+(compact?" ff-building-compact":"")+(paused?" ff-building-paused":"")} aria-label="Business formation milestones">
  <div className="ff-building-heading"><div><p className="ff-building-kicker">YOUR BUSINESS, BUILT STEP BY STEP</p><h2>We’re building your business.</h2></div><span className={"ff-customer-status ff-customer-"+progress.tone}>{progress.status}</span></div>
  <div className="ff-building-layout">
   <div className={"ff-building-art ff-building-"+progress.tone}>
    <svg viewBox="0 0 250 300" role="img" aria-label={progress.completed+" of 6 milestones completed"} className="ff-building-svg">
     <path d="M27 277H223M40 284H210" fill="none" stroke="#c2c9c5" strokeWidth="1.5"/>
     <path d="M68 60L164 60 188 43 188 261 164 277 68 277Z" fill="#e5e8e4" stroke="#88958b" strokeWidth="1.5"/>
     <path d="M68 60L92 43H188L164 60Z" fill="#f5f5ef" stroke="#88958b" strokeWidth="1.5"/>
     <path d="M110 43V29H145V43M128 29V17" fill="none" stroke="#88958b" strokeWidth="1.5" strokeLinecap="round"/>
     {progress.milestones.map((m,i)=>{const y=241-i*36;return <g key={m.label} className={"ff-building-floor ff-floor-"+m.state}>
      <path d={`M164 ${y}L188 ${y-17}V${y+16}L164 ${y+33}Z`} className="ff-floor-side"/>
      <rect x="68" y={y} width="96" height="33" rx="1" className="ff-floor-face"/>
      <path d={`M76 ${y+7}H98V${y+26}H76ZM105 ${y+7}H127V${y+26}H105ZM134 ${y+7}H156V${y+26}H134Z`} className="ff-floor-windows"/>
      <path d={`M173 ${y+2}L181 ${y-4}V${y+15}L173 ${y+21}Z`} className="ff-floor-windows"/>
     </g>})}
     <path d="M65 59H165L190 41M65 276H165L190 260" stroke="#29372f" strokeWidth="2" strokeLinecap="round" fill="none"/>
    </svg>
    <p className="ff-building-count"><strong>{progress.completed}</strong> of 6 milestones complete</p>
    {animated&&<button type="button" className="ff-building-motion" onClick={()=>setPaused(p=>!p)}>{paused?"Resume animation":"Pause animation"}</button>}
   </div>
   <ol className="ff-building-milestones">{progress.milestones.map((m,i)=><li key={m.label} className={"ff-milestone ff-milestone-"+m.state} aria-current={m.state==="current"?"step":undefined}><span className="ff-milestone-marker" aria-hidden="true">{m.state==="complete"?"✓":m.state==="attention"?"!":i+1}</span><div><strong>{m.label}</strong><small>{m.detail}</small><span className="ff-milestone-state">{descriptions[m.state]}</span></div></li>)}</ol>
  </div>
  {progress.test&&<p className="ff-building-note">Development preview: the checkout milestone represents a simulation, not a real payment.</p>}
  {!progress.test&&input.checkoutStatus==="NOT_COLLECTED"&&<p className="ff-building-note">Payment has not been collected. Formation milestones reflect the information recorded in your account.</p>}
 </section>;
}
