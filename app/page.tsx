"use client";

import { useEffect, useMemo, useState } from "react";
import { ENTITY_TYPES, PACKAGE_NAMES, PACKAGE_DETAILS, STATES, type PackageName } from "@/lib/pricing";

const resourceCopy: Record<PackageName, string[]> = {
  Starter: ["Foundational business templates", "Essential contracts and compliance guides", "Business credit and banking education"],
  Pro: ["Everything in Starter", "Expanded contracts, templates and compliance resources", "Business operations and growth library"],
  "Creator & Influencer": ["Everything in Pro", "Brand partnership and influencer agreements", "Content, streaming and creator-business resources"],
};

function normalizedState(value: string | null): string | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  return STATES.find(([code, name]) => code.toLowerCase() === normalized || name.toLowerCase() === normalized)?.[0] ?? null;
}

export default function Home() {
  const [stateCode, setStateCode] = useState("CA");
  const [entityType, setEntityType] = useState<string>(ENTITY_TYPES[0]);
  const [packageName, setPackageName] = useState<PackageName>(PACKAGE_NAMES[0]);
  const [feeRecords, setFeeRecords] = useState<Array<{ stateCode: string; entityType: string; status: "verified" | "needs_review" | "incomplete"; lastReviewedOn: string | null; components: unknown[] }>>([]);
  const [pricingConfigured, setPricingConfigured] = useState(false);
  const [pricingMessage, setPricingMessage] = useState("Checking verified state-fee configuration…");
  const [feeCoverage, setFeeCoverage] = useState<{ records: number; verifiedRecords: number; needsReviewRecords: number; incompleteRecords: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incomingPackage = params.get("package");
    if (incomingPackage === "Elite") setPackageName("Creator & Influencer");
    else if (incomingPackage && PACKAGE_NAMES.includes(incomingPackage as PackageName)) setPackageName(incomingPackage as PackageName);
    const incomingState = normalizedState(params.get("state"));
    if (incomingState) setStateCode(incomingState);
    const incomingEntity = params.get("entityType") ?? params.get("entity");
    if (incomingEntity && ENTITY_TYPES.includes(incomingEntity as typeof ENTITY_TYPES[number])) setEntityType(incomingEntity);

    fetch("/api/pricing", { cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        setPricingConfigured(Boolean(data.configured));
        setFeeRecords(data.records ?? []);
        setFeeCoverage(data.coverage ?? null);
        setPricingMessage(data.message ?? "Verified state pricing configuration needed.");
      })
      .catch(() => setPricingMessage("Verified state pricing configuration could not be loaded."));
  }, []);

  const selectedRecord = useMemo(
    () => feeRecords.find(record => record.stateCode === stateCode && record.entityType === entityType),
    [feeRecords, stateCode, entityType],
  );
  const packageInfo = PACKAGE_DETAILS[packageName];

  async function createCart() {
    setLoading(true);
    setResult(null);
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stateCode, entityType, packageName }),
      });
      const data = await response.json();
      setResult(data);
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : "Request failed" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header>
        <p className="eyebrow">FORMATION SERVICES</p>
        <h1>Build your formation package</h1>
        <p className="intro">Choose your formation state, entity type and the level of support and resources that fits your business.</p>
      </header>
      <div className="notice" role="note">
        <strong>Test mode only.</strong> Cart preparation does not place an order, initiate payment or charge customers.
      </div>

      <section className="form-grid" aria-label="Formation selections">
        <div>
          <label htmlFor="state">Formation state</label>
          <select id="state" value={stateCode} onChange={event => setStateCode(event.target.value)}>
            {STATES.filter(([code]) => code !== "PR").map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="entity">Entity type</label>
          <select id="entity" value={entityType} onChange={event => setEntityType(event.target.value)}>
            {ENTITY_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
          </select>
        </div>
      </section>

      <fieldset>
        <legend>Choose your package</legend>
        <div className="packages">
          {PACKAGE_NAMES.map(name => (
            <label className={`package-card ${packageName === name ? "selected" : ""}`} key={name}>
              <input type="radio" name="package" value={name} checked={packageName === name} onChange={() => setPackageName(name)} />
              <span className="package-title">{name}</span>
              <strong className="package-price">${PACKAGE_DETAILS[name].price}</strong>
              <span className="package-description">{PACKAGE_DETAILS[name].tagline}</span>
              <ul>{resourceCopy[name].map(item => <li key={item}>{item}</li>)}</ul>
              <span className="package-description">{PACKAGE_DETAILS[name].supportDescription}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <section className="summary" aria-live="polite">
        <h2>Your selection</h2>
        <dl>
          <div><dt>Formation location</dt><dd>{STATES.find(([code]) => code === stateCode)?.[1]}</dd></div>
          <div><dt>Entity type</dt><dd>{entityType}</dd></div>
          <div><dt>Package</dt><dd>{packageName}</dd></div>
          <div><dt>Package service price</dt><dd>${packageInfo.price}.00</dd></div>

        </dl>
        {!selectedRecord || selectedRecord.status !== "verified"
          ? <p className="pricing-warning">This state/entity combination is not verified yet. Mandatory government fees will be itemized and automatically calculated once official sources are confirmed. No estimate or cart is available until then.</p>
          : <p className="pricing-ready">This state/entity fee record is verified. Quote details will be shown after any required inputs are collected.</p>}
        <p className="pricing-status">{pricingMessage}</p>
        {feeCoverage && <p className="pricing-status">Verification progress: {feeCoverage.verifiedRecords}/{feeCoverage.records} combinations verified; {feeCoverage.needsReviewRecords} need review; {feeCoverage.incompleteRecords} incomplete.</p>}
      </section>

      <button onClick={createCart} disabled={loading || !selectedRecord || selectedRecord.status !== "verified"}>
        {loading ? "Preparing test cart…" : selectedRecord?.status === "verified" ? "Add selection to test cart" : "Cart unavailable until fees are verified"}
      </button>
      {result && <section className="result" aria-live="polite">
        <h2>{result.cartId ? "Test cart prepared" : "Cart not prepared"}</h2>
        {typeof result.error === "string" && <p>{result.error}</p>}
        {typeof result.checkoutUrl === "string" && <p>Wix test checkout URL: <a href={result.checkoutUrl} target="_blank" rel="noreferrer">Open test checkout</a></p>}
        <pre>{JSON.stringify(result, null, 2)}</pre>
      </section>}
    </main>
  );
}
