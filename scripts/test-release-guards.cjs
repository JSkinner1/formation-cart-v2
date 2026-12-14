// Fixture-only, no provider/network calls.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),ts=require("typescript");
const root=path.resolve(__dirname,"..");
Module._extensions[".ts"]=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const {readJsonBody,readPdfFormBody}=require(path.join(root,"lib/api-request.ts"));
const {validateWixKnowledgeManifest}=require(path.join(root,"lib/cody-wix-manifest.ts"));
const origin="http://127.0.0.1:3000";
const request=(form,length="1024")=>new Request(origin,{method:"POST",headers:{"content-length":length},body:form});
(async()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,"data/cody-approved-wix-knowledge.json"),"utf8"));
 const actual=validateWixKnowledgeManifest(manifest);
 const sample={id:"example",question:"Synthetic test question?",answer:"Synthetic test answer.",url:"https://theskinnerenterpri.wixsite.com/form-flow/faq",approvedOn:"2026-12-13",tags:["fixture"]};
 assert.equal(validateWixKnowledgeManifest({version:1,entries:[sample]}).length,1);
 for(const entry of [{...sample,url:"https://evil.invalid/form-flow"},{...sample,url:"https://theskinnerenterpri.wixsite.com/form-flow?token=private"},{...sample,url:"https://theskinnerenterpri.wixsite.com/other"},{...sample,approvedOn:"2026-02-30"},{...sample,answer:""},{...sample,tags:[42]}])assert.throws(()=>validateWixKnowledgeManifest({version:1,entries:[entry]}));
 assert.throws(()=>validateWixKnowledgeManifest({version:1,entries:[sample,{...sample,id:"other"}]}));
 const valid=new FormData();valid.set("file",new File(["%PDF-1.7 synthetic fixture"],"test.pdf",{type:"application/pdf"}));valid.set("requestId","test");
 const parsed=await readPdfFormBody(request(valid));assert.equal(parsed.ok,true);assert.equal(await parsed.value.get("file").text(),"%PDF-1.7 synthetic fixture");
 const dup=new FormData();dup.append("requestId","first");dup.append("requestId","second");assert.deepEqual(await readPdfFormBody(request(dup)),{ok:false,status:400});
 const tooBig=new FormData();tooBig.set("file",new File([new Uint8Array(3*1024*1024+65536)],"synthetic.pdf",{type:"application/pdf"}));
 assert.deepEqual(await readPdfFormBody(request(tooBig,"1024")),{ok:false,status:413});
 assert.deepEqual(await readPdfFormBody(request(valid,"999999999")),{ok:false,status:413});
 const fakeJson=new Request(origin,{method:"POST",headers:{"content-length":"2"},body:JSON.stringify({x:"a".repeat(17000)})});
 assert.deepEqual(await readJsonBody(fakeJson,16384),{ok:false,status:413});
 const badForm=new Request(origin,{method:"POST",headers:{"content-length":"12","content-type":"application/json"},body:"{}"});
 assert.deepEqual(await readPdfFormBody(badForm),{ok:false,status:400});
 console.log("Release guard fixtures passed: bounded streamed bytes, duplicate fields, malformed input, and trusted/unique Wix knowledge manifest.");
 console.log("Approved Wix FAQ entries:",actual.length,actual.length?"— verify owner review separately":"— content approval gate remains open");
})().catch(e=>{console.error(e);process.exitCode=1;});
