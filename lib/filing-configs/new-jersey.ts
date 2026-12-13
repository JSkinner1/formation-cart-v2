import type { FilingConfig, FilingField } from "../filing-schema";

const law = "https://pub.njleg.state.nj.us/Bills/2012/PL12/50_.PDF";
const portal = "https://www.njportal.com/DOR/BusinessFormation/Home/Welcome";
const packet="https://www.nj.gov/treasury/revenue/pdf/NJ_Public_Records_Filing.pdf";
const mailGuide="https://www.njportal.com/dor/faxfiling";

export const newJersey: FilingConfig[] = [{
  jurisdiction: "NJ", entity: "LLC", filingDocument: "Business Formation – Certificate of Formation",
  officialSources: [law, portal, packet, mailGuide], status: "verified", reviewedAt: "2026-12-13",
  fields: [
    { id: "businessName", label: "Proposed LLC legal name", type: "text", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(1) and C.42:2C-8" },
    { id: "agentName", label: "Initial registered agent’s legal name", type: "text", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(2)" },
    { id: "agentAddress", label: "New Jersey initial registered office street address", type: "address", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(2)", addressState: "NJ", streetOnly: true },
    { id: "registeredOfficeMailing", label: "Initial registered office mailing address", type: "address", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(2)" },
    field("purpose","Brief business purpose","text","Item 3"),
    field("duration","Duration if not perpetual","text","Item 5",{required:false}),
    field("principalAddress","Main business address","address","Item 8"),
    field("agentConsent","Confirm the registered agent has agreed to serve","authorization","Item 8"),
    field("signers","Authorized representative name and title","people","Signature requirements",{min:1,personTitle:true}),
    field("authorization","Confirm authority and accuracy for filing","authorization","Signature requirements"),
    ...returnDetails(),
    { id: "organizers", label: "Organizer legal names", type: "people", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(a), C.42:2C-21(a)(2)" },
    { id: "effectiveDate", label: "Requested delayed effective date, if any", type: "date", required: false, sourceUrl: law, sourceSection: "C.42:2C-22(c)" },
    { id: "additionalProvisions", label: "Other provisions to include in the certificate", type: "text", required: false, sourceUrl: law, sourceSection: "C.42:2C-18(c)" },
  ],
  additionalRequirements: [
    "Confirm that the LLC will have at least one member and obtain the required organizer signature.",
    "Reviewed official August 2025 Public Records Filing packet and statutory LLC requirements. Staff-reviewed paper or document-upload preparation only; obtain actual authorized representative signature and date. Do not assume the authenticated formation portal has identical prompts. Separate NJ-REG tax registration from formation; do not publish tax identifiers.",
  ],
}];


const tax="https://www.nj.gov/treasury/taxation/rsb100.shtml";
function field(id:string,label:string,type:FilingField["type"],section:string,options:Partial<FilingField>={}):FilingField{
 return {id,label,type,required:true,sourceUrl:packet,sourceSection:section,...options};
}
function returnDetails():FilingField[]{
 return [field("returnName","Filing correspondence recipient","text","General instructions, delivery/return"),field("returnAddress","Return mailing address","address","General instructions, delivery/return"),field("filingContactPhone","Contact telephone, if provided","text","General instructions, delivery/return",{required:false})];
}
function governance(id:string,label:string,section:string):FilingField[]{
 return [field(id,label,"choice",section,{options:["In bylaws","In certificate"]}),field(id+"Text",label+" — certificate provisions","text",section,{requiredWhen:{field:id,equals:"In certificate"}})];
}
for(const entity of ["Corporation","Nonprofit"] as const){
 const nonprofit=entity==="Nonprofit";
 newJersey.push({jurisdiction:"NJ",entity,filingDocument:"Public Records Filing for New Business Entity — domestic "+entity,officialSources:[packet,portal,tax,mailGuide],reviewedAt:"2026-12-13",status:"verified",fields:[
 field("businessName","Proposed corporation name","text","Item 1"),
 field("purpose","Business or nonprofit purpose","text","Item 3",{required:nonprofit}),
 ...(!nonprofit?[field("authorizedShares","Total authorized shares","number","Item 4",{integer:true,min:1})]:[]),
 field("duration","Duration if not perpetual","text","Item 5",{required:false}),
 field("agentName","Registered agent name","text","Item 8"),
 field("agentAddress","New Jersey registered office street address","address","Item 8",{addressState:"NJ",streetOnly:true}),
 field("principalAddress","Principal business address","address","Item 8"),
 field("agentConsent","Confirm registered agent agreement","authorization","Item 8"),
 field(nonprofit?"trustees":"directors",nonprofit?"Initial trustees (at least three)":"Initial directors (at least one)","people","Item 9",{min:nonprofit?3:1,personAddress:true}),
 field("incorporators","Incorporators and addresses","people","Item 10",{min:1,personAddress:true}),
 field("signers","Incorporator signers and titles","people","Signature requirements",{min:1,personTitle:true}),
 field("authorization","Confirm authority and accuracy for filing","authorization","Signature requirements"),
 ...returnDetails(),
 ...(nonprofit?[
 field("hasMembers","Will the nonprofit have members?","boolean","Item 11A.1a"),
 field("memberQualification","Location of membership qualifications","choice","Item 11A.1a",{options:["In bylaws","In certificate"],requiredWhen:{field:"hasMembers",equals:true}}),
 field("memberQualificationText","Membership qualifications in certificate","text","Item 11A.1a",{requiredWhen:{field:"memberQualification",equals:"In certificate"}}),
 field("memberRights","Membership class rights and restrictions","choice","Item 11A.1b",{options:["In bylaws","In certificate"],requiredWhen:{field:"hasMembers",equals:true}}),
 field("memberRightsText","Membership class rights and restrictions in certificate","text","Item 11A.1b",{requiredWhen:{field:"memberRights",equals:"In certificate"}}),
 ...governance("trusteeElection","Trustee election procedure","Item 11A.2"),
 ...governance("assetDistribution","Asset distribution on dissolution","Item 11A.3")
 ]:[])
 ],additionalRequirements:["Obtain the actual incorporator signatures; confirm all signers are incorporators.","Official August 2025 Public Records Filing packet reviewed December 13, 2026, including items 1–11. Staff-reviewed document preparation only; reconcile authenticated online prompts if using the portal. The public filing and private tax registration must remain separate.","Separate NJ-REG tax registration from formation. Specialized entities require manual review.",...(nonprofit?["Review federal tax-exemption purpose and dissolution wording separately; incorporation is not IRS exemption. Confirm membership-class fields applicability for a nonmember corporation."]:[])]});
}
