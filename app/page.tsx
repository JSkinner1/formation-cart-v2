"use client";

import BusinessBuilding from "@/app/business-building";
import CustomCheckout from "@/app/custom-checkout";
import VariableQuoteRequest from "@/app/variable-quote-request";
import { useEffect, useMemo, useState } from "react";
import { ENTITY_TYPES, PACKAGE_NAMES, PACKAGE_DETAILS, STATES, type PackageName } from "@/lib/pricing";
import type { FeeAutomation } from "@/lib/fee-matrix";

const resourceCopy: Record<PackageName, string[]> = {
  Starter: [
    "Plan ownership and management responsibilities",
    "Prepare service agreement terms for clients or vendors",
    "Organize business banking and credit questions",
  ],
  Pro: [
    "Everything in Starter",
    "Track filing deadlines with a compliance calendar",
    "Build an operations playbook and plan monthly cash flow",
  ],
  "Creator & Influencer": [
    "Everything in Pro",
    "Outline sponsorship deliverables, fees and usage rights with a brand partnership brief",
    "Plan music credits and revenue splits with collaborators",
    "Track campaign income, content revenue and unpaid invoices",
  ],
};

function buildQuoteInputs(values: Record<string, string>, manualQuotes: Record<string, string>, detailValues: Record<string, string>, record?: { requiredInputs?: Array<{ id: string; type: string }>; automation?: FeeAutomation }, stateCode?: string, entityType?: string) {
  const parsed = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "").map(([key, value]) => [key, key === "county" ? value : key === "politicalAssociation" || key === "wvBusinessRegistrationFeeApplies" || key === "md501TaxExempt" || key === "laSupplementalInitialReportRequired" || key === "tnCountyDataProcessingFeeApplies" ? (key === "laSupplementalInitialReportRequired" ? value === "no" : value === "yes") : Number(value)]));
  const details = Object.fromEntries((record?.automation?.customerInputs ?? record?.requiredInputs ?? []).flatMap<[string, string | number | boolean]>(field => {
    const value = detailValues[field.id] ?? "";
    if (value === "") return [];
    if (field.type === "currency" || field.type === "integer" || field.type === "decimal") return [[field.id, Number(value)]];
    if (field.type === "boolean") return [[field.id, value === "yes"]];
    return [[field.id, value]];
  })) as Record<string, string | number | boolean>;
  if (record?.automation) return { ...(typeof parsed.county === "string" && parsed.county ? {county:parsed.county} : {}), ...(Object.keys(details).length ? {details} : {}) };
  if (stateCode === "AZ" && parsed.county) details["acc-approval-notice-route"] = ["Maricopa", "Pima"].includes(String(parsed.county)) ? "online-database" : "newspaper";
  const quotes: Record<string, number> = Object.fromEntries(Object.entries(manualQuotes).filter(([, value]) => value.trim() !== "").map(([key, value]) => [key, Number(value)]));
  const mapped = (componentId: string, detailId: string) => { const amount = details[detailId]; if (typeof amount === "number") quotes[componentId] = amount; };
  mapped("public-notice-publication", "newspaper-publication-quote");
  mapped("formation-filing", "official-calculator-result");
  mapped("parish-mortgage-recording", "parish-recorder-fee-quote");
  if(stateCode==="PR"){
    if(details["pr-registry-fee-outcome"]==="no-additional-charge-confirmed") { delete details["pr-registry-fee-quote"]; quotes["legal-entity-registration"]=0; }
    else mapped("legal-entity-registration","pr-registry-fee-quote");
    if(entityType==="Nonprofit"){const route=details["pr-nonprofit-filing-route"]; if(route==="standard-fee-confirmed"||route==="statutory-waiver-confirmed")quotes["formation-filing"]=route==="standard-fee-confirmed"?5:0;}
  }
  const weekly = details["weekly-newspaper-quote"], daily = details["daily-newspaper-quote"];
  if (typeof weekly === "number" && typeof daily === "number") quotes["county-newspaper-publication"] = weekly + daily;
  const general = details["general-circulation-newspaper-quote"], legal = details["legal-journal-quote"];
  if (typeof general === "number") quotes["statutory-publication"] = general + (details["single-newspaper-county-confirmation"] === true ? 0 : typeof legal === "number" ? legal : 0);
  if (details["acc-approval-notice-route"] === "online-database" || (stateCode === "AZ" && parsed.county && ["Maricopa", "Pima"].includes(String(parsed.county)))) quotes["public-notice-publication"] = 0;
  return { ...parsed, ...(Object.keys(quotes).length ? { manualQuotes: quotes } : {}), ...(Object.keys(details).length ? { details } : {}) };
}

function normalizedState(value: string | null): string | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  return STATES.find(([code, name]) => code.toLowerCase() === normalized || name.toLowerCase() === normalized)?.[0] ?? null;
}

const emptyQuoteInputs = { members: "", authorizedShares: "", authorizedCapital: "", county: "", politicalAssociation: "", wvBusinessRegistrationFeeApplies: "", md501TaxExempt: "", laSupplementalInitialReportRequired: "", tnCountyDataProcessingFeeApplies: "", documentPages: "" };
const quoteHandoffKey = "form-flow:quote-handoff:v1";

export default function Home() {
  const [step, setStep] = useState(0);
  const [simulation, setSimulation] = useState<"success" | "declined" | null>(null);
  const [simulationBusy, setSimulationBusy] = useState(false);
  const [simulationError, setSimulationError] = useState("");
  const [testReference, setTestReference] = useState("");
  const [checkoutEmail,setCheckoutEmail]=useState("");
  const [receiptEmail,setReceiptEmail]=useState("");
  const [receiptTotal,setReceiptTotal]=useState<number|null>(null);
  const [stateCode, setStateCode] = useState("CA");
  const [entityType, setEntityType] = useState<string>(ENTITY_TYPES[0]);
  const [packageName, setPackageName] = useState<PackageName>(PACKAGE_NAMES[0]);
  const [feeRecords, setFeeRecords] = useState<Array<{ stateCode: string; entityType: string; status: "verified" | "needs_review" | "incomplete"; lastReviewedOn: string | null; components: any[]; requiredInputs?: any[]; automation?: FeeAutomation }>>([]);
  const [pricingConfigured, setPricingConfigured] = useState(false);
  const [pricingMessage, setPricingMessage] = useState("Checking verified state-fee configuration…");
  const [quoteData, setQuoteData] = useState<Record<string, any> | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [quoteInputs, setQuoteInputs] = useState(emptyQuoteInputs);
  const [manualQuotes, setManualQuotes] = useState<Record<string, string>>({});
  const [detailInputs, setDetailInputs] = useState<Record<string, string>>({});
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [savingIntake, setSavingIntake] = useState(false);
  const [savedIntake, setSavedIntake] = useState<{ recordId: string; stateCode: string; entityType: string; packageName: string } | null>(null);
  const [intakeSaveError, setIntakeSaveError] = useState("");

  function resetQuoteFields() {
    setSimulation(null);
    setQuoteInputs(emptyQuoteInputs);
    setManualQuotes({});
    setDetailInputs({});
  }
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if(params.get("checkoutPreview")==="1")setStep(3);
    const rawPackage = params.get("package")?.trim().toLowerCase();
    const incomingPackage = rawPackage === "elite" || rawPackage === "creator" || rawPackage === "creator-influencer" ? "Creator & Influencer" : PACKAGE_NAMES.find(name => name.toLowerCase() === rawPackage);
    if (incomingPackage) setPackageName(incomingPackage);
    const incomingState = normalizedState(params.get("state"));
    if (incomingState) setStateCode(incomingState);
    const rawEntity = (params.get("entityType") ?? params.get("entity"))?.trim().toLowerCase();
    const incomingEntity = ENTITY_TYPES.find(type => type.toLowerCase() === rawEntity);
    if (incomingEntity && ENTITY_TYPES.includes(incomingEntity as typeof ENTITY_TYPES[number])) setEntityType(incomingEntity);

    // Assistant handoff restores only business selections and non-sensitive fee facts.
    // Never use a client total, approval, payment reference, or manual quote from this handoff.
    if(params.get("assistantQuote")==="1"&&incomingState&&incomingEntity&&incomingPackage){
      setStep(2);
      try{
        const raw=sessionStorage.getItem("form-flow:assistant-quote:v1");
        sessionStorage.removeItem("form-flow:assistant-quote:v1");
        if(raw){const saved=JSON.parse(raw);
          if(saved.expiresAt>Date.now()&&saved.stateCode===incomingState&&saved.entityType===incomingEntity&&saved.packageName===incomingPackage){
            const strings=(v:unknown):Record<string,string>=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).filter(([k,x])=>/^[a-zA-Z][a-zA-Z0-9-]{0,99}$/.test(k)&&typeof x==="string"&&x.length<=100)):{};
            setQuoteInputs({...emptyQuoteInputs,...Object.fromEntries(Object.entries(strings(saved.quoteInputs)).filter(([k])=>Object.hasOwn(emptyQuoteInputs,k)))});
            setDetailInputs(strings(saved.detailInputs));
          }
        }
      }catch{/* The review page recalculates and asks for missing facts. */}
    }

    // Restore only a short-lived, explicitly requested same-tab sign-in handoff.
    if (params.get("resumeQuote") === "1") {
      setStep(3);
      try {
        const raw = sessionStorage.getItem(quoteHandoffKey);
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved.expiresAt > Date.now() && saved.stateCode === incomingState && saved.entityType === incomingEntity && saved.packageName === incomingPackage) {
            const strings = (value: unknown): Record<string,string> => value && typeof value === "object" && !Array.isArray(value)
              ? Object.fromEntries(Object.entries(value).filter(([k,v])=>/^[a-zA-Z0-9-]{1,100}$/.test(k)&&typeof v==="string"&&v.length<=4000)) : {};
            setQuoteInputs({...emptyQuoteInputs,...Object.fromEntries(Object.entries(strings(saved.quoteInputs)).filter(([k])=>Object.hasOwn(emptyQuoteInputs,k)))});
            setManualQuotes(strings(saved.manualQuotes));
            setDetailInputs(strings(saved.detailInputs));
          }
        }
      } catch { /* Re-enter quote details if browser storage is unavailable. */ }
    } else {
      try { sessionStorage.removeItem(quoteHandoffKey); } catch {}
    }

    fetch("/api/auth/session", { cache: "no-store" })
      .then(response => response.json())
      .then(data => setAuthenticated(Boolean(data.authenticated)))
      .catch(() => setAuthenticated(false));

    fetch("/api/pricing", { cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        setPricingConfigured(Boolean(data.configured));
        setFeeRecords(data.records ?? []);
        setPricingMessage(data.message ?? "Verified state pricing configuration needed.");
      })
      .catch(() => setPricingMessage("Verified state pricing configuration could not be loaded."));
  }, []);

  const selectedRecord = useMemo(
    () => feeRecords.find(record => record.stateCode === stateCode && record.entityType === entityType),
    [feeRecords, stateCode, entityType],
  );
  const packageInfo = PACKAGE_DETAILS[packageName];
  const customerFields = selectedRecord?.automation?.customerInputs ?? selectedRecord?.requiredInputs;
  const currentQuoteInputs = useMemo(
    () => buildQuoteInputs(quoteInputs, manualQuotes, detailInputs, selectedRecord, stateCode, entityType),
    [quoteInputs, manualQuotes, detailInputs, selectedRecord, stateCode, entityType],
  );
  const currentQuoteRequestKey = JSON.stringify({ stateCode, entityType, packageName, inputs: currentQuoteInputs });
  const quoteReadyForSelection = Boolean(
    selectedRecord?.status === "verified" &&
    quoteData?.requestKey === currentQuoteRequestKey &&
    quoteData?.quote?.ready === true &&
    quoteData?.quote?.provisional !== true
  );
  const checkoutReadyForSelection = quoteData?.requestKey === currentQuoteRequestKey && quoteData?.quote?.ready === true && quoteData?.simulationQuoteEligible === true && quoteData?.questionnaireReady === true;

  useEffect(() => {
    let active = true;
    setQuoteData(null);
    setQuoteError("");
    setQuoteLoading(true);
    fetch("/api/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stateCode, entityType, packageName, inputs: currentQuoteInputs }) })
      .then(async response => {
        const data = await response.json();
        if (!response.ok && response.status !== 409) throw new Error(data.error || "Quote calculation failed.");
        return data;
      })
      .then(data => { if (active) setQuoteData({ ...data, requestKey: currentQuoteRequestKey }); })
      .catch(error => { if (active) setQuoteError(error instanceof Error ? error.message : "Unable to calculate this quote."); })
      .finally(() => { if (active) setQuoteLoading(false); });
    return () => { active = false; };
  }, [stateCode, entityType, packageName, currentQuoteInputs, currentQuoteRequestKey]);

  function rememberQuote() {
    try {
      sessionStorage.setItem(quoteHandoffKey,JSON.stringify({stateCode,entityType,packageName,quoteInputs,manualQuotes,detailInputs,expiresAt:Date.now()+30*60*1000}));
    } catch { /* Selection still travels in the return URL. */ }
  }

  async function saveSelection() {
    if (!authenticated || savingIntake || savedIntake) return;
    setSavingIntake(true);
    setIntakeSaveError("");
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stateCode, entityType, packageName, ...(quoteReadyForSelection ? { inputs: currentQuoteInputs } : {}), ...(selectedRecord?.automation ? { feeFacts:currentQuoteInputs } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save your formation selection.");
      setSavedIntake({ recordId: data.recordId, stateCode: data.stateCode, entityType: data.entityType, packageName: data.packageName });
      try { sessionStorage.removeItem(quoteHandoffKey); } catch {}
    } catch (error) {
      setIntakeSaveError(error instanceof Error ? error.message : "Unable to save your formation selection.");
    } finally {
      setSavingIntake(false);
    }
  }

  const [checkoutAttempt,setCheckoutAttempt]=useState<{fingerprint:string;id:string}|null>(null);
  async function simulatePayment(outcome: "success" | "declined") {
    if (!checkoutReadyForSelection || simulationBusy) return;
    setSimulation(null);
    setSimulationError("");
    setTestReference("");
    setSimulationBusy(true);
    try {
      const fingerprint=JSON.stringify({stateCode,entityType,packageName,inputs:currentQuoteInputs,email:checkoutEmail.trim().toLowerCase(),outcome});
      const attemptId=checkoutAttempt?.fingerprint===fingerprint?checkoutAttempt.id:crypto.randomUUID();
      setCheckoutAttempt({fingerprint,id:attemptId});
      const response = await fetch("/api/checkout/simulate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stateCode, entityType, packageName, inputs: currentQuoteInputs, outcome, email:checkoutEmail,attemptId }) });
      const data = await response.json();
      if (!response.ok || data.mode !== "simulation-only" || data.realPayment !== false || data.accountEntitlement !== false || data.outcome !== outcome) throw new Error(data.error || "Unable to verify the simulation.");
      if (outcome === "success" && (data.handoffReady !== true || data.trackingRecordCreated !== true || data.receiptDelivery !== "simulated" || typeof data.receiptEmail !== "string" || !Number.isSafeInteger(data.totalCents))) throw new Error("The checkout handoff was not prepared.");
      setReceiptEmail(String(data.receiptEmail));
      setReceiptTotal(Number(data.totalCents)/100);
      setTestReference(String(data.testReference));
      setSimulation(outcome);
    } catch (error) { setSimulationError(error instanceof Error ? error.message : "Unable to simulate payment."); }
    finally { setSimulationBusy(false); }
  }

  return (
    <main className="ff-formation premium-journey">
      <div className="obsidian-workspace">
        <aside className="obsidian-rail" aria-label="Service navigation">
          <div className="obsidian-brand"><span aria-hidden="true">S1</span><div><strong>Skinner One</strong><small>Business Formation Platform</small></div></div>
          <nav className="obsidian-services">
            <a href="/" aria-current="page"><span aria-hidden="true">▤</span>Business Formation</a>
            <a href="/faq#future-services" title="Learn about planned website and branding services"><span aria-hidden="true">▣</span>Website &amp; Branding</a>
            <a href="/dashboard#compliance"><span aria-hidden="true">◇</span>Compliance Center</a>
            <a href="/resources"><span aria-hidden="true">▧</span>Contract Library</a>
            <a href="/resources"><span aria-hidden="true">▥</span>Growth Resources</a>
            <a href="/dashboard"><span aria-hidden="true">♧</span>My Businesses</a>
            <a href="/faq"><span aria-hidden="true">ⓘ</span>Help Center</a>
          </nav>
        </aside>
        <div className="obsidian-center">
          <nav className="obsidian-apps" aria-label="Platform services">
            <a href="/" aria-current="page"><span aria-hidden="true">▱</span>Form a Business</a>
            <a href="/faq#future-services" title="Learn about planned website services"><span aria-hidden="true">▣</span>Build a Website</a>
            <a href="/faq#future-services" title="Learn about planned branding services"><span aria-hidden="true">◇</span>Brand Assets</a>
            <a href="/documents"><span aria-hidden="true">▤</span>Documents</a>
            <a href="/resources"><span aria-hidden="true">⊞</span>Resources</a>
          </nav>
          <div className="obsidian-stage">
            <header className="obsidian-heading">
              <p className="eyebrow">BUSINESS FORMATION</p>
              <h1>{["Start Your Business", "Choose your formation experience.", "Know exactly what you’ll pay.", "Complete your formation purchase."][step]}</h1>
              <p className="intro">{["Select a state, entity type, and package to get started.", "Choose the support that fits the business you’re building.", "Review your state-specific requirements and transparent pricing.", "Review your order and explore the branded guest checkout in test mode."][step]}</p>
            </header>
            {step > 0 && <ol className="journey-steps" aria-label="Formation progress">{["Business", "Package", "Review", "Checkout"].map((label, i) => <li key={label} aria-current={step === i ? "step" : undefined} className={i === step ? "current" : i < step ? "complete" : ""}><span>{String(i + 1).padStart(2, "0")}</span>{label}</li>)}</ol>}
      {step === 0 && <section className="form-grid journey-panel" aria-label="Formation selections">
        <div>
          <label htmlFor="state">Formation jurisdiction</label>
          <select id="state" value={stateCode} disabled={savingIntake || !!savedIntake} onChange={event => {resetQuoteFields();setStateCode(event.target.value);}}>
            {STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="entity">Entity type</label>
          <select id="entity" value={entityType} disabled={savingIntake || !!savedIntake} onChange={event => {resetQuoteFields();setEntityType(event.target.value);}}>
            {ENTITY_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
          </select>
        </div>
      </section>}

      {step === 0 && <fieldset className="obsidian-quick-packages"><legend>Formation Package</legend><div className="obsidian-package-options">{PACKAGE_NAMES.map(name => <label key={name} className={packageName === name ? "selected" : ""}><span>{name}</span><strong>${PACKAGE_DETAILS[name].price}</strong><input type="radio" name="quick-package" value={name} checked={packageName === name} disabled={savingIntake || !!savedIntake} onChange={() => {setSimulation(null);setPackageName(name);}} /></label>)}</div></fieldset>}
      {step === 1 && <fieldset>
        <legend>Choose your package</legend>
        <p className="package-description">Explore the Resource Library by package. Only preview worksheets are available during simulation. Package downloads require verified payment.</p>
        <div className="packages">
          {PACKAGE_NAMES.map(name => (
            <label className={`package-card ${packageName === name ? "selected" : ""}`} key={name}>
              <input type="radio" name="package" value={name} checked={packageName === name} disabled={savingIntake || !!savedIntake} onChange={() => {setSimulation(null);setPackageName(name);}} />
              {name === "Pro" && <span className="ff-popular">MOST POPULAR</span>}
              <span className="package-title">{name}</span>
              <strong className="package-price">${PACKAGE_DETAILS[name].price}</strong>
              <span className="package-description">{PACKAGE_DETAILS[name].tagline}</span>
              <ul>{resourceCopy[name].map(item => <li key={item}>{item}</li>)}</ul>
              <span className="package-description">{PACKAGE_DETAILS[name].supportDescription}</span>
              <span className="ff-coverage">State filing fee allowance: Up to ${name === "Starter" ? 50 : name === "Pro" ? 100 : 150}<br/>Your package includes this amount toward required state filing fees. Any remaining amount is displayed separately before checkout.</span>
              <span className="ff-choice" aria-hidden="true">{packageName === name ? "Selected" : "Choose " + name}</span>
            </label>
          ))}
        </div>
      </fieldset>}

      {step === 2 && <>
      {selectedRecord && selectedRecord.status !== "needs_review" && Array.isArray(selectedRecord.components) && ((customerFields?.length ?? 0) > 0 || !selectedRecord.automation && selectedRecord.components.some((component: any) => component.units || component.amountByCounty || component.conditionInput || component.resolution === "manual_quote" || component.calculation)) && <section className="form-grid" aria-label="Required filing inputs">
        {selectedRecord.components.some((component: any) => component.units === "members") && <div><label htmlFor="members">Number of members</label><input id="members" type="number" min="1" value={quoteInputs.members} onChange={e => setQuoteInputs(v => ({ ...v, members: e.target.value }))} /></div>}
        {selectedRecord.components.some((component: any) => component.units === "authorized_shares") && <div><label htmlFor="shares">Authorized shares</label><input id="shares" type="number" min="1" value={quoteInputs.authorizedShares} onChange={e => setQuoteInputs(v => ({ ...v, authorizedShares: e.target.value }))} /></div>}
        {selectedRecord.components.some((component: any) => component.units === "authorized_capital") && <div><label htmlFor="capital">{stateCode === "NV" ? "Aggregate authorized stock value ($)" : stateCode === "MD" && entityType === "Corporation" ? "Aggregate par value of capital stock ($)" : "Authorized capital ($)"}</label><input id="capital" type="number" min="1" step="any" value={quoteInputs.authorizedCapital} onChange={e => setQuoteInputs(v => ({ ...v, authorizedCapital: e.target.value }))} />{stateCode === "NV" && <small>Use total par value for par-value shares; count each no-par share as $1.</small>}{stateCode === "MD" && entityType === "Corporation" && <small>For no-par stock, value each authorized share at $20; otherwise enter the total par value across all classes.</small>}{stateCode === "OK" && entityType === "Corporation" && <small>Enter total authorized par value across all share classes. For no-par shares, count each authorized share as $50.</small>}{stateCode === "RI" && entityType === "Corporation" && <small>Enter total authorized shares across all classes. The license fee is $160 below 75 million shares; at 75 million or more it is $0.002 per authorized share.</small>}</div>}
        {selectedRecord.components.some((component: any) => component.units === "document_pages") && <div><label htmlFor="document-pages">Number of pages in the document filed with the county Register of Deeds</label><input id="document-pages" type="number" min="1" step="1" value={quoteInputs.documentPages} onChange={e => setQuoteInputs(v => ({ ...v, documentPages: e.target.value }))} /><small>The first five pages are included in the base recording fee; each additional page costs $0.50.</small></div>}
        {(selectedRecord.components.some((component: any) => component.amountByCounty) || customerFields?.some((input: any) => input.type === "county" || input.type === "parish")) && <div><label htmlFor="county">{customerFields?.find((input: any) => input.type === "county" || input.type === "parish")?.label ?? "Registered-office county / parish"}</label>{(() => { const field = customerFields?.find((input: any) => input.type === "county" || input.type === "parish"); return Array.isArray(field?.options) ? <select id="county" value={quoteInputs.county} onChange={e => setQuoteInputs(v => ({ ...v, county: e.target.value }))}><option value="">Select {field.type}</option>{field.options.map((option: string) => <option key={option} value={option}>{option}</option>)}</select> : <input id="county" value={quoteInputs.county} onChange={e => setQuoteInputs(v => ({ ...v, county: e.target.value }))} />; })()}</div>}
        {customerFields?.filter((field: any, index: number, all: any[]) => !(["county", "parish"].includes(field.type) && all.findIndex((item: any) => ["county", "parish"].includes(item.type)) === index)).map((field: any) => {
                  const condition = field.requiredWhen?.split("=");
                  const conditionValue = condition ? detailInputs[condition[0]] : undefined;
                  const matchesCondition = Boolean(condition && (conditionValue === condition[1] || (condition[1] === "false" && conditionValue === "no") || (condition[1] === "true" && conditionValue === "yes")));
                  const visible = !condition || matchesCondition || (field.id === "newspaper-publication-quote" && stateCode === "AZ" && quoteInputs.county && !["Maricopa", "Pima"].includes(quoteInputs.county));
                  if (!visible || (stateCode === "AZ" && field.id === "acc-approval-notice-route")) return null;
                  const label = field.label ?? field.id.replace(/-/g, " ");
                  const inputId = "detail-" + field.id;
                  return <div key={field.id}><label htmlFor={inputId}>{label}{field.required || field.requiredWhen ? " *" : ""}</label>
                    {["enum", "county", "parish"].includes(field.type) ? <select id={inputId} value={detailInputs[field.id] ?? ""} onChange={e => setDetailInputs(v => ({ ...v, [field.id]: e.target.value }))}><option value="">Select an option</option>{(field.options ?? []).map((option: string) => <option key={option} value={option}>{option}</option>)}</select> :
                     field.type === "boolean" ? <select id={inputId} value={detailInputs[field.id] ?? ""} onChange={e => setDetailInputs(v => ({ ...v, [field.id]: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes</option><option value="no">No</option></select> :
                     field.type === "object" ? <textarea id={inputId} value={detailInputs[field.id] ?? ""} onChange={e => setDetailInputs(v => ({ ...v, [field.id]: e.target.value }))} placeholder="Enter JSON object" /> :
                     <input id={inputId} type={field.type === "currency" || field.type === "integer" || field.type === "decimal" ? "number" : "text"} min={field.minimum ?? (field.type === "integer" ? 1 : 0)} step={field.type === "decimal" ? "any" : field.type === "currency" ? "0.01" : field.type === "integer" ? "1" : undefined} value={detailInputs[field.id] ?? ""} onChange={e => setDetailInputs(v => ({ ...v, [field.id]: e.target.value }))} /> }
                    {field.reason && <small>{field.reason}</small>}</div>;
                })}
        {!selectedRecord.automation && selectedRecord.components.filter((component: any) => component.resolution === "manual_quote" && !["public-notice-publication", "formation-filing", "parish-mortgage-recording", "county-newspaper-publication", "statutory-publication", "legal-entity-registration"].includes(component.id)).map((component: any) => <div key={component.id}><label htmlFor={"manual-" + component.id}>{component.label} — enter confirmed amount ($)</label><input id={"manual-" + component.id} type="number" min="0" step="0.01" value={manualQuotes[component.id] ?? ""} onChange={e => setManualQuotes(v => ({ ...v, [component.id]: e.target.value }))} /><small>{component.explanation}</small></div>)}
        {selectedRecord.components.some((component: any) => component.conditionInput === "politicalAssociation") && <div><label htmlFor="political-association">Is this nonprofit a political association?</label><select id="political-association" value={quoteInputs.politicalAssociation} onChange={e => setQuoteInputs(v => ({ ...v, politicalAssociation: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes</option><option value="no">No</option></select></div>}
        {selectedRecord.components.some((component: any) => component.conditionInput === "wvBusinessRegistrationFeeApplies") && <div><label htmlFor="wv-registration-fee">Does the $30 West Virginia business registration fee apply after reviewing the business activity and tax exemptions?</label><select id="wv-registration-fee" value={quoteInputs.wvBusinessRegistrationFeeApplies} onChange={e => setQuoteInputs(v => ({ ...v, wvBusinessRegistrationFeeApplies: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes — include $30</option><option value="no">No — exempt or not required</option></select></div>}
        {selectedRecord.components.some((component: any) => component.conditionInput === "md501TaxExempt") && <div><label htmlFor="md-501-tax-exempt">Will this Maryland nonprofit be organized to operate under IRS section 501(c)(3), (4), or (6)?</label><select id="md-501-tax-exempt" value={quoteInputs.md501TaxExempt} onChange={e => setQuoteInputs(v => ({ ...v, md501TaxExempt: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes — include the additional $50</option><option value="no">No — standard nonstock filing</option></select></div>}
        {selectedRecord.components.some((component: any) => component.conditionInput === "laSupplementalInitialReportRequired") && <div><label htmlFor="la-supplemental-report">Will the Louisiana LLC’s initial report identify its first managers or members?</label><select id="la-supplemental-report" value={quoteInputs.laSupplementalInitialReportRequired} onChange={e => setQuoteInputs(v => ({ ...v, laSupplementalInitialReportRequired: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes — list them on the initial report</option><option value="no">No — supplemental report will be needed later</option></select></div>}
        {selectedRecord.components.some((component: any) => component.conditionInput === "tnCountyDataProcessingFeeApplies") && <div><label htmlFor="tn-county-processing">Does the Tennessee county charge the $2 Register of Deeds data-processing fee?</label><select id="tn-county-processing" value={quoteInputs.tnCountyDataProcessingFeeApplies} onChange={e => setQuoteInputs(v => ({ ...v, tnCountyDataProcessingFeeApplies: e.target.value }))}><option value="">Select yes or no</option><option value="yes">Yes — include $2</option><option value="no">No — county exemption applies</option></select><small>This fee generally applies statewide; Morgan, Scott, and Sevier counties are exceptions.</small></div>}
      </section>}
      {quoteLoading && <p className="pricing-status" role="status">Calculating your formation quote…</p>}
      {quoteError && <p className="pricing-warning" role="alert">{quoteError}</p>}
      {quoteData?.feePlan && quoteData?.quote?.ready !== true && quoteData.requestKey===currentQuoteRequestKey && <section className="summary" aria-live="polite"><h2>Automatically determined filing requirements</h2>{quoteData.feePlan.location && <p>Applicable county/parish: {quoteData.feePlan.location}</p>}<dl>{quoteData.feePlan.lineItems.map((item:any)=><div key={item.id}><dt>{item.label}<small className="fee-timing">{item.note}</small></dt><dd>{item.amount!==null ? "$"+Number(item.amount).toFixed(2) : item.estimate!==undefined ? "$"+Number(item.estimate).toFixed(2)+" (estimate)" : "Rate pending"}</dd></div>)}</dl>{quoteData.feePlan.missingFacts.length>0 ? <p>Select the applicable business details above.</p> : <p className="pricing-warning">{quoteData.feePlan.pendingReason} You do not need to research or enter any fee amounts.</p>}<details className="journey-legacy"><summary>Applicable filing requirements</summary><ul>{quoteData.feePlan.tasks.map((task:any)=><li key={task.id}>{task.label}{task.deadline?.days!==undefined ? " — within "+task.deadline.days+" days of "+task.deadline.anchor.replaceAll("-"," ") : ""}</li>)}</ul></details></section>}
      {quoteData?.feePlan && quoteData?.recordStatus==="incomplete" && quoteData.requestKey===currentQuoteRequestKey && quoteData.feePlan.missingFacts.length===0 && <VariableQuoteRequest key={currentQuoteRequestKey} stateCode={stateCode} entityType={entityType} packageName={packageName} inputs={currentQuoteInputs}/>}
      {!quoteData?.feePlan && quoteData?.quote?.ready === false && selectedRecord && <section className="summary" aria-live="polite">
        <h2>{selectedRecord.status === "verified" ? "Complete the required filing details" : "More information needed for an estimate"}</h2>
        <p>{quoteData.quote.reason ?? "Some required state-specific details are still missing."}</p>
        {Array.isArray(quoteData.quote.missingInputs) && quoteData.quote.missingInputs.length > 0 && <ul>{quoteData.quote.missingInputs.map((id: string) => {
          const field = selectedRecord.requiredInputs?.find((item: any) => item.id === id);
          const component = selectedRecord.components?.find((item: any) => item.id === id || item.units === id);
          return <li key={id}>{field?.label ?? field?.reason ?? component?.label ?? id.replace(/-/g, " ")}</li>;
        })}</ul>}
      </section>}
      {quoteData?.quote?.ready && <section className="summary" aria-live="polite"><h2>{quoteData.quote.provisional ? "Provisional itemized estimate" : "Itemized formation quote"}</h2>{quoteData.quote.provisional && <p className="pricing-warning">{checkoutReadyForSelection ? "Arizona database publication route: $0 publication charge. Test checkout only; staff must verify the actual address before a live charge." : "This estimate includes charges requiring further verification. It is not an officially verified all-in fee total and cannot be used to create a cart."}</p>}<dl>
        {(quoteData.quote.lineItems || []).map((item: any) => <div key={item.id}><dt>{item.label}{item.timing === "initial-formation-period" && <small className="fee-timing">Due after formation during the initial registration period</small>}</dt><dd>${Number(item.amount).toFixed(2)}</dd></div>)}
        <div><dt>Total mandatory government fees</dt><dd>${Number(quoteData.quote.governmentFee).toFixed(2)}</dd></div>
        <div><dt>Package fee benefit</dt><dd>−${Number(quoteData.quote.includedCoverage).toFixed(2)}</dd></div>
        <div><dt>Government fees remaining</dt><dd>${Number(quoteData.quote.remainingGovernmentFee).toFixed(2)}</dd></div>
        <div><dt>Package service price</dt><dd>${Number(quoteData.quote.packagePrice).toFixed(2)}</dd></div>
        <div className="total"><dt>Estimated total</dt><dd>${Number(quoteData.quote.total).toFixed(2)}</dd></div>
      </dl>{quoteData.feePlan && <details className="journey-legacy"><summary>Automatically determined filing requirements</summary><ul>{quoteData.feePlan.tasks.map((task:any)=><li key={task.id}>{task.label}{task.deadline?.days!==undefined ? " — within "+task.deadline.days+" days of "+task.deadline.anchor.replaceAll("-"," ") : ""}</li>)}</ul></details>}<details className="journey-legacy"><summary>Official government fee sources</summary>{quoteData.quote.lineItems.map((item: any) => <p key={item.id}><a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.label}</a></p>)}</details></section>}
      <section className="summary" aria-live="polite">
        <h2>Your selection</h2>
        <dl>
          <div><dt>Formation location</dt><dd>{STATES.find(([code]) => code === stateCode)?.[1]}</dd></div>
          <div><dt>Entity type</dt><dd>{entityType}</dd></div>
          <div><dt>Package</dt><dd>{packageName}</dd></div>
          {!quoteData?.quote?.ready && <div><dt>Package service price</dt><dd>${packageInfo.price}.00</dd></div>}

        </dl>
        {!selectedRecord && <p className="pricing-warning">A fee quote is currently unavailable for this selection. Checkout is unavailable until fees are verified.</p>}
        {selectedRecord && (selectedRecord.status !== "verified"
          ? <p className="pricing-warning">{checkoutReadyForSelection ? "The selected Arizona LLC database route is available for a simulated checkout only. Live checkout remains blocked." : "Form Flow determines the applicable requirements from your business details. Any outstanding rates will be resolved by Form Flow; you do not need to enter fee amounts. Checkout remains unavailable until the complete price and filing requirements are verified."}</p>
          : <p className="pricing-ready">This fee record is verified. Quote details will be shown after any required inputs are collected.</p>)}
        {quoteReadyForSelection && quoteData?.questionnaireReady !== true && <p className="pricing-warning" role="status">The filing requirements for this selection are under review. Checkout is unavailable until they are verified.</p>}
      </section>

      </>}
      {step === 3 && simulation === "success" && <section className="summary journey-checkout journey-confirmation" aria-live="polite">
        <span className="journey-success-mark" aria-hidden="true">✓</span><p className="eyebrow">ORDER CONFIRMATION · TEST MODE</p>
        <h2>Congratulations! Your business journey starts here.</h2>
        <p>Payment simulation successful. Your receipt would be emailed to <strong>{receiptEmail}</strong> in the live experience.</p>
        <dl><div><dt>Receipt email</dt><dd>{receiptEmail}</dd></div><div><dt>Formation</dt><dd>{entityType} · {stateCode}</dd></div><div><dt>Package</dt><dd>{packageName}</dd></div><div className="total"><dt>Test total</dt><dd>${receiptTotal?.toFixed(2)}</dd></div></dl>
        <p className="pricing-status">Test reference: {testReference}. No real payment or email has been sent.</p>
        <BusinessBuilding compact input={{accountReady:false,checkoutStatus:"SIMULATED"}}/>
        <h3>Make it official.</h3><p>Create your account using the email above. Your formation selections and checkout details will be linked automatically after sign-in.</p>
        <a className="ff-primary-link journey-signup" href={authenticated ? "/checkout/complete" : "/signup?returnTo=%2Fcheckout%2Fcomplete"}>{authenticated ? "Link to my account & continue" : "Create your account & continue"}</a>
        {!authenticated&&<p>Already have an account? <a href="/login?returnTo=%2Fcheckout%2Fcomplete">Sign in</a></p>}
      </section>}
      {step === 3 && simulation !== "success" && (checkoutReadyForSelection ? <CustomCheckout stateName={STATES.find(([code])=>code===stateCode)?.[1]??stateCode} stateCode={stateCode} entityType={entityType} packageName={packageName} quote={quoteData!.quote} email={checkoutEmail} onEmail={setCheckoutEmail} busy={simulationBusy} error={simulationError} declined={simulation==="declined"} onPay={simulatePayment}/> : <section className="summary journey-checkout" aria-live="polite"><h2>{quoteLoading?"Preparing your checkout…":"Review your formation quote"}</h2><p>{quoteLoading?"Confirming the state filing fees.":"A verified quote and filing questionnaire are required. Return to Review to check the filing details."}</p></section>)}
      {step === 3 && simulation !== "success" && <details className="journey-legacy"><summary>Existing internal portal testing (not a purchase)</summary>
      <section className="summary" aria-live="polite">
        <h2>Save your formation selection</h2>
        {authenticated === null
          ? <p className="pricing-status">Checking your Form Flow account…</p>
          : authenticated
            ? savedIntake
              ? <><p className="pricing-ready">Your draft selection has been saved to your account.</p><p className="pricing-status">Record reference: {savedIntake.recordId}</p><p><a className="ff-primary-link" href="/dashboard">Continue to your formation application</a></p></>
              : <><p>Save your selected state, business type, and package to your signed-in account before continuing.</p><button onClick={saveSelection} disabled={savingIntake}>{savingIntake ? "Saving to your account…" : "Save selection to my account"}</button></>
            : <><p>Returning customers can sign in to save this selection. New customers can set up an account after successful checkout.</p><a className="ff-primary-link" id="formation-sign-in" onClick={rememberQuote} href={"/login?returnTo=" + encodeURIComponent("/?" + new URLSearchParams({state: stateCode, entityType, package: packageName,resumeQuote:"1"}).toString())}>Sign in</a></>}
        {intakeSaveError && <p className="pricing-warning" role="alert">{intakeSaveError}</p>}
      </section>

      </details>}
      {simulation !== "success" && <nav className="journey-controls" aria-label="Step navigation">{step > 0 && <button type="button" className="journey-secondary" disabled={simulationBusy} onClick={() => {setSimulation(null);setSimulationError("");setTestReference("");setStep(v => v - 1);window.scrollTo({top:0,behavior:"auto"});}}>Back</button>}{step < 3 && <button type="button" disabled={step === 2 && !checkoutReadyForSelection} onClick={() => {setSimulation(null);setStep(v => v + 1);window.scrollTo({top:0,behavior:"auto"});}}>{["Continue to packages", "Continue to review", "Continue to checkout"][step]}</button>}</nav>}
          </div>
        </div>
        <aside className="obsidian-context" aria-label="Order information">
          <section className="obsidian-window" aria-live="polite"><h2>Your Order</h2><dl><div><dt>Formation Package</dt><dd>${Number(packageInfo.price).toFixed(2)}</dd></div><div><dt>State Filing Fee</dt><dd>{quoteReadyForSelection ? "$"+Number(quoteData!.quote.remainingGovernmentFee).toFixed(2) : "Pending"}</dd></div><div className="total"><dt>Total</dt><dd>{quoteReadyForSelection ? "$"+Number(quoteData!.quote.total).toFixed(2) : "Pending"}</dd></div></dl></section>
          <section className="obsidian-window"><h2>What's Included</h2><ul><li>Business formation service</li><li>State filing fee allowance</li><li>Essential startup resources</li></ul></section>
          <section className="obsidian-window obsidian-help"><button type="button" onClick={() => document.querySelector<HTMLButtonElement>(".ff-ai-launch")?.click()}><span aria-hidden="true">◉</span><span>Need Assistance?<strong>Ask Cody</strong></span><span aria-hidden="true">›</span></button></section>
        </aside>
      </div>
      <div className="notice" role="note"><strong>Development preview.</strong> The simulator saves a private test order record. No real orders, payments or paid entitlements are created.</div>
    </main>
  );
}
