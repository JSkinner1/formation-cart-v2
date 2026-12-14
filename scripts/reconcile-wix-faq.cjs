// Offline exact-match gate. Never auto-publish CMS drafts or import unreviewed content into Cody.
const fs=require("node:fs"),assert=require("node:assert/strict"),knowledge=require("../data/cody-form-flow-knowledge.json");
function reconcileFaq(knowledge,exported){
 if(!knowledge||knowledge.version!==1||!Array.isArray(knowledge.entries)||!knowledge.entries.length||!exported||!Array.isArray(exported.dataItems)||exported.pagingMetadata?.total!==exported.dataItems.length)throw Error("Complete Wix CMS query and nonempty versioned knowledge required.");
 const expected=new Map(knowledge.entries.map(e=>[e.id,{faqKey:e.id,title:e.question,answer:e.answer,applicationPath:e.href,reviewState:"APPROVED_COPY_UNPUBLISHED"}]));
 if(expected.size!==knowledge.entries.length)throw Error("Duplicate canonical FAQ ID.");
 const seen=new Set(),differences=[];
 for(const row of exported.dataItems){
  const d=row?.data,k=d?.faqKey;
  const e=expected.get(k);
  if(!e||seen.has(k)||Object.keys(e).some(field=>e[field]!==d[field]))differences.push(typeof k==="string"&&/^[a-z0-9-]{1,80}$/.test(k)?k:"INVALID_KEY");
  seen.add(k);
 }
 const missing=[...expected.keys()].filter(k=>!seen.has(k));
 return {expected:expected.size,actual:exported.dataItems.length,missing,differences,complete:missing.length===0&&differences.length===0&&expected.size===exported.dataItems.length};
}
if(require.main===module){
 if(process.argv.includes("--self-test")){
 const fixture={dataItems:knowledge.entries.map(e=>({data:{faqKey:e.id,title:e.question,answer:e.answer,applicationPath:e.href,reviewState:"APPROVED_COPY_UNPUBLISHED"}})),pagingMetadata:{total:knowledge.entries.length}};
 const clone=v=>JSON.parse(JSON.stringify(v));
 assert.equal(reconcileFaq(knowledge,fixture).complete,true);
 for(const field of ["title","answer","applicationPath","reviewState"]){const x=clone(fixture);x.dataItems[0].data[field]="altered";assert.equal(reconcileFaq(knowledge,x).complete,false);}
 const duplicate=clone(fixture);duplicate.dataItems[0]=duplicate.dataItems[1];assert.equal(reconcileFaq(knowledge,duplicate).complete,false);
 const missing=clone(fixture);missing.dataItems.pop();missing.pagingMetadata.total--;assert.equal(reconcileFaq(knowledge,missing).complete,false);
 const partial=clone(fixture);partial.pagingMetadata.total++;assert.throws(()=>reconcileFaq(knowledge,partial));
 console.log("8 FAQ reconciliation fixtures passed.");
 }else{
 const file=process.argv[2];if(!file)throw Error("Supply a verified private Wix query export; do not commit export.");
 const result=reconcileFaq(knowledge,JSON.parse(fs.readFileSync(file,"utf8")));console.log(JSON.stringify(result,null,2));if(!result.complete)process.exitCode=1;
 }
}
module.exports={reconcileFaq};
