import "server-only";
import {parseSuggestions,parseAddressCheck,normalizeCountry,normalizeRegion,physicalBox,obj,type AddressCheck} from "./address-entry";
export function addressLookupConfigured(){return process.env.FORM_FLOW_ADDRESS_LOOKUP_ENABLED==="true"&&!!process.env.SMARTY_AUTOCOMPLETE_KEY&&!!process.env.SMARTY_AUTOCOMPLETE_REFERER&&!!process.env.SMARTY_AUTH_ID&&!!process.env.SMARTY_AUTH_TOKEN;}
async function json(url:URL,headers:Record<string,string>={}){
 const r=await fetch(url.toString(),{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000),headers});
 if(!r.ok)throw Error("Address provider unavailable");
 return r.json();
}
export async function suggestAddresses(query:string,state:string,streetOnly:boolean){
 const url=new URL("https://us-autocomplete.api.smarty.com/v2/lookup");
 url.search=new URLSearchParams({key:process.env.SMARTY_AUTOCOMPLETE_KEY!,search:query.slice(0,32),max_results:"6",prefer_geolocation:"none",source:"postal",...(state?{include_only_states:state}:{}),...(streetOnly?{exclude:"po-box,cmra,military"}:{})}).toString();
 return parseSuggestions(await json(url,{Referer:process.env.SMARTY_AUTOCOMPLETE_REFERER!}),state||undefined,streetOnly);
}
export async function verifyStreet(raw:unknown,expectedState?:string,streetOnly=false):Promise<AddressCheck>{
 const a=obj(raw);const review=(message:string):AddressCheck=>({status:"review",county:null,countyFips:null,physicalCounty:false,message});
 if(!addressLookupConfigured())return review("Address verification is not configured; staff review is required.");
 const {street,city,postalCode,line2}=a;
 const state=typeof a.state==="string"?normalizeRegion(a.state):"";
 if(typeof a.country!=="string"||normalizeCountry(a.country)!=="US"||typeof street!=="string"||!street.trim()||street.length>50||typeof city!=="string"||!city.trim()||city.length>64||typeof postalCode!=="string"||!/^\d{5}(?:-\d{4})?$/.test(postalCode)||!state||expectedState&&state!==expectedState||line2!==undefined&&(typeof line2!=="string"||line2.length>50))return review("Enter a complete US address and unit, if applicable.");
 if(streetOnly&&physicalBox.test(street+" "+String(line2??"")))return review("Enter a physical street address, not a PO box.");
 const url=new URL("https://us-street.api.smarty.com/street-address");
 url.search=new URLSearchParams({"auth-id":process.env.SMARTY_AUTH_ID!,"auth-token":process.env.SMARTY_AUTH_TOKEN!,street,city,state,zipcode:postalCode,street2:String(line2??""),candidates:"2",match:"enhanced",county_source:"geographic"}).toString();
 try{return parseAddressCheck(await json(url),state,streetOnly);}catch{return review("Address lookup is temporarily unavailable. Staff must confirm the address and county.");}
}
