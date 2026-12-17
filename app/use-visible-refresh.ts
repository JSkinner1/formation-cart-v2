"use client";
import {useEffect,useRef} from "react";
// Read-only refresh on returning to the page and at a bounded interval.
// Never overlap reads, poll hidden tabs, or allow a stale/unmounted response to commit.
export default function useVisibleRefresh(enabled:boolean,read:(signal:AbortSignal)=>Promise<void>,interval=60000,initial=true){
 const latest=useRef(read);latest.current=read;
 useEffect(()=>{
  if(!enabled)return;
  let active:AbortController|null=null;
  let stopped=false;
  async function refresh(){
   if(stopped||document.hidden||active)return;
   const controller=new AbortController();active=controller;
   try{await latest.current(controller.signal);}catch{/* Individual readers own their error states. */}
   finally{if(active===controller)active=null;}
  }
  function visibility(){if(document.hidden){active?.abort();active=null;}else void refresh();}
  const timer=window.setInterval(()=>void refresh(),interval);
  window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",visibility);
  if(initial)void refresh();
  return()=>{stopped=true;active?.abort();window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",visibility);};
 },[enabled,interval,initial]);
}
