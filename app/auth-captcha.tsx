"use client";
import {useEffect,useRef,useState} from "react";
import Script from "next/script";
type CaptchaApi={render:(element:HTMLElement,options:{sitekey:string;callback:(token:string)=>void;"expired-callback":()=>void;"error-callback":()=>void})=>number;reset:(id:number)=>void};
export default function AuthCaptcha({onToken,attempt}:{onToken:(token:string)=>void;attempt:number}){
 const target=useRef<HTMLDivElement>(null),widget=useRef<number|null>(null),api=useRef<CaptchaApi|null>(null);
 const [ready,setReady]=useState(false),[error,setError]=useState("");
 const callback=useRef(onToken);callback.current=onToken;
 useEffect(()=>{
  if(!ready||!target.current||widget.current!==null)return;
  const enterprise=(window as unknown as {grecaptcha?:{enterprise?:CaptchaApi}}).grecaptcha?.enterprise;
  if(!enterprise){setError("Security check could not load. Refresh this page and try again.");return;}
  try{api.current=enterprise;widget.current=enterprise.render(target.current,{sitekey:"6Ld0J8IcAAAAANyrnxzrRlX1xrrdXsOmsepUYosy",callback:token=>{setError("");callback.current(token);},"expired-callback":()=>{callback.current("");setError("Security check expired. Complete it again.");},"error-callback":()=>{callback.current("");setError("Security check could not connect. Check your browser and try again.");}});}catch{setError("Security check could not load. Refresh this page and try again.");}
 },[ready]);
 useEffect(()=>{if(widget.current!==null){api.current?.reset(widget.current);callback.current("");}},[attempt]);
 return <div style={{margin:"14px 0",maxWidth:"100%",overflowX:"auto"}}><Script src="https://www.google.com/recaptcha/enterprise.js?render=explicit" strategy="afterInteractive" onReady={()=>setReady(true)} onError={()=>setError("Security check could not load. Allow reCAPTCHA in your browser and refresh.")}/><p>Complete the security check to continue.</p><div ref={target}/>{error&&<p role="alert">{error}</p>}</div>;
}
