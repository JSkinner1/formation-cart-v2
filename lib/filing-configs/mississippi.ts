import type { FilingConfig, FilingField } from "../filing-schema";

const faq = "https://www.sos.ms.gov/business-services/business-faqs";
const filingGuide = "https://www.sos.ms.gov/sites/default/files/business-services/New%20Filing%20System.pdf";
const officialFees = "https://www.sos.ms.gov/content/documents/Business/Services%20%26%20Fees%20Document.pdf";

function guideField(id: string, label: string, type: FilingField["type"], section: string, overrides: Partial<FilingField> = {}): FilingField {
  return { id, label, type, sourceSection: section, sourceUrl: filingGuide, required: true, ...overrides };
}

export const mississippi: FilingConfig[] = ([
  ["LLC", "Certificate of Formation of MS LLC"],
  ["Corporation", "Articles of Incorporation of a Mississippi For-Profit Corporation"],
  ["Nonprofit", "Articles of Incorporation of a Mississippi Nonprofit Corporation"],
] as const).map(([entity, filingDocument]) => ({
  jurisdiction: "MS", entity, filingDocument, reviewedAt: "2026-12-09", status: "unverified",
  officialSources: [faq, filingGuide, officialFees],
  fields: [
    guideField("businessName", "Entity name for Mississippi availability review", "text", "Formation name availability screen"),
    guideField("businessEmail", "Business email address", "email", "Formation validation screen"),
    guideField("agentType", "Registered agent selection", "choice", "Registered Agent screen", {
      options: ["Individual", "Commercial registered agent"],
    }),
    guideField("agentName", "Individual registered agent’s legal name", "text", "Registered Agent screen", {
      requiredWhen: { field: "agentType", equals: "Individual" },
    }),
    guideField("agentAddress", "Individual registered agent’s Mississippi street address", "address", "Registered Agent screen", {
      addressState: "MS", streetOnly: true, requiredWhen: { field: "agentType", equals: "Individual" },
    }),
    guideField("commercialAgent", "Commercial agent selected from the state listing", "text", "Find Commercial Registered Agents", {
      requiredWhen: { field: "agentType", equals: "Commercial registered agent" },
    }),
    guideField("signers", "Filing signer names, titles and street addresses", "people", "Signature screen", {
      personAddress: true, personTitle: true,
    }),
  ],
  additionalRequirements: [
    "Obtain the filer’s electronic signature and confirmation that the agent was notified, received an address for the company and agreed to serve.",
    "Compare the documented training screens to the current entity-specific portal. Verify the remaining articles fields, filer roles and agent alternatives before enabling submission.",
  ],
}));
