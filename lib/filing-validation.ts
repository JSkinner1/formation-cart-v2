import { isFieldVisible, type FilingField } from "./filing-schema";
import { normalizeCountry, normalizeRegion, US_REGIONS } from "./address-entry";

const ADDRESS_PARTS = ["street", "line2", "city", "state", "postalCode", "country"] as const;
const PO_BOX = /\bP\.?\s*O\.?\s*Box\b|\bPost Office Box\b/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function boundedText(value: unknown, limit: number): string | undefined {
  return typeof value === "string" && value.length <= limit ? value.trim() : undefined;
}

function readAddress(field: FilingField, raw: unknown, complete: boolean) {
  if (!isRecord(raw) || Object.keys(raw).some(key => !ADDRESS_PARTS.some(part => part === key))) {
    return { error: "Enter a valid address." };
  }
  const value: Partial<Record<typeof ADDRESS_PARTS[number], string>> = {};
  for (const part of ADDRESS_PARTS) {
    if (raw[part] === undefined) continue;
    const text = boundedText(raw[part], 200);
    if (text === undefined) return { error: "Use at most 200 characters per address line." };
    value[part] = text;
  }
  if(value.country)value.country=normalizeCountry(value.country);
  if(value.country==="US"&&value.state)value.state=normalizeRegion(value.state);
  if (!complete) return { value };
  if(value.country==="US"&&(!US_REGIONS.some(([code])=>code===value.state)||!/^\d{5}(?:-\d{4})?$/.test(value.postalCode??"")))return {error:"Select a valid US state/territory and ZIP code."};
  if (!value.street || !value.city || !value.country || ((field.addressState || /^(US|USA|United States)$/i.test(value.country)) && (!value.state || !value.postalCode))) {
    return { error: "Enter the complete address." };
  }
  if (field.addressState && (!/^(US|USA|United States)$/i.test(value.country) || value.state?.toUpperCase() !== field.addressState)) {
    return { error: `Enter an address in ${field.addressState}, United States.` };
  }
  if (field.streetOnly && PO_BOX.test(`${value.street} ${value.line2 ?? ""}`)) {
    return { error: "Use a physical street address." };
  }
  return { value };
}

function readPeople(field: FilingField, raw: unknown, complete: boolean) {
  if (!Array.isArray(raw) || raw.length > 100) return { error: "Enter a list of up to 100 people." };
  if (complete && raw.length < (field.min ?? (field.required ? 1 : 0))) {
    return { error: `Enter at least ${field.min ?? 1} people.` };
  }
  if (complete && field.max !== undefined && raw.length > field.max) {
    return { error: `Enter at most ${field.max} people.` };
  }
  const value = [];
  for (const [index, person] of raw.entries()) {
    const label = `Person ${index + 1}`;
    if (!isRecord(person) || Object.keys(person).some(key => !["name", "title", "address"].includes(key))) {
      return { error: `${label} must be a valid entry.` };
    }
    const name = boundedText(person.name ?? "", 200);
    const title = boundedText(person.title ?? "", 200);
    if (name === undefined || title === undefined || (complete && (!name || (field.personTitle && !title)))) {
      return { error: `${label} needs a valid name${field.personTitle ? " and title" : ""}.` };
    }
    const address = person.address !== undefined || (complete && field.personAddress)
      ? readAddress(field, person.address, complete)
      : undefined;
    if (address?.error) return { error: `${label}. ${address.error}` };
    value.push({ name, ...(title && { title }), ...(address?.value && { address: address.value }) });
  }
  return { value };
}

function readField(field: FilingField, raw: unknown, complete: boolean): { value?: unknown; error?: string } {
  switch (field.type) {
    case "address":
      return readAddress(field, raw, complete);
    case "people":
      return readPeople(field, raw, complete);
    case "boolean":
    case "authorization":
      if (typeof raw !== "boolean") return { error: "Select an answer." };
      if (complete && field.type === "authorization" && !raw) return { error: "Confirm the authorization to proceed." };
      return { value: raw };
    case "number":
      if (typeof raw !== "number" || !Number.isFinite(raw)) return { error: "Enter a valid number." };
      if (complete && field.integer && !Number.isSafeInteger(raw)) return { error: "Enter a whole number." };
      if (complete && field.min !== undefined && raw < field.min) return { error: `Enter a number of at least ${field.min}.` };
      if (complete && field.max !== undefined && raw > field.max) return { error: `Enter a number no greater than ${field.max}.` };
      return { value: raw };
    default: {
      const value = boundedText(raw, 5000);
      if (value === undefined) return { error: "Enter text of at most 5,000 characters." };
      if (field.type === "choice" && !field.options?.includes(value)) return { error: "Choose an available option." };
      if (!complete || !value) return { value };
      if (field.type === "email" && (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
        return { error: "Enter a valid email address." };
      }
      if (field.type === "date") {
        const date = new Date(value);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
          return { error: "Enter a valid date." };
        }
      }
      if (field.pattern && !new RegExp(field.pattern, "i").test(value)) return { error: field.help ?? "Use the required format." };
      return { value };
    }
  }
}

export function validateFields(fields: FilingField[], input: unknown, complete: boolean) {
  const answers: Record<string, unknown> = Object.create(null);
  const errors: Record<string, string> = Object.create(null);
  if (!isRecord(input)) return { answers, errors: { questionnaire: "Enter a valid questionnaire." } };
  const source = input;
  const fieldIds = new Set(fields.map(field => field.id));
  if (Object.keys(source).some(key => !fieldIds.has(key))) {
    errors.questionnaire = "The questionnaire contains an unrecognized field. Reload the application and try again.";
  }
  const visited = new Set<string>();
  function collect(field: FilingField) {
    if (visited.has(field.id)) return;
    visited.add(field.id);
    if (field.requiredWhen) {
      const parent = fields.find(candidate => candidate.id === field.requiredWhen?.field);
      if (parent) collect(parent);
    }
    if (!isFieldVisible(field, answers)) return;
    const raw = Object.hasOwn(source, field.id) ? source[field.id] : undefined;
    const blank = raw == null || (typeof raw === "string" && !raw.trim());
    if (blank) {
      if (complete && field.required) errors[field.id] = "This field is required.";
      return;
    }
    const parsed = readField(field, raw, complete);
    if (parsed.error) errors[field.id] = parsed.error;
    else answers[field.id] = parsed.value;
  }
  fields.forEach(collect);
  if (complete) {
    for (const field of fields) {
      if (field.sameAs && Object.hasOwn(answers, field.id) && Object.hasOwn(answers, field.sameAs) &&
          answers[field.id] !== answers[field.sameAs]) {
        errors[field.id] = field.help ?? "Enter the matching value.";
      }
    }
  }
  return { answers, errors };
}
