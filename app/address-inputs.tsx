"use client";
import {useEffect,useId,useRef,useState} from "react";
import {reusableAddresses,type AddressSource,COUNTRIES,US_REGIONS,emptyAddress,normalizeCountry,normalizeRegion,type FilingAddress,type AddressSuggestion,type AddressCheck} from "@/lib/address-entry";
export default function AddressInputs({sources=[],lookupEnabled=true,value,onChange,addressState,streetOnly=false}:{sources?:AddressSource[];lookupEnabled?:boolean;value?:FilingAddress;onChange:(value:FilingAddress)=>void;addressState?:string;streetOnly?:boolean}){
 const choices=reusableAddresses(sources,value,addressState,streetOnly);
 const address={...emptyAddress,...value};
 const country=addressState?"US":normalizeCountry(address.country||"US"),state=addressState??(country==="US"?normalizeRegion(address.state):address.state);
 const [searching,setSearching]=useState(false),[query,setQuery]=useState(""),[suggestions,setSuggestions]=useState<AddressSuggestion[]>([]),[note,setNote]=useState(""),[check,setCheck]=useState<AddressCheck|null>(null),[busy,setBusy]=useState(false);
 const id=useId(),sequence=useRef(0);
 const snapshot=JSON.stringify([address.street,address.line2,address.city,state,address.postalCode,country]);
 useEffect(()=>{sequence.current++;setCheck(null);setBusy(false);},[snapshot]);
 useEffect(()=>{
  if(!searching||country!=="US"||query.trim().length<5){setSuggestions([]);return;}
  const controller=new AbortController();
  const timer=setTimeout(async()=>{try{
   const r=await fetch("/api/address-lookup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"suggest",query,state:addressState??"",streetOnly}),signal:controller.signal});
   const d=await r.json();if(controller.signal.aborted)return;
   if(!r.ok){setSuggestions([]);setNote(d.error||"Search unavailable. Enter address manually.");return;}
   setSuggestions(Array.isArray(d.suggestions)?d.suggestions:[]);setNote(d.suggestions?.length?"Select an address below.":"No matches. Refine the search or enter manually.");
  }catch{if(!controller.signal.aborted){setSuggestions([]);setNote("Search unavailable. Enter address manually.");}}},400);
  return()=>{clearTimeout(timer);controller.abort();};
 },[searching,query,country,addressState,streetOnly]);
 function edit(key:keyof FilingAddress,next:string){
  setNote("");setSuggestions([]);setSearching(false);setQuery("");
  onChange({...address,country,state,[key]:next,...(key==="country"&&next!==country?{state:"",postalCode:""}:{})});
 }
 function select(s:AddressSuggestion){
  const {needsUnit,...selected}=s;
  setSearching(false);setQuery("");setSuggestions([]);setNote(needsUnit?"Enter your apartment or suite number before checking the address.":"Address populated. Check the complete address before submitting.");
  onChange(selected);
 }
 async function verify(){
  const token=++sequence.current;setBusy(true);setCheck(null);setNote("");
  try{const r=await fetch("/api/address-lookup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"verify",address:{...address,country,state},state:addressState??"",streetOnly})});const d=await r.json();if(token!==sequence.current)return;if(!r.ok)setNote(d.error||"Address check unavailable.");else setCheck(d.check);}catch{if(token===sequence.current)setNote("Address check unavailable.");}finally{if(token===sequence.current)setBusy(false);}
 }
 const knownCountry=country==="US"||COUNTRIES.some(([c])=>c===country),knownState=US_REGIONS.some(([c])=>c===state);
 return <div className="form-grid">
  {choices.length>0&&<label style={{gridColumn:"1 / -1"}}>Copy an address from this application
   <select value="" onChange={e=>{
    if (!e.target.value) return;
    const choice=choices[Number(e.target.value)];
    if (!choice) return;
    setSearching(false);setQuery("");setSuggestions([]);setCheck(null);
    setNote("Address copied. Review the details. Changes here only affect this copy.");
    onChange({...choice.address});
   }}>
    <option value="">Choose an address or enter one below</option>
    {choices.map(({label,address:a},i)=><option key={i} value={i}>{label} — {[a.street,a.line2,a.city,a.state,a.postalCode,a.country].filter(Boolean).join(", ")}</option>)}
   </select>
  </label>}
  <label>Country<select value={country} disabled={!!addressState} autoComplete="country" onChange={e=>edit("country",e.target.value)}><option value="US">United States (including territories)</option>{!knownCountry&&<option value={country}>{country} (saved)</option>}{COUNTRIES.map(([c,n])=><option key={c} value={c}>{n}</option>)}</select></label>
  {lookupEnabled&&country==="US"&&<div><button type="button" className="secondary-action" onClick={()=>{setSearching(v=>!v);setQuery("");setSuggestions([]);setNote("");}}>{searching?"Enter address manually":"Find address"}</button>{searching&&<div><label htmlFor={id+"-search"}>Search street, city or ZIP<input id={id+"-search"} value={query} maxLength={200} autoComplete="off" onChange={e=>{setSuggestions([]);setNote("");setQuery(e.target.value);}} placeholder="Start typing your street address"/></label><small>Search sends only address text to Form Flow's configured address provider.</small>{suggestions.length>0&&<ul aria-label="Address suggestions">{suggestions.map((s,i)=><li key={i}><button type="button" className="secondary-action" onClick={()=>select(s)}>{s.street}{s.line2?" "+s.line2:""}, {s.city}, {s.state} {s.postalCode}{s.needsUnit?" — add unit":""}</button></li>)}</ul>}</div>}</div>}
  <label>Street address<input value={address.street} maxLength={200} autoComplete="address-line1" onChange={e=>edit("street",e.target.value)}/></label>
  <label>Apartment, suite or address line 2 (optional)<input value={address.line2} maxLength={200} autoComplete="address-line2" onChange={e=>edit("line2",e.target.value)}/></label>
  <label>City<input value={address.city} maxLength={200} autoComplete="address-level2" onChange={e=>edit("city",e.target.value)}/></label>
  <label>State or territory{country==="US"?<select value={state} disabled={!!addressState} autoComplete="address-level1" onChange={e=>edit("state",e.target.value)}><option value="">Choose state or territory</option>{state&&!knownState&&<option value={state}>{state} (saved)</option>}{US_REGIONS.map(([c,n])=><option key={c} value={c}>{n}</option>)}</select>:<input value={state} maxLength={200} autoComplete="address-level1" onChange={e=>edit("state",e.target.value)}/>}</label>
  <label>ZIP or postal code<input value={address.postalCode} maxLength={country==="US"?10:200} autoComplete="postal-code" onChange={e=>edit("postalCode",e.target.value)}/></label>
  {lookupEnabled&&country==="US"&&<div><button type="button" className="secondary-action" disabled={busy||!address.street||!address.city||!state||!address.postalCode} onClick={verify}>{busy?"Checking…":"Check address and county"}</button>{check&&<p role="status">{check.message}{check.physicalCounty&&check.county?" County/parish: "+check.county+".":""}</p>}</div>}
  {note&&<small role="status">{note}</small>}
 </div>;
}
