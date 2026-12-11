"use client";
import CustomerWorkspace from "@/app/customer-workspace";
import {useEffect,useState} from "react";
type Notice={id:string;title:string;message:string;destination:string;date:string|null;read:boolean};
type Inbox={notices:Notice[];unreadCount:number;documentsUnavailable:boolean};
export default function Notifications(){
 const [inbox,setInbox]=useState<Inbox|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[signedOut,setSignedOut]=useState(false);
 async function load(id?:string){setBusy(true);setError("");try{const response=await fetch("/api/notifications",id?{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id}),cache:"no-store"}:{cache:"no-store"});const data=await response.json();if(!response.ok){if(response.status===401){setSignedOut(true);setInbox(null);}throw Error(data.error||"Account updates unavailable.");}setInbox(data);}catch(e){setError(e instanceof Error?e.message:"Account updates unavailable.");}finally{setBusy(false);}}
 useEffect(()=>{void load();},[]);
 return <CustomerWorkspace section="notifications"><main className="ff-portal-page "><a href="/dashboard">Back to my business</a><h1>Account updates</h1><p>Stay informed about your business formation and official documents.</p>{error&&<p role="alert">{error}</p>}{signedOut&&<a href="/api/auth/login?returnTo=%2Fnotifications">Sign in to view updates</a>}{busy&&!inbox&&<p role="status">Loading updates…</p>}{inbox&&<><p>{inbox.unreadCount} unread</p>{inbox.documentsUnavailable&&<p>Document updates are temporarily unavailable. Try refreshing later.</p>}{!inbox.notices.length&&<p>No account updates yet.</p>}{inbox.notices.map(n=><section className="summary" key={n.id}><h2>{n.title}</h2><p>{n.message}</p>{n.date&&<small>{new Date(n.date).toLocaleDateString()}</small>}<p><a href={n.destination}>View details</a></p>{n.read?<small>Read</small>:<button disabled={busy} onClick={()=>void load(n.id)}>Mark as read</button>}</section>)}<button disabled={busy} onClick={()=>void load()}>Refresh updates</button></>}</main></CustomerWorkspace>;
}
