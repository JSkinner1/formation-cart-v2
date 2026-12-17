"use client";

import { useEffect, useState, useRef, type FormEvent } from "react";
import useVisibleRefresh from "@/app/use-visible-refresh";
import { isFieldVisible, type FilingField } from "@/lib/filing-schema";
import { PACKAGE_NAMES, STATES } from "@/lib/pricing";
import CustomerWorkspace from "@/app/customer-workspace";
import FormationExample from "@/app/formation-example";
import RecoverTestOrder from "@/app/recover-test-order";
import {FormationPortfolio} from "@/app/formation-portfolio";
import BusinessBuilding from "@/app/business-building";
import AddressInputs from "@/app/address-inputs";
import FollowUpPanel from "@/app/follow-up-panel";
import {reusablePeople,copyPerson} from "@/lib/person-reuse";
import type { FilingAddress, AddressSource } from "@/lib/address-entry";

const businessFields = [
  ["businessName", "Proposed business name"],
  ["customerName", "Contact name"],
  ["customerEmail", "Email address"],
  ["customerPhone", "Phone number"],
] as const;

const legacyLabels: Record<string, string> = {
  management: "Management",
  owners: "Owners or founders",
  address: "Principal business address",
  agent: "Registered agent",
  governance: "Governance",
  businessPurpose: "Business purpose",
  ownershipStructure: "Ownership or management structure",
  registeredAgentPreference: "Registered agent preference",
  einStatus: "EIN status",
};

const steps = [
  ["BUSINESS_DETAILS", "Business details"],
  ["FILING_DETAILS", "Filing questionnaire"],
  ["REVIEW", "Review"],
] as const;

type Step = typeof steps[number][0];
type Person = { name: string; title?: string; address?: FilingAddress };
type FilingAnswer = string | number | boolean | FilingAddress | Person[];
type FilingAnswers = Record<string, FilingAnswer>;
type BusinessKey = typeof businessFields[number][0];
type Application = Record<BusinessKey, string> & {
  businessPurpose?: string;
  ownershipStructure?: string;
  registeredAgentPreference?: string;
  registeredAgentInterest?:boolean;
  einStatus?: string;
  id: string;
  state: string;
  entity: string;
  package: string;
  status: string;
  progress: number;
  confirmation: string | null;
  accountDesignation?:string;
  checkout?: {status:"SIMULATED"|"NOT_COLLECTED";reference:string|null;totalCents:number|null;realPayment:false};
  formationStatus?: string | null;
  reviewStatus?: string | null;
  filingConfirmation?: string | null;
  pricingSnapshot?: {packagePrice:number;governmentFee:number;includedCoverage:number;remainingGovernmentFee:number;total:number} | null;
  entityDetails?: Record<string, string>;
  filingAnswers?: FilingAnswers;
  applicationStep?: Step | "SUBMITTED";
  revision: string;
};
type Questionnaire = {
  ready: boolean;
  filingDocument: string | null;
  fields: FilingField[];
  additionalRequirements: string[];
  officialSources: string[];
};

const addressParts = [
  ["street", "Street address"],
  ["line2", "Address line 2 (optional)"],
  ["city", "City"],
  ["state", "State or territory"],
  ["postalCode", "ZIP or postal code"],
  ["country", "Country"],
] as const;

function QuestionInput({ field, value, onChange, sources, lookupEnabled, personOptions=[] }: {
  personOptions?:ReturnType<typeof reusablePeople>;
  sources: AddressSource[];
  lookupEnabled: boolean;
  field: FilingField;
  value?: FilingAnswer;
  onChange: (value: FilingAnswer) => void;
}) {
  switch (field.type) {
    case "choice":
      return <select aria-label={field.label} value={typeof value === "string" ? value : ""} onChange={event => onChange(event.target.value)}>
        <option value="">Choose an option</option>
        {field.options?.map(option => <option key={option}>{option}</option>)}
      </select>;
    case "authorization":
      return <label className="dashboard-confirm"><input aria-label={field.label} type="checkbox" checked={value === true} onChange={event => onChange(event.target.checked)} /> I confirm</label>;
    case "boolean":
      return <select aria-label={field.label} value={typeof value === "boolean" ? String(value) : ""} onChange={event => onChange(event.target.value === "" ? "" : event.target.value === "true")}>
        <option value="">Choose an option</option>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>;
    case "address":
      return <AddressInputs sources={sources} lookupEnabled={lookupEnabled} value={value && typeof value === "object" && !Array.isArray(value) ? value : undefined} onChange={onChange} addressState={field.addressState} streetOnly={field.streetOnly} />;
    case "people": {
      const people = Array.isArray(value) ? value : [];
      return <>
        {people.map((person, index) => {
          const update = (change: Partial<Person>) => onChange(people.map((entry, i) => i === index ? { ...person, ...change } : entry));
          return <fieldset key={index} className="person">
            <legend>Person {index + 1}</legend>
            <div className="form-grid">
              <label>Full legal name<input maxLength={200} value={person.name || ""} onChange={event => update({ name: event.target.value })} /></label>
              {field.personTitle && <label>Title<input maxLength={100} value={person.title || ""} onChange={event => update({ title: event.target.value })} /></label>}
            </div>
            {field.personAddress && <AddressInputs sources={sources} lookupEnabled={lookupEnabled} value={person.address} onChange={address => update({ address })} addressState={field.addressState} streetOnly={field.streetOnly} />}
            <button type="button" className="secondary-action" onClick={() => onChange(people.filter((_, i) => i !== index))}>Remove person {index + 1}</button>
          </fieldset>;
        })}
        {personOptions.length>0&&<label>Reuse a person already entered<select aria-label={"Reuse person for "+field.label} value="" disabled={people.length>=(field.max??100)} onChange={e=>{const p=personOptions.find(p=>p.id===e.target.value);if(p)onChange([...people,copyPerson(p.person,!!field.personAddress)]);}}><option value="">Choose existing person</option>{personOptions.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>}
        <button type="button" className="secondary-action" disabled={people.length >= (field.max ?? 100)} onClick={() => onChange([...people, { name: "" }])}>Add person</button>
      </>;
    }
    case "number":
      return <input aria-label={field.label} type="number" min={field.min} max={field.max} step={field.integer ? 1 : "any"} value={typeof value === "number" ? value : ""} onChange={event => onChange(event.target.value === "" ? "" : event.target.valueAsNumber)} />;
    case "date":
    case "email":
      return <input aria-label={field.label} type={field.type} value={typeof value === "string" ? value : ""} onChange={event => onChange(event.target.value)} />;
    default:
      return <textarea aria-label={field.label} rows={2} maxLength={5000} value={typeof value === "string" ? value : ""} onChange={event => onChange(event.target.value)} />;
  }
}

function displayAnswer(value: FilingAnswer | undefined): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number" || typeof value === "string") return String(value) || "Not provided";
  if (Array.isArray(value)) return value.map(person => [person.name, person.title, person.address && displayAnswer(person.address)].filter(Boolean).join(", ")).join(" · ") || "Not provided";
  return value ? addressParts.map(([part]) => value[part]).filter(Boolean).join(", ") || "Not provided" : "Not provided";
}

function getActiveFields(fields: FilingField[], answers: FilingAnswers): FilingField[] {
  const byId = new Map(fields.map(field => [field.id, field]));
  return fields.filter(field => {
    const visited = new Set<string>();
    let current: FilingField | undefined = field;
    while (current) {
      if (visited.has(current.id) || !isFieldVisible(current, answers)) return false;
      visited.add(current.id);
      if (!current.requiredWhen) return true;
      current = byId.get(current.requiredWhen.field);
    }
    return false;
  });
}

export default function Dashboard() {
  const [portfolioReadyFor,setPortfolioReadyFor]=useState<string|null>(null);
  const refreshSequence=useRef(0);
  const [previewDocs,setPreviewDocs]=useState<{id:string;title:string;category:string;uploadedAt?:string}[]>([]);
  const [activity,setActivity]=useState<{id:string;title:string;message:string;date:string|null;destination:string}[]>([]);
  const [docsState,setDocsState]=useState<"loading"|"ready"|"unavailable">("loading");
  const [activityState,setActivityState]=useState<"loading"|"ready"|"unavailable">("loading");
  const [application, setApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<Step>("BUSINESS_DETAILS");
  const [lookupEnabled, setLookupEnabled] = useState(false);
  useEffect(() => {
    if (step !== "FILING_DETAILS") return;
    const controller = new AbortController();
    setLookupEnabled(false);
    fetch("/api/address-lookup", {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({action: "availability"}), signal: controller.signal
    }).then(async response => {
      const enabled = response.ok && (await response.json()).enabled === true;
      if (!controller.signal.aborted) setLookupEnabled(enabled);
    }).catch(() => { /* Manual entry and local reuse remain available. */ });
    return () => controller.abort();
  }, [step]);
  const [confirmed, setConfirmed] = useState(false);
  const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
  const [questionnaireError, setQuestionnaireError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/application", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (response.status === 401) {
          setSignedOut(true);
          window.location.replace("/login?returnTo=%2Fdashboard");
          return;
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load your application.");
        setApplication(data.application);
        const savedStep = steps.find(([key]) => key === data.application?.applicationStep);
        if (savedStep) setStep(savedStep[0]);
        else if (data.application?.applicationStep === "SUBMITTED") setStep("REVIEW");
      })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(()=>{
   if(!application?.id)return;
   const controller=new AbortController();
   setDocsState("loading");setActivityState("loading");
   async function load(){
    try{const r=await fetch("/api/documents",{cache:"no-store",signal:controller.signal});const d=await r.json();if(!r.ok||!Array.isArray(d.documents))throw Error();if(!controller.signal.aborted){setPreviewDocs(d.documents.slice(0,3));setDocsState("ready");}}catch{if(!controller.signal.aborted)setDocsState("unavailable");}
   }
   async function updates(){
    if(application?.accountDesignation==="TEST_CUSTOMER"){
     try{await fetch("/api/notifications",{method:"POST",cache:"no-store",signal:controller.signal});}catch{/* The account activity remains available even if email recovery is unavailable. */}
    }
    try{const r=await fetch("/api/notifications",{cache:"no-store",signal:controller.signal});const d=await r.json();if(!r.ok||!Array.isArray(d.notices))throw Error();if(!controller.signal.aborted){setActivity(d.notices.slice(0,3));setActivityState("ready");}}catch{if(!controller.signal.aborted)setActivityState("unavailable");}
   }
   void load();void updates();return()=>controller.abort();
  },[application?.id,application?.status]);
  const state = application?.state;
  const entity = application?.entity;
  useEffect(() => {
    if (!state || !entity) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ state, entity });
    fetch(`/api/formation-requirements?${query}`, { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load the filing questionnaire.");
        setQuestionnaire(data);
      })
      .catch(failure => { if (!controller.signal.aborted) setQuestionnaireError(failure.message); });
    return () => controller.abort();
  }, [state, entity]);

  const answers = { ...application?.filingAnswers };
  if (application?.businessName && !answers.businessName) answers.businessName = application.businessName;
  const activeFields = getActiveFields(questionnaire?.fields || [], answers);
  const businessNameField = activeFields.find(field => field.id === "businessName");
  const filingFields = activeFields.filter(field => field.id !== "businessName");
  const sources: AddressSource[] = [];
  for (const field of filingFields) {
    const answer = answers[field.id];
    if (field.type === "address" && answer && typeof answer === "object" && !Array.isArray(answer)) {
      sources.push({label: field.label, address: answer});
    } else if (field.type === "people" && field.personAddress && Array.isArray(answer)) {
      answer.forEach((person, index) => sources.push({
        label: field.label + " — Person " + (index + 1), address: person.address
      }));
    }
  }
  const earlierDetails = {
    businessPurpose: application?.businessPurpose,
    ownershipStructure: application?.ownershipStructure,
    registeredAgentPreference: application?.registeredAgentPreference,
    einStatus: application?.einStatus,
    ...application?.entityDetails,
  };
  const readOnly = application?.status !== "DRAFT";
  const locked = saving || readOnly;
  const stateName = STATES.find(([code]) => code === state)?.[1] || state;
  const packageName = PACKAGE_NAMES.find(name => name.toLowerCase().replace(/[^a-z0-9]+/g, "-") === application?.package) || application?.package;

  function changeBusiness(key: BusinessKey, value: string) {
    setApplication(current => {
      if (!current) return current;
      const filingAnswers = key === "businessName" && current.filingAnswers
        ? { ...current.filingAnswers, businessName: value }
        : current.filingAnswers;
      return { ...current, [key]: value, filingAnswers };
    });
    setConfirmed(false);
  }

  function changeAnswer(key: string, value: FilingAnswer) {
    setApplication(current => current ? {
      ...current,
      ...(key === "businessName" && typeof value === "string" ? { businessName: value } : {}),
      filingAnswers: { ...current.filingAnswers, [key]: value },
    } : current);
    setConfirmed(false);
  }

  async function save(nextStep: Step, submit = false) {
    if (!application || locked) return;
    setSaving(true);
    setError("");
    setNotice("");
    setFieldErrors({});
    try {
      const response = await fetch("/api/application", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(businessFields.map(([key]) => [key, application[key]])),
          revision: application.revision,
          registeredAgentInterest:application.registeredAgentInterest===true,
          applicationStep: nextStep,
          ...(questionnaire?.ready ? {
            filingAnswers: Object.fromEntries(activeFields
              .filter(({ id }) => answers[id] !== undefined && answers[id] !== "")
              .map(({ id }) => [id, answers[id]])),
          } : {}),
          submit,
          reviewConfirmed: submit && confirmed,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        const errors = data.fieldErrors || {};
        setFieldErrors(errors);
        if (businessFields.some(([key]) => errors[key])) setStep("BUSINESS_DETAILS");
        else if (filingFields.some(field => errors[field.id])) setStep("FILING_DETAILS");
        throw new Error(data.error || "Unable to save your application.");
      }
      setApplication(data.application);
      setStep(nextStep);
      setNotice(submit ? "Your application has been submitted for review." : "Your application has been saved.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to save your application.");
    } finally {
      setSaving(false);
    }
  }

  function saveDraft(event: FormEvent) {
    event.preventDefault();
    void save(step);
  }

  async function refreshSubmitted(signal?:AbortSignal){
    const id=application?.id;
    if(!id||application?.status!=="SUBMITTED")return;
    const sequence=++refreshSequence.current;
    try{
      const r=await fetch("/api/application",{cache:"no-store",signal});
      if(signal?.aborted||sequence!==refreshSequence.current)return;
      if(r.status===401||r.status===403){setApplication(null);setPortfolioReadyFor(null);setPreviewDocs([]);setActivity([]);setSignedOut(true);window.location.replace("/login?returnTo=%2Fdashboard");return;}
      const data=await r.json();
      if(!r.ok||signal?.aborted||sequence!==refreshSequence.current)return;
      if(data.application?.id!==id){setApplication(null);setPortfolioReadyFor(null);setPreviewDocs([]);setActivity([]);return;}
      setApplication(current=>current?.id===id&&current.status==="SUBMITTED"&&data.application.revision!==current.revision?data.application:current);
    }catch{/* Do not overwrite any draft or hide a saved application during a transient read failure. */}
  }
  useVisibleRefresh(application?.status==="SUBMITTED",refreshSubmitted,30000,false);
  const simulated=application?.checkout?.status==="SIMULATED";
  const nextAction=application?.status==="DRAFT"?"Complete your formation application":application?.reviewStatus==="NEEDS_INFORMATION"?"Additional information requested":application?.formationStatus==="ACCEPTED"?"Review your official formation documents":application?.formationStatus==="FILED"?"Await government confirmation":application?.formationStatus==="REJECTED"?"Review filing updates":application?.reviewStatus==="APPROVED"?"Our team is preparing your formation":"Await application review";
  return <CustomerWorkspace section="dashboard"><main className="dashboard ff-portal-page">
    <div className="ff-portal-heading"><p className="ff-workspace-label">YOUR BUSINESS</p><h1>{application?.businessName||"My business dashboard"}</h1>{application?<p>{entity} · {stateName} · {packageName}</p>:<p>Manage your business formation and records.</p>}</div>
    {loading&&<p role="status">Loading your account…</p>}
    {signedOut&&<a href="/login?returnTo=%2Fdashboard">Sign in or create an account</a>}
    {!loading&&!signedOut&&!application&&!error&&<section className="ff-portal-empty"><h2>No application in this account</h2><p>Check the signed-in email above if you have already created an application.</p><a className="ff-portal-button" href="/">Choose your formation package</a> <a href="/api/auth/logout?returnTo=%2Flogin">Switch account</a><RecoverTestOrder/></section>}
    {application&&<>
     {simulated&&<p className="notice" role="status"><strong>{application.accountDesignation==="TEST_CUSTOMER"?"TEST CUSTOMER · SIMULATION":"Simulation — link verification pending"}:</strong> Your test checkout is recorded. No real payment was collected. Review account updates for notification status.</p>}
     <div className="phase7-customer-layout"><aside className="phase7-progress-rail"><BusinessBuilding signature compact input={{accountReady:true,checkoutStatus:application.checkout?.status??"NOT_COLLECTED",applicationStatus:application.status,reviewStatus:application.reviewStatus,formationStatus:application.formationStatus,portfolioReady:application.formationStatus==="ACCEPTED"?portfolioReadyFor===application.id:undefined}}/></aside><div className="phase7-customer-main">
     {application.formationStatus==="ACCEPTED"&&<FormationPortfolio key={application.id+"-portfolio"} compact onReady={ready=>setPortfolioReadyFor(ready?application.id:null)}/>}{application.status==="SUBMITTED"&&<FollowUpPanel key={application.id} refreshRevision={application.revision} onUpdated={()=>void refreshSubmitted()}/>}
     <div className="ff-overview-grid">
      <section id="compliance" className="ff-overview-section"><h2>Next Requirement</h2><div className="ff-overview-item"><h3>{nextAction}</h3><p>{application.status==="DRAFT"?"Continue where you left off.":application.formationStatus==="ACCEPTED"?"Official compliance dates are not yet recorded in this portal.":application.formationStatus==="REJECTED"||application.reviewStatus==="NEEDS_INFORMATION"?"Check account updates for the current status.":"Your application has been received. We will review your information and update your account."}</p></div><a className="ff-portal-button" href={application.status==="DRAFT"?"#application":application.reviewStatus==="NEEDS_INFORMATION"?"#action-required":application.formationStatus==="ACCEPTED"?"/documents":"/notifications"}>{application.status==="DRAFT"?"Continue Application":application.reviewStatus==="NEEDS_INFORMATION"?"View Request":application.formationStatus==="ACCEPTED"?"View Documents":"View Updates"}</a></section>
      <section className="ff-overview-section"><h2>Important Documents</h2>{docsState==="loading"?<p role="status">Loading documents…</p>:docsState==="unavailable"?<p>Documents temporarily unavailable.</p>:!previewDocs.length?<p>No documents delivered yet.</p>:previewDocs.map(doc=><div className="ff-overview-document" key={doc.id}><div><h3>{doc.title}</h3><p>{doc.category}{doc.uploadedAt&&Number.isFinite(Date.parse(doc.uploadedAt))?" · "+new Date(doc.uploadedAt).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):""}</p></div><a className="ff-portal-button outline" href={"/api/documents?id="+encodeURIComponent(doc.id)}>Download</a></div>)}<a className="ff-portal-text-link" href="/documents">View all documents</a></section>
      <section id="services" className="ff-overview-section"><h2>Your Services</h2><div className="ff-overview-item"><h3>{packageName} business formation</h3><p>{application.status==="DRAFT"?"Package selected":"Application submitted"} · {simulated?"Test checkout completed":"Payment not collected"}</p></div>{application.pricingSnapshot&&<div className="ff-overview-document"><div><h3>Saved formation quote</h3><p>Estimated total</p></div><strong>${application.pricingSnapshot.total.toFixed(2)}</strong></div>}<a className="ff-portal-button outline" href="/resources">View Resource Library</a>{simulated&&<div className="ff-overview-item"><h3>Checkout reference</h3><p style={{overflowWrap:"anywhere"}}>{application.checkout?.reference}</p><small>No charge or paid entitlement.</small></div>}</section>
      <section className="ff-overview-section"><h2>Recent Activity</h2>{activityState==="loading"?<p role="status">Loading updates…</p>:activityState==="unavailable"?<p>Account updates temporarily unavailable.</p>:!activity.length?<p>No account updates yet.</p>:activity.map(event=><div className="ff-overview-item" key={event.id}><h3>{event.title}</h3><p>{event.message}</p>{event.date&&<small>{new Date(event.date).toLocaleDateString("en-US")}</small>}</div>)}<a className="ff-portal-text-link" href="/notifications">View all account updates</a></section>
     </div>
     <section className="ff-application-section" id="application"><h2>My Business</h2><p className="ff-subtle">Application information and filing details</p><dl className="ff-application-meta"><div><dt>Application status</dt><dd>{application.status==="SUBMITTED"?"Submitted":application.status}</dd></div>{application.confirmation&&<div><dt>Submission reference</dt><dd>{application.confirmation}</dd></div>}{application.filingConfirmation&&<div><dt>Filing reference</dt><dd>{application.filingConfirmation}</dd></div>}</dl>
     <details className="ff-application-details" open={application.status==="DRAFT"||undefined}><summary>{readOnly?"View submitted application":"Complete your business application"}</summary>
      {!readOnly&&<FormationExample/>}
      <form onSubmit={saveDraft} noValidate>
        <nav className="dashboard-steps" aria-label="Application steps">
          {steps.map(([key, label]) => <button type="button" key={key} aria-current={step === key ? "step" : undefined} className="secondary-action"
            disabled={saving} onClick={() => setStep(key)}>{label}</button>)}
        </nav>
        {step === "BUSINESS_DETAILS" && <>
          <h2>Business and contact information</h2>
          <fieldset className="form-grid dashboard-fields" disabled={locked}>
            {businessFields.map(([key, label]) => {
              const field = key === "businessName" ? businessNameField : undefined;
              return <div key={key}>
                <label>{field?.label || label} <span className="required-indicator">(required)</span>
                  <input type={key === "customerEmail" ? "email" : key === "customerPhone" ? "tel" : "text"} maxLength={250}
                    value={application[key]} onChange={event => changeBusiness(key, event.target.value)} />
                </label>
                {field?.help && <small>{field.help}</small>}
                {field && <small><a href={field.sourceUrl} target="_blank" rel="noreferrer">{field.sourceSection}</a></small>}
                {fieldErrors[key] && <small>{fieldErrors[key]}</small>}
              </div>;
            })}
          </fieldset>
        </>}
        {step === "BUSINESS_DETAILS"&&<fieldset disabled={locked} className="summary"><legend>Registered agent service interest</legend><label><input type="checkbox" checked={application.registeredAgentInterest===true} onChange={e=>setApplication(current=>current?{...current,registeredAgentInterest:e.target.checked}:current)}/> I am interested in Form Flow’s planned first-year registered-agent benefit.</label><p>Eligibility, actual legal agent, physical address, consent and terms must be verified. This does not appoint Form Flow. Complete all official agent fields with an eligible agent.</p><a href="/registered-agent" target="_blank" rel="noreferrer">Check availability</a></fieldset>}
        {step === "FILING_DETAILS" && <>
          <h2>{stateName} {entity} filing questionnaire</h2>
          {questionnaireError && <p role="alert">{questionnaireError}</p>}
          {!questionnaire && !questionnaireError && <p role="status">Loading the filing questionnaire…</p>}
          {questionnaire && !questionnaire.ready && <p className="notice">The filing questionnaire for this selection is under review. You can save your draft now and return when it is available.</p>}
          {questionnaire?.ready && <>
            {questionnaire.filingDocument && <p>{questionnaire.filingDocument}</p>}
            <fieldset className="dashboard-fields" disabled={locked}>
              {filingFields.map(field => <fieldset key={field.id} className="dashboard-question">
                <legend>{field.label} {field.required && <span className="required-indicator">(required)</span>}</legend>
                <QuestionInput personOptions={reusablePeople(answers,field.id,activeFields.filter(f=>f.type==="people").map(f=>f.id))} sources={sources} lookupEnabled={lookupEnabled} field={field} value={answers[field.id]} onChange={value => changeAnswer(field.id, value)} />
                {field.help && <small>{field.help}</small>}
                {fieldErrors[field.id] && <small role="alert">{fieldErrors[field.id]}</small>}
                <small><a href={field.sourceUrl} target="_blank" rel="noreferrer">{field.sourceSection}</a></small>
              </fieldset>)}
            </fieldset>
            {questionnaire.additionalRequirements.length > 0 && <ul>{questionnaire.additionalRequirements.map(requirement => <li key={requirement}>{requirement}</li>)}</ul>}
          </>}
          {Object.values(earlierDetails).some(Boolean) && <details className="summary">
            <summary>Details from your earlier draft</summary>
            <dl>{Object.entries(earlierDetails).filter(([, value]) => value).map(([key, value]) =>
              <div key={key}><dt>{legacyLabels[key] || key}</dt><dd>{value}</dd></div>
            )}</dl>
          </details>}
        </>}
        {step === "REVIEW" && <>
          <h2>Review your application</h2>
          <dl className="dashboard-review">
            {businessFields.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{application[key] || "Not provided"}</dd></div>)}
            {filingFields.map(field => <div key={field.id}><dt>{field.label}</dt><dd>{displayAnswer(answers[field.id])}</dd></div>)}
          </dl>
          {!readOnly && questionnaire?.ready && <>
            <label className="dashboard-confirm"><input type="checkbox" checked={confirmed} disabled={saving}
              onChange={event => setConfirmed(event.target.checked)} /> I confirm that my information is accurate and ready for review.</label>
            <button type="button" disabled={saving || !confirmed} onClick={() => void save("REVIEW", true)}>Submit for review</button>
          </>}
          {!readOnly && questionnaire && !questionnaire.ready && <p className="notice">You can submit for review once the filing questionnaire is available.</p>}
        </>}
        {!readOnly && <p className="pricing-status">Keep Social Security numbers, tax identification numbers and payment details out of your application.</p>}
        {!readOnly && <div className="dashboard-actions">
          <button type="submit" className="secondary-action" disabled={saving}>{saving ? "Saving…" : "Save and continue later"}</button>
          {step === "BUSINESS_DETAILS" && <button type="button" disabled={saving} onClick={() => void save("FILING_DETAILS")}>Save and continue</button>}
          {step === "FILING_DETAILS" && questionnaire?.ready && <button type="button" disabled={saving} onClick={() => void save("REVIEW")}>Save and review</button>}
        </div>}
      </form></details></section></div></div>
    </>}
    {error && <div className="notice" role="alert">
      <p>{error}</p>
      {Object.keys(fieldErrors).length > 0 && <ul>{Object.entries(fieldErrors).map(([id, message]) =>
        <li key={id}>{activeFields.find(field => field.id === id)?.label || businessFields.find(([key]) => key === id)?.[1] || id}. {message}</li>
      )}</ul>}
    </div>}
    {notice && <p role="status">{notice}</p>}
  </main></CustomerWorkspace>;
}
