 "use client";

import { useState } from "react";

const states = ["CA", "NY", "TX", "FL", "DE", "NV", "AZ", "WA", "Other"];
const entityTypes = ["LLC", "Corporation", "Nonprofit"];
const packages = ["Starter"];

export default function Home() {
  const [stateCode, setStateCode] = useState("CA");
  const [entityType, setEntityType] = useState("LLC");
  const [packageName, setPackageName] = useState("Starter");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<unknown>(null);

  async function createCart() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stateCode, entityType, packageName }),
      });
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setResult({ error: err instanceof Error ? err.message : "Request failed" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>Formation Cart V2 Prototype</h1>
      <div className="notice">
        <strong>Prototype / test only.</strong> No payment provider is connected.
        This prepares a Wix cart and checkout URL only; it does not place an order or charge.
      </div>
      <label htmlFor="state">Formation state</label>
      <select id="state" value={stateCode} onChange={e => setStateCode(e.target.value)}>
        {states.map(s => <option key={s} value={s}>{s}</option>)}
      </select>
      <label htmlFor="entity">Entity type</label>
      <select id="entity" value={entityType} onChange={e => setEntityType(e.target.value)}>
        {entityTypes.map(t => <option key={t} value={t}>{t}</option>)}
      </select>
      <label htmlFor="package">Package</label>
      <select id="package" value={packageName} onChange={e => setPackageName(e.target.value)}>
        {packages.map(p => <option key={p} value={p}>{p}</option>)}
      </select>
      <button onClick={createCart} disabled={loading}>{loading ? "Preparing cart…" : "Prepare test cart"}</button>
      {result !== null && <div className="result">{JSON.stringify(result, null, 2)}</div>}
    </main>
  );
}
