import "server-only";
import {createHash} from "node:crypto";
import {asRecord,findMemberIntake,IntakeError,patchIntake,readIntakeAnswers,requireIntakeMember,type IntakeItem} from "@/lib/formation-cms";
import {customerTestNotificationHistory,customerTestEmailEvidence} from "@/lib/formation-orders";
import {testEventLabels} from "@/lib/test-notification-policy";
import {followUpSnapshot} from "@/lib/application-follow-up";
import {notificationDocuments,releasedPortfolio} from "@/lib/client-documents";
import {myWebsiteProjects,studioEnabled} from "@/lib/website-studio";
import {websiteProjectNotices,type WebsiteProjectDestination} from "@/lib/website-studio-notifications";
type Notice={id:string;title:string;message:string;destination:"/dashboard"|"/documents"|"/checkout"|WebsiteProjectDestination;date:string|null;read:boolean};
const key=(...parts:string[])=>createHash("sha256").update(JSON.stringify(parts)).digest("hex");
const date=(value:unknown)=>{const d=typeof value==="string"?value:asRecord(value)?.$date;return typeof d==="string"&&Number.isFinite(Date.parse(d))?d:null;};
function readIds(item:IntakeItem):string[]{const saved=readIntakeAnswers(item).notificationReadIds;return Array.isArray(saved)?saved.filter((s):s is string=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s)).slice(-200):[];}
export async function buildNotifications(item:IntakeItem){
 const data=item.data,seen=new Set(readIds(item)),notices:Notice[]=[];
 function add(id:string,title:string,message:string,destination:Notice["destination"],when:unknown){notices.push({id,title,message,destination,date:date(when),read:seen.has(id)});}
 if(readIntakeAnswers(item).checkoutSimulation){
  let mail:{receipt?:unknown;submission?:unknown}={};try{mail=await customerTestEmailEvidence(item);}catch{/* Keep in-app notice independent of delivery evidence. */}
  const receiptStatus=mail.receipt==="ACCEPTED_BY_WIX"?"Email accepted by Wix; check your inbox.":mail.receipt==="REVIEW_REQUIRED"||mail.receipt==="SENDING"?"Email delivery requires verification.":"Test receipt email dispatch not confirmed.";
  for(const event of Object.values(await customerTestNotificationHistory(item)))if(event.recipient==="CUSTOMER")add(key(item.id,"simulation-email",event.kind),testEventLabels[event.kind],event.kind==="RECEIPT"?"Your test order is confirmed. "+receiptStatus:event.kind==="WELCOME"?"Your account is linked.":event.kind==="APPLICATION"?"Continue your formation application.":"Your test account setup reminder was recorded.","/dashboard",event.at);
 }
 if(data.intakeStatus==="SUBMITTED"){
  add(key(item.id,"submitted",String(data.submissionConfirmationId)),"Application submitted","Your formation application has been received for review. This is not a government filing confirmation or a payment receipt.","/dashboard",data.submittedAt);
  const review=String(data.reviewStatus??"PENDING_REVIEW");
  let followUp:ReturnType<typeof followUpSnapshot>["followUp"]=null;
  try{followUp=followUpSnapshot(item).followUp;}catch{/* Keep the generic review notice if staff reconciliation is required. */}
  if(review==="NEEDS_INFORMATION"&&!followUp)add(key(item.id,"review",review),"Additional information needed","Contact Form Flow to resolve outstanding application details.","/dashboard",null);
  if(followUp&&followUp.status==="OPEN")add(key(item.id,"follow-up",followUp.id,"open"),"Action required","Form Flow has requested additional information. Open your application follow-up for details.","/dashboard",followUp.createdAt);
  if(followUp&&followUp.status==="RESPONDED")add(key(item.id,"follow-up",followUp.id,"responded"),"Response received","Your response is awaiting staff verification. Your submitted application remains unchanged.","/dashboard",followUp.respondedAt);
  if(followUp&&followUp.status==="RESOLVED")add(key(item.id,"follow-up",followUp.id,"resolved"),"Information request resolved","Staff has marked the information request resolved. Review your current application progress.","/dashboard",followUp.resolvedAt);
  if(review==="APPROVED")add(key(item.id,"review",review),"Application reviewed","Your application review is approved. This does not mean the government has accepted your filing.","/dashboard",null);
  const status=String(data.formationStatus??"NOT_FILED");
  const messages:Record<string,[string,string]>={FILED:["Filing submitted","Your formation filing has been recorded as submitted to the government."],ACCEPTED:["Formation accepted","Your formation filing has been recorded as accepted. Check your documents for official records."],REJECTED:["Filing requires attention","Your filing has been recorded as rejected. Contact Form Flow for next steps."]};
  if(messages[status])add(key(item.id,"filing",status),...messages[status],"/dashboard",status==="ACCEPTED"?data.formationCompletedAt:status==="FILED"?data.formationStartedAt:null);
 }
 let documentsUnavailable=false;
 if(data.intakeStatus==="SUBMITTED"){
  try{const portfolio=await releasedPortfolio(item);if(portfolio)add(key(item.id,"portfolio",portfolio.view.id),"Your test business portfolio is ready","Your premium Form Flow portfolio is available in the secure document portal. This is a simulation; no email or real formation.","/documents",portfolio.view.releasedAt);}
  catch{documentsUnavailable=true;}
  try{for(const doc of await notificationDocuments(String(data.memberId),item.id))add(key(item.id,"document",doc.id,doc.revision),"Business document available",doc.title+" is available in your secure document portal.","/documents",doc.availableAt);}
  catch{documentsUnavailable=true;}
 }
 let websiteUnavailable=false;
 if(studioEnabled()&&readIntakeAnswers(item).checkoutSimulation){
  try{
   const owned=await myWebsiteProjects();
   notices.push(...websiteProjectNotices(owned.projects,seen));
  }catch{websiteUnavailable=true;}
 }
 notices.sort((a,b)=>(b.date??"").localeCompare(a.date??""));
 return {notices,unreadCount:notices.filter(n=>!n.read).length,documentsUnavailable,websiteUnavailable};
}
export async function listNotifications(){const item=await findMemberIntake(await requireIntakeMember());return item?buildNotifications(item):{notices:[],unreadCount:0,documentsUnavailable:false,websiteUnavailable:false};}
export async function markNotificationRead(id:unknown){
 if(typeof id!=="string"||!/^[a-f0-9]{64}$/.test(id))throw new IntakeError("Invalid notification.",400);
 const member=await requireIntakeMember(),item=await findMemberIntake(member);
 if(!item)throw new IntakeError("Notification not found.",404);
 const current=await buildNotifications(item);
 if(!current.notices.some(n=>n.id===id))throw new IntakeError("Notification not found.",404);
 const ids=readIds(item);
 if(ids.includes(id))return current;
 const saved=await patchIntake(item,{memberId:member,intakeStatus:item.data.intakeStatus},{intakeAnswers:JSON.stringify({...readIntakeAnswers(item),notificationReadIds:[...ids,id].slice(-200)})});
 return buildNotifications(saved);
}
