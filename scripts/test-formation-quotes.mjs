import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateFeeRecord, validateQuoteInputs, quoteFormation, simulationQuoteEligible, PACKAGE_FEE_ALLOWANCES, customerFeeFacts, automaticFeePlan, delawareStatutoryEstimate, louisianaRecordingEstimate } from "../lib/fee-matrix.ts";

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
    else if (field.type === "currency") value = field.id === "nonprofit-sos-fee-confirmation" ? 95 : Math.max(1,field.minimum??0);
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

  if (record.stateCode === "AZ") {
    inputs.county = "Maricopa";
    inputs.details[record.entityType==="LLC"?"registered-office-county":"known-place-of-business-county"] = "Maricopa";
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
  if (typeof inputs.details["newspaper-publication-quote"] === "number") inputs.manualQuotes["public-notice-publication"] = inputs.details["newspaper-publication-quote"];
  if (typeof inputs.details["official-calculator-result"] === "number") inputs.manualQuotes["formation-filing"] = inputs.details["official-calculator-result"];
  if (typeof inputs.details["parish-recorder-fee-quote"] === "number") inputs.manualQuotes["parish-mortgage-recording"] = inputs.details["parish-recorder-fee-quote"];
  if (typeof inputs.details["weekly-newspaper-quote"] === "number" && typeof inputs.details["daily-newspaper-quote"] === "number") inputs.manualQuotes["county-newspaper-publication"] = inputs.details["weekly-newspaper-quote"] + inputs.details["daily-newspaper-quote"];
  if (typeof inputs.details["general-circulation-newspaper-quote"] === "number") inputs.manualQuotes["statutory-publication"] = inputs.details["general-circulation-newspaper-quote"] + (typeof inputs.details["legal-journal-quote"] === "number" ? inputs.details["legal-journal-quote"] : 0);
  if(record.stateCode==="AZ")inputs.manualQuotes["public-notice-publication"]=0;
  if(record.stateCode==="DE"&&record.entityType==="Corporation"){inputs.details["official-calculator-result"]=109;inputs.manualQuotes["formation-filing"]=109;}
  if(record.stateCode==="PA"&&inputs.details["single-newspaper-county-confirmation"]===true)inputs.manualQuotes["statutory-publication"]=inputs.details["general-circulation-newspaper-quote"];
  if(record.stateCode==="PR"){
    inputs.details["pr-registry-fee-outcome"]="additional-charge-confirmed";
    inputs.details["pr-registry-fee-quote"]=12;
    inputs.manualQuotes["legal-entity-registration"]=12;
    if(record.entityType==="Nonprofit"){inputs.details["pr-nonprofit-filing-route"]="standard-fee-confirmed";inputs.manualQuotes["formation-filing"]=5;}
  }
  return inputs;
}

assert.equal(register.records.length,153,"Expected 153 jurisdiction/entity fee records");
assert.equal(new Set(register.records.map(r=>r.stateCode+"/"+r.entityType)).size,153);
assert.equal(verified.length,register.coverage.verifiedRecords,"Verified count must match register coverage");
for(const record of register.records.filter(r=>r.status==="needs_review")){assert.equal(quoteFormation(record,"Starter",{}).ready,false,record.stateCode+"/"+record.entityType+" needs review must remain blocked");}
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

const incomplete = register.records.filter(record => record.status === "incomplete");
assert.equal(incomplete.length, 11, "Expected 11 provisional-quote records");
const louisianaCorp=register.records.find(r=>r.stateCode==="LA"&&r.entityType==="Corporation");
const louisianaQuote=quoteFormation(louisianaCorp,"Starter",{});
assert.equal(louisianaCorp.status,"verified");assert.equal(louisianaQuote.ready,true);assert.equal(louisianaQuote.governmentFee,95);assert.equal(louisianaQuote.provisional,false);
for (const record of incomplete) {
  const blocked = quoteFormation(record, "Starter", {});
  assert.equal(blocked.ready, false, `${record.stateCode} ${record.entityType}: incomplete record must not quote without required inputs`);
  const provisional = quoteFormation(record, "Starter", fixture(record));
  assert.equal(provisional.ready, true, `${record.stateCode} ${record.entityType}: complete manual-input fixture should produce a provisional estimate: ${provisional.ready ? "" : provisional.reason + " / " + provisional.missingInputs.join(", ")}`);
  assert.equal(provisional.provisional, true, `${record.stateCode} ${record.entityType}: incomplete record must remain provisional`);
}
const arizonaCorporation = incomplete.find(record => record.stateCode === "AZ" && record.entityType === "Corporation");
const arizonaNewspaper = fixture(arizonaCorporation);
arizonaNewspaper.county="Pinal";
arizonaNewspaper.details["known-place-of-business-county"]="Pinal";
arizonaNewspaper.details["acc-approval-notice-route"] = "newspaper";
arizonaNewspaper.details["newspaper-publication-quote"] = 250;
arizonaNewspaper.manualQuotes["public-notice-publication"] = 250;
const azQuote = quoteFormation(arizonaCorporation, "Starter", arizonaNewspaper);
assert.equal(azQuote.ready, true, "Arizona corporation newspaper route should quote provisionally when its publication amount is supplied");
assert.ok(azQuote.lineItems.some(item => item.id === "public-notice-publication" && item.amount === 250), "Arizona newspaper quote must flow into the publication line item");
const pennsylvania = incomplete.find(record => record.stateCode === "PA" && record.entityType === "Corporation");
const paCrop = fixture(pennsylvania);
paCrop.details["registered-office-method"] = "CROP";
paCrop.details["crop-county-of-venue"] = "Allegheny";
paCrop.details["initial-registered-office-county"] = "Allegheny";
paCrop.county = "Allegheny";
paCrop.details["single-newspaper-county-confirmation"] = false;
paCrop.details["legal-journal-quote"] = 75;
paCrop.manualQuotes["statutory-publication"] = 76;
const paQuote = quoteFormation(pennsylvania, "Starter", paCrop);
assert.equal(quoteFormation(pennsylvania,"Starter",{...paCrop,details:{...paCrop.details,"legal-journal-quote":0},manualQuotes:{"statutory-publication":1}}).ready,false,"Do not waive second publication because no legal journal exists");
assert.equal(quoteFormation(pennsylvania,"Starter",{...paCrop,details:{...paCrop.details,"crop-county-of-venue":"Adams"}}).ready,false,"CROP venue must match publication county");
assert.equal(paQuote.ready, true, "Pennsylvania CROP and multiple-newspaper path should quote provisionally");
assert.ok(paQuote.lineItems.some(item => item.id === "statutory-publication" && item.amount === 76), "Pennsylvania newspaper quote should sum the general-circulation and legal-journal amounts");
console.log(`Verified quote arithmetic checks passed for ${checked} verified state/entity/package combinations, plus input validation and incomplete-record guards.`);

assert.equal(quoteFormation(arizonaCorporation,"Starter",{...arizonaNewspaper,manualQuotes:{"public-notice-publication":0}}).ready,false,"Reject conflicting amount");
const azFakeRoute={...arizonaNewspaper,details:{...arizonaNewspaper.details,"acc-approval-notice-route":"online-database"},manualQuotes:{"public-notice-publication":0}};
assert.equal(quoteFormation(arizonaCorporation,"Starter",azFakeRoute).ready,false,"Cannot bypass publication by changing route");
const azLLC=incomplete.find(r=>r.stateCode==="AZ"&&r.entityType==="LLC");
const freeQuote=quoteFormation(azLLC,"Starter",{county:"Pima"});
assert.equal(freeQuote.ready,true);assert.equal(freeQuote.governmentFee,50);assert.equal(freeQuote.provisional,true);
const azCorpFree=quoteFormation(arizonaCorporation,"Starter",{details:{"known-place-of-business-county":"Maricopa"}});
assert.equal(azCorpFree.ready,true);assert.equal(azCorpFree.governmentFee,60);
const ny=incomplete.find(r=>r.stateCode==="NY"&&r.entityType==="LLC");const nyFixture=fixture(ny);
assert.equal(quoteFormation(ny,"Starter",{...nyFixture,manualQuotes:{"county-newspaper-publication":0}}).ready,false);
const de=incomplete.find(r=>r.stateCode==="DE"&&r.entityType==="Corporation");const deFixture=fixture(de);
assert.equal(quoteFormation(de,"Starter",{...deFixture,details:{...deFixture.details,"certificate-page-count":2}}).ready,false,"Extra pages require confirmed full fee");
console.log("Variable fee integrity checks passed: Arizona address-based publication, inconsistent manual totals and Delaware minimum.");

const il=register.records.find(r=>r.stateCode==="IL"&&r.entityType==="Corporation");
const ilWhole=(capital)=>quoteFormation(il,"Starter",{details:{"paid-in-capital":capital,"allocation-method":"entire-capital"}});
assert.equal(il.status,"verified");assert.equal(ilWhole(0).governmentFee,150);assert.equal(ilWhole(1000000).governmentFee,150);assert.equal(ilWhole(6667000).governmentFee,150.5);assert.equal(ilWhole(10000000).governmentFee,5150);assert.equal(ilWhole(10000000).provisional,false);
assert.equal(quoteFormation(il,"Starter",{details:{"paid-in-capital":10000000}}).ready,false);
const apportioned=quoteFormation(il,"Starter",{details:{"paid-in-capital":20000000,"allocation-method":"illinois-allocation","illinois-property-value":50,"total-property-value":100,"illinois-gross-business":0,"total-gross-business":0}});assert.equal(apportioned.governmentFee,5150);
assert.equal(quoteFormation(il,"Starter",{details:{"paid-in-capital":10000000,"allocation-method":"illinois-allocation","illinois-property-value":0,"total-property-value":0,"illinois-gross-business":0,"total-gross-business":0}}).ready,false);
console.log("Illinois statutory franchise tax: both allocation modes, exemption boundary and missing/zero allocation rejected.");

assert.equal(simulationQuoteEligible(azLLC, freeQuote, {county:"Pima"}),true);
assert.equal(simulationQuoteEligible(azLLC, quoteFormation(azLLC,"Starter",{county:"Maricopa"}), {county:"Maricopa"}),true);
const azPaid={county:"Pinal",details:{"newspaper-publication-quote":200}};
assert.equal(simulationQuoteEligible(azLLC,quoteFormation(azLLC,"Starter",azPaid),azPaid),false);
assert.equal(simulationQuoteEligible(azLLC,quoteFormation(azLLC,"Starter",{county:"Pinal",details:{"acc-approval-notice-route":"online-database"}}),{county:"Pinal"}),false);
assert.equal(simulationQuoteEligible(arizonaCorporation,azCorpFree,{county:"Maricopa"}),false);
assert.equal(freeQuote.provisional,true);
console.log("Arizona LLC database publication: preview-only eligibility; paid newspaper routes and corporations remain gated.");

// December 13: confirmed official routes remain provisional; missing fees cannot become zero.
for(const entityType of ["LLC","Corporation","Nonprofit"]){
  const pr=register.records.find(r=>r.stateCode==="PR"&&r.entityType===entityType);
  const base=entityType==="LLC"?250:entityType==="Corporation"?150:5;
  const noFee={details:{"pr-registry-fee-outcome":"no-additional-charge-confirmed",...(entityType==="Nonprofit"?{"pr-nonprofit-filing-route":"standard-fee-confirmed"}:{})}};
  const q=quoteFormation(pr,"Starter",noFee);
  assert.equal(q.ready,true);assert.equal(q.governmentFee,base);assert.equal(q.provisional,true);
  assert.equal(simulationQuoteEligible(pr,q,noFee),false);
  assert.equal(quoteFormation(pr,"Starter",{details:{...noFee.details,"pr-registry-fee-outcome":"additional-charge-confirmed"}}).ready,false);
  assert.equal(quoteFormation(pr,"Starter",{details:{...noFee.details,"pr-registry-fee-quote":1}}).ready,false);
  assert.equal(quoteFormation(pr,"Starter",{...noFee,manualQuotes:{"legal-entity-registration":1}}).ready,false);
  const positive={details:{...noFee.details,"pr-registry-fee-outcome":"additional-charge-confirmed","pr-registry-fee-quote":12}};
  assert.equal(quoteFormation(pr,"Starter",positive).governmentFee,base+12);
  if(entityType==="Nonprofit"){
    const waived={details:{...noFee.details,"pr-nonprofit-filing-route":"statutory-waiver-confirmed"}};
    assert.equal(quoteFormation(pr,"Starter",waived).governmentFee,0);
    assert.equal(simulationQuoteEligible(pr,quoteFormation(pr,"Starter",waived),waived),false);
  }
}
assert.equal(quoteFormation(arizonaCorporation,"Starter",{...arizonaNewspaper,details:{...arizonaNewspaper.details,"newspaper-publication-quote":0},manualQuotes:{"public-notice-publication":0}}).ready,false);
assert.equal(quoteFormation(ny,"Starter",{...nyFixture,details:{...nyFixture.details,"weekly-newspaper-quote":0},manualQuotes:{"county-newspaper-publication":1}}).ready,false);
assert.equal(quoteFormation(pennsylvania,"Starter",{...paCrop,details:{...paCrop.details,"general-circulation-newspaper-quote":0},manualQuotes:{"statutory-publication":75}}).ready,false);
const la=register.records.find(r=>r.stateCode==="LA"&&r.entityType==="Nonprofit"),laFixture=fixture(la);
assert.equal(quoteFormation(la,"Starter",{...laFixture,details:{...laFixture.details,"recorded-document-page-count":6}}).ready,false);
assert.equal(quoteFormation(la,"Starter",{...laFixture,details:{...laFixture.details,"parish-recorder-fee-quote":0},manualQuotes:{"parish-mortgage-recording":0}}).ready,false);
console.log("All 11 variable routes: provisional-only, Puerto Rico waiver and registry amount, publication positivity and Louisiana recording floor checks passed.");

const automaticRecords=register.records.filter(r=>r.automation);
assert.equal(automaticRecords.length,11);
assert.equal(automaticRecords.reduce((n,r)=>n+r.automation.locationRows.length,0),305);
for(const record of automaticRecords){
  const matrix=record.automation,location=record.requiredInputs.find(f=>f.type==="county"||f.type==="parish");
  if(location)assert.deepEqual(matrix.locationRows.map(r=>r.location),location.options);
  for(const row of matrix.locationRows){
    const plan=automaticFeePlan(record,{county:row.location,details:{"registered-office-method":"physical-address","newspaper-publication-quote":1},manualQuotes:{"public-notice-publication":0}});
    assert.equal(plan.location,row.location);
    assert.ok(plan.tasks.length>0);
    if(record.stateCode==="AZ"&&["Maricopa","Pima"].includes(row.location)){
      assert.equal(plan.exactKnown,true);
      assert.equal(plan.lineItems.find(x=>x.id==="public-notice-publication").amount,0);
      assert.equal(plan.tasks.some(t=>t.id==="newspaper"),false);
      assert.equal(quoteFormation(record,"Starter",customerFeeFacts(record,{county:row.location})).governmentFee,record.components[0].amount);
    }else{
      assert.equal(plan.exactKnown,false);
      assert.equal(row.additionalAmount,null);
      assert.ok(plan.lineItems.some(x=>x.amount===null));
      assert.equal(quoteFormation(record,"Starter",customerFeeFacts(record,{county:row.location,manualQuotes:{"public-notice-publication":0}})).ready,false);
    }
  }
}
const spoof=customerFeeFacts(azLLC,{county:"Pinal",details:{"acc-approval-notice-route":"online-database","newspaper-publication-quote":0},manualQuotes:{"public-notice-publication":0}});
assert.deepEqual(spoof,{county:"Pinal",details:{"registered-office-county":"Pinal"}});
assert.equal(quoteFormation(azLLC,"Starter",spoof).ready,false);
assert.equal(automaticFeePlan(azLLC,{county:"Pima",details:{"registered-office-county":"Pinal"}}).exactKnown,false);
const deNoPar=customerFeeFacts(de,{details:{"stock-structure":"no-par-value","no-par-stock-count":20000,"official-calculator-result":109}});
assert.equal(delawareStatutoryEstimate(de.automation,deNoPar),294);
assert.equal(delawareStatutoryEstimate(de.automation,deNoPar,2),303);
assert.equal(delawareStatutoryEstimate(de.automation,customerFeeFacts(de,{details:{"stock-structure":"par-value","authorized-stock-count":1000000,"stock-par-value":0.001}})),109);
assert.equal(automaticFeePlan(de,deNoPar).exactKnown,false);
assert.equal(louisianaRecordingEstimate(la.automation,5),100);
assert.equal(louisianaRecordingEstimate(la.automation,6),200);
assert.equal(louisianaRecordingEstimate(la.automation,26),300);
assert.equal(louisianaRecordingEstimate(la.automation,51,12,1),335);
for(const record of automaticRecords.filter(r=>r.stateCode==="PR")){
 const input=customerFeeFacts(record,{details:{"pr-registry-fee-outcome":"no-additional-charge-confirmed","pr-nonprofit-filing-route":"statutory-waiver-confirmed"}});
 assert.equal(quoteFormation(record,"Starter",input).ready,false);
 assert.equal(automaticFeePlan(record,input).exactKnown,false);
}
console.log("Automatic fee matrix checks passed: all 305 jurisdiction/entity/location rows, factual inputs only, AZ free routes, Delaware statutory estimate, Louisiana brackets and unpriced-rate guards.");

const {normalizeCountry,normalizeRegion,parseSuggestions,parseAddressCheck,applicableFeeAddress}=await import("../lib/address-entry.ts");
assert.equal(normalizeCountry("United States"),"US");assert.equal(normalizeRegion("California"),"CA");
assert.equal(normalizeCountry("Canada"),"CA");
const addrFixtures={suggestions:[{street_line:"10 Example St",city:"Example",state:"AZ",zipcode:"85001",secondary:"Apt",entries:3},{street_line:"PO Box 1",city:"Example",state:"AZ",zipcode:"85001",entries:0},{street_line:"10 Other St",city:"Example",state:"CA",zipcode:"95001",entries:0}]};
const suggested=parseSuggestions(addrFixtures,"AZ",true);assert.equal(suggested.length,1);assert.equal(suggested[0].needsUnit,true);assert.equal(suggested[0].line2,"");
const candidate={delivery_line_1:"10 Example St",components:{state_abbreviation:"AZ"},metadata:{county_name:"Maricopa County",county_fips:"04013"},analysis:{dpv_match_code:"Y",dpv_vacant:"N",dpv_cmra:"N"}};
assert.equal(parseAddressCheck([candidate],"AZ",true).county,"Maricopa");
assert.equal(parseAddressCheck([candidate,candidate],"AZ",true).status,"review");
assert.equal(parseAddressCheck([{...candidate,analysis:{...candidate.analysis,dpv_match_code:"D"}}],"AZ",true).status,"review");
assert.equal(parseAddressCheck([{...candidate,analysis:{...candidate.analysis,dpv_cmra:"Y"}}],"AZ",true).status,"review");
assert.equal(applicableFeeAddress("AZ","LLC",{agentAddress:{street:"A"},knownPlaceAddress:{street:"B"}}).field,"agentAddress");
assert.equal(applicableFeeAddress("AZ","Corporation",{knownPlaceUsesAgent:false}).field,"knownPlaceAddress");
assert.equal(applicableFeeAddress("LA","Nonprofit",{}).field,"registeredOffice");
assert.equal(applicableFeeAddress("NY","LLC",{}),null);
console.log("Address dropdown and lookup fixture checks passed: normalized regions, unit groups, physical address guards, geographic county and correct formation address role.");

const {prepareVariableRequest,resolveVariableRequest,reviewFeeFields}=await import("../lib/conditional-fee-review.ts");
const evidence={reference:"FIXTURE-001",sourceUrl:"https://example.invalid/quote",expiresAt:"2026-12-20T00:00:00Z"};
const now=Date.parse("2026-12-13T00:00:00Z");
for(const r of incomplete){
 let facts={},review={};
 if(r.stateCode==="AZ"){facts={county:"Pinal"};review={"newspaper-publication-quote":120};}
 if(r.stateCode==="DE"){facts={details:{"stock-structure":"no-par-value","no-par-stock-count":20000}};review={"stock-par-value-type":"no-par-value","authorized-stock-details":JSON.stringify({shares:20000}),"certificate-page-count":2,"official-calculator-result":303};}
 if(r.stateCode==="LA"){facts={county:"Orleans"};review={"recorded-document-page-count":6,"parish-recorder-fee-quote":200};}
 if(r.stateCode==="NY"){facts={county:"Albany"};review={"weekly-newspaper-quote":100,"daily-newspaper-quote":200};}
 if(r.stateCode==="PA"){facts={county:"Allegheny",details:{"registered-office-method":"CROP"}};review={"general-circulation-newspaper-quote":100,"legal-journal-quote":75,"single-newspaper-county-confirmation":false};}
 if(r.stateCode==="PR"){facts=r.entityType==="Nonprofit"?{details:{"nonprofit-purpose-category":"charitable"}}:{};review={"pr-registry-fee-outcome":"additional-charge-confirmed","pr-registry-fee-quote":12,...(r.entityType==="Nonprofit"?{"pr-nonprofit-filing-route":"statutory-waiver-confirmed"}:{})};}
 const prep=prepareVariableRequest(r,{...facts,manualQuotes:{"fake":1}});
 assert.equal(prep.facts.manualQuotes,undefined);
 assert.ok(reviewFeeFields(r).length);
 for(const plan of Object.keys(PACKAGE_FEE_ALLOWANCES)){
  const result=resolveVariableRequest(r,plan,prep.facts,review,evidence,now);
  assert.equal(result.quote.ready,true);
  assert.equal(result.quote.provisional,true,"Staff quote is not a globally verified tariff or checkout authorization");
  assert.equal(result.quote.total,Number((result.quote.packagePrice+result.quote.remainingGovernmentFee).toFixed(2)));
 }
 assert.throws(()=>resolveVariableRequest(r,"Starter",prep.facts,{},evidence,now),"Missing confirmation cannot become zero");
 assert.throws(()=>resolveVariableRequest(r,"Starter",prep.facts,{...review,county:"spoof"},evidence,now),"Staff input cannot replace frozen facts");
 assert.throws(()=>resolveVariableRequest(r,"Starter",prep.facts,review,{...evidence,expiresAt:"2026-12-12T00:00:00Z"},now));
}
const freeStaff=resolveVariableRequest(azLLC,"Starter",{county:"Pima"},{},evidence,now);
assert.equal(freeStaff.quote.governmentFee,50);
assert.throws(()=>resolveVariableRequest(azLLC,"Starter",{county:"Pima"},{"newspaper-publication-quote":120},evidence,now));
console.log("Conditional quote staff resolver: all 11 routes x 3 packages, immutable customer facts, evidence expiration, missing and inapplicable inputs, provisional checkout separation passed.");
