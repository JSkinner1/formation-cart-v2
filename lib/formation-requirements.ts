import { STATES, ENTITY_TYPES } from "./pricing";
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
};
export const formationRequirements: FormationRequirements[] = STATES.flatMap(([jurisdiction]) =>
 ENTITY_TYPES.map(entity => ({jurisdiction,entity,status:"unverified" as const,officialSources:[],reviewedAt:null,filingDocument:null,fields:[],additionalRequirements:[]}))
);
export function getFormationRequirements(jurisdiction:string,entity:string){
 return formationRequirements.find(r=>r.jurisdiction===jurisdiction&&r.entity===entity);
}
export function isFilingQuestionnaireReady(jurisdiction:string,entity:string):boolean {
 const r=getFormationRequirements(jurisdiction,entity);
 return Boolean(r && r.status==="verified" && r.reviewedAt && r.filingDocument && r.officialSources.length && r.fields.length && r.fields.every(f=>f.sourceUrl && f.sourceSection));
}
