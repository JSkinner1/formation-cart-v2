import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateFeeRecord, validateQuoteInputs, quoteFormation, PACKAGE_FEE_ALLOWANCES } from "../lib/fee-matrix.ts";

const register = JSON.parse(await readFile(new URL("../data/formation-fees.json", import.meta.url), "utf8"));
const verified = register.records.filter(record => record.status === "verified");

function fixture(record) {
  const inputs = {
    members: 1,
    authorizedShares: 1,
    authorizedCapital: 1,
    documentPages: 1,
    politicalAssociation: false,
    wvBusinessRegistrationFeeApplies: false,
    md501TaxExempt: false,
    laSupplementalInitialReportRequired: false,
    tnCountyDataProcessingFeeApplies: false,
    manualQuotes: {},
    details: {},
  };

  for (const field of record.requiredInputs ?? []) {
    if (field.requiredWhen) {
      const [conditionId, expected] = field.requiredWhen.split("=");
      inputs.details[conditionId] = expected === "true" ? true : expected === "false" ? false : expected;
    }
    let value;
    if (["county", "parish", "enum"].includes(field.type)) value = field.options?.[0] ?? "test-option";
    else if (field.type === "currency") value = field.id === "nonprofit-sos-fee-confirmation" ? 95 : 1;
    else if (field.type === "integer") value = field.minimum ?? 1;
    else if (field.type === "boolean") value = false;
    else if (field.type === "object") value = "{}";
    else value = "test";
    inputs.details[field.id] = value;
    if (field.type === "county" || field.type === "parish") inputs.county = value;
  }

  for (const component of record.components) {
    if ("amountByCounty" in component) inputs.county = Object.keys(component.amountByCounty)[0];
    if ("resolution" in component && component.resolution === "manual_quote") inputs.manualQuotes[component.id] = 0;
  }

  if (record.stateCode === "AZ" && record.entityType === "LLC") {
    inputs.county = "Maricopa";
    inputs.details["registered-office-county"] = "Maricopa";
    inputs.details["acc-approval-notice-route"] = "online-database";
  }
  if (record.stateCode === "IL" && record.entityType === "Corporation") {
    Object.assign(inputs.details, {
      "paid-in-capital": 1,
      "illinois-property-value": 1,
      "total-property-value": 1,
      "illinois-gross-business": 0,
      "total-gross-business": 0,
    });
  }
  return inputs;
}

assert.equal(verified.length, 140, "Expected 140 verified records before quote checks");
let checked = 0;
for (const record of verified) {
  const structuralErrors = validateFeeRecord(record);
  assert.deepEqual(structuralErrors, [], `${record.stateCode} ${record.entityType}: invalid fee record`);
  for (const [packageName, allowance] of Object.entries(PACKAGE_FEE_ALLOWANCES)) {
    const quote = quoteFormation(record, packageName, fixture(record));
    assert.equal(quote.ready, true, `${record.stateCode} ${record.entityType} ${packageName}: quote not ready: ${quote.ready ? "" : quote.reason + " / " + quote.missingInputs.join(", ")}`);
    assert.equal(quote.provisional, false, `${record.stateCode} ${record.entityType}: verified record marked provisional`);
    const lineTotal = Number(quote.lineItems.reduce((sum, item) => sum + item.amount, 0).toFixed(2));
    assert.equal(quote.governmentFee, lineTotal, `${record.stateCode} ${record.entityType}: line-item total mismatch`);
    assert.equal(quote.includedCoverage, Math.min(lineTotal, allowance), `${record.stateCode} ${record.entityType} ${packageName}: coverage mismatch`);
    assert.equal(quote.total, Number((quote.packagePrice + quote.remainingGovernmentFee).toFixed(2)), `${record.stateCode} ${record.entityType}: package total mismatch`);
    assert.ok(quote.lineItems.every(item => Number.isFinite(item.amount) && item.amount >= 0), `${record.stateCode} ${record.entityType}: invalid line item`);
    checked++;
  }
}
assert.ok(validateQuoteInputs({ members: 0 }).length > 0, "Zero members must be rejected");
assert.ok(validateQuoteInputs({ manualQuotes: { "bad id": 10 } }).length > 0, "Malformed manual quote IDs must be rejected");
assert.ok(validateQuoteInputs({ details: { "bad id": "value" } }).length > 0, "Malformed detail IDs must be rejected");

for (const record of register.records.filter(record => record.status === "incomplete")) {
  const quote = quoteFormation(record, "Starter", {});
  assert.equal(quote.ready, false, `${record.stateCode} ${record.entityType}: incomplete record must not quote without required inputs`);
}
console.log(`Verified quote arithmetic checks passed for ${checked} verified state/entity/package combinations, plus input validation and incomplete-record guards.`);
