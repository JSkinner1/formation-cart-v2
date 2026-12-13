import type { FilingConfig, FilingField } from "../filing-schema";

const guidance = "https://www.pa.gov/agencies/dos/programs/business/types-of-filings-and-registrations/";
const forms = "https://www.pa.gov/agencies/dos/resources/business-resources/forms-and-documents1";
const docket = "https://www.pa.gov/content/dam/copapwp-pagov/en/dos/programs/business/forms/offsite-forms/15-134A_Docketing_statement_creation.pdf";
const llcCertificate = "https://www.pa.gov/content/dam/copapwp-pagov/en/dos/programs/business/forms/offsite-forms/15-8821-Cert-of-Org-Dom-LLC.pdf";
const corpForm = "https://www.pa.gov/content/dam/copapwp-pagov/en/dos/programs/business/forms/offsite-forms/15-1306-Art-of-Incorp-For-Profit.pdf";
const nonprofitForm = "https://www.pa.gov/content/dam/copapwp-pagov/en/dos/programs/business/forms/offsite-forms/15-5306_7102-Art-of-Inc-Dom-Nonprofit.pdf";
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
  const currentForm = entity === "LLC" ? llcCertificate : entity === "Corporation" ? corpForm : nonprofitForm;
  const paper = (id: string, label: string, type: FilingField["type"], item: string, options?: Partial<FilingField>) => field(currentForm, item, id, label, type, options);
  return {
    jurisdiction: "PA", entity, reviewedAt: "2026-12-13", status: "verified",
    filingDocument: `${document} and New Entity Docketing Statement (DSCB:15-134A)`,
    officialSources: [officialGuidance, forms, docket, law, currentForm, ...(entity === "LLC" ? [llcCertificate, llcStatute, llcSignatures, llcGuide, "https://hub.business.pa.gov/Home/HelpCenterDetail/StartaNewBusinessinBFS"] : [])],
    fields: [
      entity === "LLC" ? certificate("businessName", "Proposed legal LLC name", "text", "Item 1", { help: "Include a permitted LLC designator; staff checks name availability, restrictions and approvals." }) : paper("businessName", "Proposed legal entity name", "text", "Item 1"),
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
        paper("registeredOfficeCounty", "Pennsylvania county of registered office or CROP venue", "text", "Item 2"),
        paper("incorporators", "Names of all incorporators", "people", entity === "Corporation" ? "Item 5" : "Item 9", { min: 1 }),
        paper("effectiveDate", "Future effective date, if requested", "date", entity === "Corporation" ? "Item 6" : "Item 10", { required: false }),
        paper("effectiveTime", "Future effective time, if requested (HH:MM Eastern time)", "text", entity === "Corporation" ? "Item 6" : "Item 10", { required: false, pattern: "^(?:[01][0-9]|2[0-3]):[0-5][0-9]$" }),
        paper("additionalProvisions", "Additional articles provisions, if any", "text", entity === "Corporation" ? "Item 7" : "Item 11", { required: false }),
        paper("veteranFeeExemption", "Do you intend to request the veteran/reservist-owned business fee exemption?", "boolean", "Page 1", { help: "Staff confirms eligibility and proof before any fee adjustment." }),
        paper("returnMethod", "Preferred filing correspondence method", "choice", "Page 1", { options: ["Email", "Mail"] }),
        paper("returnEmail", "Filing correspondence email (public record)", "email", "Page 1", { requiredWhen: { field: "returnMethod", equals: "Email" } }),
        paper("returnName", "Filing correspondence recipient", "text", "Page 1", { requiredWhen: { field: "returnMethod", equals: "Mail" } }),
        paper("returnAddress", "Filing correspondence mailing address (public record)", "address", "Page 1", { requiredWhen: { field: "returnMethod", equals: "Mail" } }),
      ]),
      ...(entity === "Corporation" ? [
        paper("corporationType", "Corporation classification", "choice", "Page 1", { options: ["Business", "Statutory close", "Professional", "Management", "Insurance", "Benefit", "Cooperative"] }),
        paper("capitalStock", "Organized on a stock share basis?", "boolean", "Item 4"),
        paper("authorizedShares", "Total authorized shares", "number", "Item 4", { integer: true, min: 1, requiredWhen: { field: "capitalStock", equals: true } }),
        paper("shareClassTerms", "Class or series terms, if applicable", "text", "Item 7", { required: false, requiredWhen: { field: "capitalStock", equals: true } }),
        paper("closeCorporationRestriction", "Confirm statutory close corporation public-offering restriction", "authorization", "Item 8", { requiredWhen: { field: "corporationType", equals: "Statutory close" } }),
        paper("cooperativeBasis", "Cooperative basis", "choice", "Item 9", { options: ["Members", "Shareholders"], requiredWhen: { field: "corporationType", equals: "Cooperative" } }),
        paper("cooperativeCommonBond", "Common bond of cooperative membership", "text", "Item 9", { requiredWhen: { field: "corporationType", equals: "Cooperative" } }),
        paper("specificPublicBenefit", "Specific public benefits, if any", "text", "Item 10", { required: false, requiredWhen: { field: "corporationType", equals: "Benefit" } }),
      ] : []),
      ...(entity === "Nonprofit" ? [
        paper("nonprofitType", "Nonprofit classification", "choice", "Page 1", { options: ["Domestic nonprofit", "Nonprofit cooperative"] }),
        paper("purpose", "Nonprofit corporate purpose", "text", "Item 3"),
        paper("nonprofitAcknowledgment", "Confirm the corporation does not contemplate pecuniary gain or profit", "authorization", "Item 4"),
        paper("capitalStock", "Organized on a stock share basis?", "boolean", "Item 5"),
        paper("authorizedShares", "Aggregate authorized shares", "number", "Item 5", { integer: true, min: 1, requiredWhen: { field: "capitalStock", equals: true } }),
        paper("existingAssociation", "Is an unincorporated association incorporating?", "boolean", "Item 6"),
        paper("associationApproval", "Confirm incorporators are the majority of the properly authorized committee", "authorization", "Item 6", { requiredWhen: { field: "existingAssociation", equals: true } }),
        paper("hasMembers", "Will the nonprofit have members?", "boolean", "Item 7", { requiredWhen: { field: "nonprofitType", equals: "Domestic nonprofit" } }),
        paper("cooperativeBasis", "Cooperative basis", "choice", "Item 8", { options: ["Members", "Shareholders"], requiredWhen: { field: "nonprofitType", equals: "Nonprofit cooperative" } }),
        paper("cooperativeCommonBond", "Common bond of cooperative membership", "text", "Item 8", { requiredWhen: { field: "nonprofitType", equals: "Nonprofit cooperative" } }),
      ] : []),
      field(docket, "Item 2", "taxContactName", "Individual responsible for initial tax reports", "text"),
      field(docket, "Item 2", "taxContactAddress", "Mailing address for the initial tax reports contact", "address"),
      field(docket, "Item 2", "taxContactCounty", "County for the initial tax reports contact’s mailing address", "text"),
      field(docket, "Item 3", "businessActivity", "Description of business activity", "text"),
      field(docket, "Item 4", "hasFederalTaxId", "Has the entity already obtained its federal tax ID?", "boolean", { help: "Staff handles the actual identifier separately; do not enter it here." }),
      field(docket, "Item 5", "fiscalYearEnd", "Fiscal year end (MM/DD)", "text", {
        pattern: "^(?:(?:0[13578]|1[02])/(?:0[1-9]|[12][0-9]|3[01])|(?:0[469]|11)/(?:0[1-9]|[12][0-9]|30)|02/(?:0[1-9]|[12][0-9]))$",
      }),
    ],
    additionalRequirements: [
      ...(entity === "LLC" ? [
        "Reviewed DSCB:15-8821 (rev. 2/2017), DSCB:15-134A, current 15 Pa.C.S. §§ 8821 and 8823, and the official domestic LLC guide revised November 24, 2026. Paper certificate and docketing fields reviewed on December 13, 2026. Verified for staff-reviewed paper preparation; authenticated Business Filing Services prompts have not been inspected.",
        "Staff must collect every organizer signature, confirm age or entity authorization, confirm the registered office county and any CROP contract, and verify any delayed effective date before delivery.",
        "Staff must check name restrictions, required approvals, fee-exemption proof, professional classification and the required general benefit statement for benefit companies. Route overlapping special classifications and non-profit-purpose LLCs to staff review.",
        "For portal filings, staff verifies the actual correspondence and return workflow. Do not collect an EIN through this generic questionnaire; use the existing secure staff process for docketing item 4 if applicable.",
      ] : ["Reviewed the official January 2023 paper articles and new-entity docketing statement. Verified for staff-reviewed paper preparation only. Obtain actual dated signatures of all incorporators, check specialized corporation eligibility and attachments, confirm future effective date/time, and review tax-exemption language for nonprofits. Staff reconciles authenticated portal prompts if using electronic filing."]),
      "Prepare the separate docketing statement. Confirm the firm’s FEIN, if available, directly with staff during filing.",
      ...(entity !== "LLC" ? ["Arrange the statutory publication notice with qualifying newspapers and retain proof."] : []),
    ],
  };
});
