import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium} from "playwright";
const origin=process.env.PHASE7_TEST_ORIGIN||"http://127.0.0.1:3000";
const out="phase7-browser-evidence";await mkdir(out,{recursive:true});
const expected={"water-dark.jpg":"e75e9c09fc645f2b3fbb7c7dcc53aa70a4735c9bd5721a412b016de786f5e957","water-light.jpg":"bbc646741aba7ffe78b21a0620e9520cd66bbf564f8fc70d93ae49080a3363db","classic-hq-cutout.png":"64d4066f0b731765dfa5defdd420fc89c78000b1d93b72581b8bc4a06baf1897"};
const checks=[];let failed=0;
async function check(name,run){try{const result=await run();checks.push({name,passed:true,result});console.log("PASS",name,result??"");}catch(e){failed++;checks.push({name,passed:false,error:String(e)});console.error("FAIL",name,String(e));}}
for(const [file,hash] of Object.entries(expected))await check("Exact served asset "+file,async()=>{const r=await fetch(origin+"/obsidian-phase7/"+file);assert.equal(r.status,200);assert.equal(createHash("sha256").update(Buffer.from(await r.arrayBuffer())).digest("hex"),hash);});
const browser=await chromium.launch({headless:true});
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
  await check(width+" pause / resume",async()=>{await p.getByRole("button",{name:"Pause water motion"}).click();await p.waitForFunction(()=>document.querySelector(".phase7-water canvas")?.dataset.ready==="false");await p.getByRole("button",{name:"Resume water motion"}).click();await ready("light");});
  await check(width+" Signature HQ pending and completed portfolio states",async()=>{await p.goto(origin+"/design-preview/building",{waitUntil:"domcontentloaded"});const svg=p.locator('svg[data-building-direction="signature"]');await svg.waitFor({state:"attached",timeout:15000});const stages=p.getByLabel("Preview a stage");await stages.selectOption({label:"Government accepted — portfolio pending"});await p.waitForFunction(()=>document.querySelectorAll('svg[data-building-direction="signature"] [data-floor][data-state="complete"]').length===5);assert.equal(await p.locator(".ff-building-finished").count(),0);await stages.selectOption({label:"Formation complete — portfolio released"});await p.waitForFunction(()=>document.querySelectorAll('svg[data-building-direction="signature"] [data-floor][data-state="complete"]').length===6);assert.equal(await p.locator(".ff-building-finished").count(),1);if(width<=760){await p.getByRole("button",{name:/View building progress/}).click();}await svg.waitFor({state:"visible",timeout:10000});await p.locator(".phase7-floor-inspect").first().click();assert.equal(await p.getByRole("region",{name:"Selected milestone"}).count(),1);await p.screenshot({path:out+"/"+width+"-hq.png"});});
  await check(width+" no unhandled browser exceptions",async()=>assert.deepEqual(issues,[]));
  await ctx.close();
 }
 const reduced=await browser.newContext({reducedMotion:"reduce",colorScheme:"dark",viewport:{width:1280,height:800}});const p=await reduced.newPage();await check("Reduced motion uses static background",async()=>{await p.goto(origin);assert.equal(await p.locator(".phase7-water canvas").evaluate(el=>getComputedStyle(el).display),"none");assert.equal(await p.locator(".phase7-motion").evaluate(el=>getComputedStyle(el).display),"none");});await reduced.close();
}finally{await browser.close();await writeFile(out+"/results.json",JSON.stringify({scope:"Local browser against actual branch source; no real account, payment or email actions",checks,failed},null,2));}
assert.equal(failed,0,failed+" browser checks failed");
