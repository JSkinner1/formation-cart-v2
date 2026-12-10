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

export const formationRequirements: FormationRequirements[] = STATES.flatMap(([jurisdiction]) =>
  ENTITY_TYPES.map(entity => {
    const fee = fees.get(`${jurisdiction}/${entity}`);
    const config = configKeys.get(`${jurisdiction}/${entity}`);
    return {
      jurisdiction,
      entity,
      status: config?.status ?? "unverified",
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
  return Boolean(record?.status === "verified" && record.reviewedAt && record.filingDocument &&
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
