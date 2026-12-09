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
const californiaLLC=formationRequirements.find(r=>r.jurisdiction==="CA"&&r.entity==="LLC");
if(californiaLLC) Object.assign(californiaLLC,{"filingDocument":"Articles of Organization LLC-1 (rev 11/2023)","officialSources":["https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf","https://www.sos.ca.gov/business-programs/business-entities/faqs"],"reviewedAt":"2026-12-09","fields":[{"id":"businessName","label":"Proposed LLC legal name","type":"text","required":true,"sourceUrl":"https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf","sourceSection":"LLC-1 item 1"},{"id":"principalAddress","label":"Principal office street address (no PO box)","type":"address","required":true,"sourceUrl":"https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf","sourceSection":"LLC-1 item 2a"},{"id":"mailingAddress","label":"Mailing address if different","type":"address","required":false,"sourceUrl":"https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf","sourceSection":"LLC-1 item 2b"},{"id":"agentType","label":"Agent type","type":"choice","required":true,"sourceUrl":"https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf","sourceSection":"LLC-1 item 3","options":["Individual","Registered corporation"]},{"id":"agentName","label":"Individual agent full legal name","type":"text","required":true,"sourceUrl":"https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf","sourceSection":"LLC-1 item 3a","requiredWhen":{"field":"agentType","equals":"Individual"}},{"id":"agentAddress","label":"California agent street address (no PO box)","type":"address","required":true,"sourceUrl":"https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf","sourceSection":"LLC-1 item 3b","requiredWhen":{"field":"agentType","equals":"Individual"}},{"id":"corporateAgent","label":"Registered corporate agent legal name","type":"text","required":true,"sourceUrl":"https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf","sourceSection":"LLC-1 item 3c","requiredWhen":{"field":"agentType","equals":"Registered corporation"}},{"id":"management","label":"Management structure","type":"choice","required":true,"sourceUrl":"https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf","sourceSection":"LLC-1 item 4","options":["One manager","More than one manager","All LLC members"]},{"id":"organizerName","label":"Organizer printed legal name","type":"text","required":true,"sourceUrl":"https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf","sourceSection":"LLC-1 item 6"}],"additionalRequirements":["Use the statutory purpose statement without alteration.","Obtain actual authorized organizer signature and certification before filing; intake is not a signed filing.","Confirm current online filing prompts and any additional provisions before enabling submission."]});
// Candidate research inputs are not verified filing requirements.
export function getResearchQueue(){
 return formationRequirements.map(r=>({
 jurisdiction:r.jurisdiction,entity:r.entity,
 status:r.status, mappedFields:r.fields.length,
 sourceCandidates:[...new Set([...r.officialSources,...(r.feeResearch?.sources??[])])],
 feeInputs:r.feeResearch?.inputs??[],
 manualReview:r.feeResearch?.manualReview??[],
 missing:["Official current formation form and instructions","Online filing requirements","Conditional field and signature validation"].filter(()=>r.status!=="verified")
 }));
}
export function getFormationRequirements(jurisdiction:string,entity:string){
 return formationRequirements.find(r=>r.jurisdiction===jurisdiction&&r.entity===entity);
}
export function isFilingQuestionnaireReady(jurisdiction:string,entity:string):boolean {
 const r=getFormationRequirements(jurisdiction,entity);
 return Boolean(r && r.status==="verified" && r.reviewedAt && r.filingDocument && r.officialSources.length && r.fields.length && r.fields.every(f=>f.sourceUrl && f.sourceSection));
}
