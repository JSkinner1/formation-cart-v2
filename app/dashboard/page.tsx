"use client";

import { useEffect, useState, type FormEvent } from "react";
import { isFieldVisible, type FilingField } from "@/lib/filing-schema";
import { PACKAGE_NAMES, STATES } from "@/lib/pricing";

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
type FilingAddress = { street: string; line2: string; city: string; state: string; postalCode: string; country: string };
type Person = { name: string; title?: string; address?: FilingAddress };
type FilingAnswer = string | number | boolean | FilingAddress | Person[];
type FilingAnswers = Record<string, FilingAnswer>;
type BusinessKey = typeof businessFields[number][0];
type Application = Record<BusinessKey, string> & {
  businessPurpose?: string;
  ownershipStructure?: string;
  registeredAgentPreference?: string;
  einStatus?: string;
  id: string;
  state: string;
  entity: string;
  package: string;
  status: string;
  progress: number;
  confirmation: string | null;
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

const emptyAddress: FilingAddress = { street: "", line2: "", city: "", state: "", postalCode: "", country: "" };

const addressParts = [
  ["street", "Street address"],
  ["line2", "Address line 2 (optional)"],
  ["city", "City"],
  ["state", "State or territory"],
  ["postalCode", "ZIP or postal code"],
  ["country", "Country"],
] as const;

function AddressInputs({ value, onChange, addressState }: {
  value?: FilingAddress;
  onChange: (value: FilingAddress) => void;
  addressState?: string;
}) {
  const address = { ...emptyAddress, ...value };
  return <div className="form-grid">{addressParts.map(([key, label]) =>
    <label key={key}>{label}
      <input value={key === "state" && addressState ? addressState : key === "country" && addressState ? "US" : address[key] || ""} readOnly={Boolean(addressState && (key === "state" || key === "country"))}
        maxLength={200} onChange={event => onChange({ ...address, ...(addressState ? { state: addressState, country: "US" } : {}), [key]: event.target.value })} />
    </label>
  )}</div>;
}

function QuestionInput({ field, value, onChange }: {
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
      return <AddressInputs value={value && typeof value === "object" && !Array.isArray(value) ? value : undefined} onChange={onChange} addressState={field.addressState} />;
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
            {field.personAddress && <AddressInputs value={person.address} onChange={address => update({ address })} />}
            <button type="button" className="secondary-action" onClick={() => onChange(people.filter((_, i) => i !== index))}>Remove person {index + 1}</button>
          </fieldset>;
        })}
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
  const [application, setApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<Step>("BUSINESS_DETAILS");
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

  return <main className="dashboard">
    <h1>My business dashboard</h1>

    <p className="intro">Manage your formation application and continue where you left off.</p>
    {loading && <p>Loading your account…</p>}
    {signedOut && <a href="/login?returnTo=%2Fdashboard">Sign in or create an account</a>}
    {!loading && !signedOut && !application && !error && <section className="summary"><h2>No application in this account</h2><p>If you have already created a business, check the signed-in email above. Applications and documents are attached to the Wix account that created the application.</p><p><a href="/api/auth/logout?returnTo=%2Flogin">Switch to another account</a> · <a href="/">Choose your formation package</a></p></section>}
    {!loading && !signedOut && !error && <nav className="ff-account-grid" aria-label="Business account tools">
      <a href="/documents"><strong>My documents</strong><span>Official business files and confirmations</span></a>
      <a href="/notifications"><strong>Account updates</strong><span>Review and filing notifications</span></a>
      <a href="/resources"><strong>Resource library</strong><span>Business preparation and package resources</span></a>
      {application?.status==="SUBMITTED"&&<a href="/checkout"><strong>Order review</strong><span>Review your saved quote</span></a>}
    </nav>}
    {application && <>
      <section className="summary" aria-label="Application status">
        <h2>{application.businessName || "Your formation application"}</h2>
        <p>{stateName} · {entity} · {packageName}</p>{application.pricingSnapshot ? <p>Saved formation quote: <strong>${application.pricingSnapshot.total.toFixed(2)}</strong> · Payment not collected</p> : <p>Final pricing has not been saved. Payment not collected. {application.status==="SUBMITTED"&&<a href="/checkout">Review and save pricing</a>}</p>}
        <dl>
          <div><dt>Status</dt><dd>{readOnly ? application.status === "SUBMITTED" ? "Submitted" : application.status : "Draft"}</dd></div>
          <div><dt>Application reference</dt><dd>{application.id}</dd></div>
          {application.formationStatus && <div><dt>Formation status</dt><dd>{application.formationStatus.replaceAll("_"," ").toLowerCase()}</dd></div>}
          {application.reviewStatus && <div><dt>Review status</dt><dd>{application.reviewStatus.replaceAll("_"," ").toLowerCase()}</dd></div>}
          {application.filingConfirmation && <div><dt>Official filing reference</dt><dd>{application.filingConfirmation}</dd></div>}
          {application.status === "SUBMITTED" && <div><dt>Checkout</dt><dd><a href="/checkout">Review formation order</a></dd></div>}
          {application.confirmation && <div><dt>Submission reference</dt><dd>{application.confirmation}</dd></div>}
        </dl>
        <label className="dashboard-progress">Application progress <progress max={100} value={application.progress} /> {application.progress}%</label>
      </section>
      <section className="ff-journey" aria-label="Formation journey">
        <h2>Your next steps</h2>
        <ol><li><strong>Application</strong><span>{application.status==="SUBMITTED"?"Submitted for review":"Complete your business details and filing questionnaire"}</span></li>
        <li><strong>Order and payment</strong><span>{application.status==="SUBMITTED"?"Review pricing; payment not enabled":"Available for review after submission"}</span></li>
        <li><strong>Government filing</strong><span>{application.formationStatus==="ACCEPTED"?"Recorded as accepted":application.formationStatus==="FILED"?"Recorded as filed":application.formationStatus==="REJECTED"?"Requires attention":"Not filed"}</span></li>
        <li><strong>Business documents</strong><span><a href="/documents">View available documents</a></span></li></ol>
      </section>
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
                <QuestionInput field={field} value={answers[field.id]} onChange={value => changeAnswer(field.id, value)} />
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
      </form>
    </>}
    {error && <div className="notice" role="alert">
      <p>{error}</p>
      {Object.keys(fieldErrors).length > 0 && <ul>{Object.entries(fieldErrors).map(([id, message]) =>
        <li key={id}>{activeFields.find(field => field.id === id)?.label || businessFields.find(([key]) => key === id)?.[1] || id}. {message}</li>
      )}</ul>}
    </div>}
    {notice && <p role="status">{notice}</p>}
  </main>;
}
