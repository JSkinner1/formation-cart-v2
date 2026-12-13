"use client";
import { useState } from "react";
import WorkflowStatus from "./workflow-status";

type OnboardingRow = { accountDesignation?:string; id:string; businessName:string|null; email:string|null; state:string; entity:string; package:string; progress:number; reminderStatus?:string; checkout:{status:"SIMULATED"|"NOT_COLLECTED";reference:string|null;totalCents:number|null;realPayment:false} };
export default function OnboardingQueue(){
  const [expanded,setExpanded]=useState(false),[rows,setRows]=useState<OnboardingRow[]>([]),[next,setNext]=useState<number|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function load(offset=0){
    setBusy(true);setError("");
    if(!offset){setRows([]);setNext(null);}
    try{
      const r=await fetch("/api/admin/onboarding?offset="+offset,{cache:"no-store"});const d=await r.json();
      if(!r.ok||!Array.isArray(d.applications))throw Error(d.error||"Unable to load onboarding.");
      setRows(previous=>offset?[...previous,...d.applications]:d.applications);setNext(d.nextOffset);
    }catch(e){setRows([]);setNext(null);setError(e instanceof Error?e.message:"Unable to load onboarding.");}
    finally{setBusy(false);}
  }
  return <section className="ff-staff-panel ff-queue"><div className="ff-panel-heading"><div><h2>Customer onboarding — application details</h2><p>Detailed progress for registered drafts. Customers awaiting account setup are shown in the order register.</p></div><button className="ff-staff-btn secondary" type="button" aria-expanded={expanded} disabled={busy} onClick={()=>{if(expanded){setExpanded(false);setRows([]);setNext(null);}else{setExpanded(true);void load();}}}>{expanded?"Hide onboarding":"View onboarding"}</button></div>
  {expanded&&<><p>These are drafts, not filing instructions. Simulated checkouts are never paid orders.</p>
  {error&&<p role="alert">{error}</p>}{busy&&<p role="status">Loading customer onboarding…</p>}
  <div className="ff-table-scroll"><table className="ff-queue-table"><thead><tr><th>Customer</th><th>Formation</th><th>Checkout</th><th>Application progress</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td><strong>{row.businessName||"Business name pending"}</strong><small>{row.email||"Email not supplied"}</small>{row.accountDesignation==="TEST_CUSTOMER"?<small><strong>TEST CUSTOMER · SIMULATION</strong></small>:row.accountDesignation==="UNCONFIRMED_SIMULATION"?<small>Simulation link requires verification</small>:null}</td><td>{row.state} · {row.entity}<small>{row.package}</small></td><td>{row.checkout.status==="SIMULATED"?"Test checkout — no charge":"Payment not collected"}{row.checkout.totalCents!==null&&<small>Test total: ${(row.checkout.totalCents/100).toFixed(2)}</small>}</td><td><WorkflowStatus stage="APPLICATION_PROGRESS"/><br/><progress max={100} value={row.progress} aria-label="Application progress"/> <small>{row.progress}%</small><small>{row.reminderStatus==="INELIGIBLE"?"Reminder suppressed — no verified payment":"Reminder: "+(row.reminderStatus||"not configured")}</small></td></tr>)}</tbody></table></div>
  {!busy&&!error&&!rows.length&&<p>No incomplete applications found.</p>}<div className="ff-queue-footer"><span>{rows.length} loaded · Registered drafts only</span><button className="ff-staff-btn secondary" disabled={busy} onClick={()=>void load()}>Refresh</button>{next!==null&&<button className="ff-staff-btn secondary" disabled={busy} onClick={()=>void load(next)}>Load more</button>}</div></>}
  </section>;
}
