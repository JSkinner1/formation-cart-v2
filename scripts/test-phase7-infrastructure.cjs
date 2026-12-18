const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),Module=require("node:module"),path=require("node:path");
const orig=Module._resolveFilename;Module._resolveFilename=function(request,parent,...rest){if(request.startsWith("@/"))request=path.join(__dirname,"..",request.slice(2));if(request==="server-only")return path.join(__dirname,"../package.json");return orig.call(this,request,parent,...rest);};
require.extensions[".ts"]=(m,file)=>m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const {formationChecklist,validateTaskEntry}=require("../lib/formation-checklist.ts"),{STATES,ENTITY_TYPES}=require("../lib/pricing.ts");
let n=0;for(const [state] of STATES)for(const entity of ENTITY_TYPES){const tasks=formationChecklist(state,entity,"Creator & Influencer");assert.ok(tasks.length>=9);assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length);assert.ok(tasks.some(t=>t.id==="creator"));assert.ok(tasks.every(t=>t.sources.every(s=>s.startsWith("https://"))));n++;}assert.equal(n,153);
const task=formationChecklist("CA","LLC","Starter")[0],entry={status:"COMPLETE",note:"",evidence:"QA reference",assignee:"QA",dueDate:"2026-12-17"};
assert.equal(validateTaskEntry(task,entry,"staff","2026-12-17").status,"COMPLETE");assert.throws(()=>validateTaskEntry(task,{...entry,evidence:""},"staff","now"));assert.throws(()=>validateTaskEntry(task,{...entry,status:"NOT_APPLICABLE",note:"skip"},"staff","now"));assert.throws(()=>validateTaskEntry(task,{...entry,dueDate:"2026-02-30"},"staff","now"));
const {eligibleAgent,registeredAgentAvailability}=require("../lib/registered-agent-policy.ts");for(const [s] of STATES)assert.equal(registeredAgentAvailability(s).available,false);
const agent={state:"CA",legalName:"Synthetic Agent",physicalAddress:"100 Test Street",authorizationReference:"fixture",consentReference:"fixture",verifiedAt:"2026-01-01",validUntil:"2027-01-01",renewalTerms:"fixture"};assert.equal(eligibleAgent("CA",agent,Date.parse("2026-12-17")),true);assert.equal(eligibleAgent("NV",agent,Date.parse("2026-12-17")),false);assert.equal(eligibleAgent("CA",{...agent,physicalAddress:"PO Box 12"},Date.parse("2026-12-17")),false);
const {reusablePeople,copyPerson}=require("../lib/person-reuse.ts");const source={name:"Example Person",title:"Director",address:{street:"Test"}},answers={a:[source],b:[source],hidden:[{name:"Hidden"}]};const opts=reusablePeople(answers,"b",["a","b"]);assert.equal(opts.length,1);const copied=copyPerson(opts[0].person,true);assert.equal(copied.title,undefined);copied.address.street="Different";assert.equal(source.address.street,"Test");
const {parseWebsiteBrief,newWebsiteProject,transitionWebsiteProject}=require("../lib/website-studio-policy.ts");const brief=parseWebsiteBrief({kind:"Business website",relationship:"B2B2C",formationAddOn:true,business:"Synthetic",goals:"Test",audience:"",pages:"",features:"",style:"",assets:"",sponsor:"Synthetic sponsor"});let status="REQUESTED",project=newWebsiteProject(brief,"now");const advance=(actor,action,extra={})=>{const next=transitionWebsiteProject(status,project,actor,{action,...extra},"now");status=next.status;project=next.project;};assert.throws(()=>advance("customer","start",{confirmed:true}));advance("staff","propose",{proposal:"Unpriced test scope"});assert.throws(()=>advance("customer","approveScope",{confirmed:true,proposalVersion:0}));advance("customer","approveScope",{confirmed:true,proposalVersion:1});advance("staff","start",{confirmed:true});assert.throws(()=>advance("staff","preview",{previewUrl:"javascript:alert(1)"}));advance("staff","preview",{previewUrl:"https://example.invalid/preview"});advance("customer","requestRevision",{revisionRequest:"Synthetic revision"});advance("staff","preview",{previewUrl:"https://example.invalid/revised"});advance("customer","acceptPreview",{confirmed:true});advance("staff","handoff",{confirmed:true,handoff:"Test inventory; no secrets"});advance("customer","acknowledge",{confirmed:true});assert.equal(status,"COMPLETE");assert.equal(project.history.length,10);assert.throws(()=>advance("staff","start",{confirmed:true}));
console.log("153 checklist templates, task evidence gates, 51 registered-agent availability gates, local person reuse and website lifecycle fixtures passed. No network requests.");

const {validateAgentPlan}=require("../lib/registered-agent-plan.ts");const draft=validateAgentPlan({status:"PENDING_VERIFICATION",providerCandidate:"Synthetic provider",consentReference:"",authorizationReference:"",renewalReviewDate:"2027-01-01",notes:"Not appointed"},"staff","CA","now");assert.equal(draft.appointed,false);assert.equal(draft.firstYearServiceFee,null);assert.throws(()=>validateAgentPlan({...draft,status:"APPOINTED"},"staff","CA","now"));assert.equal(project.history.find(h=>h.stage==="PROPOSED").scope,"Unpriced test scope");assert.equal(project.history.filter(h=>h.stage==="REVIEW").length,2);
const {checklistSnapshot}=require("../lib/formation-checklist.ts");const snap=checklistSnapshot("NY","LLC","Starter",{},{},"now");assert.ok(snap.tasks.some(t=>t.id.startsWith("conditional-")));assert.equal(snap.createdAt,"now");assert.deepEqual(snap.entries,{});console.log("Checklist snapshot and conditional tasks, registered agent planning, and preserved website proposal history passed.");

const {initializedChecklistGate}=require("../lib/formation-checklist.ts");assert.equal(initializedChecklistGate(undefined,["intake"]),true);assert.equal(initializedChecklistGate(snap,["intake"]),false);assert.equal(initializedChecklistGate({...snap,entries:{intake:{status:"COMPLETE",evidence:"QA reference"}}},["intake"]),true);assert.equal(initializedChecklistGate({...snap,entries:{intake:{status:"COMPLETE",evidence:""}}},["intake"]),false);assert.equal(initializedChecklistGate({...snap,version:"old"},["intake"]),false);assert.ok(snap.tasks.some(t=>t.id==="conditional-ny-publication"&&t.phase==="post-formation"));console.log("Initialized checklist progression gates and post-formation task timing passed.");

const {websiteDetailDefinitions,websiteDetailKeys}=require("../lib/website-studio-policy.ts");
const core=websiteDetailKeys({...brief,kind:"Business website",features:"",pages:""});assert.equal(core.length,9);assert.ok(!core.includes("commerce")&&!core.includes("booking")&&!core.includes("accounts"));
assert.ok(websiteDetailKeys({...brief,kind:"E-commerce",features:""}).includes("commerce"));
assert.ok(websiteDetailKeys({...brief,kind:"Booking website",features:""}).includes("booking"));
assert.ok(websiteDetailKeys({...brief,features:"Member accounts"}).includes("accounts"));
assert.ok(websiteDetailKeys({...brief,kind:"Business website",features:"",commerce:"Previously answered"}).includes("commerce"));
const extras=Object.fromEntries(Object.keys(websiteDetailDefinitions).map(k=>[k,"  Synthetic "+k+"  "]));
const detailed=parseWebsiteBrief({...brief,...extras});for(const key of Object.keys(extras)){assert.equal(detailed[key],extras[key].trim());assert.throws(()=>parseWebsiteBrief({...brief,[key]:123}));assert.throws(()=>parseWebsiteBrief({...brief,[key]:"x".repeat(websiteDetailDefinitions[key].max+1)}));}
assert.equal(parseWebsiteBrief(brief).business,brief.business);assert.ok(!("businessActivity" in parseWebsiteBrief(brief)));
const saved=JSON.parse(JSON.stringify(newWebsiteProject(detailed,"now")));const proposed=transitionWebsiteProject("REQUESTED",saved,"staff",{action:"propose",proposal:"Synthetic scope"},"now");assert.deepEqual(proposed.project.brief,detailed);
console.log("Website discovery: conditional branches, legacy compatibility, server field bounds, all supplemental answers retained through persistence and scope transition passed.");

const {websiteBriefSections,websiteBriefReceipt}=require("../lib/website-studio-policy.ts");
const rows=websiteBriefSections(detailed).flatMap(group=>group.rows);assert.equal(new Set(rows.map(row=>row.key)).size,rows.length);assert.equal(rows.length,Object.keys(detailed).length);
assert.equal(rows.find(row=>row.key==="relationship").value,"A sponsored participant");assert.equal(rows.find(row=>row.key==="formationAddOn").value,"Interested");
const record=websiteBriefReceipt({...detailed,accessToken:"LEAK-MUST-NOT-APPEAR",internalNote:"LEAK-MUST-NOT-APPEAR"},"WEB-TEST-reference","2026-12-17T00:00:00Z");
assert.ok(record.includes("PROJECT BRIEF — TEST RECORD")&&record.includes("not an approved scope")&&record.includes("Submitted: 2026-12-17T00:00:00Z"));assert.ok(!record.includes("LEAK-MUST-NOT-APPEAR"));
for(const row of rows)assert.ok(record.includes(row.label+": "+(row.value||"Not supplied")));
const oldRecord=websiteBriefReceipt({...brief,relationship:"B2C",formationAddOn:false,sponsor:""},"LEGACY");assert.ok(oldRecord.includes("Not supplied")&&oldRecord.includes("Not requested")&&!oldRecord.includes("Sponsoring organization:")&&!oldRecord.includes("Online store requirements:"));
console.log("Signature project brief: all applicable fields, legacy records, deterministic receipt, no non-brief properties or private access tokens exported.");

{
const {websiteIntakeStages,websiteIntakeScreens}=require("../lib/website-studio-policy.ts");
const {websiteCodyReply,applyWebsiteCodyProposals,codyFieldGuides,codyFieldsForStage}=require("../lib/website-cody.ts");
const baseBrief=Object.freeze({...brief,kind:"Creator website",relationship:"B2C",sponsor:"",pages:"",features:"",formationAddOn:false});
const screens=websiteIntakeScreens(baseBrief);assert.equal(websiteIntakeStages.length,8);assert.equal(screens.length,10);assert.ok(screens.every(s=>s.keys.length<=3));const keys=screens.flatMap(s=>s.keys);assert.equal(new Set(keys).size,keys.length);assert.ok(!keys.includes("sponsor")&&!keys.includes("commerce"));
const specialized=websiteIntakeScreens({...baseBrief,kind:"E-commerce",relationship:"B2B2C",features:"Appointments, Member accounts"});assert.equal(specialized.length,11);assert.equal(specialized.find(s=>s.id==="feature-details").keys.length,3);assert.ok(specialized.flatMap(s=>s.keys).includes("sponsor"));
const draft=websiteCodyReply("Budget: 1200; Timeline: March",baseBrief,"goals");assert.equal(draft.proposals.length,2);assert.equal(baseBrief.budget,undefined);const approved=applyWebsiteCodyProposals(baseBrief,[draft.proposals[0]]);assert.equal(approved.budget,"1200");assert.equal(approved.timeline,undefined);assert.throws(()=>applyWebsiteCodyProposals({...baseBrief,budget:"Changed"},draft.proposals));assert.throws(()=>applyWebsiteCodyProposals(baseBrief,[]));
assert.ok(websiteCodyReply("My business is called North Studio and I want a portfolio website",baseBrief,"goals").proposals.some(p=>p.key==="business"));assert.ok(websiteCodyReply("My business is called North Studio and I want a portfolio website",baseBrief,"goals").proposals.some(p=>p.key==="kind"&&p.value==="Portfolio"));assert.ok(websiteCodyReply("Recommend website features",baseBrief,"features").proposals.some(p=>p.key==="features"));assert.equal(websiteCodyReply("How much will it cost?",baseBrief,"goals").proposals.length,0);assert.ok(websiteCodyReply("password: private-example",baseBrief,"goals").blocked);assert.equal(websiteCodyReply("Project name: "+"x".repeat(101),baseBrief,"goals").proposals.length,0);
assert.equal(applyWebsiteCodyProposals(baseBrief,websiteCodyReply("Website type: online store; Formation: yes",baseBrief,"goals").proposals).kind,"E-commerce");assert.equal(codyFieldsForStage(baseBrief,0).length,3);assert.equal(Object.keys(codyFieldGuides).length,23);
console.log("Eight-stage grouped intake and local Cody: conditional routing, conversation proposals, explicit selective approval, stale conflicts, bounds and sensitive input passed.");

}

{
const {websiteProjectNotices}=require("../lib/website-studio-notifications.ts");
const {websiteStaffAction}=require("../lib/website-studio-policy.ts");
const {safeReturnTo}=require("../lib/auth-return.ts");
const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",ref="WEB-TEST-"+id,at="2026-12-17T00:00:00.000Z";
const events=[["REQUESTED","customer"],["PROPOSED","staff"],["PROPOSED","staff"],["SCOPE_APPROVED","customer"],["BUILDING","staff"],["REVIEW","staff"],["REVISION_REQUESTED","customer"],["REVIEW","staff"],["ACCEPTED","customer"],["HANDOFF_READY","staff"],["COMPLETE","customer"]];
const record={test:true,id,reference:ref,status:"COMPLETE",accessToken:"LEAK-MUST-NOT-APPEAR",project:{brief:{business:"LEAK-MUST-NOT-APPEAR"},history:events.map(([stage,actor],i)=>({stage,actor,at,scope:"LEAK-MUST-NOT-APPEAR",revisionRequest:"LEAK-MUST-NOT-APPEAR"}))}};
const updates=websiteProjectNotices([record]);assert.equal(updates.length,11);assert.equal(new Set(updates.map(n=>n.id)).size,11);assert.ok(updates.every(n=>n.destination==="/website-studio?project="+id&&n.date===at&&!n.read));assert.ok(!JSON.stringify(updates).includes("LEAK-MUST-NOT-APPEAR"));assert.ok(websiteProjectNotices([record],[updates[0].id])[0].read);assert.equal(websiteProjectNotices([record],[updates[0].id]).filter(n=>n.read).length,1);
assert.equal(websiteProjectNotices([{...record,test:false},{...record,reference:"different"},{...record,id:"invalid"}]).length,0);
assert.equal(websiteProjectNotices([{...record,project:{history:[{stage:"REQUESTED",actor:"staff",at},{stage:"REVIEW",actor:"staff",at:"bad"},{stage:"__proto__",actor:"staff",at}]}}]).length,0);
assert.equal(websiteStaffAction("REQUESTED"),"Review brief");assert.equal(websiteStaffAction("ACCEPTED"),"Prepare test handoff");
const origin="https://preview.example.invalid";assert.equal(safeReturnTo("/website-studio",origin),"/website-studio");assert.equal(safeReturnTo("/website-studio?project="+id,origin),"/website-studio?project="+id);for(const bad of ["/website-studio?project=bad","/website-studio?project="+id+"&accessToken=secret","/website-studio?project="+id+"&project="+id,"//other.example/website-studio","/website-studio#fragment"])assert.equal(safeReturnTo(bad,origin),"/dashboard");
console.log("Website Studio account updates: all nine states, unique repeated events, scoped read state, no secret/brief exposure, malformed event rejection and safe member login return passed.");
}

{
const {messages}=require("../lib/phase7-mail.ts");
const {buildFormationCorrespondence,buildStudioCorrespondence}=require("../lib/notification-correspondence.ts");
const {websiteEmailEvents,phase7StudioMail,studioMailMatches}=require("../lib/website-studio-email-policy.ts");
const {deliverWebsiteEvent}=require("../lib/website-studio-email-delivery.ts");
const project="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",owner="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",order="cccccccc-cccc-4ccc-8ccc-cccccccccccc",customer="sample@example.invalid",admin="staff@example.invalid",at="2026-12-18T00:00:00.000Z";
const secret="DO-NOT-EXPORT-THIS-SECRET";
for(const kind of Object.keys(messages)){
 const mail=buildFormationCorrespondence(kind,customer,"<unsafe>&");
 assert.equal(mail.emailSubject,"TEST — "+messages[kind][0]);assert.equal(mail.toRecipients[0].emailAddress,customer);
 assert.ok(mail.emailHtmlContent.includes("Form Flow")&&mail.emailHtmlContent.includes("&lt;unsafe&gt;&amp;")&&!mail.emailHtmlContent.includes("<unsafe>"));
 assert.ok(mail.emailHtmlContent.includes('bgcolor="#18222e"')&&mail.emailHtmlContent.includes('bgcolor="#263441"'));
 assert.ok(mail.emailHtmlContent.includes("/obsidian-phase7/water-dark.jpg")&&mail.emailHtmlContent.includes("data:image/jpeg;base64,")&&mail.emailHtmlContent.length<50000&&mail.emailHtmlContent.includes("background-color:rgba(15,23,32,.65)")&&mail.emailHtmlContent.includes("border-radius:999px"));
 assert.ok(!mail.emailHtmlContent.includes("#fbfcfd")&&!mail.emailHtmlContent.includes("#e7ebef"));
 assert.ok(!/<(?:img|script|form|iframe)\b/i.test(mail.emailHtmlContent));
 assert.equal((mail.emailHtmlContent.match(/href="/g)||[]).length,1);
 const expected=kind.startsWith("ADMIN_")?"/admin/login":kind==="DOCUMENT_READY"?"/documents":kind==="RECEIPT"||kind==="REGISTRATION_REMINDER"?"/":"/dashboard";
 assert.ok(mail.emailHtmlContent.includes("https://formation-cart-v2-git-obsidian-phase7-integration-form-flow3.vercel.app"+expected+'"'));
}
const timeline=[["REQUESTED","customer"],["PROPOSED","staff"],["PROPOSED","staff"],["SCOPE_APPROVED","customer"],["BUILDING","staff"],["REVIEW","staff"],["REVISION_REQUESTED","customer"],["REVIEW","staff"],["ACCEPTED","customer"],["HANDOFF_READY","staff"],["COMPLETE","customer"]];
const record={id:project,reference:"WEB-TEST-"+project,test:true,ownerMemberId:owner,status:"COMPLETE",project:{history:timeline.map(([stage,actor])=>({stage,actor,at,scope:secret,preview:secret,revisionRequest:secret}))}};
const all=timeline.flatMap((_,i)=>websiteEmailEvents(record,i));
assert.equal(all[0].copy.subject,"Welcome to Website Studio");assert.equal(all[0].copy.title,"Welcome to the Studio.");assert.equal(all[0].audience,"customer");assert.equal(all[1].audience,"admin");
assert.equal(all.filter(e=>e.audience==="customer").length,11);assert.equal(all.filter(e=>e.audience==="admin").length,5);assert.equal(new Set(all.map(e=>e.key)).size,16);assert.deepEqual(websiteEmailEvents(record,0),all.slice(0,2));
for(const event of all){
 const to=event.audience==="admin"?admin:customer,mail=buildStudioCorrespondence(event,to);
 assert.equal(mail.toRecipients[0].emailAddress,to);assert.ok(mail.emailSubject.startsWith("TEST — "));
 assert.ok(mail.emailHtmlContent.includes("Website Studio")&&mail.emailHtmlContent.includes(record.reference)&&!mail.emailHtmlContent.includes(secret));
 assert.ok(!mail.emailHtmlContent.includes("/obsidian-phase7/water-dark.jpg")&&!mail.emailHtmlContent.includes("data:image/")&&mail.emailHtmlContent.includes('bgcolor="#101113"'));
 assert.ok(mail.emailHtmlContent.includes("background-color:rgba(7,8,10,.68)")&&mail.emailHtmlContent.includes("border-radius:26px")&&mail.emailHtmlContent.includes("border-radius:999px")&&mail.emailHtmlContent.includes("background-image:linear-gradient("));
 assert.equal((mail.emailHtmlContent.match(/href="/g)||[]).length,1);
 assert.ok(mail.emailHtmlContent.includes(event.audience==="admin"?"/admin/website-studio":"/website-studio?project="+project));
 assert.ok(!/<(?:img|script|form|iframe)\b/i.test(mail.emailHtmlContent));
}
for(const wrong of [{test:false},{reference:"invalid"},{id:"bad"},{ownerMemberId:""},{status:"REQUESTED"},{project:{history:[{stage:"REQUESTED",actor:"staff",at}]}},{project:{history:[{stage:"COMPLETE",actor:"customer",at:"bad"}]}}])assert.equal(websiteEmailEvents({...record,...wrong},0).length,0);
assert.deepEqual(websiteEmailEvents(record,-1),[]);assert.deepEqual(websiteEmailEvents(record,11),[]);
const env={PHASE7_STUDIO_MAIL_ENABLED:"true",PHASE7_STUDIO_MAIL_DESIGN:"correspondence-v1",VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"obsidian-phase7-integration",NEXT_PUBLIC_PHASE7_ISOLATED:"true",WIX_SITE_ID:"07296dba-b0ce-4e8f-a78a-328c809ca5c4",WIX_CMS_LOCKED:"true",FORM_FLOW_WEBSITE_STUDIO_ENABLED:"true",FORM_FLOW_LIVE_CHECKOUT_ENABLED:"false",FORM_FLOW_PAID_ACTIVATION_ENABLED:"false",WIX_CMS_API_KEY:"fixture-only",PHASE7_STUDIO_MAIL:JSON.stringify({project,owner,order,customer,admin})};
const config=phase7StudioMail(env);assert.ok(config);
for(const key of Object.keys(env))assert.equal(phase7StudioMail({...env,[key]:undefined}),null,key);
for(const [key,value] of [["VERCEL_ENV","production"],["WIX_SITE_ID","other"],["PHASE7_STUDIO_MAIL_DESIGN","unapproved"],["FORM_FLOW_LIVE_CHECKOUT_ENABLED","true"],["FORM_FLOW_PAID_ACTIVATION_ENABLED","true"]])assert.equal(phase7StudioMail({...env,[key]:value}),null,key);
for(const wrong of [{customer:"other@example.invalid",admin:"other@example.invalid"},{customer:"SAMPLE@example.invalid"},{admin:"fake"},{project:"bad"},{order:"bad"},{owner:"bad"}])assert.equal(phase7StudioMail({...env,PHASE7_STUDIO_MAIL:JSON.stringify({project,owner,order,customer,admin,...wrong})}),null);
const identity={order,owner,customer,verified:true};assert.ok(studioMailMatches(config,record,identity));
for(const wrong of [{verified:false},{order:owner},{owner:order},{customer:admin}])assert.equal(studioMailMatches(config,record,{...identity,...wrong}),false);
assert.equal(studioMailMatches(config,{...record,ownerMemberId:""},identity),false);
console.log("7.7 correspondence: 13 Formation variants, 9 Studio stages, 5 staff event types, repeated events, safe links, escaping, role and test scope passed.");
(async()=>{
 const events=new Map();let sends=0;
 const port={async reserve(e){if(events.has(e.key))return {acquired:false,state:events.get(e.key)};events.set(e.key,"SENDING");return {acquired:true,token:"test-reservation"};},async send(){sends++;return {accepted:true,transmissionId:"mock-id"};},async settle(e,token,state){assert.equal(token,"test-reservation");events.set(e.key,state);return true;}};
 const concurrent=await Promise.all([deliverWebsiteEvent(all[0],port),deliverWebsiteEvent(all[0],port)]);
 assert.equal(sends,1);assert.ok(concurrent.includes("ACCEPTED_BY_WIX"));assert.equal(await deliverWebsiteEvent(all[0],port),"ACCEPTED_BY_WIX");assert.equal(sends,1);
 const timeout={...port,async send(){sends++;throw Error("ambiguous timeout");}};
 assert.equal(await deliverWebsiteEvent(all[1],timeout),"REVIEW_REQUIRED");assert.equal(await deliverWebsiteEvent(all[1],port),"REVIEW_REQUIRED");assert.equal(sends,2);
 assert.equal(await deliverWebsiteEvent(all[2],{...port,async reserve(){throw Error("reservation uncertain");}}),"REVIEW_REQUIRED");assert.equal(sends,2);
 assert.equal(await deliverWebsiteEvent(all[3],{...port,async settle(){return false;}}),"REVIEW_REQUIRED");assert.equal(await deliverWebsiteEvent(all[3],port),"SENDING");assert.equal(sends,3);
 assert.equal(await deliverWebsiteEvent(all[4],{...port,async send(){return {accepted:true};}}),"REVIEW_REQUIRED");
 console.log("7.7 dispatch: atomic reservation, concurrent duplicate suppression, ambiguous timeout, missing provider receipt and uncertain settlement passed; no transport used.");
})().catch(e=>{console.error(e);process.exitCode=1});
}



{
const {canAccessResource,lockedResourceEntitlement}=require("../lib/resource-entitlement-policy.ts");
const tiers=["preview","starter","pro","creator"];
for(const [name,expected] of [["Starter",[true,true,false,false]],["Pro",[true,true,true,false]],["Creator & Influencer",[true,true,true,true]],[null,[true,false,false,false]],["creator",[true,false,false,false]],["__proto__",[true,false,false,false]]]){
 assert.deepEqual(tiers.map(t=>canAccessResource(t,{paidAccessEnabled:true,verifiedPackage:name})),expected);
 assert.deepEqual(tiers.map(t=>canAccessResource(t,{paidAccessEnabled:false,verifiedPackage:name})),[true,false,false,false]);
}
assert.deepEqual(tiers.map(t=>canAccessResource(t,lockedResourceEntitlement())),[true,false,false,false]);
assert.equal(canAccessResource("unknown",{paidAccessEnabled:true,verifiedPackage:"Creator & Influencer"}),false);
console.log("Resource access policy: cumulative package matrix, unknown package/tier, disabled verified-payment gate and actual default locked entitlement passed.");
}
