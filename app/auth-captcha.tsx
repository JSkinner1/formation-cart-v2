"use client";
import {useEffect,useRef,useState} from "react";
type CaptchaApi={ready:(callback:()=>void)=>void;render:(element:HTMLElement,options:{sitekey:string;callback:(token:string)=>void;"expired-callback":()=>void;"error-callback":()=>void})=>number;reset:(id:number)=>void};
const siteKey="6Ld0J8IcAAAAANyrnxzrRlX1xrrdXsOmsepUYosy"; // Wix documented visible Enterprise key.
type CaptchaWindow=Window&{grecaptcha?:{enterprise?:CaptchaApi};formFlowCaptchaLoaded?:()=>void};
let pending:Promise<CaptchaApi>|undefined;
function loadCaptcha():Promise<CaptchaApi>{
 if(pending)return pending;
 pending=new Promise<CaptchaApi>((resolve,reject)=>{
  const w=window as CaptchaWindow;
  let finished=false,readyRequested=false;
  let interval:ReturnType<typeof setInterval>,deadline:ReturnType<typeof setTimeout>;
  const finish=(api?:CaptchaApi)=>{
   if(finished)return;finished=true;clearInterval(interval);clearTimeout(deadline);
   if(api)resolve(api);else reject(new Error("Security verification could not load."));
  };
  const inspect=()=>{
   if(finished||readyRequested)return;
   const api=w.grecaptcha?.enterprise;
   if(!api||typeof api.render!=="function"||typeof api.reset!=="function")return;
   try{
    readyRequested=true;
    if(typeof api.ready==="function")api.ready(()=>finish(api));else finish(api);
   }catch{readyRequested=false;}
  };
  interval=setInterval(inspect,100);
  deadline=setTimeout(()=>finish(),15000);
  // Register the onload callback before loading the provider script.
  w.formFlowCaptchaLoaded=inspect;
  let script=document.querySelector<HTMLScriptElement>("script[data-form-flow-captcha]");
  if(!script&&!w.grecaptcha?.enterprise){
   script=document.createElement("script");
   script.dataset.formFlowCaptcha="true";
   script.src="https://www.google.com/recaptcha/enterprise.js?onload=formFlowCaptchaLoaded&render=explicit";
   script.async=true;script.defer=true;
   script.onerror=()=>{script?.remove();finish();};
   document.head.appendChild(script);
  }
  inspect();
 }).catch(error=>{pending=undefined;throw error;});
 return pending;
}
export default function AuthCaptcha({onToken,attempt}:{onToken:(token:string)=>void;attempt:number}){
 const target=useRef<HTMLDivElement>(null),widget=useRef<number|null>(null),api=useRef<CaptchaApi|null>(null);
 const callback=useRef(onToken);callback.current=onToken;
 const previousAttempt=useRef(attempt);
 const [retry,setRetry]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{
  let active=true;
  const host=target.current;
  if(!host)return;
  setLoading(true);setError("");
  loadCaptcha().then(provider=>{
   if(!active)return;
   // Keep each widget in its own container; never render twice into one element.
   const container=document.createElement("div");host.replaceChildren(container);
   try{
    api.current=provider;
    widget.current=provider.render(container,{sitekey:siteKey,
     callback:token=>{if(active){setError("");callback.current(token);}},
     "expired-callback":()=>{if(active){callback.current("");setError("Security verification expired. Complete it again.");}},
     "error-callback":()=>{if(active){callback.current("");setError("Security verification could not connect. Retry below.");}}
    });
    setLoading(false);
   }catch{setLoading(false);setError("Security verification could not start. Retry below.");}
  }).catch(()=>{if(active){setLoading(false);setError("Security verification could not load. Retry below.");}});
  return ()=>{active=false;try{if(widget.current!==null)api.current?.reset(widget.current);}catch{}widget.current=null;api.current=null;};
 },[retry]);
 useEffect(()=>{
  if(previousAttempt.current===attempt)return;previousAttempt.current=attempt;
  if(widget.current!==null){try{api.current?.reset(widget.current);}catch{setError("Security verification could not reset. Retry below.");}}
 },[attempt]);
 function retryVerification(){
  callback.current("");
  if(widget.current!==null){try{api.current?.reset(widget.current);setError("");return;}catch{}}
  setRetry(v=>v+1);
 }
 return <div style={{margin:"14px 0",maxWidth:"100%",overflowX:"auto"}} aria-live="polite"><p>Complete the security check to continue.</p>{loading&&<p>Loading security verification…</p>}<div ref={target}/>{error&&<><p role="alert">{error}</p><button type="button" className="ff-forgot" onClick={retryVerification}>Retry security check</button></>}</div>;
}
