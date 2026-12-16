"use client";
import {useEffect,useState} from "react";
type Account={email:string|null;filingStaff:boolean};
export default function AccountAccess({compact=false}: {compact?:boolean}){
 const [account,setAccount]=useState<Account|null>(null),[loading,setLoading]=useState(true),[unavailable,setUnavailable]=useState(false);
 useEffect(()=>{let active=true;
 async function load(){
  try{const r=await fetch("/api/auth/account",{cache:"no-store"});if(!active)return;if(r.status===401){setAccount(null);return;}if(!r.ok)throw Error("Account lookup unavailable");const data=await r.json();if(active)setAccount({email:typeof data.email==="string"?data.email:null,filingStaff:data.filingStaff===true});}
  catch{if(active)setUnavailable(true);}finally{if(active)setLoading(false);}
 }
 void load();return()=>{active=false;};
 },[]);
 return <nav className="account-access" aria-label="Account access">
 {loading?<span>Checking account…</span>:account?<><span className="ff-signed-account">Signed in as <strong>{account.email||"Wix member"}</strong>{account.filingStaff&&<small> · Staff account</small>}</span>{account.filingStaff&&<a href="/admin/filings">Staff portal</a>}<a href="/dashboard">My dashboard</a><a href="/api/auth/logout?returnTo=%2Flogin">Switch account / Sign out</a></>:unavailable?<><span>Account verification unavailable.</span><a href="/api/auth/logout?returnTo=%2Flogin">Sign in again</a></>:<>{!compact&&<span>Save your formation selections to your account.</span>}<a className="account-access-link" href="/login" onClick={event=>{event.preventDefault();const formationLink=document.getElementById("formation-sign-in");if(formationLink instanceof HTMLAnchorElement){formationLink.click();return;}window.location.href="/login?returnTo="+encodeURIComponent(window.location.pathname+window.location.search);}}>{compact?"Client Login":"Sign in / Create account"}</a></>}
 </nav>;
}
