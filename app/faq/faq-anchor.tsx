"use client";
import {useEffect} from "react";
export default function FaqAnchor(){
 useEffect(()=>{
  function reveal(){
   const id=window.location.hash.slice(1);
   if(!/^[a-z0-9-]+$/.test(id))return;
   const entry=document.getElementById(id);
   if(entry instanceof HTMLDetailsElement&&entry.closest(".ff-faq")){
    entry.open=true;
    entry.scrollIntoView({block:"nearest"});
   }
  }
  reveal();
  window.addEventListener("hashchange",reveal);
  return ()=>window.removeEventListener("hashchange",reveal);
 },[]);
 return null;
}
