"use client";
import { useEffect, useRef, useState } from "react";
import RecoverTestOrder from "@/app/recover-test-order";

export default function CheckoutComplete(){
  const [status,setStatus]=useState<"linking"|"error">("linking");
  const [message,setMessage]=useState("");
  const started=useRef(false);
  async function link(){
    setStatus("linking");setMessage("");
    try{
      const response=await fetch("/api/intake",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({claimSimulation:true}),cache:"no-store"});
      const data=await response.json();
      if(!response.ok||data.simulationLinked!==true)throw Error(data.error||"Your checkout details could not be linked.");
      window.location.replace("/dashboard");
    }catch(error){setMessage(error instanceof Error?error.message:"Unable to link your checkout.");setStatus("error");}
  }
  useEffect(()=>{if(started.current)return;started.current=true;void link();},[]);
  return <main className="ff-formation premium-journey"><section className="summary journey-checkout">
    <p className="eyebrow">YOUR BUSINESS STARTS HERE</p>
    <h1>{status==="linking"?"Preparing your account.":"Let’s finish linking your account."}</h1>
    {status==="linking"?<p role="status">Securely connecting your checkout selections to your formation application.</p>:<>
      <p role="alert">{message}</p>
      <button type="button" onClick={()=>void link()}>Retry linking</button>
      <RecoverTestOrder onRecovered={()=>void link()}/>
      <p><a href="/api/auth/logout?returnTo=%2Flogin%3FreturnTo%3D%252Fcheckout%252Fcomplete">Sign in with the checkout email</a></p>
      <p><a href="/dashboard">Open existing dashboard</a> · <a href="/">Return to formation selection</a></p>
    </>}
    <p className="pricing-status">Development preview only. No real payment or paid access is granted.</p>
  </section></main>;
}
