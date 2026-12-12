"use client";
import {useState} from "react";
import BusinessBuilding,{type BuildingDesign} from "@/app/business-building";
import type {ProgressInput} from "@/lib/business-progress";
const base:ProgressInput={accountReady:true,checkoutStatus:"SIMULATED",applicationStatus:"SUBMITTED",reviewStatus:"PENDING_REVIEW",formationStatus:"NOT_FILED"};
const cases:{label:string;input:ProgressInput}[]=[
 {label:"Awaiting account setup",input:{accountReady:false,checkoutStatus:"SIMULATED"}},
 {label:"Application in progress",input:{...base,applicationStatus:"DRAFT"}},
 {label:"Ready for review",input:base},
 {label:"Formation processing",input:{...base,reviewStatus:"APPROVED"}},
 {label:"Awaiting government approval",input:{...base,reviewStatus:"APPROVED",formationStatus:"FILED"}},
 {label:"Formation complete",input:{...base,reviewStatus:"APPROVED",formationStatus:"ACCEPTED"}},
 {label:"Action required",input:{...base,reviewStatus:"NEEDS_INFORMATION"}}
];
export default function BuildingDemo(){
 const [stage,setStage]=useState(5),[design,setDesign]=useState<BuildingDesign>("reference");
 return <main className="ff-design-preview"><p>FORM FLOW · DESIGN PREVIEW</p><h1>Business building tracker</h1><p>Illustrative milestones only. No customer records, actual payments or filings are changed.</p><div className="ff-design-preview-controls"><label>Preview a stage<select value={stage} onChange={e=>setStage(Number(e.target.value))}>{cases.map((c,i)=><option value={i} key={c.label}>{c.label}</option>)}</select></label><label>Building design<select value={design} onChange={e=>setDesign(e.target.value as BuildingDesign)}><option value="reference">Illustrated glass building (reference)</option><option value="glass">Vector glass tower (backup)</option><option value="classic">Original building (backup)</option></select></label></div><BusinessBuilding key={stage+"-"+design} input={cases[stage].input} design={design}/></main>;
}
