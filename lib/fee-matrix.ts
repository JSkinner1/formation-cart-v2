export const PACKAGE_FEE_ALLOWANCES = {
  Starter: 50,
  Pro: 100,
  "Creator & Influencer": 150,
} as const;

export type PackageName = keyof typeof PACKAGE_FEE_ALLOWANCES;
export type EntityType = "LLC" | "Corporation" | "Nonprofit";

export type FixedFeeComponent = {
  id: string;
  label: string;
  amount: number;
  required: true;
  timing: "formation" | "initial-formation-period";
  sourceUrl: string;
  verifiedOn: string;
  officialSourceConfirmed: true;
};

export type ConditionalFixedFeeComponent = {
  id: string;
  label: string;
  amount: number;
  conditionInput: "politicalAssociation" | "wvBusinessRegistrationFeeApplies" | "md501TaxExempt" | "laSupplementalInitialReportRequired" | "tnCountyDataProcessingFeeApplies";
  conditionValue: boolean;
  required: true;
  timing: "formation" | "initial-formation-period";
  sourceUrl: string;
  verifiedOn: string;
  officialSourceConfirmed: true;
};

export type PerUnitFeeComponent = {
  id: string;
  label: string;
  amountPerUnit: number;
  units: "members" | "authorized_shares" | "authorized_capital";
  minimum?: number;
  maximum?: number;
  required: true;
  timing: "formation";
  sourceUrl: string;
  verifiedOn: string;
  officialSourceConfirmed: true;
};

export type CountyFeeComponent = {
  id: string;
  label: string;
  amountByCounty: Record<string, number>;
  inputLabel: "county";
  required: true;
  timing: "formation";
  sourceUrl: string;
  verifiedOn: string;
  officialSourceConfirmed: true;
};

export type TieredFeeComponent = {
  id: string;
  label: string;
  units: "members" | "authorized_shares" | "authorized_capital";
  tiers: Array<{ upTo: number | null; amountPerUnit: number }>;
  minimumAmount?: number;
  maximumAmount?: number;
  required: true;
  timing: "formation";
  sourceUrl: string;
  verifiedOn: string;
  officialSourceConfirmed: true;
};

export type BracketedFeeComponent = {
  id: string;
  label: string;
  units: "authorized_shares" | "authorized_capital" | "document_pages";
  brackets: Array<{ upTo: number | null; amount: number; stepUnits?: number; stepAmount?: number; stepFrom?: number }>;
  maximumAmount?: number;
  required: true;
  timing: "formation";
  sourceUrl: string;
  verifiedOn: string;
  officialSourceConfirmed: true;
};

export type IllinoisInitialFranchiseTaxComponent = {
  id: string;
  label: string;
  calculation: "illinois-initial-franchise-tax";
  rate: number;
  exemption: number;
  minimum: number;
  maximumBase: number;
  surchargeRate: number;
  required: true;
  timing: "formation";
  sourceUrl: string;
  verifiedOn: string;
  officialSourceConfirmed: true;
};
export type UnresolvedVariableFeeComponent = {
  id: string;
  label: string;
  required: true;
  timing: "formation";
  resolution: "manual_quote";
  explanation: string;
  sourceUrl: string;
  verifiedOn: string;
  officialSourceConfirmed: true;
};

export type FeeComponent =
  | FixedFeeComponent
  | ConditionalFixedFeeComponent
  | PerUnitFeeComponent
  | CountyFeeComponent
  | TieredFeeComponent
  | BracketedFeeComponent
  | IllinoisInitialFranchiseTaxComponent
  | UnresolvedVariableFeeComponent;

export type FeeFactField = {id:string;type:string;label:string;required?:boolean;requiredWhen?:string;options?:string[];minimum?:number};
export type FeeAutomation = {
  version:string;
  kind:"az-publication"|"de-stock"|"la-recording"|"ny-publication"|"pa-publication"|"pr-registry";
  customerInputs:FeeFactField[];
  locationInput:string|null;
  locationRows:Array<{location:string;route:string;additionalAmount:number|null;rateStatus:string;sourceUrl:string}>;
  tasks:Array<{id:string;label:string;sourceUrl:string;deadline?:{anchor:string;days?:number}}>;
  calculation?:{
    fixedOnePageCharges?:number;minimumStockCharge?:number;extraPageCharge?:number;parCapitalUnit?:number;
    parTiers?:Array<{upTo:number|null;rate:number}>;noParTiers?:Array<{upTo:number|null;rate:number}>;
    pageBrackets?:Array<{upTo:number;amount:number}>;after50PerPage?:number;includedIndexedNames?:number;additionalIndexedName?:number;nonstandardPaperPerPage?:number;
    sourceUrl?:string;sources?:string[];status?:string;
  };
  rateSource?:string;
};
export type StateEntityFeeRecord = {
  stateCode: string;
  entityType: EntityType;
  components: FeeComponent[];
  status: "verified" | "needs_review" | "incomplete";
  lastReviewedOn: string;
  automation?:FeeAutomation;
  requiredInputs?: Array<{ id: string; type: string; required?: boolean; requiredWhen?: string; options?: string[]; minimum?: number }>;
};

export type FeeMatrix = Record<string, Partial<Record<EntityType, StateEntityFeeRecord>>>;

export type QuoteInputs = {
  members?: number;
  authorizedShares?: number;
  authorizedCapital?: number;
  county?: string;
  politicalAssociation?: boolean;
  wvBusinessRegistrationFeeApplies?: boolean;
  md501TaxExempt?: boolean;
  laSupplementalInitialReportRequired?: boolean;
  tnCountyDataProcessingFeeApplies?: boolean;
  documentPages?: number;
  manualQuotes?: Record<string, number>;
  details?: Record<string, string | number | boolean>;
};

export type QuoteResult =
  | {
      ready: true;
      governmentFee: number;
      includedCoverage: number;
      remainingGovernmentFee: number;
      packagePrice: number;
      total: number;
      lineItems: Array<{ id: string; label: string; amount: number; sourceUrl: string; timing: "formation" | "initial-formation-period" }>;
      sources: string[];
      verifiedOn: string;
      provisional: boolean;
    }
  | {
      ready: false;
      reason: string;
      missingInputs: string[];
      sources: string[];
    };

const PACKAGE_PRICES: Record<PackageName, number> = {
  Starter: 149,
  Pro: 299,
  "Creator & Influencer": 399,
};

function validDate(value: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validSource(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const officialHost = host.endsWith(".gov") || host === "gov" ||
      host.endsWith(".us") || host === "us";
    // Tennessee's Secretary of State hosts official filing forms on its
    // government-managed document CDN; Hardeman County publishes its own
    // recorder fee schedule on its official county website.
    const approvedNonGov = new Set(["sos-prod.tnsosgovfiles.com", "www.hardemancounty.org"]);
    return parsed.protocol === "https:" && (officialHost || approvedNonGov.has(host)) &&
      !parsed.username && !parsed.password && !parsed.port;
  } catch {
    return false;
  }
}

const MAX_FEE = 5_000_000;
const MAX_UNITS = 100_000_000;

export function validateFeeRecord(record: StateEntityFeeRecord): string[] {
  const errors: string[] = [];
  if (!record.stateCode || !/^[A-Z]{2}$/.test(record.stateCode)) errors.push("Invalid state code");
  if (!["LLC", "Corporation", "Nonprofit"].includes(record.entityType)) errors.push("Invalid entity type");
  if (!Array.isArray(record.components) || record.components.length === 0) errors.push("At least one mandatory formation fee component is required");
  if (!validDate(record.lastReviewedOn)) errors.push("Invalid review date");
  const ids = new Set<string>();
  for (const component of record.components ?? []) {
    if (!component.id || !component.label) errors.push("Fee components need an ID and customer-facing label");
    if (ids.has(component.id)) errors.push(`Duplicate component ID: ${component.id}`);
    ids.add(component.id);
    if (component.required !== true || !["formation", "initial-formation-period"].includes(component.timing)) errors.push(`Component ${component.id} is not a mandatory formation charge`);
    if (!validSource(component.sourceUrl) || !validDate(component.verifiedOn) || component.officialSourceConfirmed !== true) errors.push(`Component ${component.id} needs a confirmed official HTTPS source and verification date`);
    if ("conditionInput" in component && (!["politicalAssociation", "wvBusinessRegistrationFeeApplies", "md501TaxExempt", "laSupplementalInitialReportRequired", "tnCountyDataProcessingFeeApplies"].includes(component.conditionInput) || typeof component.conditionValue !== "boolean")) errors.push(`Invalid condition for ${component.id}`);
    if ("amount" in component && (!Number.isFinite(component.amount) || component.amount < 0 || component.amount > MAX_FEE)) errors.push(`Invalid fixed amount for ${component.id}`);
    if ("amountPerUnit" in component) {
      if (!Number.isFinite(component.amountPerUnit) || component.amountPerUnit < 0 || component.amountPerUnit > MAX_FEE) errors.push(`Invalid unit amount for ${component.id}`);
      if (!["members", "authorized_shares", "authorized_capital"].includes(component.units)) errors.push(`Invalid units for ${component.id}`);
      if (component.minimum !== undefined && (!Number.isFinite(component.minimum) || component.minimum < 0 || component.minimum > MAX_FEE)) errors.push(`Invalid minimum for ${component.id}`);
      if (component.maximum !== undefined && (!Number.isFinite(component.maximum) || component.maximum < 0 || component.maximum > MAX_FEE)) errors.push(`Invalid maximum for ${component.id}`);
      if (component.minimum !== undefined && component.maximum !== undefined && component.minimum > component.maximum) errors.push(`Minimum exceeds maximum for ${component.id}`);
    }
    if ("amountByCounty" in component) {
      if (!component.amountByCounty || typeof component.amountByCounty !== "object" || Object.keys(component.amountByCounty).length === 0) errors.push(`County map missing for ${component.id}`);
      for (const [county, amount] of Object.entries(component.amountByCounty ?? {})) {
        if (!county.trim() || !Number.isFinite(amount) || amount < 0 || amount > MAX_FEE) errors.push(`Invalid county fee for ${component.id}`);
      }
    }
    if ("tiers" in component) {
      if (!["members", "authorized_shares", "authorized_capital"].includes(component.units) || !Array.isArray(component.tiers) || component.tiers.length === 0) errors.push(`Invalid tiers for ${component.id}`);
      let previous = 0;
      for (let i = 0; i < (component.tiers ?? []).length; i++) {
        const tier = component.tiers[i];
        if (!Number.isFinite(tier.amountPerUnit) || tier.amountPerUnit < 0 || tier.amountPerUnit > MAX_FEE) errors.push(`Invalid tier rate for ${component.id}`);
        if (tier.upTo !== null && (!Number.isInteger(tier.upTo) || tier.upTo <= previous || tier.upTo > MAX_UNITS)) errors.push(`Invalid tier threshold for ${component.id}`);
        if (tier.upTo !== null) previous = tier.upTo;
        if (tier.upTo === null && i !== component.tiers.length - 1) errors.push(`Unlimited tier must be last for ${component.id}`);
      }
      if (component.tiers[component.tiers.length - 1]?.upTo !== null) errors.push(`Final tier must be unlimited for ${component.id}`);
      if (component.minimumAmount !== undefined && (!Number.isFinite(component.minimumAmount) || component.minimumAmount < 0 || component.minimumAmount > MAX_FEE)) errors.push(`Invalid minimum amount for ${component.id}`);
      if (component.maximumAmount !== undefined && (!Number.isFinite(component.maximumAmount) || component.maximumAmount < 0 || component.maximumAmount > MAX_FEE)) errors.push(`Invalid maximum amount for ${component.id}`);
      if (component.minimumAmount !== undefined && component.maximumAmount !== undefined && component.minimumAmount > component.maximumAmount) errors.push(`Minimum amount exceeds maximum amount for ${component.id}`);
    }
    if ("brackets" in component) {
      if (!["authorized_shares", "authorized_capital", "document_pages"].includes(component.units) || !Array.isArray(component.brackets) || component.brackets.length === 0) errors.push(`Invalid share brackets for ${component.id}`);
      let previous = 0;
      for (let i = 0; i < (component.brackets ?? []).length; i++) {
        const bracket = component.brackets[i];
        if (!Number.isFinite(bracket.amount) || bracket.amount < 0 || bracket.amount > MAX_FEE) errors.push(`Invalid bracket amount for ${component.id}`);
        if (bracket.upTo !== null && (!Number.isInteger(bracket.upTo) || bracket.upTo <= previous || bracket.upTo > MAX_UNITS)) errors.push(`Invalid bracket threshold for ${component.id}`);
        if (bracket.upTo !== null) previous = bracket.upTo;
        if (bracket.stepUnits !== undefined && (!Number.isInteger(bracket.stepUnits) || bracket.stepUnits < 1 || bracket.stepUnits > MAX_UNITS)) errors.push(`Invalid bracket step size for ${component.id}`);
        if (bracket.stepAmount !== undefined && (!Number.isFinite(bracket.stepAmount) || bracket.stepAmount < 0 || bracket.stepAmount > MAX_FEE)) errors.push(`Invalid bracket step amount for ${component.id}`);
        if ((bracket.stepUnits === undefined) !== (bracket.stepAmount === undefined)) errors.push(`Bracket step size and amount must be supplied together for ${component.id}`);
        if (bracket.stepFrom !== undefined && (!Number.isInteger(bracket.stepFrom) || bracket.stepFrom < 0 || bracket.stepFrom > MAX_UNITS)) errors.push(`Invalid bracket step origin for ${component.id}`);
        if (bracket.upTo === null && i !== component.brackets.length - 1) errors.push(`Unlimited bracket must be last for ${component.id}`);
      }
      if (Array.isArray(component.brackets) && component.brackets.length > 0 && component.brackets[component.brackets.length - 1]?.upTo !== null) errors.push(`Final share bracket must be unlimited for ${component.id}`);
      if (component.maximumAmount !== undefined && (!Number.isFinite(component.maximumAmount) || component.maximumAmount < 0 || component.maximumAmount > MAX_FEE)) errors.push(`Invalid maximum amount for ${component.id}`);
    }
    if ("resolution" in component && (!component.explanation.trim() || component.resolution !== "manual_quote")) errors.push(`Invalid manual quote resolution for ${component.id}`);
  }
  if (record.status === "verified" && errors.length) return errors;
  return errors;
}

export function validateQuoteInputs(value: unknown): string[] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return ["Quote inputs must be an object"];
  const inputs = value as Record<string, unknown>;
  const allowed = new Set(["members", "authorizedShares", "authorizedCapital", "county", "politicalAssociation", "wvBusinessRegistrationFeeApplies", "md501TaxExempt", "laSupplementalInitialReportRequired", "tnCountyDataProcessingFeeApplies", "documentPages", "manualQuotes", "details"]);
  const errors: string[] = [];
  for (const key of Object.keys(inputs)) if (!allowed.has(key)) errors.push(`Unexpected input: ${key}`);
  for (const key of ["members", "authorizedShares"]) {
    const v = inputs[key];
    if (v !== undefined && (!Number.isInteger(v) || (v as number) < 1 || (v as number) > MAX_UNITS)) errors.push(`Invalid ${key} value`);
  }
  const pages = inputs.documentPages;
  if (pages !== undefined && (!Number.isInteger(pages) || (pages as number) < 1 || (pages as number) > MAX_UNITS)) errors.push("Invalid documentPages value");
  const capital = inputs.authorizedCapital;
  if (capital !== undefined && (!Number.isFinite(capital) || (capital as number) < 1 || (capital as number) > MAX_UNITS)) errors.push("Invalid authorizedCapital value");
  if (inputs.county !== undefined && (typeof inputs.county !== "string" || inputs.county.trim().length > 100)) errors.push("Invalid county value");
  if (inputs.manualQuotes !== undefined) {
    if (inputs.manualQuotes === null || typeof inputs.manualQuotes !== "object" || Array.isArray(inputs.manualQuotes)) errors.push("Invalid manualQuotes value");
    else for (const [id, amount] of Object.entries(inputs.manualQuotes as Record<string, unknown>)) {
      if (!/^[a-z0-9-]{1,100}$/.test(id) || typeof amount !== "number" || !Number.isFinite(amount) || amount < 0 || amount > MAX_FEE) errors.push(`Invalid manual quote for ${id}`);
    }
  }
  if (inputs.details !== undefined) {
    if (inputs.details === null || typeof inputs.details !== "object" || Array.isArray(inputs.details)) errors.push("Invalid details value");
    else for (const [id, value] of Object.entries(inputs.details as Record<string, unknown>)) {
      if (!/^[a-z0-9-]{1,100}$/.test(id) || !["string", "number", "boolean"].includes(typeof value)) errors.push(`Invalid detail value for ${id}`);
      if (typeof value === "number" && (!Number.isFinite(value) || value < 0 || value > 1_000_000_000_000)) errors.push(`Invalid numeric detail for ${id}`);
    }
  }
  for (const key of ["politicalAssociation", "wvBusinessRegistrationFeeApplies", "md501TaxExempt", "laSupplementalInitialReportRequired", "tnCountyDataProcessingFeeApplies"]) {
    if (inputs[key] !== undefined && typeof inputs[key] !== "boolean") errors.push(`Invalid ${key} value`);
  }
  return errors;
}

export function quoteFormation(
  record: StateEntityFeeRecord | undefined,
  packageName: PackageName,
  inputs: QuoteInputs = {},
): QuoteResult {
  if (!record || record.status === "needs_review") {
    return { ready: false, reason: "This state/entity fee record needs source review before quoting.", missingInputs: [], sources: [] };
  }
  const validationErrors = validateFeeRecord(record);
  if (validationErrors.length) {
    return { ready: false, reason: validationErrors.join("; "), missingInputs: [], sources: [] };
  }

  const lineItems: Array<{ id: string; label: string; amount: number; sourceUrl: string; timing: "formation" | "initial-formation-period" }> = [];
  const missingInputs: string[] = [];
  const details = {...(inputs.details ?? {})};
  const validMoney=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=MAX_FEE;
  // Apply county and notice rules on the server, not just in the browser.
  if(record.stateCode==="AZ"){
    const countyId=record.entityType==="LLC"?"registered-office-county":"known-place-of-business-county";
    const county=details[countyId]??inputs.county;
    const allowed=record.requiredInputs?.find(f=>f.id===countyId)?.options??[];
    if(typeof county!=="string"||!allowed.includes(county)||(inputs.county!==undefined&&details[countyId]!==undefined&&inputs.county!==county))missingInputs.push(countyId);
    else{
      const route=["Maricopa","Pima"].includes(county)?"online-database":"newspaper";
      if(details["acc-approval-notice-route"]!==undefined&&details["acc-approval-notice-route"]!==route)missingInputs.push("acc-approval-notice-route");
      details[countyId]=county;details["acc-approval-notice-route"]=route;
    }
  }
  if(record.stateCode==="PA" && record.entityType!=="LLC" && details["registered-office-method"]==="CROP"){
    const venue=details["crop-county-of-venue"];
    const office=details["initial-registered-office-county"]??inputs.county;
    if(typeof venue!=="string" || venue!==office)missingInputs.push("crop-county-of-venue");
  }
  for (const field of record.requiredInputs ?? []) {
    let required = field.required === true;
    if (field.requiredWhen) {
      const [conditionId, conditionValue] = field.requiredWhen.split("=");
      if (String(details[conditionId] ?? "") === conditionValue) required = true;
      else if (field.required !== true) required = false;
    }
    if (!required) continue;
    const value = field.type === "county" || field.type === "parish" ? (details[field.id] ?? inputs.county) : details[field.id];
    if (value === undefined || value === null || value === "") { missingInputs.push(field.id); continue; }
    if ((field.type === "enum" || field.type === "county" || field.type === "parish") && field.options && !field.options.includes(String(value))) missingInputs.push(field.id);
    else if (field.type === "currency" && (typeof value !== "number" || !Number.isFinite(value) || value < (field.minimum ?? 0) || value > 1_000_000_000_000)) missingInputs.push(field.id);
    else if (field.type === "integer" && (!Number.isInteger(value) || (value as number) < (field.minimum ?? 1))) missingInputs.push(field.id);
    else if (field.type === "boolean" && typeof value !== "boolean") missingInputs.push(field.id);
    else if (field.type === "object") {
      if (typeof value !== "string") missingInputs.push(field.id);
      else { try { const parsed = JSON.parse(value); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) missingInputs.push(field.id); } catch { missingInputs.push(field.id); } }
    }
  }

  for (const component of record.components) {
    if ("conditionInput" in component) {
      const condition = inputs[component.conditionInput];
      if (typeof condition !== "boolean") {
        missingInputs.push(component.conditionInput);
      } else if (condition === component.conditionValue) {
        lineItems.push({ id: component.id, label: component.label, amount: component.amount, sourceUrl: component.sourceUrl, timing: component.timing });
      }
    } else if ("amount" in component) {
      lineItems.push({ id: component.id, label: component.label, amount: component.amount, sourceUrl: component.sourceUrl, timing: component.timing });
    } else if ("amountPerUnit" in component) {
      const unitValue = component.units === "members"
        ? inputs.members
        : component.units === "authorized_shares"
          ? inputs.authorizedShares
          : inputs.authorizedCapital;
      const validUnitValue = component.units === "authorized_capital"
        ? Number.isFinite(unitValue)
        : Number.isInteger(unitValue);
      if (!validUnitValue || (unitValue as number) < 1) {
        missingInputs.push(component.units);
        continue;
      }
      const rawAmount = component.amountPerUnit * (unitValue as number);
      const amount = Math.min(component.maximum ?? Number.POSITIVE_INFINITY, Math.max(component.minimum ?? 0, rawAmount));
      lineItems.push({ id: component.id, label: component.label, amount, sourceUrl: component.sourceUrl, timing: component.timing });
    } else if ("tiers" in component) {
      const unitValue = component.units === "members" ? inputs.members
        : component.units === "authorized_shares" ? inputs.authorizedShares : inputs.authorizedCapital;
      if (!Number.isInteger(unitValue) || (unitValue as number) < 1) {
        missingInputs.push(component.units);
        continue;
      }
      let remaining = unitValue as number;
      let lower = 0;
      let amount = 0;
      for (const tier of component.tiers) {
        const capacity = tier.upTo === null ? remaining : Math.min(remaining, tier.upTo - lower);
        if (capacity > 0) amount += capacity * tier.amountPerUnit;
        remaining -= capacity;
        if (tier.upTo !== null) lower = tier.upTo;
        if (remaining <= 0) break;
      }
      if (remaining > 0) {
        missingInputs.push(component.id);
        continue;
      }
      amount = Math.min(component.maximumAmount ?? Number.POSITIVE_INFINITY, Math.max(component.minimumAmount ?? 0, amount));
      amount = Math.min(component.maximumAmount ?? Number.POSITIVE_INFINITY, amount);
      lineItems.push({ id: component.id, label: component.label, amount: Number(amount.toFixed(2)), sourceUrl: component.sourceUrl, timing: component.timing });
    } else if ("brackets" in component) {
      const unitValue = component.units === "authorized_shares" ? inputs.authorizedShares : component.units === "document_pages" ? inputs.documentPages : inputs.authorizedCapital;
      const validUnitValue = component.units === "authorized_shares" || component.units === "document_pages" ? Number.isInteger(unitValue) : Number.isFinite(unitValue);
      if (!validUnitValue || (unitValue as number) < 1) {
        missingInputs.push(component.units);
        continue;
      }
      const count = unitValue as number;
      let previousThreshold = 0;
      const bracket = component.brackets.find(item => { const matches = item.upTo === null || count <= item.upTo; if (!matches && item.upTo !== null) previousThreshold = item.upTo; return matches; });
      if (!bracket) {
        missingInputs.push(component.id);
        continue;
      }
      let amount = bracket.amount;
      if (bracket.stepUnits && bracket.stepAmount !== undefined) {
        const unitsInBracket = count - (bracket.stepFrom ?? previousThreshold);
        amount += Math.ceil(unitsInBracket / bracket.stepUnits) * bracket.stepAmount;
      }
      amount = Math.min(component.maximumAmount ?? Number.POSITIVE_INFINITY, amount);
      lineItems.push({ id: component.id, label: component.label, amount: Number(amount.toFixed(2)), sourceUrl: component.sourceUrl, timing: component.timing });
    } else if ("amountByCounty" in component) {
      const county = inputs.county?.trim().toLowerCase();
      const match = county
        ? Object.entries(component.amountByCounty).find(([name]) => name.toLowerCase() === county)
        : undefined;
      if (!match) {
        missingInputs.push("county");
        continue;
      }
      lineItems.push({ id: component.id, label: component.label, amount: match[1], sourceUrl: component.sourceUrl, timing: component.timing });
    } else if ("calculation" in component && component.calculation === "illinois-initial-franchise-tax") {
      const values = inputs.details ?? {};
      const paidInCapital = values["paid-in-capital"];
      const illinoisProperty = values["illinois-property-value"];
      const totalProperty = values["total-property-value"];
      const illinoisBusiness = values["illinois-gross-business"];
      const totalBusiness = values["total-gross-business"];
      const method=values["allocation-method"];
      if(typeof paidInCapital!=="number"||!Number.isFinite(paidInCapital)||paidInCapital<0||!["entire-capital","illinois-allocation"].includes(String(method))) {missingInputs.push(component.id);continue;}
      let representedCapital=paidInCapital;
      if(method==="illinois-allocation"){
        const allNumbers=[illinoisProperty,totalProperty,illinoisBusiness,totalBusiness].every(value=>typeof value==="number"&&Number.isFinite(value)&&value>=0);
        const denominator=Number(totalProperty)+Number(totalBusiness);
        const numerator=Number(illinoisProperty)+Number(illinoisBusiness);
        if(!allNumbers||denominator<=0||Number(illinoisProperty)>Number(totalProperty)||Number(illinoisBusiness)>Number(totalBusiness)||numerator>denominator){missingInputs.push(component.id);continue;}
        representedCapital=paidInCapital*numerator/denominator;
      }
      const rawTax=representedCapital*component.rate;
      const grossTax=Math.max(component.minimum,Math.min(rawTax,component.maximumBase+representedCapital*component.surchargeRate));
      const amount=Math.max(0,grossTax-component.exemption);
      lineItems.push({ id: component.id, label: component.label, amount: Number(amount.toFixed(2)), sourceUrl: component.sourceUrl, timing: component.timing });
    } else if ("resolution" in component && component.resolution === "manual_quote") {
      let amount:unknown;
      if(record.stateCode==="AZ"&&component.id==="public-notice-publication"){
        amount=details["acc-approval-notice-route"]==="online-database"?0:details["newspaper-publication-quote"];
        if(details["acc-approval-notice-route"]==="newspaper"&&(!validMoney(amount)||amount<=0))missingInputs.push("newspaper-publication-quote");
      }else if(record.stateCode==="DE"&&component.id==="formation-filing"){
        amount=details["official-calculator-result"];
        // The value is the full calculator-confirmed total, including all extra pages.
        const pages=details["certificate-page-count"];
        if(typeof pages!=="number"||!validMoney(amount)||amount<109+9*(pages-1))missingInputs.push("official-calculator-result");
      }else if(record.stateCode==="LA"&&component.id==="parish-mortgage-recording"){
        amount=details["parish-recorder-fee-quote"];
        const pages=details["recorded-document-page-count"];
        if(typeof pages!=="number"||!Number.isSafeInteger(pages)||pages<1||!validMoney(amount)||amount<(pages<=5?100:pages<=25?200:pages<=50?300:300+5*(pages-50)))missingInputs.push("parish-recorder-fee-quote");
      }else if(record.stateCode==="NY"&&component.id==="county-newspaper-publication"){
        const weekly=details["weekly-newspaper-quote"],daily=details["daily-newspaper-quote"];
        amount=validMoney(weekly)&&weekly>0&&validMoney(daily)&&daily>0?Number((weekly+daily).toFixed(2)):undefined;
      }else if(record.stateCode==="PA"&&component.id==="statutory-publication"){
        const first=details["general-circulation-newspaper-quote"],second=details["legal-journal-quote"];
        amount=validMoney(first)&&first>0&&(details["single-newspaper-county-confirmation"]===true||(validMoney(second)&&second>0))?Number((first+(details["single-newspaper-county-confirmation"]===true?0:Number(second))).toFixed(2)):undefined;
      }else if(record.stateCode==="PR"&&record.entityType==="Nonprofit"&&component.id==="formation-filing"){
        const route=details["pr-nonprofit-filing-route"];
        amount=route==="standard-fee-confirmed"?5:route==="statutory-waiver-confirmed"?0:undefined;
      }else if(record.stateCode==="PR"&&component.id==="legal-entity-registration"){
        const outcome=details["pr-registry-fee-outcome"], suppliedFee=details["pr-registry-fee-quote"];
        if(outcome==="no-additional-charge-confirmed"&&(suppliedFee===undefined||suppliedFee===0))amount=0;
        else if(outcome==="additional-charge-confirmed"&&validMoney(suppliedFee)&&suppliedFee>0)amount=suppliedFee;
      }else amount=inputs.manualQuotes?.[component.id];
      const supplied=inputs.manualQuotes?.[component.id];
      if(supplied!==undefined&&validMoney(amount)&&Math.round(supplied*100)!==Math.round(amount*100))missingInputs.push("manualQuotes."+component.id+" mismatch");
      if (!validMoney(amount)) {
        missingInputs.push(`manualQuotes.${component.id}`);
        continue;
      }
      const automaticallyFree=record.stateCode==="AZ"&&component.id==="public-notice-publication"&&details["acc-approval-notice-route"]==="online-database"&&amount===0;
      lineItems.push({ id: component.id, label: automaticallyFree?"ACC database publication (no charge)":`${component.label} (provisional quote)`, amount, sourceUrl: component.sourceUrl, timing: component.timing });
    } else {
      missingInputs.push(component.id);
    }
  }

  const sources = [...new Set(record.components.map(component => component.sourceUrl))];
  if (missingInputs.length) {
    return {
      ready: false,
      reason: "A required state-specific fee or input is unresolved. Do not present a complete quote or create a cart yet.",
      missingInputs,
      sources,
    };
  }

  const governmentFee = Number(lineItems.reduce((sum, item) => sum + item.amount, 0).toFixed(2));
  const includedCoverage = Math.min(governmentFee, PACKAGE_FEE_ALLOWANCES[packageName]);
  const remainingGovernmentFee = Number((governmentFee - includedCoverage).toFixed(2));
  const packagePrice = PACKAGE_PRICES[packageName];
  return {
    ready: true,
    governmentFee,
    includedCoverage,
    remainingGovernmentFee,
    packagePrice,
    total: Number((packagePrice + remainingGovernmentFee).toFixed(2)),
    lineItems,
    sources,
    verifiedOn: record.lastReviewedOn,
    provisional: record.status !== "verified",
  };
}

// This exception is for simulation callers only, never live pricing or paid access.
// The ordinary all-in record remains provisional until staff verify the actual address.
export function simulationQuoteEligible(record: StateEntityFeeRecord | undefined, quote: QuoteResult, inputs: QuoteInputs): boolean {
  if (!record || !quote.ready) return false;
  if (record.status === "verified" && !quote.provisional) return true;
  if (record.stateCode !== "AZ" || record.entityType !== "LLC" || record.status !== "incomplete") return false;
  const county = inputs.details?.["registered-office-county"] ?? inputs.county;
  if (county !== "Maricopa" && county !== "Pima") return false;
  if (record.components.length !== 2 || !record.components.every(c => c.officialSourceConfirmed === true)) return false;
  return quote.lineItems.length === 2 && quote.lineItems.some(i => i.id === "formation-filing" && i.amount === 50) && quote.lineItems.some(i => i.id === "public-notice-publication" && i.amount === 0);
}


// Public customers supply only facts. Never accept vendor amounts, approval
// routes, waiver conclusions, or document-page estimates from this path.
export function customerFeeFacts(record:StateEntityFeeRecord|undefined, input:QuoteInputs={}):QuoteInputs{
  const matrix=record?.automation;
  if(!matrix)return input;
  const details:Record<string,string|number|boolean>={};
  let county:string|undefined;
  for(const f of matrix.customerInputs){
    if(f.requiredWhen){const [parent,value]=f.requiredWhen.split("=");if(String(details[parent]??"")!==value)continue;}
    let value:unknown=input.details?.[f.id];
    if(f.id===matrix.locationInput){
      if(input.county!==undefined&&value!==undefined&&input.county!==value)continue;
      value=value??input.county;
      if(typeof value==="string"&&matrix.locationRows.some(r=>r.location===value)){county=value;details[f.id]=value;}
      continue;
    }
    if(f.options){if(typeof value==="string"&&f.options.includes(value))details[f.id]=value;continue;}
    if(f.type==="integer"||f.type==="decimal"){
      if(typeof value==="number"&&Number.isFinite(value)&&value>=(f.minimum??0)&&value<=1_000_000_000_000&&(f.type!=="integer"||Number.isSafeInteger(value)))details[f.id]=value;
    }else if(f.type==="boolean"&&typeof value==="boolean")details[f.id]=value;
  }
  return {...(county?{county}:{}),...(Object.keys(details).length?{details}:{})};
}
function tierCharge(units:number,tiers:Array<{upTo:number|null;rate:number}>){
  let lower=0,total=0;
  for(const tier of tiers){const n=Math.max(0,Math.min(units,tier.upTo??units)-lower);total+=n*tier.rate;if(tier.upTo===null||units<=tier.upTo)break;lower=tier.upTo;}
  return total;
}
// Standard single-class statutory calculation; not an official calculator result.
// The final page count comes from prepared documents, not the customer.
export function delawareStatutoryEstimate(matrix:FeeAutomation,facts:QuoteInputs,pages=1):number|null{
  const c=matrix.calculation,d=facts.details??{};
  if(matrix.kind!=="de-stock"||!c||!Number.isSafeInteger(pages)||pages<1)return null;
  const par=d["stock-structure"]==="par-value",noPar=d["stock-structure"]==="no-par-value";
  if(!par&&!noPar)return null;
  const count=d[par?"authorized-stock-count":"no-par-stock-count"],parValue=d["stock-par-value"];
  if(typeof count!=="number"||!Number.isSafeInteger(count)||count<1||count>100_000_000)return null;
  if(par&&(typeof parValue!=="number"||!Number.isFinite(parValue)||parValue<=0))return null;
  const units=par?count*Number(parValue)/Number(c.parCapitalUnit):count;
  if(!Number.isFinite(units)||units<0||units>1_000_000_000_000)return null;
  const tiers=par?c.parTiers:c.noParTiers;if(!tiers?.length)return null;
  return Number((Number(c.fixedOnePageCharges)+Math.max(Number(c.minimumStockCharge),tierCharge(units,tiers))+(pages-1)*Number(c.extraPageCharge)).toFixed(2));
}
// General statutory schedule per recording document, excluding local/copy extras.
export function louisianaRecordingEstimate(matrix:FeeAutomation,pages:number,indexedNames=0,nonstandardPages=0):number|null{
  const c=matrix.calculation;
  if(matrix.kind!=="la-recording"||!c?.pageBrackets?.length||![pages,indexedNames,nonstandardPages].every(Number.isSafeInteger)||pages<1||indexedNames<0||nonstandardPages<0||nonstandardPages>pages)return null;
  const bracket=c.pageBrackets.find(b=>pages<=b.upTo);
  const last=c.pageBrackets[c.pageBrackets.length-1];
  return (bracket?.amount??last.amount+(pages-last.upTo)*Number(c.after50PerPage))+Math.max(0,indexedNames-Number(c.includedIndexedNames))*Number(c.additionalIndexedName)+nonstandardPages*Number(c.nonstandardPaperPerPage);
}
export type FeeRequirementPlan={
  version:string;route:string;location:string|null;missingFacts:string[];
  lineItems:Array<{id:string;label:string;amount:number|null;estimate?:number;note?:string;sourceUrl:string}>;
  tasks:FeeAutomation["tasks"];exactKnown:boolean;pendingReason:string|null;
};
export function automaticFeePlan(record:StateEntityFeeRecord|undefined,input:QuoteInputs={}):FeeRequirementPlan|null{
  const a=record?.automation;if(!record||!a)return null;
  const facts=customerFeeFacts(record,input),d=facts.details??{};
  const row=a.locationRows.find(r=>r.location===facts.county);
  const missingFacts=a.customerInputs.filter(f=>(f.required||f.requiredWhen)&&(!f.requiredWhen||String(d[f.requiredWhen.split("=")[0]]??"")===f.requiredWhen.split("=")[1])&&d[f.id]===undefined).map(f=>f.id);
  const items:FeeRequirementPlan["lineItems"]=record.components.filter((c):c is FixedFeeComponent=>"amount" in c&&!("conditionInput" in c)).map(c=>({id:c.id,label:c.label,amount:c.amount,sourceUrl:c.sourceUrl}));
  const variable=(id:string,label:string,sourceUrl:string,note:string,amount:number|null=null,estimate?:number)=>items.push({id,label,sourceUrl,note,amount,...(estimate===undefined?{}:{estimate})});
  let route=row?.route??(a.locationInput?"location-needed":a.kind);
  let reason:string|null="Final price is not available until the applicable rate or document details are confirmed by Form Flow.";
  let tasks=a.tasks;
  const source=record.components.find(c=>"resolution" in c)?.sourceUrl??record.components[0].sourceUrl;
  if(a.kind==="az-publication"){
    const free=row?.route==="acc-database"&&row.additionalAmount===0&&row.rateStatus==="official-fixed";
    variable("public-notice-publication",free?"ACC database publication":"Statutory public notice",row?.sourceUrl??source,free?"No additional charge for the selected legally applicable county.":row?"Newspaper publication is required. Form Flow will resolve the publisher rate.":"Choose the legally applicable county to determine the route.",free?0:null);
    tasks=tasks.filter(t=>t.id==="verify-county"||(!row||t.id===(free?"acc-database":"newspaper")));
    if(free&&!missingFacts.length)reason=null;
  }else if(a.kind==="de-stock"){
    const estimate=delawareStatutoryEstimate(a,facts);
    variable("formation-filing","Stock-dependent incorporation fee",source,estimate===null?"$109 statutory one-page minimum; stock terms are needed for a more specific estimate.":"Calculated from the authorized stock using the statutory rates and one-page assumption. Each additional page is $9; final calculator cross-check required.",null,estimate??109);
  }else if(a.kind==="la-recording"){
    variable("parish-mortgage-recording","Required parish recording",source,"Standard 1–5-page recording charge shown. The prepared document(s), indexed names, format and local charges determine the final amount.",null,louisianaRecordingEstimate(a,1)??100);
  }else if(a.kind==="ny-publication"){
    variable("county-newspaper-publication","Six-week daily and weekly newspaper publication",source,"Form Flow selects qualifying publishers and looks up their full rates for the selected county. Statutory exceptions require review.");
  }else if(a.kind==="pa-publication"){
    variable("statutory-publication","County newspaper publication",source,"Form Flow checks the applicable county, qualifying newspapers and the actual publication rates. No customer-supplied fee.");
  }else if(a.kind==="pr-registry"){
    if(record.entityType==="Nonprofit")variable("formation-filing","Nonprofit formation fee",source,"Standard fee is $5. Qualifying statutory waivers require official confirmation.",null,5);
    variable("legal-entity-registration","Additional registry charge, if applicable",a.rateSource??source,"The registry requirement is known; Form Flow must confirm whether an additional charge applies.");
  }
  return {version:a.version,route,location:row?.location??null,missingFacts,lineItems:items,tasks,exactKnown:!missingFacts.length&&items.every(i=>i.amount!==null)&&reason===null,pendingReason:reason};
}
