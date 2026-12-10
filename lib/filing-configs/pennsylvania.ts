import type { FilingConfig, FilingField } from "../filing-schema";

const guidance = "https://www.pa.gov/agencies/dos/programs/business/types-of-filings-and-registrations/";
const forms = "https://www.pa.gov/agencies/dos/resources/business-resources/forms-and-documents1";
const docket = "https://www.pa.gov/content/dam/copapwp-pagov/en/dos/resources/business/forms/15-134A%20Docketing%20statement%20creation.pdf";
const statute = "https://www.palegis.us/statutes/consolidated/view-statute?txtType=HTM&ttl=15&div=0&chpt=";

function field(sourceUrl: string, sourceSection: string, id: string, label: string, type: FilingField["type"], options: Partial<FilingField> = {}): FilingField {
  return { sourceUrl, sourceSection, id, label, type, required: true, ...options };
}

export const pennsylvania: FilingConfig[] = ([
  ["LLC", "pennsylvania-limited-liability-company", "Certificate of Organization (DSCB:15-8821)", "88", "§ 8821"],
  ["Corporation", "pennsylvania-business-corporations", "Articles of Incorporation – For Profit (DSCB:15-1306)", "13", "§ 1306"],
  ["Nonprofit", "pennsylvania-nonprofit-corporations", "Articles of Incorporation – Nonprofit (DSCB:15-5306/7102)", "53", "§ 5306"],
] as const).map(([entity, page, document, chapter, section]) => {
  const officialGuidance = guidance + page;
  const law = statute + chapter;
  const article = (id: string, label: string, type: FilingField["type"], options?: Partial<FilingField>) =>
    field(law, section, id, label, type, options);
  return {
    jurisdiction: "PA", entity, reviewedAt: "2026-12-09", status: "unverified",
    filingDocument: `${document} and New Entity Docketing Statement (DSCB:15-134A)`,
    officialSources: [officialGuidance, forms, docket, law],
    fields: [
      field(docket, "Item 1", "businessName", "Proposed legal entity name", "text"),
      article("registeredOfficeMethod", "How will you supply the Pennsylvania registered office?", "choice", {
        options: ["Pennsylvania street address", "Commercial registered office provider"],
      }),
      article("registeredOfficeAddress", "Pennsylvania registered office street address", "address", {
        streetOnly: true, addressState: "PA", requiredWhen: { field: "registeredOfficeMethod", equals: "Pennsylvania street address" },
      }),
      article("registeredOfficeProvider", "Contracted commercial registered office provider’s exact name", "text", {
        requiredWhen: { field: "registeredOfficeMethod", equals: "Commercial registered office provider" },
      }),
      ...(entity === "LLC" ? [
        article("organizers", "Organizer legal names", "people"),
        article("companyClassification", "Pennsylvania LLC classification", "choice", {
          options: ["Standard", "Restricted professional", "Benefit"],
        }),
        article("professionalServices", "Restricted professional service or services", "text", {
          requiredWhen: { field: "companyClassification", equals: "Restricted professional" },
        }),
      ] : [
        article("incorporators", "Each incorporator’s legal name and address", "people", { personAddress: true }),
        article("effectiveDate", "Alternate effective date, if requested", "date", { required: false }),
      ]),
      ...(entity === "Corporation" ? [
        article("authorizedShares", "Total authorized shares", "number", { integer: true, min: 1 }),
        article("shareClassTerms", "Class or series terms, if applicable", "text", { required: false }),
      ] : []),
      ...(entity === "Nonprofit" ? [
        article("purpose", "Nonprofit corporate purpose", "text"),
        article("hasMembers", "Will the nonprofit have members?", "boolean"),
        article("capitalStock", "Will the nonprofit be organized on a stock-share basis?", "boolean"),
        article("authorizedShares", "Number and classes of shares authorized", "text", {
          requiredWhen: { field: "capitalStock", equals: true },
        }),
      ] : []),
      field(docket, "Item 2", "taxContactName", "Individual responsible for initial tax reports", "text"),
      field(docket, "Item 2", "taxContactAddress", "Mailing address for the initial tax reports contact", "address"),
      field(docket, "Item 2", "taxContactCounty", "County for the initial tax reports contact’s mailing address", "text"),
      field(docket, "Item 3", "businessActivity", "Description of business activity", "text"),
      field(docket, "Item 5", "fiscalYearEnd", "Fiscal year end (MM/DD)", "text", {
        pattern: "^(?:(?:0[13578]|1[02])/(?:0[1-9]|[12][0-9]|3[01])|(?:0[469]|11)/(?:0[1-9]|[12][0-9]|30)|02/(?:0[1-9]|[12][0-9]))$",
      }),
    ],
    additionalRequirements: [
      "Confirm the exact current articles or certificate filing fields and signatures against the Department of State form before opening submissions.",
      "Prepare the separate docketing statement. Confirm the firm’s FEIN, if available, directly with staff during filing.",
      ...(entity !== "LLC" ? ["Arrange the statutory publication notice with qualifying newspapers and retain proof."] : []),
    ],
  };
});
