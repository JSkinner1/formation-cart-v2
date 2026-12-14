// Local/isolated preview only. No accounts, customer files, real payments, or provider calls.
const assert=require("node:assert/strict");
const {chromium,webkit}=require("playwright");
const origin=process.env.FORM_FLOW_BROWSER_ORIGIN||"http://127.0.0.1:3000";
if(!/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(origin))throw Error("Use an isolated local preview.");
async function scenario(engine,viewport){
 const browser=await engine.launch({headless:true});
 try{
 const context=await browser.newContext({viewport});
 // Prevent external browser requests, including analytics and providers.
 await context.route("**/*",route=>{const u=new URL(route.request().url());return u.origin===origin?route.continue():route.abort();});
 const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(origin,{waitUntil:"domcontentloaded"});
 const assistantConfig=await page.request.get(origin+"/api/business-assistant");
 assert.equal(assistantConfig.status(),200);
 const config=await assistantConfig.json();
 assert.equal(config.enabled,true);
 assert.equal(config.aiStaffPreview,false,"Guided launch must not expose staff model preview to anonymous users");
 assert.equal(config.groundedPreview,false,"Guided launch must not expose model assistance to anonymous users");
 assert.equal(config.paidAccessEnabled,false);
 const launcher=page.getByRole("button",{name:/Ask Cody/});
 await launcher.waitFor({state:"visible"});
 assert.equal(await page.locator(".ff-ai-panel").count(),0,"Assistant must not open automatically");
 await launcher.click();
 const panel=page.locator(".ff-ai-panel"),composer=page.getByRole("textbox",{name:"Message Cody"});
 await panel.waitFor({state:"visible"});await composer.waitFor({state:"visible"});
 const rect=await panel.boundingBox();assert.ok(rect&&rect.width>250&&rect.x>=0&&rect.y>=-1&&rect.x+rect.width<=viewport.width+1&&rect.y+rect.height<=viewport.height+1,"Panel must fit viewport");
 async function send(text){await composer.fill(text);await page.getByRole("button",{name:"Send message"}).click();}
 await send("I am not sure if I should start an LLC or a corporation");
 await panel.getByText("How many owners or members will your business have?",{exact:false}).waitFor();
 await panel.getByRole("button",{name:"Just me",exact:true}).click();
 await panel.getByText("Is your business intended to earn profits",{exact:false}).waitFor();
 await page.getByRole("button",{name:"Minimize Cody"}).click();
 await launcher.click();await panel.getByText("Is your business intended to earn profits",{exact:false}).waitFor();
 await panel.getByRole("button",{name:"New chat",exact:true}).click();
 await send("Quote a CA LLC Starter");
 await panel.locator(".ff-ai-total").getByText("$189.00",{exact:true}).waitFor();
 await panel.getByRole("button",{name:/Pro.*299/}).click();
 await panel.locator(".ff-ai-total").getByText("$299.00",{exact:true}).waitFor();
 await panel.getByRole("link",{name:"Continue with this quote"}).click();
 await page.waitForURL(u=>u.searchParams.get("assistantQuote")==="1"&&u.searchParams.get("package")==="Pro");
 await page.getByRole("button",{name:"Continue to checkout"}).waitFor();
 await page.locator(".total").getByText("$299.00",{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>sessionStorage.getItem("form-flow:assistant-quote:v1")),null,"Handoff is one-time");
 const denied=await page.request.post(origin+"/api/business-assistant",{data:{topic:"pricing",state:"CA",entity:"LLC",packageName:"Starter",total:0},headers:{origin}});
 assert.equal(denied.status(),400);
 const status=await page.request.post(origin+"/api/business-assistant",{data:{topic:"status"},headers:{origin}});
 assert.equal(status.status(),401);
 const prefs=await page.request.get(origin+"/api/business-assistant/preferences");assert.equal(prefs.status(),401);
 const portfolio=await page.request.get(origin+"/api/documents/portfolio");
 assert.equal(portfolio.status(),401);
 await page.getByRole("link",{name:"Frequently asked questions",exact:true}).first().click();
 await page.waitForURL(origin+"/faq");
 assert.equal(await page.locator("main.ff-faq details").count(),18);
 await page.goto(origin+"/faq#fees",{waitUntil:"domcontentloaded"});
 await page.locator("details#fees[open]").waitFor();
 assert.ok(await page.locator("details#fees").getByText("Each package has a defined filing-fee allowance",{exact:false}).isVisible());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"FAQ must not overflow viewport");
 assert.deepEqual(errors,[],"Unexpected browser errors");
 console.log("Browser smoke passed",engine.name(),viewport);
 }finally{await browser.close();}
}
(async()=>{for(const engine of [chromium,webkit])for(const size of [{width:1440,height:900},{width:390,height:844}])await scenario(engine,size);})().catch(e=>{console.error(e);process.exitCode=1;});
