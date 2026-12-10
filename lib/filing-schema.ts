import type { EntityType } from "./pricing";

export type FilingField = {
  id: string;
  label: string;
  type: "text" | "address" | "number" | "choice" | "boolean" | "people" | "authorization" | "date" | "email";
  required: boolean;
  sourceUrl: string;
  sourceSection: string;
  options?: string[];
  requiredWhen?: { field: string; equals: string | boolean };
  min?: number;
  max?: number;
  integer?: boolean;
  addressState?: string;
  streetOnly?: boolean;
  pattern?: string;
  help?: string;
  sameAs?: string;
  personAddress?: boolean;
  personTitle?: boolean;
};

export type FilingConfig = {
  jurisdiction: string;
  entity: EntityType;
  filingDocument: string;
  officialSources: string[];
  reviewedAt: string;
  status?: "verified" | "unverified";
  fields: FilingField[];
  additionalRequirements: string[];
};

export function isFieldVisible(field: FilingField, answers: Record<string, unknown>): boolean {
  return !field.requiredWhen || answers[field.requiredWhen.field] === field.requiredWhen.equals;
}
