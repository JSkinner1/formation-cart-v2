"use client";

import { useEffect, useMemo, useState } from "react";
import { ENTITY_TYPES, PACKAGE_NAMES, PACKAGE_DETAILS, STATES, type PricingMatrix, type PackageName } from "@/lib/pricing";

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
  const [pricing, setPricing] = useState<PricingMatrix | null>(null);
  const [pricingConfigured, setPricingConfigured] = useState(false);
  const [pricingMessage, setPricingMessage] = useState("Checking verified state-fee configuration…");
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
        setPricing(data.pricing ?? null);
        setPricingMessage(data.message ?? "Verified state pricing configuration needed.");
      })
      .catch(() => setPricingMessage("Verified state pricing configuration could not be loaded."));
  }, []);

  const selectedFee = useMemo(() => pricing?.[stateCode]?.[entityType]?.[packageName], [pricing, stateCode, entityType, packageName]);
  const packageInfo = PACKAGE_DETAILS[packageName];
  const governmentFee = selectedFee ? Number(selectedFee.filingFee) : null;
  const coverage = selectedFee ? Number(selectedFee.includedFilingCoverage) : null;
  const remainingFee = governmentFee !== null && coverage !== null ? Math.max(0, governmentFee - coverage) : null;
  const total = remainingFee !== null ? Number(packageInfo.price) + remainingFee : null;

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
    <main className="ff-formation">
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
              {name === "Pro" && <span className="ff-popular">MOST POPULAR</span>}
              <span className="package-title">{name}</span>
              <strong className="package-price">${PACKAGE_DETAILS[name].price}</strong>
              <span className="package-description">{PACKAGE_DETAILS[name].tagline}</span>
              <ul>{resourceCopy[name].map(item => <li key={item}>{item}</li>)}</ul>
              <span className="package-description">{PACKAGE_DETAILS[name].supportDescription}</span>
              <span className="ff-coverage">State Filing Fees Included: Up to ${name === "Starter" ? 50 : name === "Pro" ? 100 : 150}<br/>Your package includes this amount toward required state filing fees. Any remaining amount is displayed separately before checkout.</span>
              <span className="ff-choice" aria-hidden="true">{packageName === name ? "Selected" : "Choose " + name}</span>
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
          {selectedFee && <>
            <div><dt>State filing fee</dt><dd>${governmentFee!.toFixed(2)}</dd></div>
            <div><dt>Included filing-fee benefit</dt><dd>−${coverage!.toFixed(2)}</dd></div>
            <div><dt>Remaining state filing fee</dt><dd>${remainingFee!.toFixed(2)}</dd></div>
            <div className="total"><dt>Estimated total</dt><dd>${total!.toFixed(2)}</dd></div>
          </>}
        </dl>
        {!pricingConfigured || !selectedFee
          ? <p className="pricing-warning">A verified fee schedule is not configured for this selection. No estimate or checkout cart is available.</p>
          : <p className="pricing-ready">State fee checked {selectedFee.verifiedOn}. Government filing fees are separate from Formation Cart service pricing. Payment processing costs are included in package economics.</p>}
        <p className="pricing-status">{pricingMessage}</p>
      </section>

      <button onClick={createCart} disabled={loading || !selectedFee}>
        {loading ? "Preparing test cart…" : selectedFee ? "Add selection to test cart" : "Cart unavailable until verified pricing is configured"}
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
