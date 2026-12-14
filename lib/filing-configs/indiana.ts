import type {FilingConfig,FilingField} from "../filing-schema";
const index="https://www.in.gov/sos/business/division-forms/business-forms/";
const newRules="https://www.in.gov/sos/business/hb-1593-and-hb-1666-filing-process-changes";
const addressDisclosure="https://forms.in.gov/Download.aspx?id=16982";
const forms=[
 ["LLC","Articles of Organization 49459 (R12 / 01-26)","https://forms.in.gov/Download.aspx?id=16989"],
 ["Corporation","Articles of Incorporation 4159 (R26 / 01-26)","https://forms.in.gov/Download.aspx?id=16996"],
 ["Nonprofit","Articles of Incorporation 4162 (R22 / 01-26)","https://forms.in.gov/Download.aspx?id=16998"],
] as const;
export const indiana:FilingConfig[]=forms.map(([entity,filingDocument,current])=>{
 const nonprofit=entity==="Nonprofit",llc=entity==="LLC",agentSection=nonprofit?"Article IV":"Article II",incSection=nonprofit?"Article VI":"Article IV";
 const field=(id:string,label:string,type:FilingField["type"],sourceSection:string,overrides:Partial<FilingField>={}):FilingField=>({id,label,type,required:true,sourceUrl:current,sourceSection,...overrides});
 return {jurisdiction:"IN",entity,filingDocument,officialSources:[index,current,newRules,addressDisclosure],reviewedAt:"2026-12-13",status:"unverified",fields:[
 field("businessName","Proposed legal name","text","Article I",{help:llc?"Include Limited Liability Company or its abbreviation.":"Include Corporation, Incorporated, Limited, Company or an abbreviation thereof."}),
 ...(!llc&&!nonprofit?[
 field("corporationType","Corporation type","choice","Articles preamble",{options:["For-profit","Benefit","Professional"]}),
 field("licensedShareholder","Licensed shareholder name and address (one required)","people","Private cover page: professional corporations",{personAddress:true,min:1,max:1,requiredWhen:{field:"corporationType",equals:"Professional"}}),
 field("shareholderProfession","Licensed shareholder profession","text","Private cover page: professional corporations",{requiredWhen:{field:"corporationType",equals:"Professional"}}),
 field("shareholderLicense","Indiana license number","text","Private cover page: professional corporations",{requiredWhen:{field:"corporationType",equals:"Professional"}})
 ]:[]),
 field("fullyRemote","Is all business conducted remotely from a governing person's residence, using a contact address for the principal office?","boolean","Article I",{help:"If yes, State Form 9900382 is required. The principal office line on the articles is left blank; staff must review the separate disclosure."}),
 field("principalAddress","Principal office address","address","Article I",{requiredWhen:{field:"fullyRemote",equals:false}}),
 field("remoteDisclosureAcknowledged","I understand the nonpublic contact address and entity email must be supplied separately to the Secretary of State","authorization","HB 1593; IC 23-0.5-8-4",{sourceUrl:newRules,requiredWhen:{field:"fullyRemote",equals:true},help:"Do not enter the private residence address in a public articles field. This is not State Form 9900382."}),
 field("agentType","Registered agent classification","choice",agentSection,{options:["Commercial","Noncommercial"]}),
 field("agentName","Registered agent name","text",agentSection),
 field("agentAddress","Indiana noncommercial agent street address","address",agentSection,{addressState:"IN",streetOnly:true,requiredWhen:{field:"agentType",equals:"Noncommercial"}}),
 field("agentEmail","Optional agent service-of-process email","email",agentSection,{required:false}),
 field("agentConsent","Confirm registered agent consent","authorization",agentSection),
 ...(llc?[
 field("duration","LLC duration","choice","Article III",{options:["Perpetual","Fixed dissolution date"]}),
 field("dissolutionDate","Latest dissolution date","date","Article III",{requiredWhen:{field:"duration",equals:"Fixed dissolution date"}}),
 field("managerManaged","Will managers manage the LLC?","boolean","Article IV"),
 field("singleMember","Single-member LLC","boolean","Article IV",{required:false})
 ]:nonprofit?[
 field("purpose","Nonprofit purposes","text","Article II",{help:"Specific IRS language may be needed for 501(c) status."}),
 field("nonprofitType","Nonprofit classification","choice","Article III",{options:["Public benefit","Religious","Mutual benefit"]}),
 field("hasMembers","Will the nonprofit have members?","boolean","Article V"),
 field("dissolutionProvisions","Distribution of assets on dissolution or final liquidation","text","Article VII",{help:"Required; review Indiana Code 23-17-22-5 and any applicable IRS language with staff."})
 ]:[
 field("authorizedShares","Authorized shares","number","Article III",{integer:true,min:1}),
 field("multipleClasses","Are there multiple classes or shares with rights and preferences?","boolean","Article III"),
 field("shareProvisions","Exhibit A: share classes, rights and preferences","text","Article III",{requiredWhen:{field:"multipleClasses",equals:true}})
 ]),
 ...(!llc?[
 field("incorporators","Incorporator names and addresses (cannot be amended)","people",incSection,{personAddress:true,min:1}),
 field("usesCmra","Does any incorporator use a commercial mail receiving agency address?","boolean",incSection),
 field("cmraDetails","Identify each affected incorporator and their PMB number","text",incSection,{requiredWhen:{field:"usesCmra",equals:true},help:"State Form 9900382 is required for these addresses; staff must review the separate disclosure."}),
 field("cmraDisclosureAcknowledged","I understand the required customer name, address and contact disclosures must be supplied through the separate nonpublic process","authorization","HB 1593; IC 23-0.5-2.5-3",{sourceUrl:newRules,requiredWhen:{field:"usesCmra",equals:true},help:"Do not enter nonpublic customer address or identification data here."})
 ]:[]),
 field("signers","Filing signer name and title","people","Signature",{personTitle:true,min:1,max:1}),
 field("signerCertification","Confirm information is true and ready for signer review","authorization","Signature",{help:"Intake confirmation is not a signature or state filing."}),
 field("filingContactEmail","Business email for Secretary of State use only","email","Private cover page"),
 field("returnName","Return documents to (name)","text","Private cover page"),
 field("returnAddress","Return document mailing address","address","Private cover page"),
 field("returnPhone","Return contact telephone","text","Private cover page"),
 field("returnEmail","Return contact email if different","email","Private cover page",{required:false})
 ],additionalRequirements:[
 "Base form reviewed against user-supplied official January 2026 PDF on December 13, 2026. Customer intake is available for staff review. Do not approve or file until applicable State Form 9900382 is inspected and private/public field handling is validated.",
 "HB 1593 guidance checked December 13, 2026: the contact address and associated entity email for a qualifying remote entity are nonpublic. CMRA filings require contact email and nonpublic customer information. Acknowledge these requirements in intake; staff must verify the actual supplemental form, disclosures and privacy workflow before filing approval.",
 "The cover page is not part of the public record. Staff must keep private filing contact and professional licensing data out of the public articles. Do not collect undisclosed residential-address details in public fields. Staff must obtain the actual filing signature and date.",
 ...(nonprofit?["Article VII must be completed. Review any applicable IRS and Indiana Department of Revenue qualification requirements; formation alone does not establish tax exemption."]:[]),
 ...(llc?[]:["CMRA and PMB disclosures must be associated with each affected incorporator, and State Form 9900382 supplied as applicable."])
 ]};
});
