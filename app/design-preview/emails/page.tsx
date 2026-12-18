import {notFound} from "next/navigation";
import {buildFormationCorrespondence,buildStudioCorrespondence} from "@/lib/notification-correspondence";
import {websiteEmailEvents,type CommittedWebsiteMailProject} from "@/lib/website-studio-email-policy";
export const dynamic="force-dynamic";
export const metadata={title:"Form Flow and Website Studio — email design review",robots:{index:false,follow:false}};
export default function EmailDesignPreview(){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_PHASE7_ISOLATED!=="true")notFound();
 const synthetic="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",at="2026-12-18T00:00:00.000Z";
 const fixture:CommittedWebsiteMailProject={id:synthetic,reference:"WEB-TEST-"+synthetic,status:"REQUESTED",test:true,ownerMemberId:"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",project:{history:[{stage:"REQUESTED",at,actor:"customer"}]}};
 const events=websiteEmailEvents(fixture,0),address="sample@example.invalid";
 const examples=[
 {label:"Form Flow · Customer",mail:buildFormationCorrespondence("APPLICATION_SUBMITTED",address)},
 {label:"Website Studio · Customer",mail:buildStudioCorrespondence(events[0],address)},
 {label:"Form Flow · Administrator",mail:buildFormationCorrespondence("ADMIN_APPLICATION",address)},
 {label:"Website Studio · Administrator",mail:buildStudioCorrespondence(events[1],address)}
 ];
 return <main style={{width:"min(96%,1320px)",margin:"32px auto 64px",color:"var(--p7-ink)"}}><h1 style={{fontSize:"clamp(26px,4vw,42px)",margin:"0 0 8px"}}>Email design review</h1><p style={{margin:"0 0 24px",color:"var(--p7-muted)"}}>Proposed transactional correspondence. Four synthetic email samples; nothing has been sent. Designs are not activated.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,500px),1fr))",gap:18}}>{examples.map(e=><section key={e.label} style={{minWidth:0}}><h2 style={{fontSize:18,margin:"0 0 5px"}}>{e.label}</h2><p style={{fontSize:13,margin:"0 0 9px",color:"var(--p7-muted)"}}>{e.mail.emailSubject}</p><iframe title={e.label+" email design"} srcDoc={e.mail.emailHtmlContent} sandbox="" style={{display:"block",width:"100%",height:635,border:"1px solid var(--p7-edge)",borderRadius:e.label.startsWith("Form Flow")?8:24,background:e.label.startsWith("Form Flow")?"#18222e":"#101113"}}/></section>)}</div></main>;
}

