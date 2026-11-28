"use client";

import { useEffect, useMemo, useState } from "react";
import { ENTITY_TYPES, PACKAGE_NAMES, STATES, type PricingMatrix } from "@/lib/pricing";

const packageDescriptions: Record<string, string> = {
  Starter: "Essential formation support. Pricing is supplied by your configured price matrix.",
  Pro: "Expanded formation support. Pricing is supplied by your configured price matrix.",
  Elite: "Comprehensive formation support. Pricing is supplied by your configured price matrix.",
};

function normalizedState(value: string | null): string | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  return STATES.find(([code, name]) => code.toLowerCase() === normalized || name.toLowerCase() === normalized)?.[0] ?? null;
}

export default function Home() {
  const [stateCode, setStateCode] = useState("CA");
  const [entityType, setEntityType] = useState<string>(ENTITY_TYPES[0]);
  const [packageName, setPackageName] = useState<string>(PACKAGE_NAMES[0]);
  const [pricing, setPricing] = useState<PricingMatrix | null>(null);
  const [pricingConfigured, setPricingConfigured] = useState(false);
  const [pricingMessage, setPricingMessage] = useState("Checking pricing configuration…");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incomingPackage = params.get("package");
    if (incomingPackage && PACKAGE_NAMES.includes(incomingPackage as typeof PACKAGE_NAMES[number])) setPackageName(incomingPackage);
    const incomingState = normalizedState(params.get("state"));
    if (incomingState) setStateCode(incomingState);
    const incomingEntity = params.get("entityType") ?? params.get("entity");
    if (incomingEntity && ENTITY_TYPES.includes(incomingEntity as typeof ENTITY_TYPES[number])) setEntityType(incomingEntity);

    fetch("/api/pricing", { cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        setPricingConfigured(Boolean(data.configured));
        setPricing(data.pricing ?? null);
        setPricingMessage(data.message ?? "Pricing configuration needed.");
      })
      .catch(() => setPricingMessage("Pricing configuration needed. Could not load configured pricing."));
  }, []);

  const selectedPrice = useMemo(() => pricing?.[stateCode]?.[entityType]?.[packageName], [pricing, stateCode, entityType, packageName]);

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
        <p className="intro">Choose where and how to form your business, then select the support that fits.</p>
      </header>
      <div className="notice" role="note">
        <strong>Test mode only.</strong> Cart preparation does not place an order, initiate payment, or charge customers.
      </div>

      <section className="form-grid" aria-label="Formation selections">
        <div>
          <label htmlFor="state">Formation state or territory</label>
          <select id="state" value={stateCode} onChange={event => setStateCode(event.target.value)}>
            {STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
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
              <span className="package-description">{packageDescriptions[name]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <section className="summary" aria-live="polite">
        <h2>Your selection</h2>
        <dl>
          <div><dt>Formation location</dt><dd>{STATES.find(([code]) => code === stateCode)?.[1]} ({stateCode})</dd></div>
          <div><dt>Entity type</dt><dd>{entityType}</dd></div>
          <div><dt>Package</dt><dd>{packageName}</dd></div>
          <div><dt>Package price</dt><dd>{selectedPrice ? `$${selectedPrice.packagePrice}` : "Not configured"}</dd></div>
          <div><dt>State filing fee</dt><dd>{selectedPrice ? `$${selectedPrice.filingFee}` : "Not configured"}</dd></div>
          <div className="total"><dt>Configured total</dt><dd>{selectedPrice ? `$${(Number(selectedPrice.packagePrice) + Number(selectedPrice.filingFee)).toFixed(2)}` : "—"}</dd></div>
        </dl>
        {!pricingConfigured || !selectedPrice ? <p className="pricing-warning">Pricing configuration needed. No prices or filing fees are estimated or invented.</p> : <p className="pricing-ready">Amounts use configured pricing; Wix calculates the final test-cart total.</p>}
        <p className="pricing-status">{pricingMessage}</p>
      </section>

      <button onClick={createCart} disabled={loading || !selectedPrice}>
        {loading ? "Preparing test cart…" : selectedPrice ? "Add selection to test cart" : "Cart unavailable until pricing is configured"}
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
