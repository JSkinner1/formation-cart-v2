import type { FilingConfig, FilingField } from "../filing-schema";

const faq = "https://www.sos.ms.gov/business-services/business-faqs";
const filingGuide = "https://www.sos.ms.gov/sites/default/files/business-services/New%20Filing%20System.pdf";
const agentGuide="https://www.sos.ms.gov/business-services-external-affairs/registered-agents";
const agentLaw="https://law.justia.com/codes/mississippi/title-79/chapter-35/section-79-35-5/";
const lawByEntity={LLC:"https://law.justia.com/codes/mississippi/title-79/chapter-29/article-2/section-79-29-201/",Corporation:"https://law.justia.com/codes/mississippi/title-79/chapter-4/article-2/section-79-4-2-02/",Nonprofit:"https://law.justia.com/codes/mississippi/title-79/chapter-11/mississippi-nonprofit-corporation-act/section-79-11-137/"};
const nonprofitGuide="https://www.sos.ms.gov/business-services/non-profits/non-profit-requirements";
const officialFees = "https://www.sos.ms.gov/content/documents/Business/Services%20%26%20Fees%20Document.pdf";

function guideField(id: string, label: string, type: FilingField["type"], section: string, overrides: Partial<FilingField> = {}): FilingField {
  return { id, label, type, sourceSection: section, sourceUrl: filingGuide, required: true, ...overrides };
}

export const mississippi: FilingConfig[] = ([
  ["LLC", "Certificate of Formation of MS LLC"],
  ["Corporation", "Articles of Incorporation of a Mississippi For-Profit Corporation"],
  ["Nonprofit", "Articles of Incorporation of a Mississippi Nonprofit Corporation"],
] as const).map(([entity, filingDocument]) => ({
  jurisdiction: "MS", entity, filingDocument, reviewedAt: "2026-12-13", status: "verified",
  officialSources: [faq, filingGuide, officialFees,agentGuide,agentLaw,lawByEntity[entity],...(entity==="Nonprofit"?[nonprofitGuide]:[])],
  fields: [
    guideField("businessName", "Entity name for Mississippi availability review", "text", "Formation name availability screen"),
    guideField("businessEmail", "Business email address", "email", "Formation validation screen"),
    guideField("agentType", "Registered agent selection", "choice", "Registered Agent screen", {
      options: ["Noncommercial registered agent", "Commercial registered agent"],
    }),
    guideField("agentName", "Noncommercial registered agent’s individual or entity legal name", "text", "Registered Agent screen", {
      requiredWhen: { field: "agentType", equals: "Noncommercial registered agent" },
    }),
    guideField("agentAddress", "Noncommercial registered agent’s Mississippi physical street address", "address", "Registered Agent screen", {
      addressState: "MS", streetOnly: true, requiredWhen: { field: "agentType", equals: "Noncommercial registered agent" },
    }),
    guideField("commercialAgent", "Commercial agent selected from the state listing", "text", "Find Commercial Registered Agents", {
      requiredWhen: { field: "agentType", equals: "Commercial registered agent" },
    }),
    guideField("agentEmail","Noncommercial registered agent email","email","Miss. Code § 79-35-5(a)(2)",{sourceUrl:agentLaw,requiredWhen:{field:"agentType",equals:"Noncommercial registered agent"}}),
    guideField("agentConsent","Confirm agent was notified, provided the forwarding address and agreed to serve","authorization","Miss. Code § 79-35-5(b)",{sourceUrl:agentLaw}),
    guideField("forwardingAddress","Company forwarding address provided to the registered agent","address","Miss. Code § 79-35-5(b)",{sourceUrl:agentLaw}),
    guideField("effectiveDate","Future effective date if elected","date","Business Details",{required:false}),
    ...(entity==="LLC"?[
      guideField("fixedDissolution","Will the LLC have a specified dissolution date?","boolean","§ 79-29-201(1)(c)",{sourceUrl:lawByEntity.LLC}),
      guideField("dissolutionDate","Latest dissolution date","date","§ 79-29-201(1)(c)",{sourceUrl:lawByEntity.LLC,requiredWhen:{field:"fixedDissolution",equals:true}}),
      guideField("effectiveTime","Delayed effective time if elected","text","§ 79-29-201(3)",{sourceUrl:lawByEntity.LLC,required:false}),
    ]:[
      guideField("incorporators","Names and addresses of each incorporator","people","Required articles contents",{sourceUrl:lawByEntity[entity],personAddress:true,min:1}),
      guideField("initialDirectors","Names and addresses of initial directors, if included","people","Optional articles contents",{sourceUrl:lawByEntity[entity],personAddress:true,required:false}),
    ]),
    ...(entity==="Corporation"?[
      guideField("authorizedShares","Total authorized shares","number","§ 79-4-2.02(a)(2)",{sourceUrl:lawByEntity.Corporation,integer:true,min:1}),
      guideField("multipleClasses","Authorize more than one share class or series?","boolean","§ 79-4-2.02(a)(2)",{sourceUrl:lawByEntity.Corporation}),
      guideField("shareTerms","Each class or series, share count, rights and preferences","text","§ 79-4-2.02(a)(2)",{sourceUrl:lawByEntity.Corporation,requiredWhen:{field:"multipleClasses",equals:true}}),
      guideField("purpose","Specific corporate purpose, if included","text","§ 79-4-2.02(b)",{sourceUrl:lawByEntity.Corporation,required:false}),
    ]:[]),
    ...(entity==="Nonprofit"?[
      guideField("perpetual","Will the nonprofit have perpetual duration?","boolean","§ 79-11-137(1)(b)",{sourceUrl:lawByEntity.Nonprofit}),
      guideField("duration","Period of duration","text","§ 79-11-137(1)(b)",{sourceUrl:lawByEntity.Nonprofit,requiredWhen:{field:"perpetual",equals:false}}),
      guideField("purpose","Initial planned primary nonprofit activity","text","§ 79-11-137(1)(e)",{sourceUrl:lawByEntity.Nonprofit}),
      guideField("contactName","Nonprofit correspondence contact","text","§ 79-11-137(1)(f)",{sourceUrl:lawByEntity.Nonprofit}),
      guideField("contactPhone","Nonprofit correspondence phone","text","§ 79-11-137(1)(f)",{sourceUrl:lawByEntity.Nonprofit}),
      guideField("contactAddress","Nonprofit business or mailing address","address","§ 79-11-137(1)(f)",{sourceUrl:lawByEntity.Nonprofit}),
    ]:[]),
    guideField("additionalProvisions","Other permitted provisions or attachment details, if any","text","Optional articles contents",{sourceUrl:lawByEntity[entity],required:false}),
    guideField("signers", "Filing signer names, titles and street addresses", "people", "Signature screen", {
      personAddress: true, personTitle: true,min:1,
    }),
  ],
  additionalRequirements: [
    "Obtain the filer’s electronic signature and confirmation that the agent was notified, received an address for the company and agreed to serve.",
    "Staff-reviewed statutory intake mapped against the published 2025 code text (Justia reproduction), current Secretary of State agent guidance and official training PDF. Current authenticated entity-specific screens were not inspected; staff must confirm every mandatory portal field, address, signer role, signature, attachments and delayed effective date limit before actual filing. Verify nonprofit tax-exemption and charitable registration requirements separately. No automatic filing.",
  ],
}));
