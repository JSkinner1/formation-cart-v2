"use client";
import {useState} from "react";
import BusinessBuilding from "@/app/business-building";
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
 const [stage,setStage]=useState(5),[classic,setClassic]=useState(false);
 return <main className="ff-design-preview"><p>FORM FLOW · DESIGN PREVIEW</p><h1>Business building tracker</h1><p>Illustrative milestones only. No customer records, actual payments or filings are changed.</p><div className="ff-design-preview-controls"><label>Preview a stage<select value={stage} onChange={e=>setStage(Number(e.target.value))}>{cases.map((c,i)=><option value={i} key={c.label}>{c.label}</option>)}</select></label><label><span><input type="checkbox" checked={classic} onChange={e=>setClassic(e.target.checked)}/> Original building design</span></label></div><BusinessBuilding key={stage+"-"+classic} input={cases[stage].input} classic={classic}/></main>;
}
