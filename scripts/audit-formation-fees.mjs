import fs from "node:fs";
import path from "node:path";

const file = path.resolve(process.cwd(), "data/formation-fees.json");
const matrix = JSON.parse(fs.readFileSync(file, "utf8"));
const expectedEntities = ["LLC", "Corporation", "Nonprofit"];
const expectedStateCodes = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "PR",
]);
const errors = [];
const seen = new Set();
const states = new Map();
const counts = { verified: 0, incomplete: 0, needs_review: 0 };
let componentsChecked = 0;

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isOfficialSource(value) {
  if (typeof value !== "string" || !value.startsWith("https://")) return false;
  const host = value.slice(8).split(/[/:?#]/, 1)[0].toLowerCase();
  // Tennessee SOS publishes official forms on its government-managed document host;
  // Hardeman County publishes recorder fees on its official county website.
  const approvedNonGov = new Set(["sos-prod.tnsosgovfiles.com", "www.hardemancounty.org"]);
  return /\.(gov|us)$/.test(host) || approvedNonGov.has(host);
}

if (!Array.isArray(matrix.records)) errors.push("records must be an array");
if (matrix.records?.length !== 153) errors.push(`Expected 153 records; found ${matrix.records?.length ?? 0}`);

for (const record of matrix.records ?? []) {
  const key = `${record.stateCode}:${record.entityType}`;
  if (seen.has(key)) errors.push(`Duplicate record ${key}`);
  seen.add(key);

  if (!expectedStateCodes.has(record.stateCode)) errors.push(`Unknown or non-state code on ${key}`);
  if (!expectedEntities.includes(record.entityType)) errors.push(`Invalid entity type on ${key}`);
  if (!["verified", "incomplete", "needs_review"].includes(record.status)) errors.push(`Invalid status on ${key}`);
  counts[record.status] = (counts[record.status] ?? 0) + 1;
  if (!validDate(record.lastReviewedOn)) errors.push(`Invalid lastReviewedOn on ${key}`);

  const state = states.get(record.stateCode) ?? { name: record.state, entities: new Set() };
  state.entities.add(record.entityType);
  states.set(record.stateCode, state);

  if (!Array.isArray(record.components) || record.components.length === 0) {
    errors.push(`No components on ${key}`);
    continue;
  }

  const componentIds = new Set();
  for (const component of record.components) {
    componentsChecked++;
    if (!component.id || !component.label) errors.push(`Missing component identity on ${key}`);
    if (componentIds.has(component.id)) errors.push(`Duplicate component ${component.id} on ${key}`);
    componentIds.add(component.id);
    if (component.required !== true) errors.push(`Non-mandatory component ${component.id} on ${key}`);
    if (!["formation", "initial-formation-period"].includes(component.timing)) errors.push(`Invalid timing for ${component.id} on ${key}`);
    if (!isOfficialSource(component.sourceUrl)) errors.push(`Unapproved official source for ${component.id} on ${key}: ${component.sourceUrl}`);
    if (!validDate(component.verifiedOn)) errors.push(`Invalid verification date for ${component.id} on ${key}`);
    if (component.officialSourceConfirmed !== true) errors.push(`Source not confirmed for ${component.id} on ${key}`);

    if ("amount" in component && (!Number.isFinite(component.amount) || component.amount < 0)) {
      errors.push(`Invalid amount for ${component.id} on ${key}`);
    }
    if ("resolution" in component && (component.resolution !== "manual_quote" || !component.explanation)) {
      errors.push(`Invalid manual-quote configuration for ${component.id} on ${key}`);
    }
  }

  if (record.status === "verified" && record.components.some(component => "resolution" in component && component.resolution === "manual_quote")) {
    errors.push(`Verified record contains an unresolved manual-quote component: ${key}`);
  }

  if (record.status === "incomplete") {
    if (!Array.isArray(record.blockers) || record.blockers.length === 0) errors.push(`Incomplete record lacks blockers: ${key}`);
    if (!Array.isArray(record.requiredInputs) || record.requiredInputs.length === 0) errors.push(`Incomplete record lacks required inputs: ${key}`);
  }
}

if (states.size !== 51) errors.push(`Expected 51 jurisdictions; found ${states.size}`);
for (const code of expectedStateCodes) if (!states.has(code)) errors.push(`Missing state ${code}`);
for (const [stateCode, state] of states) {
  for (const entity of expectedEntities) {
    if (!state.entities.has(entity)) errors.push(`Missing ${entity} record for ${stateCode}`);
  }
}

const actualCoverage = {
  states: states.size,
  entityTypes: expectedEntities.length,
  records: matrix.records?.length ?? 0,
  verifiedRecords: counts.verified,
  verifiedStates: [...states.entries()].filter(([code]) =>
    (matrix.records ?? []).some(r => r.stateCode === code && r.status === "verified")
  ).length,
};
for (const [key, value] of Object.entries(actualCoverage)) {
  if (matrix.coverage?.[key] !== value) errors.push(`coverage.${key} is ${matrix.coverage?.[key]}, expected ${value}`);
}

console.log(JSON.stringify({
  file,
  records: matrix.records?.length ?? 0,
  states: states.size,
  componentsChecked,
  statuses: counts,
  coverage: actualCoverage,
  errors,
}, null, 2));

if (errors.length) process.exitCode = 1;
