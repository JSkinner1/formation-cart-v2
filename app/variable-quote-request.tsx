"use client";
import {useEffect,useState,type FormEvent} from "react";
import type {QuoteInputs,QuoteResult} from "@/lib/fee-matrix";
type View={id:string;revision:string;status:string;quote:Extract<QuoteResult,{ready:true}>|null;expiresAt:string|null;checkoutEnabled:false};
export default function VariableQuoteRequest({stateCode,entityType,packageName,inputs}:{stateCode:string;entityType:string;packageName:string;inputs:QuoteInputs}){
 const [enabled,setEnabled]=useState(false),[email,setEmail]=useState(""),[request,setRequest]=useState<View|null>(null),[access,setAccess]=useState(""),[id,setId]=useState(""),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let active=true;fetch("/api/variable-quote",{cache:"no-store"}).then(r=>r.json()).then(d=>{if(active)setEnabled(d.enabled===true)}).catch(()=>{});return()=>{active=false};},[]);
 async function act(action:string){
  setBusy(true);setError("");
  try{
   const body=action==="create"?{action,stateCode,entityType,packageName,inputs,email}:{action,id,accessToken:access,revision:request?.revision,confirmed};
   const r=await fetch("/api/variable-quote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),d=await r.json();
   if(!r.ok)throw Error(d.error||"Unable to process the request.");
   setRequest(d.request);setId(d.request.id);if(d.accessToken)setAccess(d.accessToken);setConfirmed(false);
  }catch(e){setError(e instanceof Error?e.message:"Request unavailable.");}finally{setBusy(false);}
 }
 if(!enabled)return null;
 return <section className="summary"><h2>Request a conditional formation quote</h2><p>Test preview only. Use a synthetic email. Form Flow confirms applicable external charges before you accept a price. No order, payment or customer account is created.</p>
 {!request&&<form onSubmit={(e:FormEvent)=>{e.preventDefault();void act("create")}}><label>Contact email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label><button type="submit" disabled={busy}>Request staff review</button></form>}
 <details open={!!request}><summary>Retrieve a quote request</summary><p>Keep the private access code safe. It is needed to retrieve this test request; do not share it.</p><label>Request reference<input value={id} onChange={e=>{setId(e.target.value);setRequest(null)}} disabled={busy}/></label><label>Private access code<input type="password" value={access} onChange={e=>{setAccess(e.target.value);setRequest(null)}} disabled={busy} autoComplete="off"/></label>{request&&<button type="button" onClick={()=>void navigator.clipboard.writeText(access)}>Copy access code</button>}<button type="button" onClick={()=>void act("read")} disabled={busy||!id||!access}>Check quote status</button></details>
 {request&&<><p role="status">Status: {request.status.toLowerCase()}</p>{request.quote?<><dl>{request.quote.lineItems.map(item=><div key={item.id}><dt>{item.label.replace(" (provisional quote)","")}</dt><dd>${item.amount.toFixed(2)}</dd></div>)}<div><dt>Package price</dt><dd>${request.quote.packagePrice.toFixed(2)}</dd></div><div><dt>Included fee benefit</dt><dd>−${request.quote.includedCoverage.toFixed(2)}</dd></div><div className="total"><dt>Staff-reviewed total</dt><dd>${request.quote.total.toFixed(2)}</dd></div></dl><p>Quote expires: {request.expiresAt?new Date(request.expiresAt).toLocaleString():"Unknown"}</p>{request.status==="APPROVED"&&<><label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I accept this test quote. I understand no payment will be collected.</label><button type="button" disabled={busy||!confirmed} onClick={()=>void act("accept")}>Accept reviewed quote</button></>}{request.status==="ACCEPTED"&&<p>Acceptance recorded. Checkout remains disabled.</p>}</>:<p>Awaiting staff review, or quote has expired.</p>}</>}
 {error&&<p role="alert">{error}</p>}
 </section>
}
