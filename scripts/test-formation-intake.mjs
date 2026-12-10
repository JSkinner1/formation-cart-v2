import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("..", import.meta.url));
const output = mkdtempSync(join(tmpdir(), "formation-intake-test-"));
try {
  execFileSync(process.execPath, [
    require.resolve("typescript/bin/tsc"), "--target", "es2022", "--module", "node16",
    "--esModuleInterop", "--resolveJsonModule", "--skipLibCheck", "--strict",
    "--outDir", output, "lib/formation-requirements.ts",
  ], { cwd: root, stdio: "inherit" });

  const {
    formationRequirements: records, getResearchQueue, isFilingQuestionnaireReady, validateFilingAnswers,
  } = require(join(output, "lib/formation-requirements.js"));
  const { validateFields } = require(join(output, "lib/filing-validation.js"));
  assert.equal(records.length, 153);
  const verified = [];
  const pending = [];
  for (const record of records) {
    const key = `${record.jurisdiction}/${record.entity}`;
    const ready = isFilingQuestionnaireReady(record.jurisdiction, record.entity);
    const byId = new Map(record.fields.map(field => [field.id, field]));
    assert.equal(byId.size, record.fields.length, `${key}: duplicate field`);
    for (const field of record.fields) {
      assert.match(field.id, /^[a-z][a-zA-Z0-9_-]*$/, `${key}: invalid field ID`);
      assert.equal(typeof field.required, "boolean", `${key}/${field.id}: missing requirement flag`);
      assert.ok(field.label && field.sourceSection, `${key}/${field.id}: missing labels or source section`);
      assert.ok(record.officialSources.includes(field.sourceUrl), `${key}/${field.id}: undeclared source`);
      assert.equal(new URL(field.sourceUrl).protocol, "https:", `${key}/${field.id}: invalid source`);
      if (field.pattern) assert.doesNotThrow(() => new RegExp(field.pattern, "i"), `${key}/${field.id}: invalid pattern`);
      if (field.type === "choice") assert.ok(field.options?.length, `${key}/${field.id}: missing options`);
      const seen = new Set([field.id]);
      let condition = field.requiredWhen;
      while (condition) {
        const parent = byId.get(condition.field);
        assert.ok(parent && !seen.has(parent.id), `${key}/${field.id}: invalid conditional dependency`);
        assert.ok(
          parent.type === "choice" ? parent.options?.includes(condition.equals) :
            ["boolean", "authorization"].includes(parent.type) && typeof condition.equals === "boolean",
          `${key}/${field.id}: condition cannot match parent`,
        );
        seen.add(parent.id);
        condition = parent.requiredWhen;
      }
    }

    if (record.status === "verified") {
      assert.ok(ready, `${key}: incomplete verified config`);
      assert.match(record.reviewedAt, /^\d{4}-\d{2}-\d{2}$/, `${key}: invalid review date`);
      verified.push(key);
    } else {
      assert.equal(ready, false, `${key}: unverified intake must remain gated`);
      assert.ok(validateFilingAnswers(record.jurisdiction, record.entity, {}, { complete: true }).errors.questionnaire);
      pending.push(key);
    }
  }
  assert.equal(getResearchQueue().length, 153);
  assert.ok(getResearchQueue().find(record => record.jurisdiction === "AZ" && record.entity === "LLC").feeInputs.length);

  const base = {
    businessName: "Example LLC",
    principalAddress: { street: "10 Example Street", city: "Oakland", state: "CA", postalCode: "94612", country: "US" },
    management: "One manager",
    organizers: [{ name: "Example Organizer" }],
    agentType: "Registered corporation",
    corporateAgent: "Example Agent Corporation",
    agentAddress: { street: "P.O. Box 10", city: "Portland", state: "OR", postalCode: "97035", country: "US" },
  };
  const complete = { complete: true };
  const corporate = validateFilingAnswers("CA", "LLC", base, complete);
  assert.deepEqual(Object.keys(corporate.errors), []);
  assert.ok(!Object.hasOwn(corporate.answers, "agentAddress"), "Discard hidden branch values");
  const individual = validateFilingAnswers("CA", "LLC", { ...base, agentType: "Individual" }, complete);
  assert.ok(individual.errors.agentAddress && individual.errors.agentName);
  const validIndividual = validateFilingAnswers("CA", "LLC", {
    ...base, agentType: "Individual", agentName: "Example Agent", agentAddress: base.principalAddress,
  }, complete);
  assert.deepEqual(Object.keys(validIndividual.errors), []);
  assert.ok(!Object.hasOwn(validIndividual.answers, "corporateAgent"));
  assert.ok(validateFilingAnswers("CA", "LLC", { ...base, unauthorized: "no" }, complete).errors.questionnaire);
  assert.deepEqual(Object.keys(validateFilingAnswers("CA", "LLC", { principalAddress: { city: "Oakland" } }, { complete: false }).errors), []);

  const syntheticField = { id: "sample", required: true, sourceUrl: "https://example.gov", sourceSection: "Sample", label: "Sample" };
  assert.ok(validateFields([{ ...syntheticField, type: "date" }], { sample: "2026-02-29" }, true).errors.sample);
  assert.ok(validateFields([{ ...syntheticField, type: "number", integer: true }], { sample: 1.2 }, true).errors.sample);
  assert.ok(validateFields([{ ...syntheticField, type: "people", min: 3 }], { sample: [{ name: "Example" }] }, true).errors.sample);
  assert.ok(validateFields([{ ...syntheticField, type: "authorization" }], { sample: false }, true).errors.sample);

  console.log(`Intake checks passed. ${verified.length}/153 filing questionnaires verified, ${pending.length} gated.`);
  if (process.argv.includes("--require-all")) assert.deepEqual(pending, [], "The filing registry is incomplete");
} finally {
  rmSync(output, { recursive: true, force: true });
}
