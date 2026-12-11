import "server-only";
import { staffAccess } from "@/lib/staff-access";
import { randomUUID } from "node:crypto";
import { asRecord, IntakeError, findMemberIntake, requireIntakeMember, queryIntakeItems, stableIntakeId, wixDate } from "@/lib/formation-cms";

const collection = "customerBusinessDocuments";
const origin = "https://www.wixapis.com";
const maxBytes = 3 * 1024 * 1024;
export const categories = ["Federal tax", "State formation", "Governance", "Compliance", "Invoices and receipts", "Other"] as const;

// Preview against a real Wix site is limited to explicitly selected synthetic records.
function testApplicationScope(){
 const ids=(process.env.FORM_FLOW_DOCUMENT_TEST_APPLICATION_IDS??"").split(",").map(v=>v.trim()).filter(Boolean);
 if(process.env.VERCEL_ENV==="preview"&&!ids.length)throw new IntakeError("Document testing requires an explicit test application scope.",503);
 return ids;
}
function assertDocumentScope(applicationId:string){
 const ids=testApplicationScope();
 if(ids.length&&!ids.includes(applicationId))throw new IntakeError("Document delivery is restricted to designated test applications.",403);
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
  assertDocumentScope(app.id);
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
  assertDocumentScope(app.id);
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
type DocumentEvent={action:string;at:string;staffId:string;fileId?:string};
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
  assertDocumentScope(applicationId);
  const rows = await queryIntakeItems({ _id: applicationId, intakeStatus: "SUBMITTED" }, 2);
  const app = rows[0];
  if (rows.length !== 1 || !app || app.id !== applicationId || app.data.intakeStatus !== "SUBMITTED" ||
      typeof app.data.memberId !== "string" || !app.data.memberId) throw new IntakeError("Submitted application not found.", 404);
  const ownedApp = await findMemberIntake(app.data.memberId);
  if (ownedApp?.id !== app.id) throw new IntakeError("Business ownership could not be verified.", 409);
  const id = randomUUID();
  const descriptor = await uploadPrivatePdf(file);
  const data = { memberId: app.data.memberId, applicationId, businessId: stableIntakeId("business", applicationId), fileId: descriptor.id, title: title.trim(), category, customerVisible: form.get("customerVisible") === "true" && descriptor.operationStatus === "READY" && descriptor.mediaType === "DOCUMENT", status: "ACTIVE", createdBy: "form-flow-document-service", uploadedBy: staffId, uploadedAt: wixDate(new Date().toISOString()), pendingFileId:"", documentHistory:JSON.stringify([{action:"uploaded",at:new Date().toISOString(),staffId}]) };
  const saved = await wix("/wix-data/v2/items", "cms", { dataCollectionId: collection, dataItem: { id, data } });
  if (saved.dataItem?.id !== id || saved.dataItem?.data?.memberId !== app.data.memberId || saved.dataItem?.data?.fileId !== descriptor.id || saved.dataItem?.data?.customerVisible !== data.customerVisible || saved.dataItem?.data?.documentHistory !== data.documentHistory) {
    throw new IntakeError("Document assignment could not be confirmed. Contact support before retrying.", 502);
  }
  return { document: documentView({ id, data }), processing: descriptor.operationStatus !== "READY", customerVisible: data.customerVisible };
}

function documentRevision(item: DocumentItem) {
  const date = item.data._updatedDate;
  const value = typeof date === "string" ? date : asRecord(date)?.$date;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new IntakeError("Document revision is unavailable.", 409);
  return value;
}
function staffView(item: DocumentItem) {
  return { ...documentView(item), status: item.data.status, customerVisible: item.data.customerVisible === true, revision: documentRevision(item), replacementPending:typeof item.data.pendingFileId==="string"&&!!item.data.pendingFileId, history:history(item).map(({action,at,staffId})=>({action,at,staffId})) };
}
async function staffApplication(applicationId: string) {
  if (!applicationId || applicationId.length > 256) throw new IntakeError("Choose a submitted business.", 400);
  assertDocumentScope(applicationId);
  const rows = await queryIntakeItems({ _id: applicationId, intakeStatus: "SUBMITTED" }, 2);
  const app = rows[0];
  if (rows.length !== 1 || !app || app.id !== applicationId || app.data.intakeStatus !== "SUBMITTED" ||
      typeof app.data.memberId !== "string" || !app.data.memberId) throw new IntakeError("Submitted application not found.", 404);
  const ownedApp = await findMemberIntake(app.data.memberId);
  if (ownedApp?.id !== app.id) throw new IntakeError("Business ownership could not be verified.", 409);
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
      typeof body.revision !== "string" || !["publish","hide","archive","activate-replacement","discard-replacement"].includes(String(body.action))) {
    throw new IntakeError("Invalid document update.", 400);
  }
  const owner = await staffApplication(body.applicationId);
  const rows = await queryDocuments({ _id: body.id, applicationId: owner.applicationId, memberId: owner.memberId }, 2);
  const item = rows[0];
  if (rows.length !== 1 || !item || item.id !== body.id || !staffRecordMatches(item, owner)) throw new IntakeError("Document not found.", 404);
  if (documentRevision(item) !== body.revision) throw new IntakeError("The document changed. Reload before trying again.", 409);
  if (item.data.status !== "ACTIVE") throw new IntakeError("Archived documents cannot be published.", 409);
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
      changes={fileId:pending,pendingFileId:"",documentHistory:appendHistory(item,staffId,"replaced",String(item.data.fileId))};
    }else changes={pendingFileId:"",documentHistory:appendHistory(item,staffId,"replacement discarded",pending)};
  }else{
    changes={customerVisible:body.action==="publish",status:body.action==="archive"?"ARCHIVED":"ACTIVE",documentHistory:appendHistory(item,staffId,String(body.action))};
    if(body.action==="archive"&&item.data.pendingFileId)throw new IntakeError("Activate or discard the pending replacement before archiving.",409);
  }
  return {document:staffView(await patchDocument(item,owner,changes))};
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
  const scope=testApplicationScope();
  if(scope.length&&!scope.includes(applicationId))return [];
  const rows=await queryDocuments({memberId,applicationId,customerVisible:true,status:"ACTIVE"},25);
  if(rows.some(row=>!ownsDocument(row,memberId,applicationId)))throw new IntakeError("Document ownership could not be verified.",403);
  const ready=await Promise.all(rows.map(async row=>{
    if(typeof row.data.fileId!=="string")return null;
    try{await verifyPrivateFile(row.data.fileId);return {id:row.id,title:String(row.data.title??"Business document"),revision:documentRevision(row),uploadedAt:documentView(row).uploadedAt};}
    catch(error){if(error instanceof IntakeError&&error.status===409)return null;throw error;}
  }));
  return ready.filter(row=>row!==null);
}
