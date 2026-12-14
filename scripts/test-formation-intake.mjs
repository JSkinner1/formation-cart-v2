import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
    formationRequirements: records, getResearchQueue, isFilingQuestionnaireReady, validateFilingAnswers, supplementalFilingTasks, supplementalClearanceValid, SUPPLEMENTAL_REVIEW_VERSION,
  } = require(join(output, "lib/formation-requirements.js"));
  const { validateFields } = require(join(output, "lib/filing-validation.js"));
  assert.equal(records.length, 153);
  for(const entity of ["LLC","Corporation","Nonprofit"]){
    for(const state of ["AK","CT"])assert.equal(isFilingQuestionnaireReady(state,entity),true,`${state}/${entity} reviewed official form`);
    assert.equal(isFilingQuestionnaireReady("IN",entity),true,"Indiana intake available for supplemental staff review");
    const ak=records.find(r=>r.jurisdiction==="AK"&&r.entity===entity);
    for(const id of ["naics","agentAddress","agentMailingAddress"])assert.ok(ak.fields.some(f=>f.id===id));
  }
  const akNp=records.find(r=>r.jurisdiction==="AK"&&r.entity==="Nonprofit");
  for(const id of ["directors","incorporators"])assert.equal(akNp.fields.find(f=>f.id===id).min,3);
  const ctNp=records.find(r=>r.jurisdiction==="CT"&&r.entity==="Nonprofit");
  assert.equal(ctNp.fields.some(f=>f.id==="agentMail"),false);
  assert.ok(ctNp.fields.some(f=>f.id==="officers"&&f.sourceUrl.includes("Organization-and-1st-Report")));
  // Uploaded official Maine and Indiana form regression checks. Pending records
  // are tested directly without weakening the submission readiness gate.
  const formRecord = (state, entity) => records.find(r => r.jurisdiction === state && r.entity === entity);
  const assertFields = (record, ids) => {
    for (const id of ids) assert.ok(record.fields.some(f => f.id === id), record.jurisdiction + "/" + record.entity + " missing " + id);
  };
  for (const entity of ["LLC", "Corporation", "Nonprofit"]) {
    const record = formRecord("IN", entity);
    assert.match(record.filingDocument, /01-26/);
    assertFields(record, ["fullyRemote", "principalAddress", "agentConsent", "signers", "signerCertification", "filingContactEmail", "returnAddress"]);
    const remote = validateFields(record.fields, { fullyRemote: true, principalAddress: { street: "Do not publish" }, agentType: "Commercial" }, true);
    assert.ok(!Object.hasOwn(remote.answers, "principalAddress") && !remote.errors.principalAddress);
    assert.ok(!remote.errors.agentAddress);
    const onSite = validateFields(record.fields, { fullyRemote: false, agentType: "Noncommercial" }, true);
    assert.ok(onSite.errors.principalAddress && onSite.errors.agentAddress && onSite.errors.agentConsent);
    if (entity !== "LLC") {
      assertFields(record, ["incorporators", "usesCmra", "cmraDetails"]);
      assert.ok(validateFields(record.fields, { usesCmra: true }, true).errors.cmraDetails);
    }
  }
  const inCorp = formRecord("IN", "Corporation");
  assertFields(inCorp, ["corporationType", "licensedShareholder", "shareholderProfession", "shareholderLicense", "authorizedShares", "shareProvisions"]);
  const inProfessional = validateFields(inCorp.fields, { corporationType: "Professional", multipleClasses: true }, true);
  assert.ok(inProfessional.errors.licensedShareholder && inProfessional.errors.shareholderLicense && inProfessional.errors.shareProvisions);
  assert.ok(validateFields(formRecord("IN", "Nonprofit").fields, {}, true).errors.dissolutionProvisions);
  assert.ok(validateFields(formRecord("IN", "LLC").fields, { duration: "Fixed dissolution date" }, true).errors.dissolutionDate);
  for (const entity of ["LLC", "Corporation", "Nonprofit"]) {
    assert.ok(isFilingQuestionnaireReady("ME", entity), "Maine paper form verified");
    assertFields(formRecord("ME", entity), ["agentConsent", "commercialAgentNumber", "holdForPickup", "returnAddress"]);
  }
  const meLLC = formRecord("ME", "LLC");
  assertFields(meLLC, ["lowProfit", "lowProfitPurpose", "lowProfitCertification", "professionalServices", "effectiveDate", "organizers"]);
  const meDelayed = validateFields(meLLC.fields, { delayedEffect: true, lowProfit: true, professionalLLC: true }, true);
  assert.ok(meDelayed.errors.effectiveDate && meDelayed.errors.lowProfitPurpose && meDelayed.errors.lowProfitCertification && meDelayed.errors.professionalServices);
  const meCorp = formRecord("ME", "Corporation"), meNp = formRecord("ME", "Nonprofit");
  assertFields(meCorp, ["commercialAgentNumber", "agentConsent", "professionalServices", "benefitVote", "stockTerms", "hasDirectors", "preemptiveRights", "signers"]);
  const meShares = validateFields(meCorp.fields, { multipleClasses: true, agentType: "Commercial", hasDirectors: false }, true);
  assert.ok(meShares.errors.stockTerms && meShares.errors.commercialAgentNumber);
  assert.ok(!meShares.errors.authorizedShares && !meShares.errors.agentAddress && !meShares.errors.limitDirectors);
  assertFields(meNp, ["initialBoardSize", "minBoardSize", "maxBoardSize", "hasMembers", "membershipProvisions", "incorporators", "corporateSigners", "corporateAuthorization"]);
  const meMembership = validateFields(meNp.fields, { minBoardSize: 2, maxBoardSize: 2, hasMembers: true, hasCorporateIncorporator: true }, true);
  assert.ok(meMembership.errors.minBoardSize && meMembership.errors.maxBoardSize && meMembership.errors.membershipProvisions && meMembership.errors.corporateAuthorization);
  assert.ok(meMembership.errors.incorporators && meMembership.errors.corporateSigners);
  for (const state of ["AR", "MA", "MI"]) for (const entity of ["LLC", "Corporation", "Nonprofit"]) {
    assert.ok(isFilingQuestionnaireReady(state, entity), state + "/" + entity + " paper intake verified");
  }
  assert.ok(isFilingQuestionnaireReady("WA", "Nonprofit"));
  const arCorp = formRecord("AR", "Corporation");
  assertFields(arCorp, ["authorizedShares", "classes", "taxOfficers", "taxContactName", "franchiseTaxAcknowledgment", "taxFormSigner"]);
  assert.ok(validateFields(arCorp.fields, { franchiseTaxAcknowledgment: false }, true).errors.franchiseTaxAcknowledgment);
  const arNp = formRecord("AR", "Nonprofit");
  const arCustom = validateFields(arNp.fields, { useExemptForm: true, exempt_powersMode: "Other language", exempt_purposeMode: "IRS suggested language", exempt_dissolutionMode: "Other language" }, true);
  assert.ok(arCustom.errors.exempt_powersCustom && arCustom.errors.exempt_dissolutionCustom);
  assert.ok(!arCustom.errors.dissolution && !arCustom.errors.exempt_purposeCustom);
  const arRegular = validateFields(arNp.fields, { useExemptForm: false }, true);
  assert.ok(arRegular.errors.dissolution && !arRegular.errors.exempt_powersMode);
  for (const state of ["FL", "NE"]) for (const entity of ["LLC", "Corporation", "Nonprofit"]) {
    assert.ok(isFilingQuestionnaireReady(state, entity), state + "/" + entity + " reviewed intake");
    assertFields(formRecord(state, entity), ["agentConsent", "agentAddress", "businessName"]);
  }
  const flLLC = formRecord("FL", "LLC");
  assert.ok(!flLLC.fields.some(f => f.id === "members"));
  assert.ok(validateFields(flLLC.fields, {professionalEntity:true}, true).errors.professionalPurpose);
  const flNp = formRecord("FL", "Nonprofit");
  assert.ok(validateFields(flNp.fields, {directors:[{name:"Example"}],directorSelection:"Bylaws"}, true).errors.directors);
  assert.ok(validateFields(flNp.fields, {directorSelection:"Bylaws"}, true).errors.directorMethod);
  const neLLC = formRecord("NE", "LLC");
  const neRequired = validateFields(neLLC.fields, {isProfessional:true,hasMember:false,publicationAcknowledgment:false}, true);
  assert.ok(neRequired.errors.professionalService && neRequired.errors.hasMember && neRequired.errors.publicationAcknowledgment);
  assert.ok(validateFields(formRecord("NE", "Nonprofit").fields, {}, true).errors.dissolution);
  for (const state of ["PA", "NJ", "WV"]) for (const entity of ["LLC", "Corporation", "Nonprofit"]) {
    assert.ok(isFilingQuestionnaireReady(state, entity), state + "/" + entity + " reviewed intake");
  }
  for (const entity of ["LLC", "Corporation", "Nonprofit"]) {
    assertFields(formRecord("PA",entity), ["registeredOfficeCounty","returnMethod","taxContactName","hasFederalTaxId","fiscalYearEnd"]);
    assertFields(formRecord("NJ",entity), ["principalAddress","agentConsent","returnAddress","signers"]);
    assertFields(formRecord("WV",entity), ["principalCounty","businessEmail","multipleBusinesses","signerName"]);
  }
  const paStock = formRecord("PA", "Corporation");
  assert.ok(validateFields(paStock.fields,{capitalStock:true},true).errors.authorizedShares);
  assert.ok(!validateFields(paStock.fields,{capitalStock:false},true).errors.authorizedShares);
  assert.ok(validateFields(paStock.fields,{corporationType:"Cooperative"},true).errors.cooperativeCommonBond);
  const njNp = formRecord("NJ","Nonprofit");
  assert.ok(!validateFields(njNp.fields,{hasMembers:false},true).errors.memberRights);
  assert.ok(validateFields(njNp.fields,{hasMembers:true,memberRights:"In certificate"},true).errors.memberRightsText);
  const wvLLC = formRecord("WV","LLC");
  assert.ok(validateFields(wvLLC.fields,{delayedEffect:true,memberLiability:true},true).errors.memberLiabilityConsent);
  assert.ok(validateFields(wvLLC.fields,{management:"Manager-managed"},true).errors.managers);
  assert.ok(validateFields(formRecord("WV","Nonprofit").fields,{intends501c3:true},true).errors.irsAttachment);
  for (const [state, entities] of [["LA", ["LLC"]], ["OK", ["Corporation"]], ["UT", ["LLC","Corporation","Nonprofit"]], ["ND", ["LLC","Corporation"]]]) {
    for (const entity of entities) {
      assert.ok(isFilingQuestionnaireReady(state, entity), state + "/" + entity + " staff-reviewed intake");
      assertFields(formRecord(state, entity), ["businessName", "agentConsent"]);
    }
  }
  const laLLC = formRecord("LA","LLC");
  assertFields(laLLC, ["registeredOfficeParish","registeredAgents","governingPersons","organizers"]);
  assert.ok(validateFields(laLLC.fields,{initialPersonsKnown:true},true).errors.governingPersons);
  const okCorp = formRecord("OK","Corporation");
  assertFields(okCorp, ["authorizedShares","shareClasses","incorporators","electronicReturn","returnEmail"]);
  assert.ok(validateFields(okCorp.fields,{electronicReturn:true},true).errors.returnEmail);
  assert.ok(!validateFields(okCorp.fields,{electronicReturn:false},true).errors.returnEmail);
  const utLLC = formRecord("UT","LLC");
  const utManager = validateFields(utLLC.fields,{management:"Manager-managed",hasMember:false},true);
  assert.ok(utManager.errors.managers && utManager.errors.hasMember);
  const utNp = formRecord("UT","Nonprofit");
  assert.ok(validateFields(utNp.fields,{issuesShares:true,multipleClasses:true,boardSize:2},true).errors.shareClasses);
  assert.ok(validateFields(utNp.fields,{boardSize:2},true).errors.boardSize);
  assert.ok(!validateFields(utNp.fields,{issuesShares:false,multipleClasses:true},true).errors.shareClasses);
  // December 13 final research batch: statutory intake and conditional supplemental safeguards.
  for (const jurisdiction of ["NH","VT","MT","NV","NM","MS"]) {
    for (const entity of ["LLC","Corporation","Nonprofit"]) {
      assert.ok(isFilingQuestionnaireReady(jurisdiction,entity), `${jurisdiction}/${entity}: reviewed intake`);
    }
  }
  assert.equal(formRecord("NH","Nonprofit").fields.find(f=>f.id==="associates").min,5);
  assert.ok(validateFields(formRecord("NH","Corporation").fields,{benefitElection:true},true).errors.benefitVote);
  assertFields(formRecord("VT","LLC"),["agentConsent","agentEmail"]);
  const mtFields=formRecord("MT","LLC").fields;
  assert.ok(validateFields(mtFields,{professionalLLC:true,seriesLLC:true},true).errors.professionalServices);
  assert.ok(validateFields(mtFields,{professionalLLC:true,seriesLLC:true},true).errors.seriesTerms);
  assert.ok(!validateFields(mtFields,{professionalLLC:false,seriesLLC:false},true).errors.seriesTerms);
  assertFields(formRecord("NV","LLC"),["initialListManagers","initialListSigner","initialListCertification"]);
  assert.ok(validateFields(formRecord("NV","Corporation").fields,{licenseExemption:true},true).errors.licenseExemptionBasis);
  assertFields(formRecord("NM","Nonprofit"),["agentConsent","acceptanceSigner","directorConsent"]);
  const msFields=formRecord("MS","LLC").fields;
  assert.ok(validateFields(msFields,{agentType:"Noncommercial registered agent",fixedDissolution:true},true).errors.agentEmail);
  assert.ok(validateFields(msFields,{fixedDissolution:true},true).errors.dissolutionDate);
  assert.ok(validateFields(formRecord("MS","Nonprofit").fields,{perpetual:false},true).errors.duration);
  for (const entity of ["Corporation","Nonprofit"]) {
    assertFields(formRecord("AZ",entity),["disclosureAcknowledged"]);
    assert.equal(isFilingQuestionnaireReady("AZ",entity),true);
    assert.ok(validateFields(formRecord("AZ",entity).fields,{},true).errors.disclosureAcknowledged);
    assertFields(formRecord("SC",entity),["separateCL1Acknowledged"]);
    assert.equal(isFilingQuestionnaireReady("SC",entity),true);
  }
  assert.ok(validateFields(formRecord("SC","Nonprofit").fields,{politicalAssociation:true},true).errors.separateCL1Acknowledged);
  assert.ok(!validateFields(formRecord("SC","Nonprofit").fields,{politicalAssociation:false},true).errors.separateCL1Acknowledged);
  for (const entity of ["LLC","Corporation","Nonprofit"]) {
    assert.ok(validateFields(formRecord("IN",entity).fields,{fullyRemote:true},true).errors.remoteDisclosureAcknowledged);
    assert.ok(!validateFields(formRecord("IN",entity).fields,{fullyRemote:false},true).errors.remoteDisclosureAcknowledged);
  }
  assert.ok(validateFields(formRecord("IN","Corporation").fields,{usesCmra:true},true).errors.cmraDisclosureAcknowledged);
  const verified = [];
  const pending = [];
  const supplemental = [];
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
      if (field.sameAs) assert.ok(field.sameAs !== field.id && byId.has(field.sameAs), `${key}/${field.id}: invalid comparison field`);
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
    } else if (record.intakeMode === "supplemental-staff-review") {
      assert.equal(ready,true,`${key}: supplemental intake ready`);
      assert.ok(!validateFilingAnswers(record.jurisdiction,record.entity,{}, {complete:true}).errors.questionnaire);
      assert.ok(supplementalFilingTasks(record.jurisdiction,record.entity,{}).length);
      supplemental.push(key);
    } else {
      assert.equal(ready, false, `${key}: unverified intake must remain gated`);
      assert.ok(validateFilingAnswers(record.jurisdiction, record.entity, {}, { complete: true }).errors.questionnaire);
      pending.push(key);
    }
  }
  assert.equal(supplemental.length,7);
  const remote=supplementalFilingTasks("IN","Corporation",{fullyRemote:true,usesCmra:true});
  assert.deepEqual(remote.map(t=>t.id),["in-private-review","in-remote-disclosure","in-cmra-disclosure"]);
  assert.equal(supplementalFilingTasks("IN","Corporation",{fullyRemote:false,usesCmra:false}).length,1);
  assert.equal(supplementalFilingTasks("SC","Nonprofit",{politicalAssociation:false}).length,1);
  assert.equal(supplementalFilingTasks("SC","Nonprofit",{}).length,2);
  assert.equal(supplementalClearanceValid(remote,null),false);
  const clearance={version:SUPPLEMENTAL_REVIEW_VERSION,staffId:"test-staff",at:"2026-12-13T00:00:00Z",reference:"CASE-123",taskIds:remote.map(t=>t.id)};
  assert.equal(supplementalClearanceValid(remote,clearance),true);
  assert.equal(supplementalClearanceValid(remote,{...clearance,taskIds:["in-private-review"]}),false);
  assert.equal(supplementalClearanceValid(remote,{...clearance,version:"old"}),false);
  assert.equal(isFilingQuestionnaireReady("XX","LLC"),false);
  for(const entity of ["LLC","Corporation","Nonprofit"]){
    const nc=records.find(r=>r.jurisdiction==="NC"&&r.entity===entity);
    assert.ok(isFilingQuestionnaireReady("NC",entity));
    for(const id of ["principalPhone","officials","notificationEmail","effectiveDate","effectiveTime"])assert.ok(nc.fields.some(f=>f.id===id),"NC "+entity+" missing "+id);
  }
  const ncShares=records.find(r=>r.jurisdiction==="NC"&&r.entity==="Corporation").fields.find(f=>f.id==="shareTerms");
  assert.equal(ncShares.required,true);assert.deepEqual(ncShares.requiredWhen,{field:"shareStructure",equals:"Multiple classes or series"});
  for (const entity of ["LLC","Corporation","Nonprofit"]) {
    const ia=records.find(r=>r.jurisdiction==="IA"&&r.entity===entity);
    assert.equal(ia.status,"verified");
    for (const id of ["effectiveDate","effectiveTime","duration","expirationDate","agriculturalLand","principalAddress","portalSigner"]) assert.ok(ia.fields.some(f=>f.id===id),"IA/"+entity+" missing "+id);
    if(entity!=="LLC")assert.ok(ia.fields.some(f=>f.id==="officers"&&f.personTitle&&f.personAddress));
    if(entity==="Corporation")assert.ok(ia.fields.some(f=>f.id==="stockDetails"&&f.required));
  }
  for (const entity of ["Corporation","Nonprofit"]) {
    const ny=records.find(r=>r.jurisdiction==="NY"&&r.entity===entity);
    assert.equal(ny.status,"verified");assert.ok(ny.fields.some(f=>f.id==="processEmail"));assert.ok(ny.fields.some(f=>f.id==="filingContactEmail"));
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

  const mapped = records.filter(record => record.fields.length).length;
  assert.equal(mapped,153,"Every jurisdiction/entity must have a mapped candidate");
  const feeRegister = JSON.parse(readFileSync(join(root, "data/formation-fees.json"), "utf8"));
  const pendingFees = feeRegister.records.filter(record => record.status !== "verified");
  const missingFees = records.filter(record => !record.feeResearch);
  const manifest = [
    "# Form Flow progress",
    "",
    `Filing questionnaires: ${records.length} combinations, ${mapped} mapped, ${verified.length} source-verified, ${supplemental.length} available with supplemental staff review, ${pending.length} gated, ${records.length - mapped} unmapped. ${verified.length+supplemental.length}/${records.length} available for intake.`,
    "",
    "All available paths accept intake for staff review; supplemental paths require separate staff attestation before approval or filing. Source verification and final fee approval remain distinct.",
    "",
    "| Jurisdiction | LLC | Corporation | Nonprofit |",
    "| --- | --- | --- | --- |",
    ...[...new Set(records.map(record => record.jurisdiction))].map(jurisdiction => {
      const statuses = records.filter(record => record.jurisdiction === jurisdiction).map(record =>
        record.status === "verified" ? "Verified" : record.intakeMode==="supplemental-staff-review" ? "Staff review" : record.fields.length ? "Gated" : "Unmapped",
      );
      return `| ${jurisdiction} | ${statuses.join(" | ")} |`;
    }),
    "",
    `Fee register: ${feeRegister.records.length}/153 modeled; ${feeRegister.records.length - pendingFees.length} fully verified records, ${pendingFees.filter(r=>r.status==="incomplete"&&r.automation&&r.stateCode!=="PR").length} researched conditional-pricing rules, and ${pendingFees.filter(r=>r.stateCode==="PR").length} Puerto Rico routes with additional registry-charge applicability pending official confirmation.`,
    "Conditional pricing requires confirmed customer facts, external charges and staff-approved evidence before final payment. Unknown amounts are not zero; provisional checkout safeguards remain in force.",
    `Pending final-quote routes: ${pendingFees.map(record => record.stateCode+"/"+record.entityType).join(", ")}.`,
    missingFees.length ? `Fee configurations outside the current register: ${missingFees.map(record => `${record.jurisdiction}/${record.entity}`).join(", ")}.` : "",
    "",
    "Backend: member-owned draft, revision checks, source-aware submission validation, linked identifiers, unique receipt and staff filing record implemented. Local tests used mocked Wix identity and storage. An isolated Wix test row confirmed conditional updates, stale-write rejection and cleanup. Authenticated end-to-end preview testing still needs an isolated Wix member and matching preview credentials.",
    "",
    "## Final website completion checklist",
    "",
    "- [x] Open all 153 formation questionnaires for staff-reviewed intake.\n- [ ] Resolve remaining supplemental filing requirements, actual signed documents and secure separate handling before filing.",
    "- [x] Implement preview-only conditional quote request, staff review, evidence expiry and customer acceptance for all 11 variable routes.",
    "- [x] Provision private Wix conditional quote storage, verify synthetic CRUD and stale revision rejection, and bind accepted quotes to test checkout and account handoff in code.",
    "- [ ] Deploy and browser-test the protected preview customer/staff flow; complete live payment binding and reconciliation before any payment. Confirm remaining Puerto Rico registry charges and nonprofit waiver evidence.",
    "- [ ] Build Form Flow AI Business Assistant before final end-to-end testing: public website chat and authenticated customer dashboard assistance, grounded in the existing formation requirements, fee matrix, packages and business resources. Support questionnaire guidance and read-only, member-scoped order tracking; apply package entitlements, privacy controls, rate limits, spending limits and staff escalation. Confirm AI provider credentials, Wix integration and exact access tiers before release. Never invent fees or expose another customer's data.",
    "- [ ] Complete customer and administrator end-to-end preview testing, including test checkout, post-payment account creation, intake, dashboard, status tracker, documents, email notifications and AI assistant.",
    "- [ ] Review production readiness and retain test-only payment safeguards until live payment activation is explicitly approved.",
    "",
    "Regenerate with `npm run test:intake -- --write-manifest`. Run `npm run test:intake -- --require-all` to check that all intake routes are available.",
    "",
  ].join("\n");
  if (process.argv.includes("--write-manifest")) writeFileSync(join(root, "FORMATION-PROGRESS.md"), manifest);

  const al = validateFilingAnswers("AL", "LLC", {
    businessName: "Example LLC", reservationName: "Different LLC", hasMember: false,
    delayedEffect: true, effectiveDate: "2026-12-30", effectiveTime: "12:00 PM",
  }, complete);
  assert.ok(al.errors.reservationName && al.errors.hasMember && al.errors.effectiveTime);
  assert.equal(isFilingQuestionnaireReady("AL", "LLC"), true);

  console.log(`Intake checks passed. ${verified.length}/153 source-verified, ${supplemental.length} supplemental staff-review routes, ${pending.length} gated.`);
  if (process.argv.includes("--require-all")) assert.deepEqual(pending, [], "The filing registry is incomplete");
} finally {
  rmSync(output, { recursive: true, force: true });
}
