import type { FilingConfig, FilingField } from "../filing-schema";

const law = "https://pub.njleg.state.nj.us/Bills/2012/PL12/50_.PDF";
const portal = "https://www.njportal.com/DOR/BusinessFormation/Home/Welcome";

export const newJersey: FilingConfig[] = [{
  jurisdiction: "NJ", entity: "LLC", filingDocument: "Business Formation – Certificate of Formation",
  officialSources: [law, portal], status: "unverified", reviewedAt: "2026-12-09",
  fields: [
    { id: "businessName", label: "Proposed LLC legal name", type: "text", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(1) and C.42:2C-8" },
    { id: "agentName", label: "Initial registered agent’s legal name", type: "text", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(2)" },
    { id: "agentAddress", label: "New Jersey initial registered office street address", type: "address", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(2)", addressState: "NJ", streetOnly: true },
    { id: "registeredOfficeMailing", label: "Initial registered office mailing address", type: "address", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(2)" },
    { id: "organizers", label: "Organizer legal names", type: "people", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(a), C.42:2C-21(a)(2)" },
    { id: "effectiveDate", label: "Requested delayed effective date, if any", type: "date", required: false, sourceUrl: law, sourceSection: "C.42:2C-22(c)" },
    { id: "additionalProvisions", label: "Other provisions to include in the certificate", type: "text", required: false, sourceUrl: law, sourceSection: "C.42:2C-18(c)" },
  ],
  additionalRequirements: [
    "Confirm that the LLC will have at least one member and obtain the required organizer signature.",
    "Confirm the current Business Formation portal prompts and any additional required agent, contact or filing information.",
  ],
}];

const packet="https://www.nj.gov/treasury/revenue/pdf/NJ_Public_Records_Filing.pdf";
const tax="https://www.nj.gov/treasury/taxation/rsb100.shtml";
function field(id:string,label:string,type:FilingField["type"],section:string,options:Partial<FilingField>={}):FilingField{
 return {id,label,type,required:true,sourceUrl:packet,sourceSection:section,...options};
}
function governance(id:string,label:string,section:string):FilingField[]{
 return [field(id,label,"choice",section,{options:["In bylaws","In certificate"]}),field(id+"Text",label+" — certificate provisions","text",section,{requiredWhen:{field:id,equals:"In certificate"}})];
}
for(const entity of ["Corporation","Nonprofit"] as const){
 const nonprofit=entity==="Nonprofit";
 newJersey.push({jurisdiction:"NJ",entity,filingDocument:"Public Records Filing for New Business Entity — domestic "+entity,officialSources:[packet,portal,tax],reviewedAt:"2026-12-10",status:"unverified",fields:[
 field("businessName","Proposed corporation name","text","Item 1"),
 field("purpose","Business or nonprofit purpose","text","Item 3",{required:nonprofit}),
 ...(!nonprofit?[field("authorizedShares","Total authorized shares","number","Item 4",{integer:true,min:1})]:[]),
 field("duration","Duration if not perpetual","text","Item 5",{required:false}),
 field("agentName","Registered agent name","text","Item 8"),
 field("agentAddress","New Jersey registered office street address","address","Item 8",{addressState:"NJ",streetOnly:true}),
 field("principalAddress","Principal business address","address","Item 8"),
 field(nonprofit?"trustees":"directors",nonprofit?"Initial trustees (at least three)":"Initial directors (at least one)","people","Item 9",{min:nonprofit?3:1,personAddress:true}),
 field("incorporators","Incorporators and addresses","people","Item 10",{min:1,personAddress:true}),
 field("signers","Incorporator signers and titles","people","Signature requirements",{min:1,personTitle:true}),
 field("authorization","Confirm authority and accuracy for filing","authorization","Signature requirements"),
 ...(nonprofit?[
 field("hasMembers","Will the nonprofit have members?","boolean","Item 11A.1a"),
 field("memberQualification","Location of membership qualifications","choice","Item 11A.1a",{options:["In bylaws","In certificate"],requiredWhen:{field:"hasMembers",equals:true}}),
 field("memberQualificationText","Membership qualifications in certificate","text","Item 11A.1a",{requiredWhen:{field:"memberQualification",equals:"In certificate"}}),
 ...governance("memberRights","Membership class rights and restrictions","Item 11A.1b"),
 ...governance("trusteeElection","Trustee election procedure","Item 11A.2"),
 ...governance("assetDistribution","Asset distribution on dissolution","Item 11A.3")
 ]:[])
 ],additionalRequirements:["Obtain the actual incorporator signatures; confirm all signers are incorporators.","Confirm the current online formation prompts against this August 2025 official packet; current online filing channel not yet independently reviewed.","Separate NJ-REG tax registration from formation. Specialized entities require manual review.",...(nonprofit?["Review federal tax-exemption purpose and dissolution wording separately; incorporation is not IRS exemption. Confirm membership-class fields applicability for a nonmember corporation."]:[])]});
}
