import { STATES, ENTITY_TYPES } from "./pricing";
import feeData from "../data/formation-fees.json";
import type { FeeMatrix } from "./fee-matrix";
const fees = feeData as unknown as FeeMatrix;
export type FilingField = {
 id: string;
 label: string;
 type: "text" | "address" | "number" | "choice" | "boolean" | "people" | "authorization";
 required: boolean;
 options?: string[];
 requiredWhen?: { field: string; equals: string };
 sourceUrl: string;
 sourceSection: string;
};
export type FormationRequirements = {
 jurisdiction: string;
 entity: string;
 status: "unverified" | "verified";
 officialSources: string[];
 reviewedAt: string | null;
 filingDocument: string | null;
 fields: FilingField[];
 additionalRequirements: string[];
 feeResearch?: { status: string; sources: string[]; inputs: NonNullable<FeeMatrix[string]["LLC"]>["requiredInputs"]; manualReview: string[] };
};
export const formationRequirements: FormationRequirements[] = STATES.flatMap(([jurisdiction]) =>
 ENTITY_TYPES.map(entity => {
 const fee=fees[jurisdiction]?.[entity];
 return {jurisdiction,entity,status:"unverified" as const,officialSources:[],reviewedAt:null,filingDocument:null,fields:[],additionalRequirements:[],feeResearch:fee?{status:fee.status,sources:[...new Set(fee.components.map(c=>c.sourceUrl))],inputs:fee.requiredInputs??[],manualReview:fee.components.flatMap(c=>"resolution" in c?[c.explanation]:[])}:undefined};
 })
);
export function getFormationRequirements(jurisdiction:string,entity:string){
 return formationRequirements.find(r=>r.jurisdiction===jurisdiction&&r.entity===entity);
}
export function isFilingQuestionnaireReady(jurisdiction:string,entity:string):boolean {
 const r=getFormationRequirements(jurisdiction,entity);
 return Boolean(r && r.status==="verified" && r.reviewedAt && r.filingDocument && r.officialSources.length && r.fields.length && r.fields.every(f=>f.sourceUrl && f.sourceSection));
}
