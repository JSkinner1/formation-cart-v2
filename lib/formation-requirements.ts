import feeData from "../data/formation-fees.json";
import type { StateEntityFeeRecord } from "./fee-matrix";
import { coastal } from "./filing-configs/coastal";
import { indiana } from "./filing-configs/indiana";
import { east } from "./filing-configs/east";
import { mississippi } from "./filing-configs/mississippi";
import { newJersey } from "./filing-configs/new-jersey";
import { newMexico } from "./filing-configs/new-mexico";
import { northern } from "./filing-configs/northern";
import { pennsylvania } from "./filing-configs/pennsylvania";
import { south } from "./filing-configs/south";
import { west } from "./filing-configs/west";
import type { FilingConfig, FilingField } from "./filing-schema";
import { validateFields } from "./filing-validation";
import { ENTITY_TYPES, STATES } from "./pricing";

export type { FilingField } from "./filing-schema";

export type FormationRequirements = {
  jurisdiction: string;
  entity: string;
  status: "unverified" | "verified";
  intakeMode: "verified" | "supplemental-staff-review" | "gated";
  officialSources: string[];
  reviewedAt: string | null;
  filingDocument: string | null;
  fields: FilingField[];
  additionalRequirements: string[];
  feeResearch?: {
    status: string;
    sources: string[];
    inputs: StateEntityFeeRecord["requiredInputs"];
    manualReview: string[];
  };
};

const fees = new Map((feeData.records as unknown as Array<StateEntityFeeRecord & { blockers?: string[] }>).map(record =>
  [`${record.stateCode}/${record.entityType}`, record],
));
const configKeys = new Map<string, FilingConfig>();
for (const config of [...coastal, ...east, ...indiana, ...mississippi, ...newJersey, ...newMexico, ...northern, ...pennsylvania, ...south, ...west]) {
  const key = `${config.jurisdiction}/${config.entity}`;
  if (configKeys.has(key)) throw new Error(`Duplicate filing configuration: ${key}`);
  if (!STATES.some(([code]) => code === config.jurisdiction) || !ENTITY_TYPES.includes(config.entity)) {
    throw new Error(`Unsupported filing configuration: ${key}`);
  }
  configKeys.set(key, config);
}

// Explicit intake-only exceptions. Do not promote these records to source-verified.
const supplementalIntake = new Set(["AZ/Corporation","AZ/Nonprofit","IN/LLC","IN/Corporation","IN/Nonprofit","SC/Corporation","SC/Nonprofit"]);

export const formationRequirements: FormationRequirements[] = STATES.flatMap(([jurisdiction]) =>
  ENTITY_TYPES.map(entity => {
    const fee = fees.get(`${jurisdiction}/${entity}`);
    const config = configKeys.get(`${jurisdiction}/${entity}`);
    return {
      jurisdiction,
      entity,
      status: config?.status ?? "unverified",
      intakeMode: config?.status === "verified" ? "verified" : supplementalIntake.has(`${jurisdiction}/${entity}`) && config ? "supplemental-staff-review" : "gated",
      officialSources: config?.officialSources ?? [],
      reviewedAt: config?.reviewedAt ?? null,
      filingDocument: config?.filingDocument ?? null,
      fields: config?.fields ?? [],
      additionalRequirements: config?.additionalRequirements ?? [],
      feeResearch: fee && {
        status: fee.status,
        sources: [...new Set(fee.components.map(component => component.sourceUrl))],
        inputs: fee.requiredInputs ?? [],
        manualReview: [...new Set([
          ...(fee.blockers ?? []),
          ...fee.components.flatMap(component => "resolution" in component ? [component.explanation] : []),
        ])],
      },
    };
  }),
);

export function getResearchQueue() {
  return formationRequirements.map(record => ({
    jurisdiction: record.jurisdiction,
    entity: record.entity,
    status: record.status,
    intakeMode: record.intakeMode,
    mappedFields: record.fields.length,
    sourceCandidates: [...new Set([...record.officialSources, ...(record.feeResearch?.sources ?? [])])],
    feeInputs: record.feeResearch?.inputs ?? [],
    manualReview: record.feeResearch?.manualReview ?? [],
    missing: record.status === "verified" ? [] : [
      ...(record.filingDocument ? [] : ["Official current formation form and instructions"]),
      "Confirm all applicable fields, conditions, signature requirements and filing channel",
    ],
  }));
}

export function getFormationRequirements(jurisdiction: string, entity: string) {
  return formationRequirements.find(record => record.jurisdiction === jurisdiction && record.entity === entity);
}

export function isFilingQuestionnaireReady(jurisdiction: string, entity: string): boolean {
  const record = getFormationRequirements(jurisdiction, entity);
  return Boolean(record && record.intakeMode !== "gated" && record.reviewedAt && record.filingDocument &&
    record.officialSources.length && record.fields.length &&
    record.fields.every(field => field.sourceUrl && field.sourceSection && record.officialSources.includes(field.sourceUrl)));
}

export function validateFilingAnswers(jurisdiction: string, entity: string, input: unknown, { complete }: { complete: boolean }) {
  const record = getFormationRequirements(jurisdiction, entity);
  if (!record || (complete && !isFilingQuestionnaireReady(jurisdiction, entity))) {
    return { answers: {}, errors: { questionnaire: "Intake for this jurisdiction and entity is pending filing requirements review." } };
  }
  return validateFields(record.fields, input, complete);
}

export type SupplementalTask = { id: string; label: string; sourceUrl: string };
export const SUPPLEMENTAL_REVIEW_VERSION = "2026-12-13-v1";

// Only non-sensitive task labels and a staff attestation are stored. Actual
// signatures, private disclosures and identifiers must be handled separately.
export function supplementalFilingTasks(jurisdiction: string, entity: string, answers: Record<string, unknown>): SupplementalTask[] {
  if (!supplementalIntake.has(`${jurisdiction}/${entity}`)) return [];
  if (jurisdiction === "AZ") return [
    {id:"az-disclosure",label:"Review signed C003 from every required incorporator and any applicable C004/C005 or additional signatures; confirm changes and filing eligibility.",sourceUrl:"https://www.azcc.gov/corporations/forms"},
  ];
  if (jurisdiction === "IN") return [
    {id:"in-private-review",label:"Verify current Indiana forms, private cover-page handling and actual filing signature; keep nonpublic data out of public articles.",sourceUrl:"https://www.in.gov/sos/business/division-forms/business-forms/"},
    ...(answers.fullyRemote !== false ? [{id:"in-remote-disclosure",label:"Resolve remote-office election and obtain applicable signed State Form 9900382 through the separate nonpublic process.",sourceUrl:"https://www.in.gov/sos/business/hb-1593-and-hb-1666-filing-process-changes"}] : []),
    ...(entity !== "LLC" && answers.usesCmra !== false ? [{id:"in-cmra-disclosure",label:"Resolve CMRA election for every affected incorporator and obtain applicable separate address disclosure.",sourceUrl:"https://www.in.gov/sos/business/hb-1593-and-hb-1666-filing-process-changes"}] : []),
  ];
  return [
    {id:"sc-articles",label:entity==="Corporation"?"Confirm actual dated certification by a licensed South Carolina attorney, registered agent consent and incorporator signatures.":"Confirm nonprofit classification, dissolution provisions, registered agent consent and required signatures.",sourceUrl:"https://sos.sc.gov/faqs-about-business-entities/"},
    ...(entity==="Corporation" || answers.politicalAssociation !== false ? [{id:"sc-cl1",label:"Verify completed and signed CL-1, restricted identifier handling, applicable license fee and reconciliation with the quoted formation price.",sourceUrl:"https://dor.sc.gov/sites/dor/files/forms/CL1.pdf"}] : []),
  ];
}

export function supplementalClearanceValid(tasks: SupplementalTask[], value: unknown): boolean {
  if (!tasks.length) return true;
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return r.version===SUPPLEMENTAL_REVIEW_VERSION && typeof r.staffId==="string" && !!r.staffId &&
    typeof r.at==="string" && Number.isFinite(Date.parse(r.at)) &&
    typeof r.reference==="string" && !!r.reference.trim() &&
    Array.isArray(r.taskIds) && r.taskIds.length===tasks.length &&
    tasks.every(task => (r.taskIds as unknown[]).includes(task.id));
}
