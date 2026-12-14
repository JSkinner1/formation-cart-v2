"use client";
import {StaffPortfolio} from "@/app/formation-portfolio";
import { useEffect, useState, type FormEvent } from "react";
type Doc = {id:string; title:string; category:string; customerVisible:boolean; status:string; revision:string; emailStatus?:string; replacementPending?:boolean; history?:{action:string;at:string;staffId:string}[]};
type Filing = { accountDesignation?:string; applicationId: string; businessName?: string; submissionReference?: string };
export default function AdminDocuments() {
  const [filings, setFilings] = useState<Filing[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [documents, setDocuments] = useState<Doc[]>([]);
  const [documentNext, setDocumentNext] = useState<number|null>(null);
  const [documentError, setDocumentError] = useState("");
  const [search, setSearch] = useState("");
  async function load(offset = 0) {
    try {
      const r = await fetch("/api/admin/filings?offset=" + offset, { cache: "no-store" }); const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Staff access required.");
      setAuthorized(true); setFilings(previous => offset ? [...previous, ...data.filings] : data.filings); setNext(data.nextOffset);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Unable to load filings."); }
  }
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("applicationId");
    async function initialize() {
      if (requested) {
        try {
          const r = await fetch("/api/admin/filings?applicationId="+encodeURIComponent(requested),{cache:"no-store"});
          const data = await r.json();
          if (!r.ok || data.filing?.applicationId !== requested) throw new Error(data.error || "Business not found.");
          setAuthorized(true);setFilings([data.filing]);setSelected(requested);
          await loadDocuments(requested);
        } catch(e) {setMessage(e instanceof Error?e.message:"Unable to open business.");}
      } else await load();
    }
    void initialize();
  }, []);
  async function loadDocuments(applicationId: string, offset = 0) {
    setDocumentError("");
    try {
      const response = await fetch("/api/admin/documents?applicationId="+encodeURIComponent(applicationId)+"&offset="+offset,{cache:"no-store"});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load documents.");
      setDocuments(previous => offset ? [...previous,...data.documents] : data.documents);
      setDocumentNext(data.nextOffset);
    } catch(e) { setDocumentError(e instanceof Error ? e.message : "Unable to load documents."); }
  }
  async function changeDocument(doc: Doc, action: "publish"|"hide"|"archive"|"activate-replacement"|"discard-replacement"|"dispatch-email") {
    if (!window.confirm(action+" "+doc.title+" for the selected business?")) return;
    setBusy(true); setMessage("");
    try {
      const response=await fetch("/api/admin/documents",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({applicationId:selected,id:doc.id,revision:doc.revision,action})});
      const data=await response.json();
      if (!response.ok) throw new Error(data.error || "Update failed.");
      setMessage(action==="dispatch-email"?(data.document?.emailStatus==="ACCEPTED_BY_WIX"?"Wix accepted the notification request.": "Email has not been confirmed. Check the notification status."):"Document updated."); await loadDocuments(selected);
    } catch(e) { setMessage(e instanceof Error ? e.message : "Update failed."); }
    finally { setBusy(false); }
  }
  async function replaceDocument(event:FormEvent<HTMLFormElement>,doc:Doc){
    event.preventDefault();const form=event.currentTarget;const body=new FormData(form);
    body.set("applicationId",selected);body.set("replaceId",doc.id);body.set("revision",doc.revision);
    if(!window.confirm("Stage a new private PDF for "+doc.title+"? The existing version stays active until you approve replacement."))return;
    setBusy(true);setMessage("");
    try{const r=await fetch("/api/admin/documents",{method:"POST",body});const d=await r.json();if(!r.ok)throw Error(d.error||"Replacement failed.");setMessage("Replacement staged privately. Activate it when Wix confirms it is ready.");form.reset();await loadDocuments(selected);}
    catch(e){setMessage(e instanceof Error?e.message:"Replacement failed.");}finally{setBusy(false);}
  }
  async function chooseBusiness(value:string) {
    setSelected(value);setDocuments([]);setDocumentNext(null);setDocumentError("");
    if (!value) return;
    setBusy(true);try { await loadDocuments(value); } finally { setBusy(false); }
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    const recipient = filings.find(f => f.applicationId === selected);
    if (!recipient || !window.confirm("Assign "+String(body.get("title"))+" to "+(recipient.businessName||"Unnamed business")+" ("+(recipient.submissionReference||recipient.applicationId)+")?")) return;
    setBusy(true); setMessage("");
    try {
      const r = await fetch("/api/admin/documents", { method: "POST", body }); const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Upload failed.");
      setMessage(data.processing ? "Saved internally. Wix is still processing the PDF; publish it once ready." : data.customerVisible ? "Private document published to the customer account." : "Private document saved internally.");
      form.reset(); await loadDocuments(selected);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Upload failed."); }
    finally { setBusy(false); }
  }
  return <main className="document-admin"><p><a href="/admin/filings">Back to filing management</a></p><h1>Business document delivery</h1><p>Upload a private PDF to a submitted business application. In preview, use synthetic test PDFs only; do not upload actual tax or identity records.</p>
    {message && <p role="status">{message}</p>}
    {!authorized && message && <p><a href="/admin/login">Staff sign-in</a></p>}
    {authorized && <><label>Search loaded businesses<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name or application reference" /></label><form onSubmit={upload}><label>Business<select name="applicationId" required value={selected} disabled={busy} onChange={e => void chooseBusiness(e.target.value)}><option value="">Select business</option>{filings.filter(f => f.applicationId===selected || ((f.businessName||"")+" "+(f.submissionReference||"")+" "+f.applicationId).toLowerCase().includes(search.toLowerCase())).map(f => <option key={f.applicationId} value={f.applicationId}>{f.accountDesignation==="TEST_CUSTOMER"?"[SIMULATION] ":f.accountDesignation==="UNCONFIRMED_SIMULATION"?"[UNCONFIRMED SIMULATION] ":""}{f.businessName || "Unnamed business"} — {f.submissionReference || f.applicationId}</option>)}</select></label>
      {next !== null && <button type="button" onClick={() => void load(next)}>Load more businesses</button>}
      <label>Document title<input name="title" required maxLength={150} placeholder="EIN confirmation letter" /></label>
      <label>Category<select name="category" required>{["Federal tax","State formation","Governance","Compliance","Invoices and receipts","Other"].map(c => <option key={c}>{c}</option>)}</select></label>
      <label>PDF (up to 3 MB)<input type="file" name="file" accept="application/pdf" required /></label>
      <label><input type="checkbox" name="customerVisible" value="true" /> Make available in this customer's account</label>
      <button disabled={busy || !selected || !!documentError}>{busy ? "Uploading…" : "Upload private document"}</button>
    </form>{selected&&<StaffPortfolio key={selected} applicationId={selected}/>} {selected && <section className="summary"><h2>Assigned documents</h2>{documentError && <p role="alert">{documentError}</p>}{!documentError && !documents.length && <p>No assigned documents.</p>}
      {documents.map(doc => <article key={doc.id} style={{marginBottom:20}}><h3>{doc.title}</h3><p>{doc.category} · {doc.status==="ARCHIVED"?"Archived":doc.customerVisible?"Customer visible":"Internal only"}</p>{doc.customerVisible&&<p>Customer email: <strong>{({TEST_ONLY:"Test only — no email",PENDING:"Pending",SENDING:"Needs delivery reconciliation",ACCEPTED_BY_WIX:"Accepted by Wix",REVIEW_REQUIRED:"Review required",NOT_TRACKED:"Not tracked"} as Record<string,string>)[doc.emailStatus||"NOT_TRACKED"]||"Not tracked"}</strong></p>}{doc.status==="ACTIVE"&&doc.customerVisible&&doc.emailStatus==="PENDING"&&<button disabled={busy} onClick={()=>void changeDocument(doc,"dispatch-email")}>Check / send pending email</button>}{["SENDING","REVIEW_REQUIRED"].includes(doc.emailStatus||"")&&<p>Check Wix automation history before attempting another notification.</p>}
      {doc.status==="ACTIVE" && (doc.replacementPending?<div><p>A replacement is staged privately.</p><button disabled={busy} onClick={()=>void changeDocument(doc,"activate-replacement")}>Activate replacement</button><button disabled={busy} onClick={()=>void changeDocument(doc,"discard-replacement")}>Discard replacement</button></div>:<form onSubmit={e=>void replaceDocument(e,doc)}><label>Stage replacement PDF<input type="file" name="file" accept="application/pdf" required disabled={busy}/></label><button disabled={busy}>Upload replacement</button></form>)}
      {doc.status==="ACTIVE" && <div className="dashboard-actions"><button disabled={busy} onClick={()=>void changeDocument(doc,doc.customerVisible?"hide":"publish")}>{doc.customerVisible?"Hide from customer":"Publish to customer"}</button><button disabled={busy} onClick={()=>void changeDocument(doc,"archive")}>Archive</button></div>}
      <details><summary>Document activity history</summary>{doc.history?.length?<ul>{doc.history.map((event,i)=><li key={i}>{event.action} · {new Date(event.at).toLocaleString()} · Staff {event.staffId}</li>)}</ul>:<p>No version history recorded for this legacy document.</p>}</details></article>)}
      {documentNext!==null && <button disabled={busy} onClick={async()=>{setBusy(true);try{await loadDocuments(selected,documentNext);}finally{setBusy(false);}}}>Load more documents</button>}
      <p>Existing temporary links may remain usable for up to two minutes after hiding or archiving.</p></section>}</>}
  </main>;
}
