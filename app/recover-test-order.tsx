"use client";
import {useState,type FormEvent} from "react";
export default function RecoverTestOrder({onRecovered}:{onRecovered?:()=>void}){
 const [ref,setRef]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function recover(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{const r=await fetch("/api/checkout/recover-test",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reference:ref}),cache:"no-store"}),d=await r.json();if(!r.ok||d.recovered!==true)throw Error(d.error||"Unable to recover test order.");if(onRecovered)onRecovered();else window.location.assign("/checkout/complete");}catch(e){setError(e instanceof Error?e.message:"Unable to recover test order.");}finally{setBusy(false);}}
 return <details className="ff-formation-help"><summary>Recover a previous test checkout</summary><p>Sign in with the same email used at checkout and enter the test reference from your confirmation screen. No payment will be collected.</p><form onSubmit={recover}><label>Test reference<input required value={ref} maxLength={41} onChange={e=>setRef(e.target.value)} placeholder="TEST-…"/></label><button disabled={busy} type="submit">{busy?"Checking…":"Recover checkout"}</button>{error&&<p role="alert">{error}</p>}</form></details>;
}
