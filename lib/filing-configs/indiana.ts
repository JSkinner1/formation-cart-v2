import type {FilingConfig,FilingField} from "../filing-schema";
const index="https://www.in.gov/sos/business/division-forms/business-forms/";
const newRules="https://www.in.gov/sos/business/hb-1593-and-hb-1666-filing-process-changes";
const addressDisclosure="https://forms.in.gov/Download.aspx?id=16982";
const forms=[
 ["LLC","Articles of Organization 49459","https://forms.in.gov/download.aspx?id=5674","https://forms.in.gov/Download.aspx?id=16989"],
 ["Corporation","Articles of Incorporation 4159","https://forms.in.gov/download.aspx?id=4655","https://forms.in.gov/Download.aspx?id=16996"],
 ["Nonprofit","Articles of Incorporation 4162","https://forms.in.gov/download.aspx?id=4658","https://forms.in.gov/Download.aspx?id=16998"],
] as const;
export const indiana:FilingConfig[]=forms.map(([entity,filingDocument,older,current])=>{
 const nonprofit=entity==="Nonprofit",llc=entity==="LLC",agentSection=nonprofit?"Article IV":"Article II";
 const field=(id:string,label:string,type:FilingField["type"],sourceSection:string,overrides:Partial<FilingField>={}):FilingField=>({id,label,type,required:true,sourceUrl:older,sourceSection,...overrides});
 return {jurisdiction:"IN",entity,filingDocument,officialSources:[index,older,current,newRules,addressDisclosure],reviewedAt:"2026-12-13",status:"unverified",fields:[
 field("businessName","Proposed legal name","text","Article I"),
 field("principalAddress","Principal office address","address","Article I"),
 field("fullyRemote","Does the business conduct all business remotely?","boolean","HB 1593; effective January 1, 2026",{sourceUrl:newRules}),
 field("usesCmra","Will a commercial mail receiving agency address appear on the business filing?","boolean","HB 1593; required address disclosures",{sourceUrl:newRules}),
 field("agentType","Registered agent classification","choice",agentSection,{options:["Commercial","Noncommercial"]}),
 field("agentName","Registered agent name","text",agentSection),
 field("agentAddress","Indiana noncommercial agent street address","address",agentSection,{addressState:"IN",streetOnly:true,requiredWhen:{field:"agentType",equals:"Noncommercial"}}),
 field("agentEmail","Optional agent service-of-process email","email",agentSection,{required:false}),
 field("agentConsent","Confirm registered agent consent","authorization",agentSection),
 ...(llc?[
 field("duration","LLC duration","choice","Article III",{options:["Perpetual","Fixed dissolution date"]}),
 field("dissolutionDate","Latest dissolution date","date","Article III",{requiredWhen:{field:"duration",equals:"Fixed dissolution date"}}),
 field("managerManaged","Will managers manage the LLC?","boolean","Article IV"),
 field("singleMember","Single-member LLC","boolean","Article IV",{required:false}),
 field("signers","Filing signer name and title","people","Signature",{personTitle:true,min:1})
 ]:nonprofit?[
 field("purpose","Nonprofit purposes","text","Article II"),
 field("nonprofitType","Nonprofit classification","choice","Article III",{options:["Public benefit","Religious","Mutual benefit"]}),
 field("hasMembers","Will the nonprofit have members?","boolean","Article V"),
 field("incorporators","Incorporator names and addresses","people","Article VI",{personAddress:true,min:1})
 ]:[
 field("authorizedShares","Authorized shares","number","Article III",{integer:true,min:1}),
 field("shareProvisions","Additional share classes, rights and preferences, if applicable","text","Article III",{required:false}),
 field("incorporators","Incorporator names and addresses","people","Article IV",{personAddress:true,min:1}),
 field("signers","Filing signers and titles","people","Signature",{personTitle:true,min:1})
 ])
 ],additionalRequirements:["Candidate mapping from indexed May 2024 state-form text only. December 13, 2026 retry of current forms and 9900382 failed; do not activate. Official HB 1593 guidance confirms new remote-business address privacy option and CMRA disclosures effective January 1, 2026. Staff must review actual current private/public address disclosure fields and avoid putting sensitive contact data on public filings.","Review current form and INBiz prompts including new contact-address/CMRA disclosure Form 9900382; verify applicability, preparer fields, signature and all required addresses.",...(nonprofit?["Obtain current second page and confirm Article VII, dissolution language and signature before enabling."]:[]),...(llc?["Confirm rural-route exception and current principal office address rules."]:[])]};
});
