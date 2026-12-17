import "server-only";
import {testAccountDesignation,dispatchCommittedLifecycleEmail} from "@/lib/formation-orders";
import { staffAccess } from "@/lib/staff-access";
import { randomUUID,createHash } from "node:crypto";
import { asRecord, IntakeError, findMemberIntake, requireIntakeMember, queryIntakeItems, stableIntakeId, wixDate, readIntakeAnswers, intakeRevision, patchIntake, type IntakeItem } from "@/lib/formation-cms";

import {checkoutPreviewEnabled} from "@/lib/checkout-handoff";
import {portfolioZip,type ArchiveEntry} from "@/lib/portfolio-zip";
import {hasUnresolvedFollowUp,followUpSnapshot} from "@/lib/application-follow-up";
const collection = "customerBusinessDocuments";
const origin = "https://www.wixapis.com";
const maxBytes = 3 * 1024 * 1024;
export const categories = ["Federal tax", "State formation", "Governance", "Compliance", "Invoices and receipts", "Other"] as const;

// Preview against a real Wix site is limited to explicitly selected synthetic records.
function testApplicationScope(){
 const ids=(process.env.FORM_FLOW_DOCUMENT_TEST_APPLICATION_IDS??"").split(",").map(v=>v.trim()).filter(Boolean);

 return ids;
}
async function assertDocumentScope(app:NonNullable<Awaited<ReturnType<typeof findMemberIntake>>>){
 const ids=testApplicationScope();
 if(process.env.VERCEL_ENV==="preview"&&!ids.includes(app.id)&&await testAccountDesignation(app)!=="TEST_CUSTOMER")throw new IntakeError("Document testing requires a verified simulation application.",403);
 if(process.env.VERCEL_ENV!=="preview"&&ids.length&&!ids.includes(app.id))throw new IntakeError("Document delivery is restricted to designated test applications.",403);
}
function configuration() {
  const cmsKey = process.env.WIX_CMS_API_KEY;
  const mediaKey = process.env.WIX_DOCUMENTS_API_KEY;
  const siteId = process.env.WIX_SITE_ID;
  if (process.env.WIX_CMS_LOCKED !== "true" || process.env.FORM_FLOW_DOCUMENTS_ENABLED !== "true" || !cmsKey || !mediaKey || !siteId) {
    throw new IntakeError("Document delivery is not enabled yet.", 503);
  }
  testApplicationScope();
  return { cmsKey, mediaKey, siteId };
}
async function wix(path: string, kind: "cms" | "media", body?: unknown, method?: "PATCH") {
  const config = configuration();
  const response = await fetch(origin + path, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: { Authorization: kind === "cms" ? config.cmsKey : config.mediaKey, "wix-site-id": config.siteId, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: "no-store",
    redirect: "error",
  });
  const data = await response.json().catch(() => null);
  if (method === "PATCH" && [404, 409, 412, 428].includes(response.status)) throw new IntakeError("The document changed. Reload before trying again.", 409);
  if (!response.ok || !data) throw new IntakeError("Document storage is temporarily unavailable.", 502);
  return data;
}
export async function requireDocumentStaff() {
  const memberId = await requireIntakeMember();
  if (staffAccess(memberId).role !== "administrator") throw new IntakeError("Staff access is required.", 403);
  configuration();
  return memberId;
}
type DocumentItem = { id: string; data: Record<string, unknown> };
async function queryDocuments(filter: Record<string, unknown>, limit: number, offset = 0): Promise<DocumentItem[]> {
  const result = await wix("/wix-data/v2/items/query", "cms", {
    dataCollectionId: collection, query: { filter, sort: [{ fieldName: "_id", order: "ASC" }], paging: { limit, offset } }, consistentRead: true,
  });
  if (!Array.isArray(result.dataItems)) throw new IntakeError("Unable to read document records.", 502);
  if (!result.dataItems.every((item: unknown) => { const r = asRecord(item); return r && typeof r.id === "string" && asRecord(r.data); })) {
    throw new IntakeError("Invalid document record.", 502);
  }
  return result.dataItems as DocumentItem[];
}
function ownsDocument(item: DocumentItem, memberId: string, applicationId: string) {
  return item.data.memberId === memberId && item.data.applicationId === applicationId &&
    item.data.businessId === stableIntakeId("business", applicationId) &&
    item.data.customerVisible === true && item.data.status === "ACTIVE" &&
    item.data.createdBy === "form-flow-document-service";
}
function documentView(item: DocumentItem) {
  return { id: item.id, title: String(item.data.title ?? "Business document"), category: String(item.data.category ?? "Other"), uploadedAt: asRecord(item.data.uploadedAt)?.$date ?? item.data.uploadedAt };
}
export async function listClientDocuments(offset: number) {
  const memberId = await requireIntakeMember();
  configuration();
  const app = await findMemberIntake(memberId);
  if (!app) return { documents: [], nextOffset: null };
  await assertDocumentScope(app);
  const rows = await queryDocuments({ memberId, applicationId: app.id, customerVisible: true, status: "ACTIVE" }, 26, offset);
  if (rows.some(row => !ownsDocument(row, memberId, app.id))) throw new IntakeError("Document ownership could not be verified.", 403);
  return { documents: rows.slice(0, 25).map(documentView), nextOffset: rows.length > 25 ? offset + 25 : null };
}
function secureUrl(value: unknown): string {
  if (typeof value !== "string") throw new IntakeError("Document URL is unavailable.", 502);
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) throw new IntakeError("Invalid document URL.", 502);
  return url.toString();
}
async function verifyPrivateFile(fileId: string) {
  const data = await wix("/site-media/v1/files/get-file-by-id?fileId=" + encodeURIComponent(fileId), "media");
  const file = asRecord(data.file);
  if (!file || file.id !== fileId || file.private !== true || file.mediaType !== "DOCUMENT" ||
      file.operationStatus !== "READY" || file.state === "DELETED" ||
      (file.siteId && file.siteId !== configuration().siteId)) {
    throw new IntakeError("This private document is not ready for access.", 409);
  }
}
export async function clientDocumentUrl(id: string, inline: boolean) {
  const memberId = await requireIntakeMember();
  configuration();
  const app = await findMemberIntake(memberId);
  if (!app || !/^[0-9a-f-]{36}$/i.test(id)) throw new IntakeError("Document not found.", 404);
  await assertDocumentScope(app);
  const rows = await queryDocuments({ _id: id, memberId, applicationId: app.id, customerVisible: true, status: "ACTIVE" }, 2);
  const item = rows[0];
  if (rows.length !== 1 || !item || item.id !== id || !ownsDocument(item, memberId, app.id) || typeof item.data.fileId !== "string") {
    throw new IntakeError("Document not found.", 404);
  }
  await verifyPrivateFile(item.data.fileId);
  const data = await wix("/site-media/v1/files/generate-file-download-url", "media", {
    fileId: item.data.fileId, downloadFileName: "FormFlow-document.pdf", expirationInMinutes: 2,
    assetKeys: ["src"], contentDisposition: inline ? "INLINE" : "ATTACHMENT",
  });
  return secureUrl(data.downloadUrls?.find((entry: { assetKey?: string }) => entry.assetKey === "src")?.url);
}
async function uploadPrivatePdf(file:File) {
  if(!(file instanceof File)||file.type!=="application/pdf"||!file.size||file.size>maxBytes)throw new IntakeError("Choose a PDF up to 3 MB.",422);
  const bytes = await file.arrayBuffer();
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new IntakeError("The file is not a recognized PDF.", 422);
  const id = randomUUID();
  const upload = await wix("/site-media/v1/files/generate-upload-url", "media", {
    mimeType: "application/pdf", fileName: id + ".pdf", sizeInBytes: String(file.size), private: true,
  });
  const response = await fetch(secureUrl(upload.uploadUrl), { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: bytes, redirect: "error", cache: "no-store" });
  const uploaded = await response.json().catch(() => null);
  const descriptor = asRecord(uploaded?.file);
  if (!response.ok || !descriptor || descriptor.private !== true || typeof descriptor.id !== "string" || !descriptor.id) {
    throw new IntakeError("Private upload could not be verified. No document was assigned.", 502);
  }
  return descriptor as Record<string,unknown> & {id:string};
}
type EmailStatus="TEST_ONLY"|"PENDING"|"SENDING"|"ACCEPTED_BY_WIX"|"REVIEW_REQUIRED";
type DocumentEvent={action:string;at:string;staffId:string;fileId?:string;email?:{id:string;status:EmailStatus}};
const emailStatuses=["TEST_ONLY","PENDING","SENDING","ACCEPTED_BY_WIX","REVIEW_REQUIRED"];
function publicationEvent(events:DocumentEvent[],fileId:unknown){
 return [...events].reverse().find(e=>e.fileId===fileId&&e.email&&typeof e.email.id==="string"&&emailStatuses.includes(e.email.status));
}
function publicationHistory(events:DocumentEvent[],fileId:string,staffId:string,action:string,test:boolean){
 if(events.length>=100)throw new IntakeError("Document history capacity reached.",409);
 const prior=publicationEvent(events,fileId);
 return JSON.stringify([...events,{action,at:new Date().toISOString(),staffId,fileId,...(prior?{}:{email:{id:randomUUID(),status:test?"TEST_ONLY":"PENDING"}})}]);
}
function isTestPublication(app:Awaited<ReturnType<typeof findMemberIntake>>){
 return process.env.VERCEL_ENV!=="production"||testApplicationScope().length>0||!app||staffAccess(String(app.data.memberId)).role==="administrator"||Boolean(readIntakeAnswers(app).checkoutSimulation);
}
function customerEmailEndpoint(){
 if(process.env.VERCEL_ENV!=="production"||process.env.FORM_FLOW_DOCUMENT_EMAILS_ENABLED!=="true")return null;
 try{
 const u=new URL(process.env.FORM_FLOW_DOCUMENT_EMAIL_WEBHOOK??""),p=u.pathname.split("/");
 return u.origin==="https://manage.wix.com"&&!u.username&&!u.password&&!u.search&&!u.hash&&p.length===6&&p[1]==="_api"&&p[2]==="webhook-trigger"&&p[3]==="report"&&p[4]===process.env.WIX_SITE_ID&&/^[0-9a-f-]{36}$/i.test(p[5])?u.toString():null;
 }catch{return null;}
}
async function verifiedRecipient(memberId:string){
 const config=configuration();
 const headers={Authorization:process.env.WIX_DOCUMENT_EMAIL_API_KEY||config.cmsKey,"wix-site-id":config.siteId,"Content-Type":"application/json"};
 async function get(path:string){
  const r=await fetch(origin+path,{method:"GET",headers,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(4000)});
  if(!r.ok)throw Error("Recipient lookup unavailable");
  return await r.json();
 }
 const member=(await get("/members/v1/members/"+encodeURIComponent(memberId)+"?fieldsets=FULL")).member;
 if(member?.id!==memberId||member.status!=="APPROVED"||typeof member.contactId!=="string"||!/^[0-9a-f-]{36}$/i.test(member.contactId)||typeof member.loginEmail!=="string"||!member.loginEmail.trim())throw Error("Member contact cannot be verified");
 const contact=(await get("/contacts/v4/contacts/"+encodeURIComponent(member.contactId))).contact;
 if(contact?.id!==member.contactId||typeof contact.primaryInfo?.email!=="string"||contact.primaryInfo.email.trim().toLowerCase()!==member.loginEmail.trim().toLowerCase())throw Error("Contact email does not match verified member");
 return member.contactId as string;
}
async function dispatchDocumentEmail(item:DocumentItem,owner:{applicationId:string;memberId:string;businessId:string},app:Awaited<ReturnType<typeof findMemberIntake>>):Promise<DocumentItem>{
 const url=customerEmailEndpoint();
 if(!url||isTestPublication(app)||!app||app.id!==owner.applicationId||app.data.intakeStatus!=="SUBMITTED"||!ownsDocument(item,owner.memberId,owner.applicationId)||typeof item.data.fileId!=="string")return item;
 const events=history(item),event=publicationEvent(events,item.data.fileId);
 if(!event?.email||event.email.status!=="PENDING")return item;
 const emailId=event.email.id;
 const updateStatus=(row:DocumentItem,status:EmailStatus)=>patchDocument(row,owner,{documentHistory:JSON.stringify(history(row).map(e=>e.email?.id===emailId?{...e,email:{id:emailId,status}}:e))});
 let recipient:string;
 try{await verifyPrivateFile(item.data.fileId);recipient=await verifiedRecipient(owner.memberId);}catch{return item;}
 let reserved:DocumentItem;
 try{reserved=await updateStatus(item,"SENDING");}catch{return item;}
 let accepted=false;
 try{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contactId:recipient}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(4000)});accepted=r.ok;}catch{}
 try{return await updateStatus(reserved,accepted?"ACCEPTED_BY_WIX":"REVIEW_REQUIRED");}catch{return reserved;}
}
function history(item:DocumentItem):DocumentEvent[]{
 const raw=item.data.documentHistory;
 if(raw===undefined||raw===null||raw==="")return [];
 try{const parsed=JSON.parse(String(raw));if(Array.isArray(parsed)&&parsed.length<=100&&parsed.every(e=>e&&typeof e.action==="string"&&typeof e.at==="string"&&typeof e.staffId==="string"))return parsed;}catch{}
 throw new IntakeError("Document history requires staff reconciliation.",409);
}
function appendHistory(item:DocumentItem,staffId:string,action:string,fileId?:string){
 const prior=history(item);
 if(prior.length>=100)throw new IntakeError("Document history capacity reached. Contact support before making further changes.",409);
 return JSON.stringify([...prior,{action,at:new Date().toISOString(),staffId,...(fileId?{fileId}:{})}]);
}
export async function uploadClientDocument(staffId: string, form: FormData) {
  const applicationId = form.get("applicationId");
  const title = form.get("title");
  const category = form.get("category");
  const file = form.get("file");
  if (typeof applicationId !== "string" || !applicationId || applicationId.length > 256 ||
      typeof title !== "string" || !title.trim() || title.length > 150 ||
      typeof category !== "string" || !(categories as readonly string[]).includes(category) ||
      !(file instanceof File) || file.type !== "application/pdf" || !file.size || file.size > maxBytes) {
    throw new IntakeError("Choose a business, title, category and PDF up to 3 MB.", 422);
  }
  const rows = await queryIntakeItems({ _id: applicationId, intakeStatus: "SUBMITTED" }, 2);
  const app = rows[0];
  if (rows.length !== 1 || !app || app.id !== applicationId || app.data.intakeStatus !== "SUBMITTED" ||
      typeof app.data.memberId !== "string" || !app.data.memberId) throw new IntakeError("Submitted application not found.", 404);
  const ownedApp = await findMemberIntake(app.data.memberId);
  if (ownedApp?.id !== app.id) throw new IntakeError("Business ownership could not be verified.", 409);
  await assertDocumentScope(ownedApp);
  const id = randomUUID();
  const descriptor = await uploadPrivatePdf(file);
  const visible = form.get("customerVisible") === "true" && descriptor.operationStatus === "READY" && descriptor.mediaType === "DOCUMENT";
  if(visible)await verifyPrivateFile(descriptor.id);
  const data = { memberId: app.data.memberId, applicationId, businessId: stableIntakeId("business", applicationId), fileId: descriptor.id, title: title.trim(), category, customerVisible: visible, status: "ACTIVE", createdBy: "form-flow-document-service", uploadedBy: staffId, uploadedAt: wixDate(new Date().toISOString()), pendingFileId:"", documentHistory:visible?publicationHistory([],descriptor.id,staffId,"uploaded",isTestPublication(app)):JSON.stringify([{action:"uploaded",at:new Date().toISOString(),staffId}]) };
  const saved = await wix("/wix-data/v2/items", "cms", { dataCollectionId: collection, dataItem: { id, data } });
  if (saved.dataItem?.id !== id || saved.dataItem?.data?.memberId !== app.data.memberId || saved.dataItem?.data?.fileId !== descriptor.id || saved.dataItem?.data?.customerVisible !== data.customerVisible || saved.dataItem?.data?.documentHistory !== data.documentHistory) {
    throw new IntakeError("Document assignment could not be confirmed. Contact support before retrying.", 502);
  }
  let published=saved.dataItem as DocumentItem;
  if(visible){try{published=await dispatchDocumentEmail(published,{applicationId,memberId:String(app.data.memberId),businessId:data.businessId},app);}catch{}}
  return { document: staffView(published), processing: descriptor.operationStatus !== "READY", customerVisible: data.customerVisible };
}

function documentRevision(item: DocumentItem) {
  const date = item.data._updatedDate;
  const value = typeof date === "string" ? date : asRecord(date)?.$date;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new IntakeError("Document revision is unavailable.", 409);
  return value;
}
function staffView(item: DocumentItem) {
  return { ...documentView(item), status: item.data.status, customerVisible: item.data.customerVisible === true, revision: documentRevision(item), emailStatus:publicationEvent(history(item),item.data.fileId)?.email?.status??"NOT_TRACKED", replacementPending:typeof item.data.pendingFileId==="string"&&!!item.data.pendingFileId, history:history(item).map(({action,at,staffId})=>({action,at,staffId})) };
}
async function staffApplication(applicationId: string) {
  if (!applicationId || applicationId.length > 256) throw new IntakeError("Choose a submitted business.", 400);
  const rows = await queryIntakeItems({ _id: applicationId, intakeStatus: "SUBMITTED" }, 2);
  const app = rows[0];
  if (rows.length !== 1 || !app || app.id !== applicationId || app.data.intakeStatus !== "SUBMITTED" ||
      typeof app.data.memberId !== "string" || !app.data.memberId) throw new IntakeError("Submitted application not found.", 404);
  const ownedApp = await findMemberIntake(app.data.memberId);
  if (ownedApp?.id !== app.id) throw new IntakeError("Business ownership could not be verified.", 409);
  await assertDocumentScope(ownedApp);
  return { applicationId, memberId: app.data.memberId, businessId: stableIntakeId("business", applicationId) };
}
function staffRecordMatches(item: DocumentItem, owner: { applicationId: string; memberId: string; businessId: string }) {
  return item.data.applicationId === owner.applicationId && item.data.memberId === owner.memberId &&
    item.data.businessId === owner.businessId && item.data.createdBy === "form-flow-document-service" &&
    ["ACTIVE", "ARCHIVED"].includes(String(item.data.status));
}
export async function listStaffDocuments(applicationId: string, offset: number) {
  const owner = await staffApplication(applicationId);
  const rows = await queryDocuments({ applicationId, memberId: owner.memberId }, 26, offset);
  if (rows.some(row => !staffRecordMatches(row, owner))) throw new IntakeError("Document assignment could not be verified.", 409);
  return { documents: rows.slice(0,25).map(staffView), nextOffset: rows.length > 25 ? offset + 25 : null };
}
export async function updateStaffDocument(staffId:string,input: unknown) {
  const body = asRecord(input);
  if (!body || typeof body.applicationId !== "string" || typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id) ||
      typeof body.revision !== "string" || !["publish","hide","archive","activate-replacement","discard-replacement","dispatch-email"].includes(String(body.action))) {
    throw new IntakeError("Invalid document update.", 400);
  }
  const owner = await staffApplication(body.applicationId);
  const rows = await queryDocuments({ _id: body.id, applicationId: owner.applicationId, memberId: owner.memberId }, 2);
  const item = rows[0];
  if (rows.length !== 1 || !item || item.id !== body.id || !staffRecordMatches(item, owner)) throw new IntakeError("Document not found.", 404);
  if (documentRevision(item) !== body.revision) throw new IntakeError("The document changed. Reload before trying again.", 409);
  if (item.data.status !== "ACTIVE") throw new IntakeError("Archived documents cannot be published.", 409);
  const app=await findMemberIntake(owner.memberId);
  if(!app||app.id!==owner.applicationId)throw new IntakeError("Business ownership could not be verified.",409);
  if(body.action==="dispatch-email"){
   if(item.data.customerVisible!==true||publicationEvent(history(item),item.data.fileId)?.email?.status!=="PENDING")throw new IntakeError("Only a pending visible document notification can be dispatched.",409);
   return {document:staffView(await dispatchDocumentEmail(item,owner,app))};
  }
  if (body.action === "publish") {
    if (typeof item.data.fileId !== "string") throw new IntakeError("Document file not found.", 409);
    await verifyPrivateFile(item.data.fileId);
  }
  let changes:Record<string,unknown>;
  if(body.action==="activate-replacement"||body.action==="discard-replacement"){
    const pending=item.data.pendingFileId;
    if(typeof pending!=="string"||!pending||pending===item.data.fileId)throw new IntakeError("No staged replacement.",409);
    if(body.action==="activate-replacement"){
      await verifyPrivateFile(pending);
      changes={fileId:pending,pendingFileId:"",documentHistory:item.data.customerVisible===true?publicationHistory(history(item),pending,staffId,"replaced",isTestPublication(app)):appendHistory(item,staffId,"replaced",String(item.data.fileId))};
    }else changes={pendingFileId:"",documentHistory:appendHistory(item,staffId,"replacement discarded",pending)};
  }else{
    changes={customerVisible:body.action==="publish",status:body.action==="archive"?"ARCHIVED":"ACTIVE",documentHistory:body.action==="publish"?publicationHistory(history(item),String(item.data.fileId),staffId,"publish",isTestPublication(app)):appendHistory(item,staffId,String(body.action))};
    if(body.action==="archive"&&item.data.pendingFileId)throw new IntakeError("Activate or discard the pending replacement before archiving.",409);
  }
  let saved=await patchDocument(item,owner,changes);
  if(body.action==="publish"||body.action==="activate-replacement"){try{saved=await dispatchDocumentEmail(saved,owner,app);}catch{}}
  return {document:staffView(saved)};
}
async function patchDocument(item:DocumentItem,owner:{applicationId:string;memberId:string;businessId:string},changes:Record<string,unknown>){
 const saved=await wix("/wix-data/v2/items/"+encodeURIComponent(item.id),"cms",{
  dataCollectionId:collection,
  patch:{dataItemId:item.id,fieldModifications:Object.entries(changes).map(([fieldPath,value])=>({fieldPath,action:"SET_FIELD",setFieldOptions:{value}}))},
  condition:{filter:{...owner,_updatedDate:wixDate(documentRevision(item)),status:"ACTIVE",customerVisible:item.data.customerVisible,fileId:item.data.fileId}},
 },"PATCH");
 const updated=saved.dataItem as DocumentItem|undefined;
 if(!updated||updated.id!==item.id||!staffRecordMatches(updated,owner)||!Object.entries(changes).every(([k,v])=>updated.data[k]===v))throw new IntakeError("Document update could not be confirmed.",409);
 return updated;
}
export async function stageReplacement(staffId:string,form:FormData){
 const applicationId=form.get("applicationId"),id=form.get("replaceId"),revision=form.get("revision"),file=form.get("file");
 if(typeof applicationId!=="string"||typeof id!=="string"||! /^[0-9a-f-]{36}$/i.test(id)||typeof revision!=="string"||!(file instanceof File))throw new IntakeError("Invalid replacement request.",400);
 const owner=await staffApplication(applicationId);
 const rows=await queryDocuments({_id:id,applicationId,memberId:owner.memberId},2),item=rows[0];
 if(rows.length!==1||!item||item.id!==id||!staffRecordMatches(item,owner))throw new IntakeError("Document not found.",404);
 if(item.data.status!=="ACTIVE"||documentRevision(item)!==revision||item.data.pendingFileId)throw new IntakeError("Reload the document and resolve any pending replacement first.",409);
 if(history(item).length>=100)throw new IntakeError("Document history capacity reached.",409);
 const descriptor=await uploadPrivatePdf(file);
 if(descriptor.id===item.data.fileId)throw new IntakeError("Replacement must be a distinct private file.",409);
 // The existing file stays active; a separate explicit action activates the replacement.
 const updated=await patchDocument(item,owner,{pendingFileId:descriptor.id,documentHistory:appendHistory(item,staffId,"replacement staged")});
 return {document:staffView(updated),processing:descriptor.operationStatus!=="READY"};
}

/** Current visible, verified-ready documents for the signed-in owner's inbox.
 * Never issue signed download URLs or expose private file IDs here.
 */
export async function notificationDocuments(memberId:string, applicationId:string){
  if(process.env.FORM_FLOW_DOCUMENTS_ENABLED!=="true")return [];
  configuration();
  const app=await findMemberIntake(memberId);if(!app||app.id!==applicationId)return [];
  await assertDocumentScope(app);
  const rows=await queryDocuments({memberId,applicationId,customerVisible:true,status:"ACTIVE"},25);
  if(rows.some(row=>!ownsDocument(row,memberId,applicationId)))throw new IntakeError("Document ownership could not be verified.",403);
  const ready=await Promise.all(rows.map(async row=>{
    if(typeof row.data.fileId!=="string")return null;
    try{await verifyPrivateFile(row.data.fileId);const event=publicationEvent(history(row),row.data.fileId);return {id:row.id,title:String(row.data.title??"Business document"),revision:event?.email?.id??documentRevision(row),availableAt:event?.at??documentRevision(row),uploadedAt:documentView(row).uploadedAt};}
    catch(error){if(error instanceof IntakeError&&error.status===409)return null;throw error;}
  }));
  return ready.filter(row=>row!==null);
}


// Portfolio release is separate from government status and individual PDF publication.
const portfolioMaxDocuments=20;
function requirePortfolioPreview(){if(!checkoutPreviewEnabled())throw new IntakeError("Formation portfolio preview is unavailable.",404);}
function acceptance(app:IntakeItem){
 return app.data.intakeStatus==="SUBMITTED"&&app.data.reviewStatus==="APPROVED"&&app.data.formationStatus==="ACCEPTED"&&typeof app.data.filingConfirmation==="string"&&!!app.data.filingConfirmation.trim()&&typeof app.data.businessName==="string"&&!!app.data.businessName.trim()&&!hasUnresolvedFollowUp(app);
}
async function portfolioRows(app:IntakeItem){
 const member=String(app.data.memberId);
 await assertDocumentScope(app);
 const rows=await queryDocuments({memberId:member,applicationId:app.id,customerVisible:true,status:"ACTIVE"},portfolioMaxDocuments+1);
 if(rows.length>portfolioMaxDocuments)throw new IntakeError("Too many documents for automatic portfolio release. Staff must reconcile the inventory.",409);
 if(rows.some(r=>!ownsDocument(r,member,app.id)||typeof r.data.fileId!=="string"||r.data.pendingFileId))throw new IntakeError("Portfolio documents require review.",409);
 return rows;
}
const fingerprint=(rows:DocumentItem[])=>createHash("sha256").update(JSON.stringify(rows.map(r=>[r.id,r.data.fileId,r.data.title,r.data.category]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))))).digest("hex");
const acceptanceFingerprint=(app:IntakeItem)=>createHash("sha256").update(JSON.stringify([app.data.businessName,app.data.formationState,app.data.legalBusinessType,app.data.filingConfirmation,app.data.formationCompletedAt])).digest("hex");
function portfolioView(app:IntakeItem,rows:DocumentItem[],releasedAt:string,id:string){
 return {id,releasedAt,test:true,businessName:String(app.data.businessName),jurisdiction:String(app.data.formationState??""),entity:String(app.data.legalBusinessType??""),documents:rows.map(documentView),nextSteps:["Keep your original formation documents in a secure location.","Review applicable federal tax registration, permits and state reporting requirements. Formation does not establish tax exemption, licensing or banking approval.","Visit your Form Flow dashboard and resource library for the resources available to your account. Ask Cody about your next business steps."]};
}
export async function releasedPortfolio(app:IntakeItem){
 if(!checkoutPreviewEnabled()||process.env.FORM_FLOW_DOCUMENTS_ENABLED!=="true"||!acceptance(app))return null;
 const release=asRecord(readIntakeAnswers(app).formationPortfolio);
 if(!release||release.version!==1||release.test!==true||typeof release.id!=="string"||typeof release.at!=="string"||release.acceptanceHash!==acceptanceFingerprint(app))return null;
 const rows=await portfolioRows(app);
 if(!rows.some(r=>r.data.category==="State formation")||release.documentHash!==fingerprint(rows))return null;
 for(const row of rows){try{await verifyPrivateFile(String(row.data.fileId));}catch(e){if(e instanceof IntakeError&&e.status===409)return null;throw e;}}
 return {view:portfolioView(app,rows,release.at,release.id),rows};
}
export async function clientPortfolio(){
 requirePortfolioPreview();const app=await findMemberIntake(await requireIntakeMember());
 if(!app)return {portfolio:null};
 return {portfolio:(await releasedPortfolio(app))?.view??null};
}
async function portfolioStaffApp(applicationId:string){
 requirePortfolioPreview();await requireDocumentStaff();
 const owner=await staffApplication(applicationId),app=await findMemberIntake(owner.memberId);
 if(!app||app.id!==applicationId)throw new IntakeError("Application not found.",404);
 return app;
}
export async function staffPortfolio(applicationId:string){
 const app=await portfolioStaffApp(applicationId),rows=await portfolioRows(app);
 const release=await releasedPortfolio(app);
 return {revision:intakeRevision(app),inventory:fingerprint(rows),acceptanceRecorded:acceptance(app),documents:rows.map(documentView),hasStateDocument:rows.some(r=>r.data.category==="State formation"),released:Boolean(release),releasedAt:release?.view.releasedAt??null};
}
export async function releaseStaffPortfolio(body:Record<string,unknown>){
 const staff=await requireDocumentStaff();
 if(typeof body.applicationId!=="string"||Object.keys(body).some(k=>!["applicationId","revision","inventory","confirmed"].includes(k)))throw new IntakeError("Invalid portfolio release.",400);
 const app=await portfolioStaffApp(body.applicationId);
 if(body.revision!==intakeRevision(app))throw new IntakeError("The application changed. Refresh the portfolio.",409);
 if(body.confirmed!==true||!acceptance(app))throw new IntakeError("Verify government acceptance and all required official documents before release.",409);
 const rows=await portfolioRows(app),hash=fingerprint(rows);
 if(body.inventory!==hash||!rows.some(r=>r.data.category==="State formation"))throw new IntakeError("Publish and review the complete document inventory first.",409);
 for(const row of rows)await verifyPrivateFile(String(row.data.fileId));
 const prior=readIntakeAnswers(app),existing=await releasedPortfolio(app);
 if(!existing&&process.env.VERCEL_ENV==="preview"&&process.env.WIX_SITE_ID==="07296dba-b0ce-4e8f-a78a-328c809ca5c4"&&process.env.NEXT_PUBLIC_PHASE7_ISOLATED==="true"&&prior.staffFormationChecklist){const {initializedChecklistGate}=await import("@/lib/formation-checklist");if(!initializedChecklistGate(prior.staffFormationChecklist,["filing","acceptance"]))throw new IntakeError("Complete filing and acceptance checklist evidence before portfolio release.",409);}
 if(existing){try{await dispatchCommittedLifecycleEmail(app,"FORMATION_COMPLETE",existing.view.id);}catch{}return {portfolio:existing.view};}
 const record={version:1,id:randomUUID(),at:new Date().toISOString(),test:true,staffId:staff,documentHash:hash,acceptanceHash:acceptanceFingerprint(app)};
 const saved=await patchIntake(app,{memberId:app.data.memberId,intakeStatus:"SUBMITTED",formationStatus:"ACCEPTED",reviewStatus:"APPROVED"},{intakeAnswers:JSON.stringify({...prior,formationPortfolio:record}),updatedBy:staff});
 try{await dispatchCommittedLifecycleEmail(saved,"FORMATION_COMPLETE",record.id);}catch{/* Release remains saved; notification failure never invalidates it. */}
 return {portfolio:portfolioView(saved,rows,record.at,record.id)};
}
function htmlEscape(v:unknown){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));}
function safeName(s:string){return s.normalize("NFKD").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,75)||"Document";}
async function pdfBytes(row:DocumentItem){
 const data=await wix("/site-media/v1/files/generate-file-download-url","media",{fileId:row.data.fileId,downloadFileName:"FormFlow-document.pdf",expirationInMinutes:2,assetKeys:["src"],contentDisposition:"ATTACHMENT"});
 const u=new URL(secureUrl(data.downloadUrls?.find((entry:{assetKey?:string})=>entry.assetKey==="src")?.url));
 if(!["download-files.wixmp.com","download-files.wixstatic.com"].includes(u.hostname)||u.port||u.hash)throw new IntakeError("Private download host requires verification.",502);
 const res=await fetch(u.toString(),{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!res.ok||!res.body)throw new IntakeError("Document download unavailable.",502);
 const reader=res.body.getReader(),chunks:Uint8Array[]=[];let length=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>maxBytes)throw new IntakeError("Document exceeds the archive limit. Download it individually.",413);chunks.push(value);}}
 finally{await reader.cancel().catch(()=>{});}
 const bytes=Buffer.concat(chunks);if(bytes.subarray(0,5).toString()!=="%PDF-")throw new IntakeError("Document format requires review.",409);
 return bytes;
}
export async function clientPortfolioArchive(){
 requirePortfolioPreview();const member=await requireIntakeMember(),app=await findMemberIntake(member);
 if(!app)throw new IntakeError("Portfolio unavailable.",404);
 const release=await releasedPortfolio(app);if(!release)throw new IntakeError("Portfolio is not ready. Check your individual documents.",409);
 const v=release.view,entries:ArchiveEntry[]=[];
 const manifest=release.rows.map((r,i)=>({title:String(r.data.title),category:String(r.data.category),file:(String(i+1).padStart(2,"0")+"-"+safeName(String(r.data.title))+".pdf")}));
 const summary='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Form Flow Business Portfolio</title><style>body{margin:0;background:#eeeae3;color:#354630;font:16px/1.6 Arial,sans-serif}main{max-width:760px;margin:30px auto;padding:48px;background:#fffdf7;border:1px solid #c4b17d}h1,h2{font-family:Georgia,serif}h1{font-size:38px}header{letter-spacing:.2em;color:#657451;border-bottom:2px solid #b6a16c;padding-bottom:18px}li{margin:8px 0}small{color:#5d6658}@media print{body{background:white}main{border:0;margin:0;padding:20px}}</style><main><header>FORM FLOW · BUSINESS PORTFOLIO</header><p>SIMULATION — NO REAL GOVERNMENT FORMATION</p><h1>Congratulations, '+htmlEscape(v.businessName)+'</h1><p>Your test formation portfolio is ready.</p><h2>Business summary</h2><p>'+htmlEscape(v.jurisdiction)+' · '+htmlEscape(v.entity)+'</p><p>Prepared by Form Flow · '+htmlEscape(v.releasedAt)+'</p><h2>Document inventory</h2><ol>'+manifest.map(m=>'<li>'+htmlEscape(m.title)+' · '+htmlEscape(m.category)+'<br><small>'+htmlEscape(m.file)+'</small></li>').join("")+'</ol><h2>Your next steps</h2><ul>'+v.nextSteps.map(s=>'<li>'+htmlEscape(s)+'</li>').join("")+'</ul><p>This summary is prepared by Form Flow and is not an official government certificate. Original PDFs are supplied unchanged.</p></main></html>';
 entries.push({name:"00-Form-Flow-Portfolio.html",bytes:Buffer.from(summary)},{name:"00-Document-Inventory.json",bytes:Buffer.from(JSON.stringify({test:true,documents:manifest},null,2))});
 let bytesTotal=entries.reduce((n,e)=>n+e.bytes.length,0);
 for(let i=0;i<release.rows.length;i++){const bytes=await pdfBytes(release.rows[i]);bytesTotal+=bytes.length;if(bytesTotal>3_700_000)throw new IntakeError("This portfolio exceeds the combined download limit. Download the individual PDFs instead.",413);entries.push({name:manifest[i].file,bytes});}
 // Recheck after downloading: hide/replacement/release changes invalidate the archive.
 const current=await findMemberIntake(member),latest=current?.id===app.id?await releasedPortfolio(current):null;
 if(!latest||latest.view.id!==v.id||fingerprint(latest.rows)!==fingerprint(release.rows))throw new IntakeError("Portfolio changed during preparation. Try again.",409);
 const zip=portfolioZip(entries);
 return new Response(new Uint8Array(zip),{headers:{"Content-Type":"application/zip","Content-Disposition":'attachment; filename="Form-Flow-Business-Portfolio.zip"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}


// Separate staff-only intake of synthetic supplemental documents; never publishes to client documents.
function supplementalRequest(app:IntakeItem,requestId:string,openOnly:boolean){
 const r=followUpSnapshot(app).followUp;
 if(app.data.intakeStatus!=="SUBMITTED"||!r||r.id!==requestId||!["SUPPLEMENTAL_DOCUMENT","SIGNATURE"].includes(r.category)||(openOnly&&(r.status==="RESOLVED"||app.data.formationStatus==="ACCEPTED"||app.data.reviewStatus!=="NEEDS_INFORMATION")))throw new IntakeError("No matching supplemental request.",409);
 return r;
}
type SupplementalEntry={id:string;requestId:string;fileId:string;at:string;sha256:string};
function supplementalEntries(app:IntakeItem):SupplementalEntry[]{
 const value=readIntakeAnswers(app).supplementalUploads??[];
 if(!Array.isArray(value)||value.length>30||!value.every(x=>x&&typeof x.id==="string"&&typeof x.requestId==="string"&&typeof x.fileId==="string"&&typeof x.at==="string"&&typeof x.sha256==="string"))throw new IntakeError("Supplemental records require staff reconciliation.",409);
 return value;
}
function supplementalView(app:IntakeItem,requestId:string){
 return {revision:intakeRevision(app),documents:supplementalEntries(app).filter(e=>e.requestId===requestId).map(({id,at})=>({id,at}))};
}
async function supplementalOwner(){
 requirePortfolioPreview();const member=await requireIntakeMember(),app=await findMemberIntake(member);
 if(!app)throw new IntakeError("Application not found.",404);await assertDocumentScope(app);configuration();return {member,app};
}
export async function customerSupplementalList(requestId:string){
 const {app}=await supplementalOwner();supplementalRequest(app,requestId,false);return supplementalView(app,requestId);
}
export async function uploadSupplemental(form:FormData){
 const {member,app}=await supplementalOwner(),requestId=form.get("requestId"),revision=form.get("revision"),file=form.get("file");
 if(typeof requestId!=="string"||typeof revision!=="string"||!(file instanceof File)||form.get("syntheticConfirmed")!=="true")throw new IntakeError("Confirm that the PDF is synthetic and contains no private data.",422);
 if(revision!==intakeRevision(app))throw new IntakeError("The request changed. Refresh before uploading.",409);
 supplementalRequest(app,requestId,true);
 const entries=supplementalEntries(app);
 if(entries.length>=30||entries.filter(e=>e.requestId===requestId).length>=5)throw new IntakeError("Supplemental upload limit reached. Contact Form Flow.",409);
 if(file.type!=="application/pdf"||!file.size||file.size>maxBytes)throw new IntakeError("Choose a synthetic PDF up to 3 MB.",422);
 const hash=createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex");
 if(entries.some(e=>e.requestId===requestId&&e.sha256===hash))throw new IntakeError("This PDF was already received.",409);
 const descriptor=await uploadPrivatePdf(file);
 // The media object stays private even if a concurrent update prevents attachment.
 const saved=await patchIntake(app,{memberId:member,intakeStatus:"SUBMITTED",reviewStatus:"NEEDS_INFORMATION"},{intakeAnswers:JSON.stringify({...readIntakeAnswers(app),supplementalUploads:[...entries,{id:randomUUID(),requestId,fileId:descriptor.id,at:new Date().toISOString(),sha256:hash}]}),updatedBy:"form-flow-server"});
 return supplementalView(saved,requestId);
}
export async function staffSupplemental(applicationId:string,requestId:string,id?:string){
 const app=await portfolioStaffApp(applicationId);supplementalRequest(app,requestId,false);
 if(!id)return supplementalView(app,requestId);
 const row=supplementalEntries(app).find(e=>e.requestId===requestId&&e.id===id);
 if(!row)throw new IntakeError("Supplemental PDF not found.",404);
 await verifyPrivateFile(row.fileId);
 const data=await wix("/site-media/v1/files/generate-file-download-url","media",{fileId:row.fileId,downloadFileName:"FormFlow-supplemental-test.pdf",expirationInMinutes:2,assetKeys:["src"],contentDisposition:"ATTACHMENT"});
 const url=secureUrl(data.downloadUrls?.find((entry:{assetKey?:string})=>entry.assetKey==="src")?.url);
 return new Response(null,{status:303,headers:{Location:url,"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
}
