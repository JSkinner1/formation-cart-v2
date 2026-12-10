"use client";
import {useEffect,useState} from "react";
type Review={fingerprint:string;reference:string;quote:{total:number}};
export default function DemoCheckout(){
 const [review,setReview]=useState<Review|null>(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[link,setLink]=useState(""),[status,setStatus]=useState("");
 useEffect(()=>{fetch("/api/checkout",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||"Unable to read test application.");setReview(d);}).catch(e=>setMessage(e.message));},[]);
 async function run(action:"start"|"reconcile"){
  if(!review||busy)return;
  setBusy(true);setMessage("");setLink("");
  try{const r=await fetch("/api/admin/demo-checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,fingerprint:review.fingerprint})});const d=await r.json();if(!r.ok)throw Error(d.error||"Demo checkout unavailable.");if(d.demo!==true)throw Error("Test mode not confirmed.");if(action==="start"){setLink(d.checkoutUrl);setMessage("Demo cart confirmed. No live payment is enabled.");}else{setStatus(d.demoPaymentStatus);setMessage("Wix test order status checked. No real payment verified.");}}catch(e){setMessage(e instanceof Error?e.message:"Demo checkout unavailable.");}finally{setBusy(false);}
 }
 return <main><a href="/admin/filings">Back to filing management</a><h1>Isolated checkout test</h1><p className="notice">Staff testing only. This page requires a separate configured Wix test site and your own submitted synthetic application. The live Form Flow site is explicitly blocked.</p><a href="/api/auth/login?returnTo=%2Fadmin%2Fdemo-checkout">Sign in to test account</a>{message&&<p role="status">{message}</p>}{review&&<section className="summary"><h2>Test application</h2><p>{review.reference}</p><p>Reviewed amount: ${review.quote.total.toFixed(2)}</p><button disabled={busy} onClick={()=>void run("start")}>Prepare demo checkout</button><button disabled={busy} onClick={()=>void run("reconcile")}>Check demo order status</button>{link&&<p><a href={link} rel="noreferrer">Open confirmed Wix demo checkout</a></p>}{status&&<p>Demo payment status: {status}</p>}</section>}</main>;
}
