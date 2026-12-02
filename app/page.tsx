"use client";

import { useEffect, useMemo, useState } from "react";
import { ENTITY_TYPES, PACKAGE_NAMES, PACKAGE_DETAILS, STATES, type PackageName } from "@/lib/pricing";

const resourceCopy: Record<PackageName, string[]> = {
  Starter: ["Foundational business templates", "Essential contracts and compliance guides", "Business credit and banking education"],
  Pro: ["Everything in Starter", "Expanded contracts, templates and compliance resources", "Business operations and growth library"],
  "Creator & Influencer": ["Everything in Pro", "Brand partnership and influencer agreements", "Content, streaming and creator-business resources"],
};

function buildQuoteInputs(values: Record<string, string>, manualQuotes: Record<string, string>) {
  const parsed = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "").map(([key, value]) => [key, key === "county" ? value : key === "politicalAssociation" || key === "wvBusinessRegistrationFeeApplies" || key === "md501TaxExempt" || key === "laSupplementalInitialReportRequired" || key === "tnCountyDataProcessingFeeApplies" ? value === "yes" : Number(value)]));
  const quotes = Object.fromEntries(Object.entries(manualQuotes).filter(([, value]) => value.trim() !== "").map(([key, value]) => [key, Number(value)]));
  return { ...parsed, ...(Object.keys(quotes).length ? { manualQuotes: quotes } : {}) };
}

function normalizedState(value: string | null): string | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  return STATES.find(([code, name]) => code.toLowerCase() === normalized || name.toLowerCase() === normalized)?.[0] ?? null;
}

export default function Home() {
  const [stateCode, setStateCode] = useState("CA");
  const [entityType, setEntityType] = useState<string>(ENTITY_TYPES[0]);
  const [packageName, setPackageName] = useState<PackageName>(PACKAGE_NAMES[0]);
  const [feeRecords, setFeeRecords] = useState<Array<{ stateCode: string; entityType: string; status: "verified" | "needs_review" | "incomplete"; lastReviewedOn: string | null; components: any[]; requiredInputs?: any[] }>>([]);
  const [pricingConfigured, setPricingConfigured] = useState(false);
  const [pricingMessage, setPricingMessage] = useState("Checking verified state-fee configuration…");
  const [feeCoverage, setFeeCoverage] = useState<{ records: number; verifiedRecords: number; needsReviewRecords: number; incompleteRecords: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [quoteData, setQuoteData] = useState<Record<string, any> | null>(null);
  const [quoteInputs, setQuoteInputs] = useState({ members: "", authorizedShares: "", authorizedCapital: "", county: "", politicalAssociation: "", wvBusinessRegistrationFeeApplies: "", md501TaxExempt: "", laSupplementalInitialReportRequired: "", tnCountyDataProcessingFeeApplies: "", documentPages: "" });
  const [result, setResult] = useState<Record<string, unknown> | null>(null);\n  const [manualQuotes, setManualQuotes] = useState<Record<string, string>>({});

  useEffect(() => {
    setQuoteInputs(value => ({ ...value, politicalAssociation: "", wvBusinessRegistrationFeeApplies: "", md501TaxExempt: "", laSupplementalInitialReportRequired: "", tnCountyDataProcessingFeeApplies: "", documentPages: "" }));
    setManualQuotes({});
  }, [stateCode, entityType]);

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

  useEffect(() => {
    let active = true;
    const inputs = buildQuoteInputs(quoteInputs, manualQuotes);
    fetch("/api/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stateCode, entityType, packageName, inputs }) })
      .then(response => response.json()).then(data => { if (active) setQuoteData(data); })
      .catch(() => { if (active) setQuoteData(null); });
    return () => { active = false; };
  }, [stateCode, entityType, packageName, quoteInputs, manualQuotes]);

  async function createCart() {
    setLoading(true);
    setResult(null);
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stateCode, entityType, packageName, inputs: buildQuoteInputs(quoteInputs, manualQuotes) }),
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

      {selectedRecord && selectedRecord.status !== "needs_review" && Array.isArray(selectedRecord.components) && selectedRecord.components.some((component: any) => component.units || component.amountByCounty || component.conditionInput) && <section className="form-grid" aria-label="Required filing inputs">
        {selectedRecord.components.some((component: any) => component.units === "members") && <div><label htmlFor="members">Number of members</label><input id="members" type="number" min="1" value={quoteInputs.members} onChange={e => setQuoteInputs(v => ({ ...v, members: e.target.value }))} /></div>}
        {selectedRecord.components.some((component: any) => component.units === "authorized_shares") && <div><label htmlFor="shares">Authorized shares</label><input id="shares" type="number" min="1" value={quoteInputs.authorizedShares} onChange={e => setQuoteInputs(v => ({ ...v, authorizedShares: e.target.value }))} /></div>}
        {selectedRecord.components.some((component: any) => component.units === "authorized_capital") && <div><label htmlFor="capital">{stateCode === "NV" ? "Aggregate authorized stock value ($)" : stateCode === "MD" && entityType === "Corporation" ? "Aggregate par value of capital stock ($)" : "Authorized capital ($)"}</label><input id="capital" type="number" min="1" step="any" value={quoteInputs.authorizedCapital} onChange={e => setQuoteInputs(v => ({ ...v, authorizedCapital: e.target.value }))} />{stateCode === "NV" && <small>Use total par value for par-value shares; count each no-par share as $1.</small>}{stateCode === "MD" && entityType === "Corporation" && <small>For no-par stock, value each authorized share at $20; otherwise enter the total par value across all classes.</small>}{stateCode === "OK" && entityType === "Corporation" && <small>Enter total authorized par value across all share classes. For no-par shares, count each authorized share as $50.</small>}{stateCode === "RI" && entityType === "Corporation" && <small>Enter total authorized shares across all classes. The license fee is $160 below 75 million shares; at 75 million or more it is $0.002 per authorized share.</small>}</div>}
        {selectedRecord.components.some((component: any) => component.units === "document_pages") && <div><label htmlFor="document-pages">Number of pages in the document filed with the county Register of Deeds</label><input id="document-pages" type="number" min="1" step="1" value={quoteInputs.documentPages} onChange={e => setQuoteInputs(v => ({ ...v, documentPages: e.target.value }))} /><small>The first five pages are included in the base recording fee; each additional page costs $0.50.</small></div>}
        {(selectedRecord.components.some((component: any) => component.amountByCounty) || selectedRecord.requiredInputs?.some((input: any) => input.type === "county" || input.type === "parish")) && <div><label htmlFor="county">{selectedRecord.requiredInputs?.find((input: any) => input.type === "county" || input.type === "parish")?.label ?? "Registered-office county / parish"}</label>{(() => { const field = selectedRecord.requiredInputs?.find((input: any) => input.type === "county" || input.type === "parish"); return Array.isArray(field?.options) ? <select id="county" value={quoteInputs.county} onChange={e => setQuoteInputs(v => ({ ...v, county: e.target.value }))}><option value="">Select {field.type}</option>{field.options.map((option: string) => <option key={option} value={option}>{option}</option>)}</select> : <input id="county" value={quoteInputs.county} onChange={e => setQuoteInputs(v => ({ ...v, county: e.target.value }))} />; })()}</div>}\n        {selectedRecord.components.filter((component: any) => component.resolution === "manual_quote").map((component: any) => <div key={component.id}><label htmlFor={`manual-${component.id}`}>{component.label} — enter confirmed amount ($)</label><input id={`manual-${component.id}`} type="number" min="0" step="0.01" value={manualQuotes[component.id] ?? ""} onChange={e => setManualQuotes(v => ({ ...v, [component.id]: e.target.value }))} /><small>{component.explanation}</small></div>)}
        {selectedRecord.components.some((component: any) => component.conditionInput === "politicalAssociation") && <div><label htmlFor="political-association">Is this nonprofit a political association?</label><select id="political-association" value={quoteInputs.politicalAssociation} onChange={e => setQuoteInputs(v => ({ ...v, politicalAssociation: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes</option><option value="no">No</option></select></div>}
        {selectedRecord.components.some((component: any) => component.conditionInput === "wvBusinessRegistrationFeeApplies") && <div><label htmlFor="wv-registration-fee">Does the $30 West Virginia business registration fee apply after reviewing the business activity and tax exemptions?</label><select id="wv-registration-fee" value={quoteInputs.wvBusinessRegistrationFeeApplies} onChange={e => setQuoteInputs(v => ({ ...v, wvBusinessRegistrationFeeApplies: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes — include $30</option><option value="no">No — exempt or not required</option></select></div>}
        {selectedRecord.components.some((component: any) => component.conditionInput === "md501TaxExempt") && <div><label htmlFor="md-501-tax-exempt">Will this Maryland nonprofit be organized to operate under IRS section 501(c)(3), (4), or (6)?</label><select id="md-501-tax-exempt" value={quoteInputs.md501TaxExempt} onChange={e => setQuoteInputs(v => ({ ...v, md501TaxExempt: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes — include the additional $50</option><option value="no">No — standard nonstock filing</option></select></div>}
        {selectedRecord.components.some((component: any) => component.conditionInput === "laSupplementalInitialReportRequired") && <div><label htmlFor="la-supplemental-report">Will the Louisiana LLC’s initial report identify its first managers or members?</label><select id="la-supplemental-report" value={quoteInputs.laSupplementalInitialReportRequired} onChange={e => setQuoteInputs(v => ({ ...v, laSupplementalInitialReportRequired: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes — list them on the initial report</option><option value="no">No — supplemental report will be needed later</option></select></div>}
        {selectedRecord.components.some((component: any) => component.conditionInput === "tnCountyDataProcessingFeeApplies") && <div><label htmlFor="tn-county-processing">Does the Tennessee county charge the $2 Register of Deeds data-processing fee?</label><select id="tn-county-processing" value={quoteInputs.tnCountyDataProcessingFeeApplies} onChange={e => setQuoteInputs(v => ({ ...v, tnCountyDataProcessingFeeApplies: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes — include $2</option><option value="no">No — county exemption applies</option></select><small>This fee generally applies statewide; Morgan, Scott, and Sevier counties are exceptions.</small></div>}
      </section>}
      {quoteData?.quote?.ready && <section className="summary" aria-live="polite"><h2>{quoteData.quote.provisional ? "Provisional itemized estimate" : "Itemized formation quote"}</h2>{quoteData.quote.provisional && <p className="pricing-warning">This estimate includes user-entered publisher, recorder, or calculator amounts. It is not an officially verified all-in fee total and cannot be used to create a cart.</p>}<dl>
        {(quoteData.quote.lineItems || []).map((item: any) => <div key={item.id}><dt>{item.label}{item.timing === "initial-formation-period" && <small className="fee-timing">Due after formation during the initial registration period</small>}</dt><dd>${Number(item.amount).toFixed(2)}</dd></div>)}
        <div><dt>Total mandatory government fees</dt><dd>${Number(quoteData.quote.governmentFee).toFixed(2)}</dd></div>
        <div><dt>Package fee benefit</dt><dd>−${Number(quoteData.quote.includedCoverage).toFixed(2)}</dd></div>
        <div><dt>Government fees remaining</dt><dd>${Number(quoteData.quote.remainingGovernmentFee).toFixed(2)}</dd></div>
        <div><dt>Package service price</dt><dd>${Number(quoteData.quote.packagePrice).toFixed(2)}</dd></div>
        <div className="total"><dt>Estimated total</dt><dd>${Number(quoteData.quote.total).toFixed(2)}</dd></div>
      </dl><p>Official fee sources are linked for each line item.</p>{quoteData.quote.lineItems.map((item: any) => <p key={item.id}><a href={item.sourceUrl} target="_blank" rel="noreferrer">Source: {item.label}</a></p>)}</section>}
      <section className="summary" aria-live="polite">
        <h2>Your selection</h2>
        <dl>
          <div><dt>Formation location</dt><dd>{STATES.find(([code]) => code === stateCode)?.[1]}</dd></div>
          <div><dt>Entity type</dt><dd>{entityType}</dd></div>
          <div><dt>Package</dt><dd>{packageName}</dd></div>
          <div><dt>Package service price</dt><dd>${packageInfo.price}.00</dd></div>

        </dl>
        {!selectedRecord || selectedRecord.status !== "verified"
          ? <p className="pricing-warning">This state/entity combination is not fully verified. Enter the actual publisher, recorder, or official-calculator amounts below to prepare a provisional estimate. A cart remains disabled until all mandatory charges are independently verified.</p>
          : <p className="pricing-ready">This state/entity fee record is verified. Quote details will be shown after any required inputs are collected.</p>}
        <p className="pricing-status">{pricingMessage}</p>
        {feeCoverage && <p className="pricing-status">Coverage: {feeCoverage.records}/{feeCoverage.records} combinations mapped; {feeCoverage.verifiedRecords} fully verified; {feeCoverage.needsReviewRecords} need review; {feeCoverage.incompleteRecords} need variable-fee inputs or source confirmation.</p>}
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
