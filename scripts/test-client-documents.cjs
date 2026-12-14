// Fixture-only tests. No network, real credentials, or customer documents.
const assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path"), Module=require("node:module");
const root=path.resolve(__dirname,".."),ts=require("typescript");
const oldResolve=Module._resolveFilename,oldLoad=Module._load;
Module._resolveFilename=function(name,...rest){return oldResolve.call(this,name.startsWith("@/")?path.join(root,name.slice(2)):name,...rest);};
Module._extensions[".ts"]=function(mod,filename){mod._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,filename);};
let cookie;
Module._load=function(name,...rest){if(name==="server-only")return {};if(name==="next/headers")return {cookies:async()=>({get:()=>cookie?{value:cookie}:undefined,set:(_n,v)=>{cookie=v;}})};if(name==="next/server")return {NextResponse:Response};return oldLoad.call(this,name,...rest);};
Object.assign(process.env,{WIX_CMS_LOCKED:"true",FORM_FLOW_DOCUMENTS_ENABLED:"true",WIX_CMS_API_KEY:"fake-cms",WIX_DOCUMENTS_API_KEY:"fake-media",WIX_SITE_ID:"fixture-site",FORM_FLOW_SESSION_SECRET:"wholly-fake-session-secret-at-least-thirty-two-characters",FORM_FLOW_FILING_ADMIN_MEMBER_IDS:"staff"});
// Do not inherit real deployment scope into fixtures.
delete process.env.VERCEL_ENV;delete process.env.FORM_FLOW_DOCUMENT_TEST_APPLICATION_IDS;
const {seal}=require(path.join(root,"lib/wix-session.ts"));
const session=id=>{cookie=id?seal({accessToken:id,refreshToken:"fake",expiresAt:Date.now()+300000}):undefined;};
const apps=["alice","bob"].map(memberId=>({id:"app-"+memberId,data:{memberId,createdBy:"form-flow-server",intakeStatus:"SUBMITTED"}}));
const documents=[], files=new Map();let signed=0,seq=0,clock=Date.now(),forcePublic=false;
const json=(body,status=200)=>Response.json(body,{status});
const matches=(row,filter)=>Object.entries(filter).every(([k,v])=>v?.$exists===false?row.data[k]===undefined:JSON.stringify(k==="_id"?row.id:row.data[k])===JSON.stringify(v));
const stamp=data=>{data._updatedDate={$date:new Date(++clock).toISOString()};};
global.fetch=async (url,opt)=>{
  assert.equal(opt.cache,"no-store");
  if(url.includes("/members/"))return json({member:{id:opt.headers.Authorization}});
  if(url==="https://upload.example.invalid/private"){
    assert.equal(opt.method,"PUT");assert.equal(opt.headers["Content-Type"],"application/pdf");
    const file={id:"file-"+(++seq),private:!forcePublic,mediaType:"DOCUMENT",operationStatus:"READY",state:"OK",siteId:"fixture-site"};
    files.set(file.id,file);return json({file});
  }
  assert.equal(opt.headers["wix-site-id"],"fixture-site");
  if(url.includes("/site-media/")){
    assert.equal(opt.headers.Authorization,"fake-media");
    if(url.endsWith("/generate-upload-url")){const payload=JSON.parse(opt.body);assert.equal(payload.private,true);return json({uploadUrl:"https://upload.example.invalid/private"});}
    if(url.includes("/get-file-by-id?"))return json({file:files.get(new URL(url).searchParams.get("fileId"))});
    if(url.endsWith("/generate-file-download-url")){const payload=JSON.parse(opt.body);assert.equal(payload.expirationInMinutes,2);assert.equal(files.get(payload.fileId).private,true);signed++;return json({downloadUrls:[{assetKey:"src",url:"https://download.example.invalid/temporary"}]});}
  }
  assert.equal(opt.headers.Authorization,"fake-cms");const payload=JSON.parse(opt.body);
  const rows=payload.dataCollectionId==="customerIntakeRecords"?apps:documents;
  if(url.endsWith("/query"))return json({dataItems:rows.filter(row=>matches(row,payload.query.filter)).slice(payload.query.paging.offset,payload.query.paging.offset+payload.query.paging.limit)});
  assert.ok(["customerBusinessDocuments","customerIntakeRecords"].includes(payload.dataCollectionId));
  if(opt.method==="POST"){const row=payload.dataItem;stamp(row.data);rows.push(row);return json({dataItem:row});}
  if(opt.method==="PATCH"){const row=rows.find(r=>r.id===payload.patch.dataItemId);if(!row||!matches(row,payload.condition.filter))return json({},428);for(const change of payload.patch.fieldModifications)row.data[change.fieldPath]=change.setFieldOptions.value;stamp(row.data);return json({dataItem:row});}
  throw Error("Unexpected fixture request");
};
const client=require(path.join(root,"app/api/documents/route.ts")),admin=require(path.join(root,"app/api/admin/documents/route.ts"));
const notifications=require(path.join(root,'app/api/notifications/route.ts'));
const origin="https://formflow.invalid";
const get=(route,query="")=>new Request(origin+route+query);
function upload(visible=true,content="%PDF-1.7 fixture only",requestOrigin=origin){const body=new FormData();body.set("applicationId","app-alice");body.set("title","Synthetic EIN letter");body.set("category","Federal tax");body.set("file",new File([content],"fixture.pdf",{type:"application/pdf"}));if(visible)body.set("customerVisible","true");return new Request(origin+"/api/admin/documents",{method:"POST",headers:{origin:requestOrigin,"content-length":"1024"},body});}
function replacement(doc){const body=new FormData();body.set("applicationId","app-alice");body.set("replaceId",doc.id);body.set("revision",doc.revision);body.set("file",new File(["%PDF-1.7 new fixture"],"replacement.pdf",{type:"application/pdf"}));return new Request(origin+"/api/admin/documents",{method:"POST",headers:{origin,"content-length":"1024"},body});}
function patch(doc,action){return new Request(origin+"/api/admin/documents",{method:"PATCH",headers:{origin,"content-type":"application/json"},body:JSON.stringify({applicationId:"app-alice",id:doc.id,revision:doc.revision,action})});}
let checks=0;
async function check(response,status){assert.equal(response.status,status,await response.clone().text());assert.equal(response.headers.get("cache-control"),"private, no-store");checks++;return status===303?null:response.json();}
(async()=>{
 session(undefined);await check(await client.GET(get("/api/documents")),401);await check(await admin.GET(get("/api/admin/documents","?applicationId=app-alice")),401);
 session("alice");await check(await admin.POST(upload()),403);await check(await admin.GET(get("/api/admin/documents","?applicationId=app-alice")),403);
 session("staff");await check(await admin.POST(upload(true,"%PDF-1.7","https://other.invalid")),403);await check(await admin.POST(upload(true,"not a pdf")),422);
 process.env.FORM_FLOW_DOCUMENTS_ENABLED="false";await check(await admin.POST(upload()),503);process.env.FORM_FLOW_DOCUMENTS_ENABLED="true";
 forcePublic=true;await check(await admin.POST(upload()),502);forcePublic=false;assert.equal(documents.length,0);
 const created=(await check(await admin.POST(upload()),201)).document;
 assert.equal(created.emailStatus,"TEST_ONLY");
 const internal=(await check(await admin.POST(upload(false)),201)).document;
 assert.equal(internal.emailStatus,"NOT_TRACKED");
 session("alice");const inbox=await check(await notifications.GET(get("/api/notifications")),200);assert.equal(inbox.notices.filter(n=>n.destination==="/documents").length,1);assert.equal(inbox.notices.some(n=>n.message.includes("Synthetic EIN letter")),true);
 let listing=await check(await client.GET(get("/api/documents")),200);assert.deepEqual(listing.documents.map(d=>d.id),[created.id]);assert(!("fileId" in listing.documents[0]));
 await check(await client.GET(get("/api/documents","?id="+created.id+"&view=1")),303);
 await check(await client.GET(get("/api/documents","?id="+internal.id)),404);
 session("bob");assert.equal((await check(await notifications.GET(get("/api/notifications")),200)).notices.filter(n=>n.destination==="/documents").length,0);listing=await check(await client.GET(get("/api/documents")),200);assert.equal(listing.documents.length,0);await check(await client.GET(get("/api/documents","?id="+created.id)),404);assert.equal(signed,1);
 session("staff");let list=await check(await admin.GET(get("/api/admin/documents","?applicationId=app-alice")),200);assert.equal(list.documents.length,2);
 const original=list.documents.find(d=>d.id===created.id);
 const hidden=(await check(await admin.PATCH(patch(original,"hide")),200)).document;
 await check(await admin.PATCH(patch(original,"archive")),409);
 session("alice");await check(await client.GET(get("/api/documents","?id="+created.id)),404);
 session("staff");const published=(await check(await admin.PATCH(patch(hidden,"publish")),200)).document;
 assert.equal(published.emailStatus,"TEST_ONLY");assert.equal(JSON.parse(documents.find(d=>d.id===created.id).data.documentHistory).filter(e=>e.email).length,1);
 const file=files.get(documents.find(d=>d.id===created.id).data.fileId);file.private=false;
 session("alice");await check(await client.GET(get("/api/documents","?id="+created.id)),409);file.private=true;
 file.operationStatus="PENDING";await check(await client.GET(get("/api/documents","?id="+created.id)),409);file.operationStatus="READY";
 session("staff");
 const oldFileId=documents.find(d=>d.id===created.id).data.fileId;
 const staged=(await check(await admin.POST(replacement(published)),201)).document;
 assert.equal(staged.emailStatus,"TEST_ONLY");assert.equal(JSON.parse(documents.find(d=>d.id===created.id).data.documentHistory).filter(e=>e.email).length,1);
 assert.equal(staged.replacementPending,true);assert.equal(documents.find(d=>d.id===created.id).data.fileId,oldFileId);
 await check(await admin.POST(replacement(published)),409);
 await check(await admin.PATCH(patch(staged,"archive")),409);
 const pending=documents.find(d=>d.id===created.id).data.pendingFileId;files.get(pending).operationStatus="PENDING";
 await check(await admin.PATCH(patch(staged,"activate-replacement")),409);
 files.get(pending).operationStatus="READY";
 const replaced=(await check(await admin.PATCH(patch(staged,"activate-replacement")),200)).document;
 assert.equal(replaced.emailStatus,"TEST_ONLY");assert.equal(JSON.parse(documents.find(d=>d.id===created.id).data.documentHistory).filter(e=>e.email).length,2);
 assert.equal(replaced.replacementPending,false);assert.equal(documents.find(d=>d.id===created.id).data.fileId,pending);assert.equal(files.get(oldFileId).private,true);
 assert.ok(replaced.history.some(e=>e.action==="replaced"));assert.ok(!("fileId" in replaced.history[0]));
 const archived=(await check(await admin.PATCH(patch(replaced,"archive")),200)).document;assert.equal(archived.status,"ARCHIVED");await check(await admin.PATCH(patch(archived,"publish")),409);
 session("alice");await check(await client.GET(get("/api/documents","?id="+created.id)),404);assert.equal(signed,1);
 // Preview rejects unverified applications unless explicitly scoped as legacy test records.
 process.env.VERCEL_ENV="preview";
 session("staff");await check(await admin.GET(get("/api/admin/documents","?applicationId=app-alice")),403);
 process.env.FORM_FLOW_DOCUMENT_TEST_APPLICATION_IDS="app-alice";
 await check(await admin.GET(get("/api/admin/documents","?applicationId=app-alice")),200);
 await check(await admin.GET(get("/api/admin/documents","?applicationId=app-bob")),403);
 process.env.FORM_FLOW_DOCUMENT_TEST_APPLICATION_IDS="app-bob";
 const before=files.size;
 await check(await admin.POST(upload()),403);assert.equal(files.size,before);
 session("alice");await check(await client.GET(get("/api/documents")),403);
 await check(await client.GET(get("/api/documents","?id="+created.id)),403);
 session("bob");await check(await client.GET(get("/api/documents")),200);
 delete process.env.VERCEL_ENV;delete process.env.FORM_FLOW_DOCUMENT_TEST_APPLICATION_IDS;
 // Exercise live-path dispatch with intercepted fixtures only.
 process.env.VERCEL_ENV="production";process.env.FORM_FLOW_DOCUMENT_EMAILS_ENABLED="true";
 process.env.FORM_FLOW_DOCUMENT_EMAIL_WEBHOOK="https://manage.wix.com/_api/webhook-trigger/report/fixture-site/11111111-1111-4111-8111-111111111111";
 const priorFetch=global.fetch;let hookCalls=0;const contactId="22222222-2222-4222-8222-222222222222";let mismatch=true;let ambiguous=false;
 global.fetch=async(url,opt)=>{
  if(url.includes("/members/v1/members/alice?"))return json({member:{id:"alice",status:"APPROVED",contactId,loginEmail:"alice@example.invalid"}});
  if(url.includes("/contacts/v4/contacts/"))return json({contact:{id:contactId,primaryInfo:{email:mismatch?"bob@example.invalid":"alice@example.invalid"}}});
  if(url.startsWith("https://manage.wix.com/")){assert.equal(url,process.env.FORM_FLOW_DOCUMENT_EMAIL_WEBHOOK);assert.deepEqual(JSON.parse(opt.body),{contactId});hookCalls++;if(ambiguous)throw Error("fixture timeout");return json({accepted:true});}
  return priorFetch(url,opt);
 };
 try{
  session("staff");const ready=(await check(await admin.POST(upload()),201)).document;assert.equal(ready.emailStatus,"PENDING");assert.equal(hookCalls,0);
  mismatch=false;const sent=(await check(await admin.PATCH(patch(ready,"dispatch-email")),200)).document;assert.equal(sent.emailStatus,"ACCEPTED_BY_WIX");assert.equal(hookCalls,1);
  await check(await admin.PATCH(patch(sent,"dispatch-email")),409);
  const hiddenAgain=(await check(await admin.PATCH(patch(sent,"hide")),200)).document;
  const republished=(await check(await admin.PATCH(patch(hiddenAgain,"publish")),200)).document;assert.equal(republished.emailStatus,"ACCEPTED_BY_WIX");assert.equal(hookCalls,1);
  ambiguous=true;const uncertain=(await check(await admin.POST(upload()),201)).document;assert.equal(uncertain.emailStatus,"REVIEW_REQUIRED");assert.equal(hookCalls,2);
  await check(await admin.PATCH(patch(uncertain,"dispatch-email")),409);assert.equal(hookCalls,2);
  console.log("Document email checks passed: test suppression, owner contact verification, private payload, duplicate prevention, and ambiguous delivery reconciliation.");
 }finally{global.fetch=priorFetch;delete process.env.VERCEL_ENV;delete process.env.FORM_FLOW_DOCUMENT_EMAILS_ENABLED;delete process.env.FORM_FLOW_DOCUMENT_EMAIL_WEBHOOK;}
 // Preview premium portfolio and supplemental upload tests.
 process.env.VERCEL_ENV="preview";process.env.FORM_FLOW_DOCUMENT_TEST_APPLICATION_IDS="app-alice,app-bob";
 const portfolio=require(path.join(root,"app/api/documents/portfolio/route.ts")),staffPortfolio=require(path.join(root,"app/api/admin/documents/portfolio/route.ts"));
 const app=apps[0];Object.assign(app.data,{businessName:"Synthetic <Business> LLC",formationState:"CA",legalBusinessType:"LLC",reviewStatus:"APPROVED",formationStatus:"ACCEPTED",filingConfirmation:"SYNTHETIC-ACCEPTANCE",formationCompletedAt:{$date:new Date().toISOString()}});stamp(app.data);
 const staffGet=()=>staffPortfolio.GET(get("/api/admin/documents/portfolio","?applicationId=app-alice"));
 const release=body=>staffPortfolio.POST(new Request(origin+"/api/admin/documents/portfolio",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify({applicationId:"app-alice",...body})}));
 const read=()=>portfolio.GET(get("/api/documents/portfolio"));
 session(undefined);await check(await read(),401);
 session("alice");await check(await staffGet(),403);assert.equal((await check(await read(),200)).portfolio,null);
 session("staff");const start=await check(await staffGet(),200);assert.equal(start.hasStateDocument,false);await check(await release({revision:start.revision,inventory:start.inventory,confirmed:true}),409);
 const stateForm=new FormData();stateForm.set("applicationId","app-alice");stateForm.set("title","Articles of Organization");stateForm.set("category","State formation");stateForm.set("customerVisible","true");stateForm.set("file",new File(["%PDF-1.7 fixture state original"],"test.pdf",{type:"application/pdf"}));
 const stateDoc=(await check(await admin.POST(new Request(origin+"/api/admin/documents",{method:"POST",headers:{origin,"content-length":"1024"},body:stateForm})),201)).document;
 const ready=await check(await staffGet(),200);assert.equal(ready.hasStateDocument,true);await check(await release({revision:ready.revision,inventory:ready.inventory,confirmed:false}),409);await check(await release({revision:ready.revision,inventory:start.inventory,confirmed:true}),409);
 const released=await check(await release({revision:ready.revision,inventory:ready.inventory,confirmed:true}),200);assert.equal(released.portfolio.test,true);
 session("alice");assert.equal((await check(await read(),200)).portfolio.businessName,"Synthetic <Business> LLC");assert.ok((await check(await notifications.GET(),200)).notices.some(n=>n.title==="Your test business portfolio is ready"));
 const previousFetch=global.fetch;
 global.fetch=async(url,opt)=>{if(url.endsWith("/generate-file-download-url"))return json({downloadUrls:[{assetKey:"src",url:"https://download-files.wixmp.com/synthetic"}]});if(url==="https://download-files.wixmp.com/synthetic"){assert.equal(opt.redirect,"error");return new Response("%PDF-1.7 fixture state original");}return previousFetch(url,opt);};
 try{const zip=await portfolio.GET(get("/api/documents/portfolio","?download=1"));assert.equal(zip.status,200,await zip.clone().text());assert.equal(zip.headers.get("content-type"),"application/zip");const bytes=Buffer.from(await zip.arrayBuffer());assert.equal(bytes.readUInt32LE(0),0x04034b50);assert.ok(bytes.includes(Buffer.from("%PDF-1.7 fixture state original")));assert.ok(bytes.includes(Buffer.from("Synthetic &lt;Business&gt; LLC")));assert.ok(!bytes.includes(Buffer.from("file-")));assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);}finally{global.fetch=previousFetch;}
 session("bob");assert.equal((await check(await read(),200)).portfolio,null);await check(await portfolio.GET(get("/api/documents/portfolio","?download=1")),409);
 session("staff");await check(await admin.PATCH(patch(stateDoc,"hide")),200);
 session("alice");assert.equal((await check(await read(),200)).portfolio,null);
 const supplemental=require(path.join(root,"app/api/application/follow-up/documents/route.ts")),staffSupplemental=require(path.join(root,"app/api/admin/filings/follow-up/documents/route.ts"));
 const req="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",oldAnswers=JSON.parse(app.data.intakeAnswers);
 Object.assign(app.data,{reviewStatus:"NEEDS_INFORMATION",formationStatus:"NOT_FILED",intakeAnswers:JSON.stringify({...oldAnswers,customerFollowUp:{id:req,category:"SUPPLEMENTAL_DOCUMENT",instructions:"Synthetic only",status:"OPEN",createdAt:new Date().toISOString(),createdBy:"staff"}})});stamp(app.data);
 const sg=()=>supplemental.GET(get("/api/application/follow-up/documents","?requestId="+req));
 const staffSg=(id="")=>staffSupplemental.GET(get("/api/admin/filings/follow-up/documents","?applicationId=app-alice&requestId="+req+(id?"&id="+id:"")));
 const send=(revision,confirmed=true)=>{const form=new FormData();form.set("requestId",req);form.set("revision",revision);form.set("file",new File(["%PDF-1.7 synthetic supplement"],"test.pdf",{type:"application/pdf"}));if(confirmed)form.set("syntheticConfirmed","true");return supplemental.POST(new Request(origin+"/api/application/follow-up/documents",{method:"POST",headers:{origin,"content-length":"1024"},body:form}));};
 session("alice");const empty=await check(await sg(),200);assert.equal(empty.documents.length,0);await check(await send(empty.revision,false),422);const uploaded=await check(await send(empty.revision),201);assert.equal(uploaded.documents.length,1);assert.ok(!JSON.stringify(uploaded).includes("file-"));await check(await send(empty.revision),409);await check(await send(uploaded.revision),409);await check(await staffSg(),403);
 const individual=await check(await client.GET(get("/api/documents")),200);assert.ok(!individual.documents.some(d=>d.id===uploaded.documents[0].id));
 session("bob");await check(await sg(),409);await check(await staffSg(uploaded.documents[0].id),403);
 session("staff");const staffList=await check(await staffSg(),200);assert.equal(staffList.documents.length,1);await check(await staffSg(staffList.documents[0].id),303);
 assert.equal(app.data.reviewStatus,"NEEDS_INFORMATION");
 delete process.env.VERCEL_ENV;delete process.env.FORM_FLOW_DOCUMENT_TEST_APPLICATION_IDS;
 console.log("Premium portfolio and supplemental tests passed: authorization, release checks, original ZIP content, revoked inventory, synthetic confirmation, stale/duplicate submissions, staff-only access.");
 console.log("Client document fixture route checks passed:",checks);
})().catch(err=>{console.error(err);process.exitCode=1;});
