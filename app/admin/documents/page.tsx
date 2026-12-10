"use client";
import { useEffect, useState, type FormEvent } from "react";
type Filing = { applicationId: string; businessName?: string; submissionReference?: string };
export default function AdminDocuments() {
  const [filings, setFilings] = useState<Filing[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [authorized, setAuthorized] = useState(false);
  async function load(offset = 0) {
    try {
      const r = await fetch("/api/admin/filings?offset=" + offset, { cache: "no-store" }); const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Staff access required.");
      setAuthorized(true); setFilings(previous => offset ? [...previous, ...data.filings] : data.filings); setNext(data.nextOffset);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Unable to load filings."); }
  }
  useEffect(() => { void load(); }, []);
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    if (!window.confirm("Assign this document to the selected business? Confirm the recipient and document before continuing.")) return;
    setBusy(true); setMessage("");
    try {
      const r = await fetch("/api/admin/documents", { method: "POST", body }); const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Upload failed.");
      setMessage(data.processing ? "Assigned privately. Wix is still processing the PDF." : "Private document assigned successfully.");
      form.reset(); setSelected("");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Upload failed."); }
    finally { setBusy(false); }
  }
  return <main><h1>Business document delivery</h1><p>Upload an official PDF to a submitted business application.</p>
    {message && <p role="status">{message}</p>}
    {authorized && <form onSubmit={upload}><label>Business<select name="applicationId" required value={selected} onChange={e => setSelected(e.target.value)}><option value="">Select business</option>{filings.map(f => <option key={f.applicationId} value={f.applicationId}>{f.businessName || "Unnamed business"} — {f.submissionReference || f.applicationId}</option>)}</select></label>
      {next !== null && <button type="button" onClick={() => void load(next)}>Load more businesses</button>}
      <label>Document title<input name="title" required maxLength={150} placeholder="EIN confirmation letter" /></label>
      <label>Category<select name="category" required>{["Federal tax","State formation","Governance","Compliance","Invoices and receipts","Other"].map(c => <option key={c}>{c}</option>)}</select></label>
      <label>PDF (up to 3 MB)<input type="file" name="file" accept="application/pdf" required /></label>
      <label><input type="checkbox" name="customerVisible" value="true" /> Make available in this customer's account</label>
      <button disabled={busy || !selected}>{busy ? "Uploading…" : "Upload private document"}</button>
    </form>}
  </main>;
}
