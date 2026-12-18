import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import {chromium,firefox,webkit} from "playwright";
import ts from "typescript";
const engine=process.env.PHASE7_BROWSER||"chromium";
assert.ok(["chromium","firefox","webkit"].includes(engine));
const browserType={chromium,firefox,webkit}[engine];
const origin=process.env.PHASE7_TEST_ORIGIN||"http://127.0.0.1:3000";
const out="phase7-browser-evidence";await mkdir(out,{recursive:true});
const expected={"water-dark.jpg":"e75e9c09fc645f2b3fbb7c7dcc53aa70a4735c9bd5721a412b016de786f5e957","water-light.jpg":"bbc646741aba7ffe78b21a0620e9520cd66bbf564f8fc70d93ae49080a3363db","classic-hq-cutout.png":"64d4066f0b731765dfa5defdd420fc89c78000b1d93b72581b8bc4a06baf1897"};
const checks=[];let failed=0;
async function check(name,run){try{const result=await run();checks.push({name,passed:true,result});console.log("PASS",name,result??"");}catch(e){failed++;checks.push({name,passed:false,error:String(e)});console.error("FAIL",name,String(e));}}
for(const [file,hash] of Object.entries(expected))await check("Exact served asset "+file,async()=>{const r=await fetch(origin+"/obsidian-phase7/"+file);assert.equal(r.status,200);assert.equal(createHash("sha256").update(Buffer.from(await r.arrayBuffer())).digest("hex"),hash);});
await check("Protected Code Reveal renderer matches approved source checkpoint",async()=>{const source=await readFile("app/glass/studio-code-water.ts","utf8");assert.ok(source.includes("row=67*scale,col=405*scale"));assert.ok(source.includes("src.data[j]-.88*low[j])*.42"));assert.ok(source.includes("Math.exp(-dt/225)"));assert.ok(source.includes("now-lastEmit>65"));assert.ok(source.includes("now-p.at<1600"));assert.ok(source.includes("destination-in"));});
await check("All 18 background code traces are genuine, single-line frontend source excerpts",async()=>{
 const source=await readFile("app/glass/studio-code-water.ts","utf8");
 const snippets=JSON.parse(source.match(/^const snippets=(\[.*\]);$/m)[1]);
 const excerpts=[["app/website-studio/studio.module.css","box-sizing:border-box;"],["app/website-studio/studio.module.css","align-items:center;"],["app/website-studio/studio.module.css","justify-content:center;"],["app/website-studio/studio.module.css","border-radius:999px;"],["app/website-studio/studio.module.css","backdrop-filter:blur(2px);"],["app/website-studio/studio.module.css","font-variant-numeric:tabular-nums"],["app/website-studio/studio.module.css","background:transparent;"],["app/website-studio/studio.module.css","color:var(--ink);"],["app/website-studio/studio.module.css","transition:width .2s ease"],["app/website-studio/studio.module.css","flex-direction:column;"],["app/website-studio/studio.module.css","font-family:inherit;"],["app/glass/phase7-water.tsx","const canvas=canvasRef.current;"],["app/glass/formation-interface.tsx","<AppearanceSwitch/>"],["app/glass/formation-interface.tsx","<BusinessAssistant embedded/>"],["app/glass/formation-interface.tsx","<Icon name=\"grid\"/>"],["app/appearance-switch.tsx","setMode(next); apply(next);"],["app/appearance-switch.tsx","<option value=\"dark\">Dark</option>"],["app/glass/formation-interface.tsx","const [expanded,setExpanded]=useState(false);"]];
 assert.equal(snippets.length,18);assert.equal(new Set(snippets).size,18);
 assert.deepEqual(snippets,excerpts.map(([,text])=>text));
 for(const [path,text] of excerpts){assert.ok(!/[\r\n]/.test(text));assert.ok((await readFile(path,"utf8")).includes(text),text);}
});
const browser=await browserType.launch({headless:true});
try{
 for(const [width,height] of [[1440,900],[768,1024],[390,844]]){
  const ctx=await browser.newContext({viewport:{width,height},colorScheme:"dark",reducedMotion:"no-preference"});const p=await ctx.newPage();const issues=[];p.on("pageerror",e=>issues.push(String(e)));
  await p.goto(origin,{waitUntil:"domcontentloaded"});
  const canvas=p.locator(".phase7-water canvas");
  const ready=async theme=>p.waitForFunction(t=>{const c=document.querySelector(".phase7-water canvas");return c?.dataset.ready==="true"&&c?.dataset.theme===t;},theme,{timeout:15000});
  const themeSelect=p.locator("#so-appearance-select");
  for(const theme of ["dark","light"]){
   await check(width+" "+theme+" canvas and immediate wheel input",async()=>{await themeSelect.selectOption(theme);await ready(theme);const before=Number(await canvas.getAttribute("data-input-sequence")||0);await p.mouse.move(width/2,Math.min(450,height-100));await p.mouse.wheel(0,170);await p.waitForFunction(n=>Number(document.querySelector(".phase7-water canvas")?.dataset.inputSequence||0)>n,before,{timeout:5000});const latency=Number(await canvas.getAttribute("data-input-latency-ms"));assert.ok(Number.isFinite(latency)&&latency<1000);await p.screenshot({path:out+"/"+width+"-"+theme+"-formation.png"});return {inputToCanvasSubmissionMs:latency};});
  }
  await check(width+" system theme changes",async()=>{await themeSelect.selectOption("system");await p.emulateMedia({colorScheme:"dark"});await ready("dark");await p.emulateMedia({colorScheme:"light"});await ready("light");await themeSelect.selectOption("light");});
  await check(width+" nested scroll and water response",async()=>{const before=Number(await canvas.getAttribute("data-input-sequence")||0);await p.evaluate(()=>{const el=document.createElement("div");el.id="qa-scroll-probe";el.style.cssText="position:fixed;top:0;left:0;width:80px;height:80px;overflow:auto;z-index:9999";const content=document.createElement("div");content.style.height="500px";el.append(content);document.body.append(el);});try{await p.waitForTimeout(150);await p.locator("#qa-scroll-probe").evaluate(el=>{el.scrollTop=100});await p.waitForFunction(n=>Number(document.querySelector(".phase7-water canvas")?.dataset.inputSequence||0)>n,before,{timeout:5000});}finally{await p.locator("#qa-scroll-probe").evaluate(el=>el.remove());}});
  await check(width+" no horizontal viewport overflow",async()=>{const widths=await p.evaluate(()=>({viewport:document.documentElement.clientWidth,document:document.documentElement.scrollWidth}));assert.ok(widths.document<=widths.viewport+2,JSON.stringify(widths));});
  await check(width+" pause / resume",async()=>{await p.getByRole("button",{name:"Pause water motion"}).click();await p.waitForFunction(()=>document.querySelector(".phase7-water canvas")?.dataset.ready==="false");await p.getByRole("button",{name:"Resume water motion"}).click();await ready("light");});
  await check(width+" Signature HQ pending and completed portfolio states",async()=>{await p.goto(origin+"/design-preview/building",{waitUntil:"domcontentloaded"});const svg=p.locator('svg[data-building-direction="signature"]');await svg.waitFor({state:"attached",timeout:15000});const stages=p.getByLabel("Preview a stage");await stages.selectOption({label:"Government accepted — portfolio pending"});await p.waitForFunction(()=>document.querySelectorAll('svg[data-building-direction="signature"] [data-floor][data-state="complete"]').length===5);assert.equal(await p.locator(".ff-building-finished").count(),0);await stages.selectOption({label:"Formation complete — portfolio released"});await p.waitForFunction(()=>document.querySelectorAll('svg[data-building-direction="signature"] [data-floor][data-state="complete"]').length===6);assert.equal(await p.locator(".ff-building-finished").count(),1);if(width<=760){await p.getByRole("button",{name:/View building progress/}).click();}await svg.waitFor({state:"visible",timeout:10000});await p.locator(".phase7-floor-inspect").first().click();assert.equal(await p.getByRole("region",{name:"Selected milestone"}).count(),1);await p.screenshot({path:out+"/"+width+"-hq.png"});});
  await check(width+" no unhandled browser exceptions",async()=>assert.deepEqual(issues,[]));
  await ctx.close();
 }
 // Browser-only synthetic API fixtures. No real identity, storage, email or payment calls.
 const lifecycleCtx=await browser.newContext({viewport:{width:1440,height:900},colorScheme:"dark",reducedMotion:"reduce"});
 const lifecycle=await lifecycleCtx.newPage();
 let application={id:"qa-application",businessName:"Synthetic QA LLC",customerName:"Synthetic User",customerEmail:"qa@example.invalid",customerPhone:"",state:"CA",entity:"LLC",package:"starter",status:"SUBMITTED",progress:100,confirmation:"QA-SUBMISSION",accountDesignation:"TEST_CUSTOMER",checkout:{status:"SIMULATED",reference:"TEST-QA",totalCents:18900,realPayment:false},reviewStatus:"PENDING_REVIEW",formationStatus:"NOT_FILED",filingConfirmation:null,applicationStep:"SUBMITTED",filingAnswers:{},revision:"qa-1"};
 let portfolio=null,followUp=null,applicationReads=0;
 await lifecycle.route("**/api/**",async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  let body={};
  if(path==="/api/application"){applicationReads++;body={application};}
  else if(path==="/api/application/follow-up"){body={revision:application.revision,reviewStatus:application.reviewStatus,formationStatus:application.formationStatus,followUp};}
  else if(path==="/api/documents/portfolio"){body={portfolio};}
  else if(path==="/api/documents"){body={documents:[]};}
  else if(path==="/api/notifications"){body=req.method()==="POST"?{ok:true}:{notices:[]};}
  else if(path==="/api/auth/account"){body={email:"qa@example.invalid",memberId:"qa-member",filingStaff:false,staffConfigured:true,accountDesignation:"TEST_CUSTOMER"};}
  else if(path==="/api/formation-requirements"){body={ready:true,filingDocument:"Synthetic",fields:[],additionalRequirements:[],officialSources:[]};}
  else if(path==="/api/address-lookup"){body={enabled:false};}
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(body)});
 });
 const focus=async()=>{await lifecycle.waitForTimeout(200);await lifecycle.evaluate(()=>window.dispatchEvent(new Event("focus")));};
 const completed=async n=>lifecycle.waitForFunction(n=>document.querySelector(".ff-building-count strong")?.textContent===String(n),n,{timeout:10000});
 await check("Submitted dashboard refreshes staff follow-up on focus (synthetic API)",async()=>{
  await lifecycle.goto(origin+"/dashboard",{waitUntil:"domcontentloaded"});await completed(3);assert.equal(await lifecycle.locator(".phase7-water").getAttribute("data-studio-water"),null);assert.equal(await lifecycle.locator(".phase7-water").getAttribute("data-code-reveal"),null);
  const before=applicationReads;
  application={...application,reviewStatus:"NEEDS_INFORMATION",revision:"qa-2"};
  followUp={id:"qa-follow-up",category:"QUESTIONNAIRE",status:"OPEN",instructions:"Synthetic staff request."};
  await focus();await lifecycle.getByText("Synthetic staff request.",{exact:true}).waitFor({state:"visible",timeout:10000});
  assert.ok(applicationReads>before);assert.equal(await lifecycle.locator(".ff-building-heading .ff-customer-status").textContent(),"Action required");
 });
 await check("Government acceptance waits for verified portfolio (synthetic API)",async()=>{
  application={...application,reviewStatus:"APPROVED",formationStatus:"ACCEPTED",filingConfirmation:"QA-ACCEPTED",revision:"qa-3"};followUp=null;
  await focus();await completed(5);assert.equal(await lifecycle.locator(".ff-building-finished").count(),0);
  await lifecycle.getByRole("region",{name:"Portfolio preparation"}).waitFor({state:"visible"});
 });
 await check("Released portfolio updates gold building without reload (synthetic API)",async()=>{
  portfolio={id:"qa-release",test:true,businessName:"Synthetic QA LLC",jurisdiction:"CA",entity:"LLC",releasedAt:"2026-12-16",documents:[],nextSteps:[]};
  await focus();await completed(6);assert.equal(await lifecycle.locator(".ff-building-finished").count(),1);
 });
 await check("Revoked portfolio clears gold building without reload (synthetic API)",async()=>{
  portfolio=null;await focus();await completed(5);assert.equal(await lifecycle.locator(".ff-building-finished").count(),0);
 });
 await lifecycleCtx.close();
 // Real page rendering with synthetic project API responses. No live project, payment, or email.
 const policy=await import("data:text/javascript;base64,"+Buffer.from(ts.transpileModule(await readFile("lib/website-studio-policy.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString("base64"));
 const {websiteProjectNotices}=await import("data:text/javascript;base64,"+Buffer.from(ts.transpileModule(await readFile("lib/website-studio-notifications.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString("base64"));
 const studioCtx=await browser.newContext({viewport:{width:1440,height:900},colorScheme:"dark",reducedMotion:"reduce"});
 const studio=await studioCtx.newPage(),staffStudio=await studioCtx.newPage();
 let projectView=null,projectReadIds=[],openNoticeRequests=[];const qaAt="2026-12-17T00:00:00.000Z";const projectId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",accessCode="a".repeat(64);
 await studioCtx.route("**/api/**",async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname;let result={};
  if(path==="/api/website-studio"&&req.method()==="GET")result=url.searchParams.has("mine")?{projects:projectView?[projectView]:[]}:{enabled:true,livePayments:false};
  else if(path==="/api/website-studio"&&req.method()==="POST"){
   const body=req.postDataJSON();
   if(body.action==="create"){const parsed=policy.parseWebsiteBrief(body);projectView={id:projectId,test:true,reference:"WEB-TEST-"+projectId,status:"REQUESTED",revision:"qa-1",linkedToFormation:body.formationAddOn,project:policy.newWebsiteProject(parsed,qaAt)};result={view:projectView,accessToken:accessCode};}
   else if(body.action==="read"){openNoticeRequests.push(body);if(body.id!==projectId){await route.fulfill({status:404,contentType:"application/json",body:JSON.stringify({error:"Project not found."})});return;}result=projectView;}
   else{assert.equal(body.revision,projectView.revision);const next=policy.transitionWebsiteProject(projectView.status,projectView.project,"customer",body,new Date(Date.parse(qaAt)+projectView.project.history.length*1000).toISOString());projectView={...projectView,...next,revision:"qa-"+next.project.history.length};result=projectView;}
  }else if(path==="/api/admin/website-studio"){
   if(req.method()==="GET")result={projects:projectView?[projectView]:[],next:null};
   else{const body=req.postDataJSON();if(body.action!=="read"){assert.equal(body.revision,projectView.revision);const next=policy.transitionWebsiteProject(projectView.status,projectView.project,"staff",body,new Date(Date.parse(qaAt)+projectView.project.history.length*1000).toISOString());projectView={...projectView,...next,revision:"qa-"+next.project.history.length};}result=projectView;}
  }else if(path==="/api/notifications"){
   if(req.method()==="PATCH"){const body=req.postDataJSON();const ids=websiteProjectNotices(projectView?[projectView]:[]).map(n=>n.id);assert.ok(ids.includes(body.id));projectReadIds.push(body.id);}
   const notices=websiteProjectNotices(projectView?[projectView]:[],projectReadIds);result={notices,unreadCount:notices.filter(n=>!n.read).length,documentsUnavailable:false,websiteUnavailable:false};
  }else if(path==="/api/registered-agent")result={state:url.searchParams.get("state"),available:false,interestOnly:true,firstYearServiceFee:null};
  else if(path==="/api/auth/account")result={email:"qa@example.invalid",memberId:"qa-member",filingStaff:false,accountDesignation:"TEST_CUSTOMER"};
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});
 });
 await check("Website Studio grouped intake, Cody approval and standalone/add-on inquiry (synthetic API)",async()=>{
  await Promise.all([studio.waitForResponse(r=>r.url()===origin+"/api/website-studio"&&r.request().method()==="GET"),studio.goto(origin+"/website-studio",{waitUntil:"domcontentloaded"})]);
  const advance=()=>studio.getByRole("button",{name:"Continue →",exact:true}).click(),back=()=>studio.getByRole("button",{name:"← Back"}).click(),fill=async(k,value="Synthetic "+k)=>studio.locator("#studio-"+k).fill(value);
  await studio.getByRole("heading",{name:"What are you building?"}).waitFor();await advance();await studio.getByText("Tell us a little about the website you want to build.",{exact:true}).waitFor();
  await fill("goals","Test website brief");await studio.getByLabel("Website type").selectOption("Creator website");await fill("business","Synthetic Website QA");
  await studio.locator("details:has([data-live-brief]) > summary").click();const live=studio.locator("[data-live-brief]");
  await live.getByText("Synthetic Website QA",{exact:true}).waitFor();await live.getByText("Test website brief",{exact:true}).waitFor();
  let externalCalls=0;studio.on("request",r=>{if(r.url().includes("/api/business-assistant"))externalCalls++;});
  await studio.getByRole("button",{name:/Ask Cody/}).click();const panel=studio.getByRole("region",{name:"Cody website conversation"}),proposal=panel.getByRole("region",{name:"Review Cody's proposed answers"});
  const send=async(message)=>{await panel.getByLabel("Ask Cody about your website").fill(message);await panel.getByRole("button",{name:"Send",exact:true}).click();};
  await panel.getByRole("button",{name:"Suggest pages",exact:true}).click();await proposal.getByText(/Proposed: Home, About, Portfolio/).waitFor();await proposal.getByRole("button",{name:"Discard suggestions"}).click();
  await send("Project name: Synthetic proposed; Budget: Synthetic budget");await proposal.getByText("Proposed: Synthetic proposed",{exact:true}).waitFor();assert.equal(await studio.locator("#studio-business").inputValue(),"Synthetic Website QA");assert.equal(await live.getByText("Synthetic proposed",{exact:true}).count(),0);assert.equal(projectView,null);await proposal.getByRole("button",{name:"Discard suggestions"}).click();
  await send("Audience: Synthetic audience; Budget: Synthetic budget");await proposal.getByText("Proposed: Synthetic budget",{exact:true}).waitFor();assert.equal(await live.getByText("Synthetic budget",{exact:true}).count(),0);await proposal.getByRole("checkbox",{name:/Target audience/}).uncheck();await proposal.getByRole("button",{name:"Approve selected answers"}).click();await live.getByText("Synthetic budget",{exact:true}).waitFor();assert.equal(await live.getByText("Synthetic audience",{exact:true}).count(),0);
  await panel.getByLabel("Cody project topic").selectOption("content");await send("Synthetic content");await proposal.getByRole("button",{name:"Approve selected answers"}).click();await live.getByText("Synthetic content",{exact:true}).waitFor();assert.equal(projectView,null);assert.equal(externalCalls,0);await panel.getByRole("button",{name:"Minimize Cody"}).click();
  await advance();await fill("businessActivity");await live.getByText("Synthetic businessActivity",{exact:true}).waitFor();await fill("businessActivity","Edited synthetic activity");await live.getByText("Edited synthetic activity",{exact:true}).waitFor();assert.equal(await live.getByText("Synthetic businessActivity",{exact:true}).count(),0);await fill("businessActivity");await fill("audience");await advance();
  await studio.getByLabel("Customer relationship").selectOption("B2B2C");await fill("sponsor","Synthetic sponsor");await studio.getByLabel(/Formation add-on interest/).check();await advance();
  await studio.getByRole("button",{name:"Portfolio",exact:true}).click();assert.equal(await studio.locator("#studio-content").inputValue(),"Synthetic content");await advance();await back();assert.equal(await studio.locator("#studio-pages").inputValue(),"Portfolio");await advance();
  await studio.getByRole("button",{name:"Contact form",exact:true}).click();await advance();await studio.getByRole("button",{name:"Minimal",exact:true}).click();await advance();await back();assert.equal(await studio.locator("#studio-style").inputValue(),"Minimal");await advance();
  for(const k of ["domainHosting","integrations","accessibility"])await fill(k);await advance();assert.equal(await studio.locator("#studio-budget").inputValue(),"Synthetic budget");await fill("timeline");await advance();for(const k of ["acceptance","handoffSupport"])await fill(k);await advance();
  const fields=policy.websiteDetailKeys({kind:"Creator website",features:"Contact form",pages:"Portfolio"});
  await studio.getByRole("heading",{name:"Review your project"}).waitFor();assert.equal(await studio.locator("[data-studio-milestone]").count(),0);assert.equal(await live.locator("progress").getAttribute("max"),"8");await studio.waitForFunction(()=>document.querySelector("[data-live-brief] progress")?.getAttribute("value")==="8");for(const k of fields){await studio.locator("[data-spatial-question=review]").getByText("Synthetic "+k,{exact:true}).waitFor();await live.getByText("Synthetic "+k,{exact:true}).waitFor();}await live.getByText("Minimal",{exact:true}).waitFor();await studio.screenshot({path:out+"/studio-live-brief.png",fullPage:true});await studio.getByRole("button",{name:"Save test project brief"}).click();await studio.getByRole("heading",{name:"Your vision is in motion."}).waitFor();await studio.screenshot({path:out+"/studio-brief-received.png",fullPage:true});await studio.getByRole("button",{name:"View your project",exact:true}).click();assert.equal(await studio.locator("[data-studio-milestone]").count(),0);await studio.getByRole("heading",{name:"Synthetic Website QA"}).waitFor();assert.equal(projectView.project.brief.relationship,"B2B2C");assert.equal(projectView.linkedToFormation,true);for(const k of fields)assert.equal(projectView.project.brief[k],"Synthetic "+k);
 });
 await check("Signature project brief: submitted record matches saved brief and excludes private access code",async()=>{
  const pending=studio.waitForEvent("download");await studio.getByRole("button",{name:"Download project brief",exact:true}).click();const file=await pending;assert.equal(file.suggestedFilename(),"Website-Studio-Project-Brief.txt");const receipt=await readFile(await file.path(),"utf8");assert.equal(receipt,policy.websiteBriefReceipt(projectView.project.brief,projectView.reference,qaAt));assert.ok(!receipt.includes(accessCode));assert.ok(receipt.includes("Synthetic domainHosting")&&receipt.includes("Synthetic acceptance")&&receipt.includes("not an approved scope"));
 });
 await check("Administrator website project proposal and customer scope approval (synthetic API)",async()=>{
  await staffStudio.goto(origin+"/admin/website-studio",{waitUntil:"domcontentloaded"});await staffStudio.getByRole("button",{name:"Load projects"}).click();await staffStudio.getByRole("button",{name:/Synthetic Website QA.*Review brief/}).click();await dashboardSurface(staffStudio);
  for(const k of policy.websiteDetailKeys(projectView.project.brief))await staffStudio.getByText("Synthetic "+k,{exact:true}).waitFor();
  const downloaded=staffStudio.waitForEvent("download");await staffStudio.getByRole("button",{name:"Download project brief",exact:true}).click();const receipt=await readFile(await (await downloaded).path(),"utf8");assert.equal(receipt,policy.websiteBriefReceipt(projectView.project.brief,projectView.reference,qaAt));
  await staffStudio.getByLabel("Scope, deliverables, exclusions and unpriced terms").fill("QA scope without charges");await staffStudio.getByRole("button",{name:"Save proposed scope"}).click();await staffStudio.getByRole("heading",{name:/Proposed scope/}).waitFor();
  await dashboardSurface(studio);await studio.getByRole("button",{name:"Refresh project"}).click();await studio.getByLabel("I confirm this test-only action.").check();await studio.getByRole("button",{name:"Approve this scope version"}).click();await studio.waitForFunction(()=>Array.from(document.querySelectorAll("li[aria-current=step]")).some(e=>e.textContent?.includes("Scope approved")));assert.equal(projectView.status,"SCOPE_APPROVED");
 });
 await check("Website Studio build, two previews, revisions, acceptance and handoff (policy-backed synthetic API)",async()=>{
  const refresh=page=>page.getByRole("button",{name:"Refresh project"}).click();
  const confirm=page=>page.getByLabel("I confirm this test-only action.").check();
  await refresh(staffStudio);await confirm(staffStudio);await staffStudio.getByRole("button",{name:"Start simulated build"}).click();
  await staffStudio.getByLabel("HTTPS preview URL").fill("https://example.invalid/first");await staffStudio.getByRole("button",{name:"Submit preview for review"}).click();
  await staffStudio.getByRole("link",{name:"Open website preview"}).waitFor();await refresh(studio);await studio.getByLabel("Request revision").fill("Synthetic requested revision");await studio.getByRole("button",{name:"Request revision"}).click();await studio.getByText("Revision requested: Synthetic requested revision").waitFor();
  await refresh(staffStudio);await staffStudio.getByLabel("HTTPS preview URL").fill("https://example.invalid/revised");await staffStudio.getByRole("button",{name:"Submit preview for review"}).click();await staffStudio.waitForFunction(()=>document.querySelector('a[href="https://example.invalid/revised"]'));
  await refresh(studio);await confirm(studio);await studio.getByRole("button",{name:"Accept this preview"}).click();await studio.waitForFunction(()=>Array.from(document.querySelectorAll("li[aria-current=step]")).some(e=>e.textContent?.includes("Accepted")));
  await refresh(staffStudio);await staffStudio.getByLabel("Ownership, access invitation, documentation and deliverable inventory — no credentials").fill("Synthetic inventory and training");await confirm(staffStudio);await staffStudio.getByRole("button",{name:"Release test handoff"}).click();await staffStudio.getByRole("button",{name:"Download test handoff portfolio"}).waitFor();
  await refresh(studio);await studio.getByRole("button",{name:"Download test handoff portfolio"}).waitFor();const downloaded=studio.waitForEvent("download");await studio.getByRole("button",{name:"Download test handoff portfolio"}).click();assert.equal((await downloaded).suggestedFilename(),"Website-Studio-Test-Handoff.txt");
  await confirm(studio);await studio.getByRole("button",{name:"Acknowledge handoff"}).click();await studio.waitForFunction(()=>Array.from(document.querySelectorAll("li[aria-current=step]")).some(e=>e.textContent?.includes("Complete")));assert.equal(projectView.status,"COMPLETE");assert.equal(projectView.project.history.filter(h=>h.stage==="REVIEW").length,2);
  assert.equal(projectView.project.brief.domainHosting,"Synthetic domainHosting");assert.equal(projectView.project.brief.acceptance,"Synthetic acceptance");
 });
 await check("Website lifecycle account updates, read state, member-scoped project link and denied foreign ID (synthetic API)",async()=>{
  const notices=await studioCtx.newPage();
  await notices.goto(origin+"/notifications",{waitUntil:"domcontentloaded"});
  await notices.getByRole("heading",{name:"Website project simulation complete"}).waitFor();
  assert.equal(await notices.getByRole("heading",{name:"Website preview ready"}).count(),2);
  await notices.getByText("10 unread",{exact:true}).waitFor();
  const briefNotice=notices.locator("section.summary").filter({has:notices.getByRole("heading",{name:"Website brief received",exact:true})});
  await briefNotice.getByRole("button",{name:"Mark as read"}).click();await briefNotice.getByText("Read",{exact:true}).waitFor();await notices.getByText("9 unread",{exact:true}).waitFor();
  const link=briefNotice.getByRole("link",{name:"View details"});assert.equal(await link.getAttribute("href"),"/website-studio?project="+projectId);await link.click();await notices.getByRole("heading",{name:"Synthetic Website QA"}).waitFor();assert.equal(openNoticeRequests.at(-1).id,projectId);assert.ok(!("accessToken" in openNoticeRequests.at(-1)));
  const foreignId="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";await notices.goto(origin+"/website-studio?project="+foreignId,{waitUntil:"domcontentloaded"});await notices.getByText("Unable to open this project. Sign in with its test customer account or load your own projects.",{exact:true}).waitFor();assert.equal(await notices.getByRole("heading",{name:"Synthetic Website QA"}).count(),0);
  await notices.close();
 });
 await check("Registered agent unverified eligibility disclosure (synthetic API)",async()=>{await studio.goto(origin+"/registered-agent",{waitUntil:"domcontentloaded"});await studio.getByLabel("Formation jurisdiction").selectOption("NY");await studio.getByText(/Service availability is not yet verified/).waitFor();assert.equal(await studio.getByText(/No appointment, renewal or charge/).count(),1);});
 await studioCtx.close();
 const discoveryCtx=await browser.newContext({viewport:{width:390,height:844},colorScheme:"dark",reducedMotion:"reduce"});const discovery=await discoveryCtx.newPage();
 await check("Mobile grouped discovery: conditional features and responsive field groups",async()=>{
  await Promise.all([discovery.waitForResponse(r=>r.url()===origin+"/api/website-studio"&&r.request().method()==="GET"),discovery.goto(origin+"/website-studio",{waitUntil:"domcontentloaded"})]);
  const advance=async()=>{assert.ok(await discovery.locator("[data-studio-field]").count()<=3);assert.ok(await discovery.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await discovery.getByRole("button",{name:"Continue →"}).click();};
  const fillGroup=async(keys)=>{for(const k of keys){const field=discovery.locator("#studio-"+k);await field.waitFor();const box=await field.boundingBox();assert.ok(box&&box.width>0&&box.x>=0&&box.x+box.width<=391);await field.fill("Mobile "+k);}};
  await advance();await discovery.getByText("Tell us a little about the website you want to build.",{exact:true}).waitFor();await fillGroup(["goals","business"]);await discovery.getByLabel("Website type").selectOption("E-commerce");await advance();
  await fillGroup(["businessActivity","audience"]);await advance();await advance();await fillGroup(["content"]);await advance();
  await discovery.getByRole("button",{name:"Appointments",exact:true}).click();await discovery.getByRole("button",{name:"Member accounts",exact:true}).click();await advance();assert.equal(await discovery.locator("[data-spatial-question=feature-details] [data-studio-field]").count(),3);await fillGroup(["commerce","booking","accounts"]);await advance();await advance();
  await fillGroup(["domainHosting","integrations","accessibility"]);await advance();await fillGroup(["budget","timeline"]);await advance();await fillGroup(["acceptance","handoffSupport"]);await advance();
  await discovery.getByRole("heading",{name:"Review your project"}).waitFor();assert.ok(await discovery.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await discovery.getByRole("button",{name:"← Back"}).click();assert.equal(await discovery.locator("#studio-handoffSupport").inputValue(),"Mobile handoffSupport");
 });await discoveryCtx.close();
  for(const [width,height] of [[1440,900],[768,1024],[390,844]]){const ctx=await browser.newContext({viewport:{width,height},colorScheme:"dark",reducedMotion:"no-preference"});const page=await ctx.newPage();await check(width+" spatial intake, compact controls and dark/light motion",async()=>{await page.goto(origin+"/website-studio",{waitUntil:"domcontentloaded"});await page.locator("[data-spatial-intake=true]").waitFor();assert.equal(await page.locator(".so-native").count(),1);assert.equal(await page.locator(".ff-header").count(),0);assert.equal(await page.locator("[data-spatial-question=goals] input").count(),2);assert.equal(await page.locator("[data-spatial-question=goals] textarea").count(),0);const field=page.getByLabel(/Goals and intended outcomes/);const box=await field.boundingBox();assert.ok(box&&box.height>=44&&box.height<=100&&box.y+box.height<height);assert.ok(Math.abs(box.x+box.width/2-width/2)<3);assert.ok(await field.evaluate(el=>parseFloat(getComputedStyle(el).borderRadius)>=30));assert.equal(await page.locator("details:has([data-live-brief])").getAttribute("open"),null);for(const theme of ["dark","light"]){await page.getByText("Studio menu",{exact:true}).click();await page.locator("#so-appearance-select").selectOption(theme);await page.getByText("Studio menu",{exact:true}).click();await page.waitForFunction(t=>{const c=document.querySelector(".phase7-water canvas");return c?.dataset.ready==="true"&&c?.dataset.theme===t;},theme,{timeout:15000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:out+"/studio-"+width+"-"+theme+".png",fullPage:true});}await field.fill("QA Design");await page.locator("#studio-business").fill("QA Studio");await page.getByRole("button",{name:"Continue →"}).click();assert.equal(await page.locator("[data-spatial-question=business]").count(),1);await page.getByRole("button",{name:"← Back"}).click();assert.equal(await field.inputValue(),"QA Design");});await ctx.close();}
 // Visual-only customer intake variation. Existing application and staff workflow checks above remain unchanged.
 const revealCtx=await browser.newContext({viewport:{width:1440,height:900},colorScheme:"dark",reducedMotion:"no-preference"});const rp=await revealCtx.newPage();
 await check("Code Water hidden at rest, pointer and scroll reveal, then settles; actual intake unchanged",async()=>{
  await rp.goto(origin+"/website-studio",{waitUntil:"domcontentloaded"});
  const c=rp.locator(".phase7-water canvas");await rp.waitForFunction(()=>{const c=document.querySelector(".phase7-water canvas");return c?.dataset.codeReveal==="true"&&c.dataset.ready==="true";});
  assert.equal(await c.getAttribute("data-reveal-alpha"),"0");
  await rp.screenshot({path:out+"/code-reveal-desktop-rest.png"});
  await rp.evaluate(()=>{window.dispatchEvent(new WheelEvent("wheel",{deltaY:220,clientX:100,clientY:220}));});
  await rp.waitForFunction(()=>Number(document.querySelector(".phase7-water canvas")?.dataset.revealAlpha)>0);
  await rp.waitForTimeout(240);await rp.screenshot({path:out+"/code-reveal-desktop-active.png"});
  await rp.waitForFunction(()=>document.querySelector(".phase7-water canvas")?.dataset.revealAlpha==="0",null,{timeout:5000});
  await rp.evaluate(()=>{window.dispatchEvent(new PointerEvent("pointermove",{pointerType:"mouse",clientX:25,clientY:170}));window.dispatchEvent(new PointerEvent("pointermove",{pointerType:"mouse",clientX:95,clientY:220}));});
  await rp.waitForFunction(()=>Number(document.querySelector(".phase7-water canvas")?.dataset.revealAlpha)>0);
  await rp.locator(".phase7-motion").click();await rp.waitForFunction(()=>{const c=document.querySelector(".phase7-water canvas");return c?.dataset.ready==="true"&&c.dataset.revealAlpha==="0";});
  await rp.locator(".phase7-motion").click();
  await rp.getByLabel(/Goals and intended outcomes/).fill("QA unchanged intake");await rp.locator("#studio-business").fill("QA Studio");await rp.getByRole("button",{name:"Continue →"}).click();assert.equal(await rp.locator("[data-intake-step='1']").count(),1);
  await rp.getByText("Studio menu",{exact:true}).click();await rp.getByRole("button",{name:"My projects",exact:true}).click();await rp.waitForFunction(()=>!document.querySelector(".phase7-water canvas")?.dataset.codeReveal);
  await rp.getByRole("button",{name:"New project",exact:true}).click();await rp.waitForFunction(()=>document.querySelector(".phase7-water canvas")?.dataset.codeReveal==="true");
  await rp.getByText("Studio menu",{exact:true}).click();await rp.locator("#so-appearance-select").selectOption("light");await rp.waitForFunction(()=>{const c=document.querySelector(".phase7-water canvas");return c?.dataset.theme==="light"&&!c.dataset.codeReveal;});
  await rp.locator("#so-appearance-select").selectOption("dark");await rp.goto(origin+"/admin/website-studio");await rp.waitForFunction(()=>document.querySelector(".phase7-water canvas")?.dataset.ready==="true");assert.equal(await c.getAttribute("data-code-reveal"),null);
 });await revealCtx.close();
 const touchCtx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,colorScheme:"dark",reducedMotion:"no-preference"});const tp=await touchCtx.newPage();
 await check("Code Water mobile touch reveal and settlement",async()=>{await tp.goto(origin+"/website-studio",{waitUntil:"domcontentloaded"});await tp.waitForFunction(()=>document.querySelector(".phase7-water canvas")?.dataset.codeReveal==="true"&&document.querySelector(".phase7-water canvas")?.dataset.ready==="true");await tp.evaluate(()=>{for(const [type,y] of [["touchstart",180],["touchmove",275]]){const e=new Event(type);Object.defineProperty(e,"touches",{value:[{clientX:25,clientY:y}]});window.dispatchEvent(e);}});await tp.waitForFunction(()=>Number(document.querySelector(".phase7-water canvas")?.dataset.revealAlpha)>0);await tp.screenshot({path:out+"/code-reveal-mobile-active.png"});await tp.waitForFunction(()=>document.querySelector(".phase7-water canvas")?.dataset.revealAlpha==="0",null,{timeout:5000});});await touchCtx.close();
 // Inspect the actual transparent code layer before it is composited over the unchanged water.
 for(const [width,height] of [[1440,900],[390,844]]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:width===390,colorScheme:"dark",reducedMotion:"no-preference"});
  await ctx.addInitScript(()=>{
   const original=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(...args){
    const probe=window.__spatialCodeProbe;
    if(probe?.armed&&this.canvas.dataset.codeReveal==="true"&&args.length===3&&args[0] instanceof HTMLCanvasElement){
     const q=document.querySelector("[data-spatial-question]"),h=q?.querySelector(":scope > h2"),f=q?.querySelector(":scope > form"),p=q?.firstElementChild;
     if(h&&f&&p){
      const range=document.createRange();range.selectNodeContents(h);
      const rects=[range.getBoundingClientRect(),f.getBoundingClientRect(),p.getBoundingClientRect()];
      const layer=args[0],w=layer.width,ht=layer.height,surface=this.canvas.getBoundingClientRect();
      const sx=w/surface.width,sy=ht/surface.height;
      const l=Math.max(0,Math.floor((Math.min(...rects.map(r=>r.left))-24-surface.left)*sx)),r=Math.min(w,Math.ceil((Math.max(...rects.map(r=>r.right))+24-surface.left)*sx));
      const t=Math.max(0,Math.floor((Math.min(...rects.map(r=>r.top))-24-surface.top)*sy)),b=Math.min(ht,Math.ceil((Math.max(...rects.map(r=>r.bottom))+24-surface.top)*sy));
      const pixels=layer.getContext("2d").getImageData(0,0,w,ht).data;let inside=0,outside=0;
      for(let y=0;y<ht;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]){if(x>=l&&x<r&&y>=t&&y<b)inside++;else outside++;}
      probe.inside=Math.max(probe.inside,inside);probe.outside=Math.max(probe.outside,outside);probe.frames++;
     }
    }
    return original.apply(this,args);
   };
  });
  const page=await ctx.newPage();
  await check(width+" code layer stays clear around live question across steps, with reveal elsewhere",async()=>{
   await page.goto(origin+"/website-studio",{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.querySelector(".phase7-water canvas")?.dataset.codeReveal==="true"&&document.querySelector(".phase7-water canvas")?.dataset.ready==="true");
   for(const step of ["goals","business"]){
    await page.locator("[data-spatial-question="+step+"]").waitFor();
    await page.evaluate(()=>{window.__spatialCodeProbe={armed:true,inside:0,outside:0,frames:0};const h=document.querySelector("[data-spatial-question] h2").getBoundingClientRect();window.dispatchEvent(new WheelEvent("wheel",{deltaY:180,clientX:20,clientY:h.top+h.height/2}));window.dispatchEvent(new WheelEvent("wheel",{deltaY:180,clientX:20,clientY:70}));});
    await page.waitForFunction(()=>window.__spatialCodeProbe?.frames>0&&window.__spatialCodeProbe.outside>0,null,{timeout:5000});
    await page.waitForTimeout(160);
    const result=await page.evaluate(()=>{window.__spatialCodeProbe.armed=false;return window.__spatialCodeProbe;});
    assert.equal(result.inside,0,step+" code pixels inside protected question");assert.ok(result.outside>0);
    if(step==="goals"){await page.getByLabel(/Goals and intended outcomes/).fill("QA protected title");await page.locator("#studio-business").fill("QA Studio");await page.getByRole("button",{name:"Continue →"}).click();}
   }
  });await ctx.close();
 }

 // Owner-approved theme separation: dark Studio workspaces share the intake optics without code.
 async function readyStudioSurface(page,code=false){
  await page.waitForFunction(expectCode=>{
   const bg=document.querySelector(".phase7-water"),c=bg?.querySelector("canvas");
   return bg?.dataset.studioWater==="true"&&c?.dataset.studioWater==="true"&&c.dataset.ready==="true"&&c.dataset.theme==="dark"&&(c.dataset.codeReveal==="true")===expectCode&&(bg.dataset.codeReveal==="true")===expectCode;
  },code,{timeout:15000});
 }
 async function dashboardSurface(page){
  await readyStudioSurface(page);
  const result=await page.locator(".phase7-water canvas").evaluate(c=>{
   const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let max=0,sum=0,color=0;
   for(let i=0;i<d.length;i+=4){max=Math.max(max,d[i],d[i+1],d[i+2]);sum+=d[i];color=Math.max(color,Math.abs(d[i]-d[i+1]),Math.abs(d[i]-d[i+2]));}
   return {max,mean:sum/(d.length/4),color,reveal:c.dataset.revealAlpha,pixels:c.dataset.revealPixels,phase:c.dataset.phase,background:getComputedStyle(c.parentElement).backgroundColor};
  });
  assert.equal(result.background,"rgb(0, 0, 0)");
  assert.ok(result.max>0&&result.max<110&&result.mean<35&&result.color<=1,JSON.stringify(result));
  assert.equal(result.reveal,"0");assert.equal(result.pixels,"0");
  return result;
 }
 async function dashboardMotion(page){
  const before=await dashboardSurface(page);
  await page.evaluate(()=>{window.dispatchEvent(new PointerEvent("pointermove",{pointerType:"mouse",clientX:40,clientY:120}));window.dispatchEvent(new PointerEvent("pointermove",{pointerType:"mouse",clientX:115,clientY:220}));window.dispatchEvent(new WheelEvent("wheel",{deltaY:185,clientX:90,clientY:210}));});
  await page.waitForFunction(phase=>document.querySelector(".phase7-water canvas")?.dataset.phase!==phase,before.phase,{timeout:5000});
  await dashboardSurface(page);
 }
 async function readyFormationSurface(page,theme){
  await page.waitForFunction(target=>{const bg=document.querySelector(".phase7-water"),c=bg?.querySelector("canvas");return c?.dataset.ready==="true"&&c.dataset.theme===target&&!bg.dataset.studioWater&&!bg.dataset.codeReveal&&!c.dataset.studioWater&&!c.dataset.codeReveal;},theme,{timeout:15000});
 }
 for(const [width,height] of [[1440,900],[768,1024],[390,844]]){
  const ctx=await browser.newContext({viewport:{width,height},colorScheme:"dark",reducedMotion:"no-preference"});
  const page=await ctx.newPage();
  await check(width+" Website Studio customer dashboard black water, motion without code and intake restoration",async()=>{
   await page.goto(origin+"/website-studio",{waitUntil:"domcontentloaded"});await readyStudioSurface(page,true);
   await page.getByText("Studio menu",{exact:true}).click();await page.getByRole("button",{name:"My projects",exact:true}).click();await page.getByRole("heading",{name:"My website projects"}).waitFor();await dashboardMotion(page);
   await page.screenshot({path:out+"/"+width+"-studio-customer-dashboard-dark.png"});
   await page.getByRole("button",{name:"Open project",exact:true}).click();await page.getByRole("heading",{name:"Open an existing project"}).waitFor();await dashboardMotion(page);
   await page.locator("#so-appearance-select").selectOption("light");await readyFormationSurface(page,"light");
   await page.locator("#so-appearance-select").selectOption("dark");await dashboardSurface(page);
   await page.getByRole("button",{name:"New project",exact:true}).click();await readyStudioSurface(page,true);
   await page.getByRole("heading",{name:"What are you building?"}).waitFor();
  });
  await check(width+" Website Studio admin dashboard black water, code-free staff intake, appearance and Formation isolation",async()=>{
   await page.goto(origin+"/admin/website-studio",{waitUntil:"domcontentloaded"});await page.getByRole("heading",{name:"Website project queue"}).waitFor();await dashboardMotion(page);
   await page.screenshot({path:out+"/"+width+"-studio-admin-dashboard-dark.png"});
   await page.getByRole("button",{name:"New project",exact:true}).click();await dashboardMotion(page);
   await page.getByRole("button",{name:"Project queue",exact:true}).click();await page.getByRole("heading",{name:"Website project queue"}).waitFor();await dashboardSurface(page);
   await page.locator("#so-appearance-select").selectOption("system");await page.emulateMedia({colorScheme:"light"});await readyFormationSurface(page,"light");
   await page.emulateMedia({colorScheme:"dark"});await dashboardSurface(page);
   await page.locator("#so-appearance-select").selectOption("dark");
   await page.getByRole("button",{name:"Pause water motion"}).click();await dashboardSurface(page);
   await page.getByRole("button",{name:"Resume water motion"}).click();await dashboardMotion(page);
   await page.goto(origin+"/",{waitUntil:"domcontentloaded"});await readyFormationSurface(page,"dark");
   await page.goto(origin+"/admin/filings",{waitUntil:"domcontentloaded"});await readyFormationSurface(page,"dark");
  });
  await ctx.close();
 }
 const staticStudio=await browser.newContext({viewport:{width:390,height:844},colorScheme:"dark",reducedMotion:"reduce"});const staticPage=await staticStudio.newPage();
 await check("Studio dashboard reduced motion stays black without code or animation",async()=>{
  await staticPage.goto(origin+"/admin/website-studio",{waitUntil:"domcontentloaded"});
  await staticPage.waitForFunction(()=>document.querySelector(".phase7-water")?.dataset.studioWater==="true");
  const state=await staticPage.locator(".phase7-water").evaluate(bg=>({background:getComputedStyle(bg).backgroundColor,display:getComputedStyle(bg.querySelector("canvas")).display,code:bg.dataset.codeReveal}));
  assert.equal(state.background,"rgb(0, 0, 0)");assert.equal(state.display,"none");assert.equal(state.code,undefined);
 });await staticStudio.close();

 for(const [width,height] of [[1440,900],[390,844]]){
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:"reduce"});const page=await ctx.newPage();
  await check(width+" separate Form Flow and Website Studio correspondence preview",async()=>{
   await page.goto(origin+"/design-preview/emails",{waitUntil:"domcontentloaded"});await page.getByRole("heading",{name:"Email design review"}).waitFor();
   assert.equal(await page.locator("iframe[title$='email design']").count(),4);
   for(const [name,brand,bg,title] of [["Form Flow · Customer","Form Flow","rgb(24, 34, 46)","Ready for review"],["Website Studio · Customer","Website Studio","rgb(16, 17, 19)","Your vision is in motion."],["Form Flow · Administrator","Form Flow","rgb(24, 34, 46)","Review the application"],["Website Studio · Administrator","Website Studio","rgb(16, 17, 19)","A new brief is ready."]]){
    const selector='iframe[title="'+name+' email design"]',frame=page.frameLocator(selector);
    await frame.getByRole("heading",{name:title,exact:true}).waitFor();
    const measured=await frame.locator("body").evaluate(el=>({background:getComputedStyle(el).backgroundColor,scroll:el.scrollWidth,viewport:document.documentElement.clientWidth,text:el.innerText,links:el.querySelectorAll("a").length,images:el.querySelectorAll("img,script,form,iframe").length}));
    assert.equal(measured.background,bg);assert.ok(measured.text.includes(brand)&&measured.text.includes("TEST ONLY"));assert.equal(measured.links,1);assert.equal(measured.images,0);assert.ok(measured.scroll<=measured.viewport+2,JSON.stringify(measured));
    const surfaces=await frame.locator("body").evaluate(el=>({outer:el.querySelector("table").getAttribute("background"),outerStyle:el.querySelector("table").getAttribute("style"),panel:el.querySelector("table table[bgcolor]")?.getAttribute("style"),button:el.querySelector("a").style.borderRadius}));
    if(brand==="Form Flow"){assert.ok(surfaces.outer?.endsWith("/obsidian-phase7/water-dark.jpg"));assert.ok(surfaces.panel?.includes("background-color:rgba(15,23,32,.65)"));assert.equal(surfaces.button,"999px");}
    else{assert.equal(surfaces.outer,null);assert.ok(surfaces.outerStyle?.includes("linear-gradient("));assert.ok(surfaces.panel?.includes("background-color:rgba(7,8,10,.68)")&&surfaces.panel?.includes("border-radius:26px"));assert.equal(surfaces.button,"999px");}
    await page.locator(selector).screenshot({path:out+"/"+width+"-email-"+name.replace(/[^a-z0-9]/gi,"-")+".png"});
   }
  });await ctx.close();
 }
 const reduced=await browser.newContext({reducedMotion:"reduce",colorScheme:"dark",viewport:{width:1280,height:800}});const p=await reduced.newPage();await check("Reduced motion uses static background",async()=>{await p.goto(origin);assert.equal(await p.locator(".phase7-water canvas").evaluate(el=>getComputedStyle(el).display),"none");assert.equal(await p.locator(".phase7-motion").evaluate(el=>getComputedStyle(el).display),"none");});await reduced.close();
}finally{await browser.close();await writeFile(out+"/results.json",JSON.stringify({engine,scope:"Local browser against actual branch source; no real account, payment or email actions",checks,failed},null,2));}
assert.equal(failed,0,failed+" browser checks failed");

