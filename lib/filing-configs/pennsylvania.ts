import type { FilingConfig, FilingField } from "../filing-schema";

const guidance = "https://www.pa.gov/agencies/dos/programs/business/types-of-filings-and-registrations/";
const forms = "https://www.pa.gov/agencies/dos/resources/business-resources/forms-and-documents1";
const docket = "https://www.pa.gov/content/dam/copapwp-pagov/en/dos/programs/business/forms/offsite-forms/15-134A_Docketing_statement_creation.pdf";
const llcCertificate = "https://www.pa.gov/content/dam/copapwp-pagov/en/dos/programs/business/forms/offsite-forms/15-8821-Cert-of-Org-Dom-LLC.pdf";
const llcStatute = "https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/15/00.088.021.000..HTM";
const llcSignatures = "https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/15/00.088.023.000..HTM";
const llcGuide = "https://hub.business.pa.gov/Home/HelpCenterDetail/registerapadomesticllc";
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
  const certificate = (id: string, label: string, type: FilingField["type"], item: string, options?: Partial<FilingField>) =>
    field(llcCertificate, item, id, label, type, options);
  return {
    jurisdiction: "PA", entity, reviewedAt: entity === "LLC" ? "2026-12-13" : "2026-12-09", status: "unverified",
    filingDocument: `${document} and New Entity Docketing Statement (DSCB:15-134A)`,
    officialSources: [officialGuidance, forms, docket, law, ...(entity === "LLC" ? [llcCertificate, llcStatute, llcSignatures, llcGuide, "https://hub.business.pa.gov/Home/HelpCenterDetail/StartaNewBusinessinBFS"] : [])],
    fields: [
      entity === "LLC" ? certificate("businessName", "Proposed legal LLC name", "text", "Item 1", { help: "Include a permitted LLC designator; staff checks name availability, restrictions and approvals." }) : field(docket, "Item 1", "businessName", "Proposed legal entity name", "text"),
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
        certificate("registeredOfficeCounty", "Pennsylvania county of registered office or CROP venue", "text", "Item 2(a) or 2(b)"),
        certificate("organizers", "Organizer legal names", "people", "Item 3", { min: 1, help: "Individuals must be at least 18; associations act through an authorized representative. Staff obtains every organizer signature." }),
        certificate("effectiveDateMethod", "When should the LLC become effective?", "choice", "Item 4", { options: ["Upon filing", "Delayed effective date"] }),
        certificate("effectiveDate", "Requested future effective date", "date", "Item 4", { requiredWhen: { field: "effectiveDateMethod", equals: "Delayed effective date" } }),
        certificate("effectiveTime", "Optional effective time (Eastern time, HH:MM, 24-hour)", "text", "Item 4", { required: false, requiredWhen: { field: "effectiveDateMethod", equals: "Delayed effective date" }, pattern: "^(?:[01][0-9]|2[0-3]):[0-5][0-9]$", help: "If omitted, the form instructions specify 12:01 AM. Staff verifies the requested date and time are in the future when delivered." }),
        field(officialGuidance, "LLC purpose", "notForProfitPurpose", "Will the LLC have a purpose other than for profit?", "boolean"),
        field(officialGuidance, "LLC purpose", "purpose", "State the LLC’s non-profit purpose", "text", { requiredWhen: { field: "notForProfitPurpose", equals: true } }),
        article("companyClassification", "Pennsylvania LLC classification", "choice", {
          options: ["Standard", "Restricted professional", "Benefit"],
        }),
        certificate("professionalServices", "Restricted professional service or services", "text", "Item 5", {
          requiredWhen: { field: "companyClassification", equals: "Restricted professional" },
          help: "List all applicable services. Staff matches the selections to the official form and checks licensing or approvals.",
        }),
        certificate("specificPublicBenefit", "Specific public benefit purposes, if any", "text", "Item 6", { required: false, requiredWhen: { field: "companyClassification", equals: "Benefit" } }),
        certificate("additionalProvisions", "Additional certificate provisions, if requested", "text", "Item 7", { required: false }),
        certificate("veteranFeeExemption", "Do you intend to request the veteran/reservist-owned business fee exemption?", "boolean", "Page 1 and general instructions", { help: "Staff verifies eligibility and proof before adjusting any quote; selecting yes does not change the price automatically." }),
        certificate("returnMethod", "Preferred filing correspondence method", "choice", "Page 1 return details", { options: ["Email", "Mail"] }),
        certificate("returnEmail", "Filing correspondence email", "email", "Page 1 return details", { requiredWhen: { field: "returnMethod", equals: "Email" }, help: "The paper form warns that the listed contact details become public record." }),
        certificate("returnName", "Filing correspondence recipient", "text", "Page 1 return details", { requiredWhen: { field: "returnMethod", equals: "Mail" } }),
        certificate("returnAddress", "Filing correspondence mailing address", "address", "Page 1 return details", { requiredWhen: { field: "returnMethod", equals: "Mail" } }),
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
      ...(entity === "LLC" ? [field(docket, "Item 4", "hasFederalTaxId", "Has the LLC already obtained its federal tax ID?", "boolean", { help: "Staff collects the actual identifier through the secure filing workflow, not this questionnaire." })] : []),
      field(docket, "Item 5", "fiscalYearEnd", "Fiscal year end (MM/DD)", "text", {
        pattern: "^(?:(?:0[13578]|1[02])/(?:0[1-9]|[12][0-9]|3[01])|(?:0[469]|11)/(?:0[1-9]|[12][0-9]|30)|02/(?:0[1-9]|[12][0-9]))$",
      }),
    ],
    additionalRequirements: [
      ...(entity === "LLC" ? [
        "Reviewed DSCB:15-8821 (rev. 2/2017), DSCB:15-134A, current 15 Pa.C.S. §§ 8821 and 8823, and the official domestic LLC guide revised November 24, 2026. Paper certificate and docketing fields reviewed on December 13, 2026. The current authenticated Business Filing Services questionnaire has not been inspected; keep intake gated pending reconciliation.",
        "Staff must collect every organizer signature, confirm age or entity authorization, confirm the registered office county and any CROP contract, and verify any delayed effective date before delivery.",
        "Staff must check name restrictions, required approvals, fee-exemption proof, professional classification and the required general benefit statement for benefit companies. Route overlapping special classifications and non-profit-purpose LLCs to staff review.",
        "For portal filings, staff verifies the actual correspondence and return workflow. Do not collect an EIN through this generic questionnaire; use the existing secure staff process for docketing item 4 if applicable.",
      ] : ["Confirm the exact current articles or certificate filing fields and signatures against the Department of State form before opening submissions."]),
      "Prepare the separate docketing statement. Confirm the firm’s FEIN, if available, directly with staff during filing.",
      ...(entity !== "LLC" ? ["Arrange the statutory publication notice with qualifying newspapers and retain proof."] : []),
    ],
  };
});
