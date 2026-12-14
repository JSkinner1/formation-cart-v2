export type WixKnowledgeEntry={id:string;question:string;answer:string;url:string;approvedOn:string;tags:string[]};
export const normalizeKnowledgeQuestion=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
function plain(v:unknown,max:number):v is string{
 return typeof v==="string"&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
}
function source(v:unknown){
 if(!plain(v,500))return false;
 try{const u=new URL(v);return u.origin==="https://theskinnerenterpri.wixsite.com"&&!u.username&&!u.password&&!u.search&&(u.pathname==="/form-flow"||u.pathname.startsWith("/form-flow/"));}catch{return false;}
}
export function validateWixKnowledgeManifest(value:unknown):WixKnowledgeEntry[]{
 if(!obj(value)||value.version!==1||!Array.isArray(value.entries)||value.entries.length>200||Object.keys(value).some(k=>!["version","entries"].includes(k)))throw Error("Invalid Wix knowledge manifest.");
 const ids=new Set<string>(),questions=new Set<string>();
 for(const e of value.entries){
  if(!obj(e)||Object.keys(e).some(k=>!["id","question","answer","url","approvedOn","tags"].includes(k))||!plain(e.id,80)||!/^[a-z0-9][a-z0-9-]*$/.test(e.id)||!plain(e.question,250)||!plain(e.answer,1800)||!source(e.url)||!plain(e.approvedOn,10)||!/^\d{4}-\d{2}-\d{2}$/.test(e.approvedOn)||!Number.isFinite(Date.parse(e.approvedOn))||new Date(e.approvedOn).toISOString().slice(0,10)!==e.approvedOn||!Array.isArray(e.tags)||e.tags.length>15||!e.tags.every(t=>plain(t,80)))throw Error("Invalid approved Wix FAQ entry.");
  const q=normalizeKnowledgeQuestion(e.question);if(!q||ids.has(e.id)||questions.has(q))throw Error("Duplicate Wix FAQ ID or question.");
  ids.add(e.id);questions.add(q);
 }
 return value.entries as WixKnowledgeEntry[];
}
