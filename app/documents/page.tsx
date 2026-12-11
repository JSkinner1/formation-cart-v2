"use client";
import { useEffect, useState } from "react";
type Doc = { id: string; title: string; category: string };
export default function DocumentsPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [next, setNext] = useState<number | null>(null);
  async function load(offset = 0) {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/documents?offset=" + offset, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Documents unavailable.");
      setDocs(previous => offset ? [...previous, ...data.documents] : data.documents);
      setNext(data.nextOffset);
    } catch (e) { setError(e instanceof Error ? e.message : "Documents unavailable."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  return <main><a href="/dashboard">Back to my business</a><h1>My documents</h1><p>Your official business documents, available securely through your account.</p>
    {error && <p role="alert">{error}</p>}
    {loading && <p role="status">Loading documents…</p>}
    {!loading && !error && !docs.length && <section className="summary"><h2>No documents available in this account</h2><p>Only documents published to your own business appear here. If you expected a document, check the signed-in email above.</p><p><a href="/api/auth/logout?returnTo=%2Flogin">Switch account</a> · <a href="/dashboard">Check my business</a></p></section>}
    {docs.map(doc => <section className="summary" key={doc.id}><h2>{doc.title}</h2><p>{doc.category} · PDF</p><a href={"/api/documents?id=" + encodeURIComponent(doc.id) + "&view=1"} target="_blank" rel="noreferrer">View PDF</a>{" · "}<a href={"/api/documents?id=" + encodeURIComponent(doc.id)}>Download PDF</a></section>)}
    {next !== null && <button disabled={loading} onClick={() => void load(next)}>Load more</button>}
  </main>;
}
