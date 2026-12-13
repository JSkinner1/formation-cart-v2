import type { FilingConfig } from "../filing-schema";

type Field = FilingConfig["fields"][number];
type FieldOptions = Partial<Omit<Field, "id" | "label" | "type" | "sourceSection">>;

function filing(
  jurisdiction: string,
  entity: FilingConfig["entity"],
  filingDocument: string,
  sourceUrl: string,
  define: (field: (sourceSection: string, id: string, label: string, type?: Field["type"], options?: FieldOptions) => Field) => Field[],
  additionalRequirements: string[],
  officialSources: string[] = [],
): FilingConfig {
  return {
    jurisdiction,
    entity,
    filingDocument,
    status: "unverified",
    officialSources: [sourceUrl, ...officialSources],
    reviewedAt: "2026-12-09",
    fields: define((sourceSection, id, label, type = "text", options = {}) => ({
      id,
      label,
      type,
      required: true,
      sourceSection,
      sourceUrl,
      ...options,
    })),
    additionalRequirements,
  };
}

const optional = { required: false };
const positiveInteger = { min: 1, integer: true };
const connecticutForms = "https://business.ct.gov/-/media/businessonestop/";
const kansasForms = "https://sos.ks.gov/forms/business_services/";
const ohioForms = "https://www.ohiosos.gov/assets/";
const wisconsinForms = "https://dfi.wi.gov/Documents/BusinessServices/BusinessEntities/Forms/";

function ctAgent(f: Parameters<Parameters<typeof filing>[4]>[0], section: string, needsMail=true): Field[] {
  const individual = { requiredWhen: { field: "agentType", equals: "Individual" } };
  const business = { requiredWhen: { field: "agentType", equals: "Business" } };
  return [
    f(section, "agentType", "Registered agent type", "choice", { options: ["Individual", "Business"] }),
    f(section, "agentName", "Registered agent's full legal name"),
    f(section, "agentHasBusinessAddress", "Does the individual agent have a business address?", "boolean", individual),
    f(section, "agentBusinessAddress", "Individual agent’s business street address", "address", { streetOnly: true, requiredWhen:{field:"agentHasBusinessAddress",equals:true} }),
    f(section, "agentResidence", "Individual agent's Connecticut residence street address", "address", { streetOnly: true, addressState: "CT", ...individual }),
    f(section, "agentOffice", "Business agent's Connecticut principal office street address", "address", { streetOnly: true, addressState: "CT", ...business }),
    ...(needsMail?[f(section, "agentMail", "Registered agent’s Connecticut mailing address", "address", { addressState: "CT" })]:[]),
    f(section,"agentConsent","Registered agent agrees to accept appointment","authorization"),
    f(section, "agentSigner", "Printed full name and capacity of business agent's signer", "text", business),
  ];
}

const ctReport="https://business.ct.gov/-/media/BusinessOneStop/BRS-Forms/Corporation-Forms/Organization-and-1st-Report-Stock-or-Nonstock-r5b-FILLABLE-Corrected-042020-1.pdf";
const ctPaper="https://business.ct.gov/knowledge-base/articles/submit-paper-filings";
function ctFirstReport(f:Parameters<Parameters<typeof filing>[4]>[0],nonprofit:boolean):Field[]{
 return [
  f("First Report item 4","principalAddress","Planned principal office street address","address",{streetOnly:true,sourceUrl:ctReport}),
  f("First Report item 5","mailingAddress","Mailing address, if different from principal office","address",{...optional,sourceUrl:ctReport}),
  f("First Report item 6","officers","Planned officers: full names, titles and residence street addresses","people",{min:1,personAddress:true,personTitle:true,streetOnly:true,sourceUrl:ctReport}),
  f("First Report item 7","directors","Planned directors: full names, titles and residence street addresses","people",{min:nonprofit?3:1,personAddress:true,personTitle:true,streetOnly:true,sourceUrl:ctReport}),
  f("First Report items 6–7","officialBusinessAddresses","For every listed officer/director, provide their business street address or indicate none (match by name and role)","text",{sourceUrl:ctReport}),
 ];
}
const connecticut: FilingConfig[] = [
  filing("CT", "LLC", "Certificate of Organization (rev. 12/2025)", connecticutForms + "bsd_forms/llc---20211221/certificate_of_organization-fillable.pdf", f => [
    f("Item 1", "businessName", "Limited liability company legal name"),
    f("Item 2", "principalAddress", "Principal office street address", "address", { streetOnly: true }),
    f("Item 3", "mailingAddress", "Mailing address", "address"),
    ...ctAgent(f, "Item 4"),
    f("Item 5", "principals", "Managers or members with title and residence street address", "people", { min: 1, personTitle: true, personAddress: true,streetOnly:true,help:"Use Member, Manager or Managing Member. Contact staff before supplying protected addresses." }),
    f("Item 5", "principalBusinessAddresses", "Business street address for each listed manager or member, or indicate none"),
    f("Item 6", "entityEmail", "Entity email", "email"),
    f("Item 7", "naics", "Six-digit NAICS code", "text", { pattern: "^\\d{6}$" }),
    f("Item 8", "organizerName", "Organizer’s printed full legal name"),
    f("Item 8 instructions","organizerEntity","Is the organizer another business entity?","boolean"),
    f("Item 8 instructions","organizerRepresentative","Authorized representative’s name and title","text",{requiredWhen:{field:"organizerEntity",equals:true}}),
  ], ["December 2025 official certificate reviewed December 13, 2026. Obtain actual dated organizer and agent acceptance signatures. The LLC cannot be its own organizer or agent. Review protected-address exceptions securely with staff and confirm the business addresses or none for each principal. Staff completes filing-party details; do not require a customer to supply staff contact details."],[ctPaper]),
  filing("CT", "Corporation", "Certificate of Incorporation — Stock Corporation", connecticutForms + "brs-forms/corporation-forms/cert-of-incorporation-stock-corp-2020r11afillable-430.pdf", f => [
    f("Item 1", "businessName", "Stock corporation legal name"),
    f("Item 2", "authorizedShares", "Total authorized shares", "number", positiveInteger),
    f("Items 2–3", "multipleClasses", "Will the corporation authorize more than one share class?", "boolean"),
    f("Items 2–3", "shareClasses", "Share classes and series, quantities, terms, limitations, relative rights and preferences", "text", { requiredWhen: { field: "multipleClasses", equals: true } }),
    f("Item 4", "entityEmail", "Corporation email", "email"),
    f("Item 5", "naics", "Six-digit NAICS code", "text", { pattern: "^\\d{6}$" }),
    ...ctAgent(f, "Item 6"),
    f("Item 7", "benefitCorporation", "Elect Connecticut benefit corporation status?", "boolean"),
    f("Item 8", "otherProvisions", "Other provisions, including any elected specific public benefits", "text", optional),
    f("Item 9", "incorporators", "Every incorporator’s name and complete street address", "people", { min: 1, personAddress: true,streetOnly:true }),
    ...ctFirstReport(f,false),
  ], ["January 2024 official stock certificate and Organization and First Report reviewed December 13, 2026. Verify actual incorporator and agent acceptance signatures, legal name, stock terms and franchise tax against authorized shares. Staff records actual organization meeting date, confirms officers/directors and business/residence addresses and authorized report signature; file First Report within the applicable deadline and confirm any agent change. Route benefit corporations or protected-address exceptions to staff."],[ctPaper,ctReport]),
  filing("CT", "Nonprofit", "Certificate of Incorporation — Nonstock Corporation", connecticutForms + "brs-forms/corporation-forms/cert-of-incorporation-nonstock-corp-2020--final-version.pdf", f => [
    f("Item 1", "businessName", "Nonstock corporation legal name"),
    f("Item 2", "membership", "Membership structure", "choice", { options: ["No members", "Only nonvoting members", "One class of members", "Multiple classes of members"] }),
    f("Item 2", "memberClasses", "Designations of each member class", "text", { requiredWhen: { field: "membership", equals: "Multiple classes of members" } }),
    f("Item 3", "purpose", "Nature of activities or corporate purposes"),
    f("Item 4", "otherProvisions", "Other permitted certificate provisions", "text", optional),
    f("Item 5", "entityEmail", "Corporation email", "email"),
    f("Item 6", "naics", "Six-digit NAICS code", "text", { pattern: "^\\d{6}$" }),
    ...ctAgent(f, "Item 7",false),
    f("Item 8", "incorporators", "Every incorporator’s name and complete street address", "people", { min: 1, personAddress: true,streetOnly:true }),
    f("Items 3–4","seeking501c3","Will the nonprofit seek federal section 501(c)(3) recognition?","boolean"),
    f("Item 4","dissolution","Proposed qualifying distribution of assets on dissolution","text",{requiredWhen:{field:"seeking501c3",equals:true}}),
    ...ctFirstReport(f,true),
  ], ["January 2024 official nonstock certificate and Organization and First Report reviewed December 13, 2026. Obtain actual signatures, confirm no-stock statement and member rights in articles or bylaws. Nonstock agent appointment does not require the stock/LLC mailing-address field. Staff records actual organization meeting date, confirms officers/directors, addresses and authorized report signer; file First Report within 90 days of incorporation. For federal exemption prepare compliant purpose, private-inurement and dissolution clauses. Route protected-address exceptions to staff."],[ctPaper,ctReport]),
].map(record=>({...record,status:"verified" as const,reviewedAt:"2026-12-13"}));

const kansas = [
  filing("KS", "LLC", "Articles of Organization — Domestic Limited Liability Company (DL)", kansasForms + "DL.pdf", f => [
    f("Item 1", "businessName", "Kansas limited liability company legal name"),
    f("Item 2", "agentName", "Kansas resident agent's legal name"),
    f("Item 3", "agentAddress", "Kansas registered office street address", "address", { addressState: "KS", streetOnly: true }),
    f("Item 4", "organizers", "Authorized persons signing the articles", "people", { min: 1 }),
  ], ["Obtain at least one authorized person's signature under penalty of perjury. Confirm any business resident agent is registered and in good standing."]),
  ...(["Corporation", "Nonprofit"] as const).map(entity =>
    filing("KS", entity, "Articles of Incorporation — Domestic Corporation (AI)", kansasForms + "AI.pdf", f => [
      f("Item 2", "businessName", entity === "Corporation" ? "Kansas for-profit corporation legal name" : "Kansas not-for-profit corporation legal name"),
      f("Item 3", "agentName", "Kansas resident agent's legal name"),
      f("Item 4", "agentAddress", "Kansas registered office street address", "address", { addressState: "KS", streetOnly: true }),
      f("Item 5", "purpose", "Nature of business or corporate purpose"),
      f("Item 6a", "issuesStock", "Will this corporation have authority to issue capital stock?", "boolean"),
      f("Item 6b", "stockTerms", "Authorized quantity, class, and par or no-par status for each share class", "text", { requiredWhen: { field: "issuesStock", equals: true } }),
      f("Items 7 and 9", "incorporators", "Name and mailing address of every incorporator", "people", { min: 1, personAddress: true }),
      f("Item 8", "incorporatorPowerTerminates", "Will the incorporators' authority terminate upon filing?", "boolean"),
      f("Item 8", "directors", "Names and mailing addresses of initial directors", "people", { min: 1, personAddress: true, requiredWhen: { field: "incorporatorPowerTerminates", equals: true } }),
    ], ["Set Item 1 to the selected corporation type and obtain the matching signature of everyone listed in Item 7. Confirm the agent is eligible and the requested stock and purpose are appropriate for the selected entity type."])
  ),
];

function ohioAppointment(f: Parameters<Parameters<typeof filing>[4]>[0]): Field[] {
  return [
    f("Original Appointment of Statutory Agent", "agentName", "Statutory agent's legal name"),
    f("Original Appointment of Statutory Agent", "agentAddress", "Ohio statutory agent street address", "address", { streetOnly: true, addressState: "OH" }),
    f("Acceptance of Appointment", "agentSigner", "Name of statutory agent or representative accepting appointment"),
    f("Signature and name", "filingSigners", "Organizers or incorporators who will sign", "people", { min: 1 }),
  ];
}

const ohio = [
  filing("OH", "LLC", "Articles of Organization for Domestic Limited Liability Company (Form 610)", ohioForms + "610.pdf", f => [
    f("Articles", "businessName", "Ohio limited liability company legal name"),
    f("Articles — Optional effective date and time", "effectiveDate", "Delayed effective date", "date", optional),
    f("Articles — Optional effective date and time", "effectiveTime", "Delayed effective time", "text", optional),
    f("Articles — Optional purpose", "purpose", "Purpose clause", "text", optional),
    ...ohioAppointment(f),
  ], ["A delayed effective date cannot exceed 90 days after receipt. Obtain the authorized signer's execution and the statutory agent's signature accepting appointment."]),
  ...(["Corporation", "Nonprofit"] as const).map(entity => {
    const stock = entity === "Corporation";
    const record=filing("OH", entity, stock ? "Initial Articles of Incorporation (For Profit, Domestic), Form 532A" : "Initial Articles of Incorporation (Nonprofit, Domestic), Form 532B", ohioForms + (stock ? "532a-web.pdf" : "532b-web.pdf"), f => [
      f("First", "businessName", stock ? "Ohio for-profit corporation legal name" : "Ohio nonprofit corporation legal name"),
      f("Second", "officeCity", "Ohio principal office city"),
      f("Second", "officeCounty", "Ohio principal office county"),
      f("Optional effective date", "effectiveDate", "Delayed effective date", "date", optional),
      ...(stock ? [
        f("Third", "authorizedShares", "Authorized shares", "number", positiveInteger),
        f("Third", "stockTerms", "Share classes, share counts, common or preferred status, and par value if any", "text", {help:"Staff reconciles total shares with every class and the filing fee; describe par or no-par terms and express class rights."}),
        f("Fourth", "statedCapital", "Initial stated capital, if specified", "number", { ...optional, min: 0 }),
      ] : []),
      f(stock ? "Optional purpose" : "Third", "purpose", "Corporate purpose", "text", { required: !stock }),
      f("Special-purpose checkbox", "specialPurpose", stock ? "Is this a community development corporation?" : "Is this a community improvement corporation?", "boolean"),
      ...ohioAppointment(f),
      ...(stock ? [
        f("Signature page", "entityIncorporators", "If any incorporator is an existing organization, supply its legal name and representative name/title/authority", "text", optional),
        f("Optional attachments; § 1701.04(B)", "otherProvisions", "Other lawful provisions to include in the articles", "text", optional),
        f("Return documents cover sheet", "returnName", "Return-document recipient name", "text", optional),
        f("Return documents cover sheet", "returnEmail", "Return-document email", "email", optional),
        f("Return documents cover sheet", "returnAddress", "Return-document mailing address", "address", optional),
      ] : []),
    ], ["A delayed effective date cannot exceed 90 days after filing. Obtain required incorporator and statutory-agent acceptance signatures. Route specialized community, professional or benefit corporation terms to filing staff for review.", ...(stock?["Official Form 532A rev. October 2024 and current Ohio Revised Code § 1701.04 reviewed December 13, 2026. Staff verifies corporate name designator, Ohio principal-office city/county, shares and capital, agent eligibility (no PO box or CMRA), and obtains at least a majority of incorporators’ signatures on agent appointment and agent acceptance. Obtain all required articles signatures; the new corporation cannot sign its own articles. Staff completes return-document contact and service selection; do not charge optional expedition without consent. Authenticated electronic prompts were not independently inspected; use official form and staff reconciliation before filing."]:[])], stock?["https://codes.ohio.gov/ohio-revised-code/section-1701.04","https://www.ohiosos.gov/business/business-filing-forms"]:[]);
    return stock?{...record,status:"verified" as const,reviewedAt:"2026-12-13"}:record;
  }),
];

const wisconsin = [
  filing("WI", "LLC", "Wisconsin Articles of Organization (Form Corp502)", wisconsinForms + "CORP502.pdf", f => [
    f("Article 1", "businessName", "Wisconsin limited liability company legal name"),
    f("Article 3", "agentName", "Initial registered agent's legal name"),
    f("Article 4", "agentEmail", "Initial registered agent email", "email"),
    f("Article 5", "agentAddress", "Wisconsin registered office street address", "address", { addressState: "WI", streetOnly: true }),
    f("Article 6", "principalAddress", "Principal office street address", "address", { streetOnly: true }),
    f("Article 6", "principalMail", "Principal office mailing address if different", "address", optional),
    f("Article 7", "organizers", "Organizers' names and complete addresses", "people", { min: 1, personAddress: true }),
    f("Article 8", "otherProvisions", "Additional articles or provisions", "text", optional),
    f("Drafter", "drafterName", "Name of individual who drafted the document"),
    f("Delayed effective date", "effectiveDate", "Delayed effective date, if requested", "date", optional),
  ], ["Use the statement required by Wisconsin Stats. § 183.0201(2)(a). Obtain organizer execution and confirm any delayed effective date and time with filing staff."]),
  filing("WI", "Corporation", "Wisconsin Articles of Incorporation (Form Corp2, rev. May 2026)", wisconsinForms + "CORP2.pdf", f => [
    f("Article 1", "businessName", "Wisconsin stock corporation legal name"),
    f("Article 3", "agentName", "Initial registered agent's legal name"),
    f("Article 3", "agentEmail", "Initial registered agent email", "email"),
    f("Article 4", "agentAddress", "Wisconsin registered office street address", "address", { addressState: "WI", streetOnly: true }),
    f("Article 5", "authorizedShares", "Number of authorized shares", "number", positiveInteger),
    f("Article 5", "hasShareClasses", "Will there be more than one class or any series within a class?", "boolean"),
    f("Article 5", "shareClasses", "Each share class or series designation, authorized quantity, preferences, limitations and relative rights", "text", { requiredWhen: { field: "hasShareClasses", equals: true } }),
    f("Article 6", "incorporators", "Incorporators' names and complete addresses", "people", { min: 1, personAddress: true }),
    f("Article 7", "otherProvisions", "Additional articles or provisions", "text", optional),
    f("Drafter", "drafterName", "Name of individual who drafted the document"),
    f("Delayed effective date", "effectiveDate", "Delayed effective date, if requested", "date", optional),
  ], ["Use the statement required by Wisconsin Stats. § 180.0202(1)(a). Obtain incorporator execution and confirm any delayed effective date and time. Route investment companies or other specialized structures to filing staff."]),
  filing("WI", "Nonprofit", "Wisconsin Nonstock Articles of Incorporation (Form Corp102)", wisconsinForms + "CORP102.pdf", f => [
    f("Article 1", "businessName", "Wisconsin nonstock corporation legal name"),
    f("Article 2", "principalMail", "Initial principal office mailing address", "address"),
    f("Article 3", "agentName", "Initial registered agent's legal name"),
    f("Article 3", "agentEmail", "Initial registered agent email", "email"),
    f("Article 3", "agentAddress", "Wisconsin registered office street address", "address", { addressState: "WI", streetOnly: true }),
    f("Article 4", "hasMembers", "Will the corporation have members?", "boolean"),
    f("Article 5", "authorizesDistributions", "Do the articles authorize distributions under Wis. Stats. § 181.1302(4)?", "boolean"),
    f("Article 6", "incorporators", "Incorporators' names and complete addresses", "people", { min: 1, personAddress: true }),
    f("Article 7", "otherProvisions", "Additional articles or tax-exemption provisions", "text", optional),
    f("Drafter", "drafterName", "Name of individual who drafted the document"),
    f("Delayed effective date", "effectiveDate", "Delayed effective date, if requested", "date", optional),
  ], ["Obtain incorporator execution and confirm any delayed effective date and time. Review any tax exemption terms before filing."]),
];

const nyCounties = [
  "Albany", "Allegany", "Bronx", "Broome", "Cattaraugus", "Cayuga", "Chautauqua",
  "Chemung", "Chenango", "Clinton", "Columbia", "Cortland", "Delaware", "Dutchess",
  "Erie", "Essex", "Franklin", "Fulton", "Genesee", "Greene", "Hamilton", "Herkimer",
  "Jefferson", "Kings", "Lewis", "Livingston", "Madison", "Monroe", "Montgomery",
  "Nassau", "New York", "Niagara", "Oneida", "Onondaga", "Ontario", "Orange",
  "Orleans", "Oswego", "Otsego", "Putnam", "Queens", "Rensselaer", "Richmond",
  "Rockland", "St. Lawrence", "Saratoga", "Schenectady", "Schoharie", "Schuyler",
  "Seneca", "Steuben", "Suffolk", "Sullivan", "Tioga", "Tompkins", "Ulster",
  "Warren", "Washington", "Wayne", "Westchester", "Wyoming", "Yates",
];

function nyFiler(f: Parameters<Parameters<typeof filing>[4]>[0]): Field[] {
  return [
    f("Filer's Name and Mailing Address", "filerName", "Filer's name"),
    f("Filer's Name and Mailing Address", "filerCompany", "Filer's company if applicable", "text", optional),
    f("Filer's Name and Mailing Address", "filerMail", "Filer's mailing address", "address"),
  ];
}

const newYork = [
  filing("NY", "LLC", "New York Articles of Organization (DOS-1336-f)", "https://dos.ny.gov/articles-organization-domestic-limited-liability-company", f => [
    f("First", "businessName", "New York limited liability company legal name", "text", { pattern: "(?:Limited Liability Company|L\\.L\\.C\\.|LLC)$" }),
    f("Second", "officeCounty", "New York office county", "choice", { options: nyCounties }),
    f("Third", "processAddress", "Address where the Secretary of State mails service of process", "address"),
    f("Third", "processEmail", "Email for notice of electronic service of process", "email", optional),
    f("Execution", "organizerName", "Organizer's printed legal name"),
    ...nyFiler(f),
  ], ["Use the Secretary of State as designated agent for service of process. Obtain the organizer's actual signature. Adopt the written operating agreement within 90 days. Unless an exception applies, obtain the two county-clerk-designated papers' affidavits after six consecutive weeks of publication, and file them with the Certificate of Publication within 120 days after formation."], ["https://dos.ny.gov/forming-limited-liability-company-new-york"]),
  filing("NY", "Corporation", "Certificate of Incorporation (DOS-1239-f) and BCL § 402", "https://dos.ny.gov/certificate-incorporation-0", f => [
    f("First", "businessName", "New York business corporation legal name"),
    f("Third", "officeCounty", "New York office county", "choice", { options: nyCounties }),
    f("Fourth", "standardShares", "Use the Department of State form's 200 common no-par shares?", "boolean"),
    f("Fourth; BCL § 402(a)(4)–(6)", "stockTerms", "Custom authorized share counts, classes, series, par value and rights", "text", { requiredWhen: { field: "standardShares", equals: false }, sourceUrl: "https://www.nysenate.gov/legislation/laws/BSC/402" }),
    f("Fifth", "processAddress", "Address where the Secretary of State mails service of process", "address"),
    f("Fifth", "processEmail", "Email for notice of electronic service of process", "email", optional),
    f("Execution", "incorporators", "Natural-person incorporator's printed name and complete address", "people", { min: 1, max: 1, personAddress: true }),
    f("Document and Certificate Cover Sheet", "filingContactEmail", "Email for receipt and correspondence", "email"),
    f("Document and Certificate Cover Sheet", "filingContactPhone", "Contact telephone", "text", optional),
    f("Second", "restrictedActivity", "Does the proposed activity require prior state agency consent?", "boolean"),
    ...nyFiler(f),
  ], ["The standard certificate uses a general lawful purpose and names the Secretary of State as agent for service. Route custom share structures or restricted purposes to filing staff for a compliant certificate and any required approval. Obtain the incorporator's actual signature."], ["https://www.nysenate.gov/legislation/laws/BSC/402", "https://dos.ny.gov/certificate-incorporation-domestic-business-corporation"]),
  filing("NY", "Nonprofit", "Certificate of Incorporation under NPCL § 402 (DOS-1511 instructions)", "https://dos.ny.gov/system/files/documents/2026/04/1511-inst.pdf", f => [
    f("Paragraph First", "businessName", "New York not-for-profit corporation legal name"),
    f("Paragraph Third", "purposeType", "How will the corporate purposes be stated?", "choice", { options: ["General charitable", "General non-charitable", "General NPCL purpose", "Specific purposes"] }),
    f("Paragraph Third", "purpose", "Specific corporate purposes", "text", { requiredWhen: { field: "purposeType", equals: "Specific purposes" } }),
    f("Paragraph Fourth", "agencyApproval", "Are prior government consents or approvals required?", "boolean"),
    f("Paragraph Fourth", "agencyApprovalDetails", "Approving government agency and purpose requiring consent", "text", { requiredWhen: { field: "agencyApproval", equals: true } }),
    f("Paragraph Fifth", "corporationCategory", "Corporate category", "choice", { options: ["Charitable", "Non-charitable"] }),
    f("Paragraph Sixth", "officeCounty", "New York office county", "choice", { options: nyCounties }),
    f("Paragraph Seventh", "directors", "Initial directors' names and addresses (minimum three)", "people", { min: 3, personAddress: true }),
    f("Paragraph Eighth", "processAddress", "United States address for Secretary of State service-of-process mail", "address"),
    f("Paragraph Eighth", "processEmail", "Optional email for electronic service-of-process notice", "email", { ...optional, sourceUrl: "https://dos.ny.gov/certificate-incorporation-domestic-not-profit-corporations" }),
    f("Document and Certificate Cover Sheet", "filingContactEmail", "Email for receipt and correspondence", "email", { sourceUrl: "https://dos.ny.gov/certificate-incorporation-domestic-not-profit-corporations" }),
    f("Document and Certificate Cover Sheet", "filingContactPhone", "Contact telephone", "text", { ...optional, sourceUrl: "https://dos.ny.gov/certificate-incorporation-domestic-not-profit-corporations" }),
    f("Paragraph Ninth", "taxExemptProvisions", "Tax-exemption provisions to add, if applicable", "text", optional),
    f("Signing the Certificate", "incorporators", "Incorporator's printed name and address", "people", { min: 1, max: 1, personAddress: true }),
    ...nyFiler(f),
  ], ["Use the statutory nonprofit definition and designate New York's Secretary of State as agent for service of process. Confirm that corporate category matches the purposes and attach any actual consent required by NPCL § 404. Obtain the signature of the eligible natural-person incorporator. Where the general charitable-or-noncharitable purpose is selected, classify the corporation as charitable. Confirm any combination of specific and general purposes with staff."], ["https://dos.ny.gov/certificate-incorporation-domestic-not-profit-corporations"]),
];

const rhodeIslandForms = "https://docs.sos.ri.gov/documents/BusinessServices/";

const rhodeIsland = [
  filing("RI", "LLC", "Rhode Island Articles of Organization (Form 400, rev. 03/2026)", rhodeIslandForms + "400-articles-of-organization.pdf", f => [
    f("Item 1", "businessName", "Rhode Island limited liability company legal name"),
    f("Item 2", "agentName", "Initial resident agent's legal name"),
    f("Item 2", "agentAddress", "Rhode Island registered office street address", "address", { addressState: "RI", streetOnly: true }),
    f("Item 3", "taxTreatment", "Intended federal income tax treatment", "choice", { options: ["Disregarded entity", "Partnership", "Corporation"] }),
    f("Item 4", "principalAddress", "Principal office address, if determined", "address", optional),
    f("Items 5–6", "otherProvisions", "Additional provisions or limits on purpose or duration", "text", optional),
    f("Item 7", "management", "Who will manage the company?", "choice", { options: ["Members", "Managers"] }),
    f("Item 7", "managers", "Names and addresses of managers", "people", { min: 1, personAddress: true, requiredWhen: { field: "management", equals: "Managers" } }),
    f("Item 8", "effectiveDate", "Later effective date, if requested", "date", optional),
    f("Item 9", "organizer", "Authorized person's legal name and address", "people", { min: 1, max: 1, personAddress: true }),
  ], ["Files as of receipt unless a later date within 90 days of filing is selected. Obtain the authorized person's dated signature. Review the intended tax treatment when it may conflict with the ownership structure."]),
  filing("RI", "Corporation", "Rhode Island Articles of Incorporation (Form 100)", rhodeIslandForms + "100-articles-of-incorporation.pdf", f => [
    f("Item 1", "businessName", "Rhode Island business corporation legal name"),
    f("Item 2", "authorizedShares", "Total authorized shares", "number", positiveInteger),
    f("Item 2", "stockClass", "Class of stock"),
    f("Item 2", "parValue", "Par value per share if different from the $0.01 default", "number", { ...optional, min: 0 }),
    f("Item 3", "agentName", "Initial registered agent's legal name"),
    f("Item 3", "agentAddress", "Rhode Island registered office street address", "address", { addressState: "RI", streetOnly: true }),
    f("Items 4–5", "otherProvisions", "Additional provisions, including share terms or limits on duration or purpose", "text", optional),
    f("Item 6", "incorporators", "All incorporators' names and addresses", "people", { min: 1, personAddress: true }),
    f("Item 7", "effectiveDate", "Later effective date, if requested", "date", optional),
  ], ["Use the form's lawful-purpose and perpetual-duration defaults unless additional provisions limit them. Later dates must be within 90 days of filing. Obtain the dated signature of all incorporators."]),
  filing("RI", "Nonprofit", "Rhode Island Nonprofit Articles of Incorporation (Form 200)", rhodeIslandForms + "200-articles-of-incorporation.pdf", f => [
    f("Item 1", "businessName", "Rhode Island nonprofit corporation legal name"),
    f("Item 2", "perpetual", "Will the corporation have perpetual duration?", "boolean"),
    f("Item 2", "duration", "Nonperpetual period of duration", "text", { requiredWhen: { field: "perpetual", equals: false } }),
    f("Item 3", "purpose", "Specific nonprofit purpose or purposes"),
    f("Item 4", "otherProvisions", "Additional provisions or tax-exemption language", "text", optional),
    f("Item 5", "agentName", "Initial registered agent's legal name"),
    f("Item 5", "agentAddress", "Rhode Island registered office street address", "address", { addressState: "RI", streetOnly: true }),
    f("Item 6", "directors", "Name and address for each initial director", "people", { min: 3, personAddress: true }),
    f("Item 7", "incorporators", "All incorporators' names and addresses", "people", { min: 1, personAddress: true }),
    f("Item 8", "effectiveDate", "Later effective date, if requested", "date", optional),
  ], ["Later dates must be within 90 days of filing. Obtain the dated signature of all incorporators. Review intended tax exemption language before filing."]),
];

const minnesota = [
  { entity: "LLC", document: "Articles of Organization under Chapter 322C", url: "1824/llcarticlesoforganization.pdf" },
  { entity: "Corporation", document: "Business Corporation Articles of Incorporation under Chapter 302A", url: "1388/domesticbusinesscorparticlesofinc.pdf" },
  { entity: "Nonprofit", document: "Nonprofit Articles of Incorporation under Chapter 317A", url: "6178/nonprofitarticlesofincorporation.pdf" },
].map(({ entity, document, url }) => {
  const llc = entity === "LLC";
  const stock = entity === "Corporation";
  return filing("MN", entity as FilingConfig["entity"], "Minnesota " + document, "https://www.sos.mn.gov/media/" + url, f => [
    f("Article I", "businessName", llc ? "Minnesota limited liability company legal name" : "Minnesota corporation legal name", "text", llc ? { pattern: "(?:[Ll][Ii][Mm][Ii][Tt][Ee][Dd] [Ll][Ii][Aa][Bb][Ii][Ll][Ii][Tt][Yy] [Cc][Oo][Mm][Pp][Aa][Nn][Yy]|[Ll][Ll][Cc])" } : {}),
    f("Article II", "agentAddress", "Minnesota registered office street address or rural route", "address", { addressState: "MN", streetOnly: true }),
    f("Article II", "agentName", "Registered agent at that office, if appointed", "text", optional),
    ...(stock ? [f("Article III", "authorizedShares", "Total authorized shares", "number", positiveInteger)] : []),
    f(llc || stock ? "Article IV" : "Article III", llc ? "organizers" : "incorporators", llc ? "Name and complete address of each organizer" : "Name and complete address of each incorporator", "people", { min: 1, personAddress: true }),
    f("Email Address for Official Notices", "noticesEmail", "Email address for official notices", "email"),
    f("Email Address for Official Notices", "excludeBulkEmail", "Request to exclude email from bulk requests where allowed?", "boolean"),
    f("Filing contact", "filingContact", "Name of filing contact"),
    f("Filing contact", "filingPhone", "Daytime phone for filing contact"),
  ], ["Obtain the execution of all organizers or incorporators, or the signature of an actual authorized agent acting on their behalf. Route professional organizations and nonprofit tax-exemption terms to filing staff. The Minnesota Business Snapshot is voluntary."]);
});

type FieldBuilder = Parameters<Parameters<typeof filing>[4]>[0];

function southDakotaAgent(f: FieldBuilder, section: string, llc = false): Field[] {
  const types = llc ? ["Noncommercial agent", "Commercial agent"] : ["Noncommercial agent", "Commercial agent", "Office holder"];
  const branch = (equals: string) => ({ requiredWhen: { field: "agentType", equals } });
  return [
    f(section, "agentType", "South Dakota registered agent type", "choice", { options: types }),
    f(section, "noncommercialAgent", "Noncommercial registered agent name", "text", branch("Noncommercial agent")),
    f(section, "agentAddress", "South Dakota noncommercial agent street address", "address", { addressState: "SD", streetOnly: true, ...branch("Noncommercial agent") }),
    f(section, "agentMail", "South Dakota noncommercial agent mailing address if different", "address", { addressState: "SD", ...optional, ...branch("Noncommercial agent") }),
    f(section, "agentEmail", "Noncommercial agent email", "email", { ...optional, ...branch("Noncommercial agent") }),
    f(section, "commercialAgent", "Commercial registered agent name", "text", branch("Commercial agent")),
    f(section, "commercialAgentNumber", "Commercial registered agent number (CRA#)", "text", branch("Commercial agent")),
    ...(llc ? [] : [
      f(section, "officeHolderTitle", "Office or position in the corporation", "text", branch("Office holder")),
      f(section, "officeHolderAddress", "South Dakota business office street address", "address", { addressState: "SD", streetOnly: true, ...branch("Office holder") }),
      f(section, "officeHolderMail", "South Dakota business office mailing address if different", "address", { addressState: "SD", ...optional, ...branch("Office holder") }),
      f(section, "officeHolderEmail", "Office holder email", "email", { ...optional, ...branch("Office holder") }),
    ]),
  ];
}

const southDakota = [
  { entity: "LLC", path: "llc-domestic-articlesoforganization.pdf" },
  { entity: "Corporation", path: "corporation-domestic-articlesofincorporation.pdf" },
  { entity: "Nonprofit", path: "nonprofitarticlesofincorporation20180215.pdf" },
] as const;
const southDakotaConfigs = southDakota.map(({ entity, path }) => {
  const llc = entity === "LLC";
  const stock = entity === "Corporation";
  const nonprofit = entity === "Nonprofit";
  const officeSection = llc ? "Article II" : stock ? "Article III" : "Article IV";
  return filing("SD", entity, llc ? "South Dakota Articles of Organization — Domestic LLC" : "South Dakota Articles of Incorporation — Domestic " + entity, "https://sdsos.gov/docs/business/" + path, f => [
    f("Article I", "businessName", "South Dakota " + (llc ? "limited liability company" : entity.toLowerCase()) + " legal name"),
    f("Article IA", "purpose", "Entity purpose", "text", { required: nonprofit }),
    ...(stock ? [f("Article II", "authorizedShares", "Number of authorized shares", "number", positiveInteger)] : []),
    ...(nonprofit ? [
      f("Article II", "perpetual", "Will the corporation have perpetual duration?", "boolean"),
      f("Article II", "ceasesDate", "Date the corporation ceases to exist", "date", { requiredWhen: { field: "perpetual", equals: false } }),
      f("Article III", "hasMembers", "Will the corporation have members?", "boolean"),
    ] : []),
    f(officeSection, "principalAddress", "Initial designated or principal office street address", "address", { streetOnly: true }),
    f(officeSection, "principalMail", "Principal office mailing address, if different", "address", optional),
    f(officeSection, "principalEmail", "Principal office email", "email", optional),
    ...southDakotaAgent(f, llc ? "Article III" : stock ? "Article IV" : "Article V", llc),
    f(llc ? "Article IV" : stock ? "Article V" : "Article VI", llc ? "organizers" : "incorporators", llc ? "Each organizer's name and address" : "Each incorporator's name and address", "people", { min: 1, personAddress: true }),
    ...(llc ? [
      f("Article V", "duration", "Duration if other than perpetual", "text", optional),
      f("Article VI", "management", "LLC management", "choice", { options: ["Member-managed", "Manager-managed"] }),
      f("Article VI", "managers", "Name and address for each initial manager", "people", { min: 1, personAddress: true, requiredWhen: { field: "management", equals: "Manager-managed" } }),
    ] : []),
    ...(nonprofit ? [
      f("Article VII", "directors", "Initial directors and their street addresses", "people", { min: 3, personAddress: true }),
      f("Article VIII", "memberClasses", "Elected membership class qualifications and rights", "text", { ...optional, requiredWhen: { field: "hasMembers", equals: true } }),
      f("Article IX", "otherDirectorSelection", "Will directors be selected by a method other than election or appointment by members?", "boolean"),
      f("Article IX", "directorSelection", "Director selection method", "text", { requiredWhen: { field: "otherDirectorSelection", equals: true } }),
    ] : []),
    f(llc ? "Article VIII" : stock ? "Additional Articles" : "Additional Provisions", "otherProvisions", "Additional provisions", "text", optional),
  ], ["Obtain execution from the required signing parties and check the registered agent's eligibility and acceptance. Only collect optional beneficial-owner information separately when the filing team determines it should be included."]);
});

const illinoisForms = "https://www.ilsos.gov/content/dam/publications/pdf_publications/";

function illinoisRegistered(f: FieldBuilder, section: string): Field[] {
  return [
    f(section, "agentName", "Illinois registered agent's legal name"),
    f(section, "agentAddress", "Illinois registered office street address", "address", { addressState: "IL", streetOnly: true }),
    f(section, "agentCounty", "Illinois registered office county"),
  ];
}
const illinois = [
  filing("IL", "LLC", "Illinois Articles of Organization (LLC-5.5)", illinoisForms + "llc55.pdf", f => [
    f("Item 1", "businessName", "Illinois limited liability company legal name"),
    f("Item 2", "principalAddress", "Principal business address where company records are kept", "address", { streetOnly: true }),
    f("Item 3", "effectiveDate", "Delayed effective date, if requested", "date", optional),
    ...illinoisRegistered(f, "Item 4"),
    f("Item 5", "purpose", "Specific purpose, if different from the general lawful purpose", "text", optional),
    f("Item 6", "dissolutionDate", "Dissolution date if specified in the operating agreement", "date", optional),
    f("Item 7", "provisions", "Other internal affairs provisions", "text", optional),
    f("Item 8", "hasMember", "The company has or will have at least one member on the effective date", "authorization"),
    f("Item 9", "managers", "Managers and members with manager authority, with business addresses", "people", { min: 1, personAddress: true }),
    f("Item 10", "organizers", "Organizers' names and addresses", "people", { min: 1, personAddress: true }),
  ], ["Obtain organizer execution. The registered agent must be an Illinois resident or business authorized to serve. The delayed effective date may not exceed 60 days after filing."]),
  filing("IL", "Corporation", "Illinois Articles of Incorporation (BCA 2.10, rev. March 2026)", illinoisForms + "bca210.pdf", f => [
    f("Item 1", "businessName", "Illinois business corporation legal name"),
    ...illinoisRegistered(f, "Item 2"),
    f("Item 3", "purpose", "Specific corporate purposes, if applicable", "text", optional),
    f("Item 4", "stockTerms", "Each share class, authorized shares, proposed issued shares, and consideration"),
    f("Item 4", "considerationTotal", "Total consideration to be received", "number", { min: 0 }),
    f("Item 4", "stockRights", "Share class preferences, qualifications, limitations, restrictions and rights", "text", optional),
    f("Item 5a", "directorCount", "Number of initial directors, if designated", "number", { ...optional, ...positiveInteger }),
    f("Item 5", "directors", "Initial directors and addresses, if designated", "people", { ...optional, personAddress: true }),
    f("Item 6a", "totalProperty", "Estimated value of next year's property wherever located", "number", { ...optional, min: 0 }),
    f("Item 6b", "illinoisProperty", "Estimated value of next year's Illinois property", "number", { ...optional, min: 0 }),
    f("Item 6c", "totalBusiness", "Estimated gross business for next year everywhere", "number", { ...optional, min: 0 }),
    f("Item 6d", "illinoisBusiness", "Estimated gross business from Illinois places of business for next year", "number", { ...optional, min: 0 }),
    f("Item 7", "provisions", "Other provisions", "text", optional),
    f("Item 8", "incorporators", "Each incorporator's name and address", "people", { min: 1, personAddress: true }),
  ], ["Determine initial franchise tax using current statute 805 ILCS 5/2.10 and 15.35–15.45; confirm initial net share consideration and selected allocation with filing staff. For standard online filing, single common share class, general lawful purpose, and natural-person incorporator aged 18+ are required. Route other permitted BCA 2.10 provisions to staff for the appropriate filing channel. Obtain signatures, and if a corporation is an incorporator on paper, identify its state of incorporation and obtain an authorized officer's execution."], ["https://www.ilsos.gov/departments/business-services/incorporation/corp-instructions.html","https://www.ilga.gov/legislation/ilcs/fulltext?DocName=080500050K2.10"]),
  filing("IL", "Nonprofit", "Illinois Not-for-Profit Articles of Incorporation (NFP 102.10)", illinoisForms + "nfp10210.pdf", f => [
    f("Article 1", "businessName", "Illinois not-for-profit corporate name"),
    ...illinoisRegistered(f, "Article 2"),
    f("Article 3", "directors", "First board members with street addresses (at least three)", "people", { min: 3, personAddress: true }),
    f("Article 4", "purpose", "Corporate purpose or purposes"),
    f("Article 5", "provisions", "Other provisions", "text", optional),
    f("Article 6", "condominium", "Is this a condominium association?", "boolean"),
    f("Article 6", "cooperativeHousing", "Is this a cooperative housing corporation?", "boolean"),
    f("Article 6", "homeownersAssociation", "Is this a homeowners association administering a common-interest community?", "boolean"),
    f("Article 7", "incorporators", "Each incorporator's name and address", "people", { min: 1, personAddress: true }),
  ], ["Obtain incorporator execution. If a corporation is an incorporator, confirm its state of incorporation and the signing officer's name and title. Check any required specialized housing or tax-exemption language."]),
];

const iowaOfficialIndex = "https://sos.iowa.gov/businesses/business-entity-forms-and-fees";
const iowa = [
  { entity: "LLC", section: "489.201", guide: "https://help.sos.iowa.gov/how-do-i-form-llc", start:"Step Four", land:"Step Five", principal:"Step Seven", sign:"Step Eight" },
  { entity: "Corporation", section: "490.202", guide: "https://help.sos.iowa.gov/how-to-form-iowa-for-profit-corporation", start:"Step Five", land:"Step Six", principal:"Step Eleven", sign:"Step Twelve" },
  { entity: "Nonprofit", section: "504.202", guide: "https://help.sos.iowa.gov/how-do-i-form-nonprofit", start:"Step Four", land:"Step Five", principal:"Step Eight", sign:"Step Ten" },
] as const;
const iowaConfigs = iowa.map(({ entity, section, guide, start, land, principal, sign }) => {
  const llc = entity === "LLC";
  const stock = entity === "Corporation";
  const online = {sourceUrl:guide};
  return filing("IA", entity, "Iowa " + (llc ? "Certificate of Organization" : "Articles of Incorporation") + " under Iowa Code § " + section + " and Fast Track Filing", "https://www.legis.iowa.gov/docs/code/2026/" + section.split(".")[0] + ".html", f => [
    f("§ " + section, "businessName", "Iowa entity legal name"),
    ...(llc || stock ? [f(start,"filingChapter","Domestic filing chapter","choice",{...online,options:llc?["Standard domestic LLC","Domestic professional LLC"]:["Standard domestic profit corporation","Domestic professional corporation"]})] : []),
    f(start,"effectiveDate","Requested later effective date, if applicable","date",{...optional,...online}),
    f(start,"effectiveTime","Requested effective time, if applicable","text",{...optional,...online}),
    f(start,"duration","Period of existence","choice",{...online,options:["Perpetual","Specific expiration date"]}),
    f(start,"expirationDate","Expiration date","date",{...online,requiredWhen:{field:"duration",equals:"Specific expiration date"}}),
    f(land,"agriculturalLand","Will the entity hold an interest in Iowa agricultural land?","boolean",online),
    f(llc?"§ 489.201(2)(b)":principal,"principalAddress","Principal office street address","address",{streetOnly:true,...(llc?{}:online)}),
    f(llc?"§ 489.201(2)(b)":principal,"principalMail","Principal office mailing address","address",llc?{}:{...online,...optional}),
    ...(stock ? [
      f("§ 490.202(1)(b)","authorizedShares","Total authorized shares","number",positiveInteger),
      f("Step Seven","stockDetails","For every stock entry: common/preferred, class A/B/C/other, voting/non-voting series, and share count","text",online),
      f("§ 490.202(2)(b)(4)","parValueTerms","Par values and any additional stock rights, if applicable","text",optional),
    ] : []),
    f("§ " + section,"agentName","Initial registered agent legal name"),
    f("§ " + section,"agentAddress","Iowa registered office street address","address",{addressState:"IA",streetOnly:true}),
    f(llc||stock?"§ "+section:"Step Six","agentMail","Iowa registered agent or office mailing address","address",{addressState:"IA",...(llc||stock?{}:{...online,...optional})}),
    ...(llc ? [f("§ 489.203(1)(b)","organizers","Organizer names","people",{min:1})] : [
      f("§ " + section,"incorporators","Each incorporator's name and address","people",{min:1,personAddress:true}),
      f("§ " + section,"directors","Initial directors and addresses if listed in articles","people",{...optional,personAddress:true}),
      f("§ " + section,"purpose","Corporate purpose, if stated in the articles","text",optional),
      f(stock?"Step Ten":"Step Nine","officers","Officers and directors to enter in the portal, with title and address","people",{...online,min:1,personTitle:true,personAddress:true,help:stock?"Portal titles include president, secretary, treasurer and director.":"Portal titles include treasurer and director."}),
    ]),
    ...(!stock && !llc ? [
      f("§ 504.202(1)(d)","hasMembers","Will the corporation have members?","boolean"),
      f("§ 504.202(1)(e)","dissolution","Provisions distributing assets on dissolution"),
    ] : []),
    f("§ " + section,"provisions","Other permitted provisions","text",optional),
    f(sign,"portalSigner","Name of the authorized person who will execute the online certification","text",online),
  ], ["Staff prepare a signed PDF instrument from the cited Iowa Code provisions and upload it with the Fast Track Filing submission. Obtain actual signatures, confirm delayed effectiveness and duration, and verify any professional or agricultural-land restrictions. For stock corporations, reconcile all stock entries to the authorized share count. For nonprofit entities, review any tax-exemption language before filing. Do not submit or pay through the state portal without approval."], [iowaOfficialIndex,guide]);
});

const northDakotaNonprofitGuide = "https://www.sos.nd.gov/sites/www/files/documents/business/nonprofit-guide.pdf";
const northDakotaIndex = "https://www.sos.nd.gov/business/";
const northDakota = [
  { entity: "LLC", chapter: "t10c32-1", section: "10-32.1-20", index: "business-services/business-structures/limited-liability-company-llc" },
  { entity: "Corporation", chapter: "t10c19-1", section: "10-19.1-10", index: "business-services/business-structures/corporation" },
  { entity: "Nonprofit", chapter: "t10c33", section: "10-33-06", index: "nonprofit-services/register-nonprofit/north-dakota-nonprofit" },
] as const;
const northDakotaConfigs = northDakota.map(({ entity, chapter, section, index }) => {
  const llc = entity === "LLC";
  const nonprofit = entity === "Nonprofit";
  return filing("ND", entity, "North Dakota " + (llc ? "Articles of Organization" : "Articles of Incorporation") + " requirements under NDCC § " + section, "https://ndlegis.gov/cencode/" + chapter + ".pdf", f => [
    f("§ " + section, "businessName", "North Dakota entity legal name"),
    f("§ " + section, "agentType", "Registered agent type", "choice", { options: ["Commercial", "Noncommercial"] }),
    f("§ " + section, "agentName", "Registered agent's legal name"),
    f("§ " + section, "agentAddress", "Noncommercial registered agent's North Dakota address", "address", { addressState: "ND", streetOnly: true, requiredWhen: { field: "agentType", equals: "Noncommercial" } }),
    f("§ " + section, "principalAddress", "Principal executive office address", "address", {streetOnly:true}),
    ...(!nonprofit?[f("§ " + section,"agentConsent","Confirm registered agent agreement","authorization"),f("§ " + section,"otherProvisions","Additional provisions if requested","text",optional),f("Official entity guidance","specializedEntity","Does this business involve a specialized professional, farm/ranch or livestock entity?","boolean",{sourceUrl:northDakotaIndex+index})]:[]),
    ...(entity === "Corporation" ? [f("Subsection 1(d)", "authorizedShares", "Aggregate authorized shares", "number", positiveInteger)] : []),
    f("§ " + section, llc ? "organizers" : "incorporators", llc ? "Each organizer's name and address" : "Each incorporator's name and address", "people", { min: 1, personAddress: true }),
    f("§ " + section, "effectiveDate", "Delayed effective date, if requested", "date", optional),
    ...(nonprofit ? [
      f("Nonprofit guide, p. 10 item 6", "purpose", "Nonprofit purpose", "text", { sourceUrl: northDakotaNonprofitGuide }),
      f("Nonprofit guide, p. 10 optional provisions", "dissolutionDate", "Specific date the corporation ceases to exist", "date", { ...optional, sourceUrl: northDakotaNonprofitGuide }),
      f("Nonprofit guide, p. 10 optional provisions", "taxExemptionProvisions", "Additional tax exemption provisions if applicable", "text", { ...optional, sourceUrl: northDakotaNonprofitGuide }),
    ] : []),
  ], nonprofit
    ? ["Include the statement that the corporation is incorporated under N.D.C.C. Chapter 10-33. Obtain a dated signature from every incorporator listed and confirm any delayed effective date within the 90-day window."]
    : ["Statutory articles reviewed December 13, 2026 against NDCC and Secretary of State entity guidance. Staff-reviewed intake for standard domestic entities; route professional, farm/ranch and livestock entities to specialized review. Staff verifies agent listing or consent, physical office, actual signatures and the 90-day delayed date limit; reconcile authenticated FirstStop prompts before actual filing."],
  [northDakotaIndex + index, ...(nonprofit ? [northDakotaNonprofitGuide] : [])]);
});

const michigan = [
 {entity:"LLC",file:"llc/700-0725.pdf",number:"700"},
 {entity:"Corporation",file:"corporation/500-0725.pdf",number:"500"},
 {entity:"Nonprofit",file:"corporation/502-0725.pdf",number:"502"},
] as const;
const michiganConfigs = michigan.map(({entity,file,number}) => {
 const llc=entity==="LLC",np=entity==="Nonprofit";
 const source="https://www.michigan.gov/lara/-/media/Project/Websites/lara/cscl/NonImages_new/Corps/forms/"+file;
 const stock={requiredWhen:{field:"nonprofitBasis",equals:"Stock"}};
 const nonstock={requiredWhen:{field:"nonprofitBasis",equals:"Nonstock"}};
 return {...filing("MI",entity,"Michigan CSCL/CD "+number+" (Rev. 07/25)",source,f=>[
 f("Article I","businessName","Michigan legal entity name"),
 f("Article II","purpose",np?"Specific nonprofit purpose":"Business purpose (general lawful purpose permitted)"),
 ...(llc?[
 f("Article III","duration","Duration if not perpetual","text",optional),
 f("Article V","management","Will the LLC be manager-managed?","boolean"),
 f("Article V","otherProvisions","Other authorized provisions","text",optional),
 f("Signature","organizers","Organizer names","people",{min:1}),
 ]:np?[
 f("Article III","nonprofitBasis","Stock or nonstock nonprofit?","choice",{options:["Stock","Nonstock"]}),
 f("Article III(2)","authorizedShares","Total authorized shares","number",{...positiveInteger,...stock}),
 f("Article III(2)","stockTerms","Share classes, counts and relative rights if applicable","text",{...optional,...stock}),
 f("Article III(3)(a)","realPropertyAssets","Description and value of real property, or none","text",nonstock),
 f("Article III(3)(b)","personalPropertyAssets","Description and value of personal property, or none","text",nonstock),
 f("Article III(3)(c)","financing","General financing plan","text",nonstock),
 f("Article III(3)(d)","nonstockGovernance","Nonstock governance basis","choice",{options:["Membership","Directorship"],...nonstock}),
 ]:[
 f("Article III","authorizedShares","Total authorized shares","number",positiveInteger),
 f("Article III(1)","commonShares","Number of common shares (0 if none)","number",{min:0,integer:true}),
 f("Article III(1)","preferredShares","Number of preferred shares (0 if none)","number",{min:0,integer:true}),
 f("Article III(2)","multipleClasses","More than one class or series?","boolean"),
 f("Article III(2)","stockTerms","Share class rights, preferences and limitations","text",{requiredWhen:{field:"multipleClasses",equals:true}}),
 f("Article VI","reorganizationClause","Include optional reorganization provision?","boolean"),
 f("Article VII","writtenConsentClause","Include optional shareholder written-consent provision?","boolean"),
 f("Instructions","duration","Duration if not perpetual","text",optional),
 ]),
 f("Article IV","agentName","Resident agent name"),
 f("Article IV","agentAddress","Michigan registered office street address","address",{addressState:"MI",streetOnly:true}),
 f("Article IV","agentMail","Registered office mailing address if different","address",{...optional,addressState:"MI"}),
 ...(!llc?[
 f("Article V","incorporators","Incorporator names and addresses","people",{min:1,personAddress:true}),
 f("Additional articles","otherProvisions","Additional provisions, if any","text",optional),
 ]:[]),
 ...(np?[f("Signature instructions","delegatedSignature","Will three or more incorporators designate one to sign by certified resolution?","boolean"),f("Signature instructions","delegatedSigner","Designated incorporator and resolution details","text",{requiredWhen:{field:"delegatedSignature",equals:true}})]:[]),
 f("Effective date instructions","effectiveDate","Later effective date, if requested (within 90 days)","date",optional),
 f("Return block","returnName","Return recipient if different from registered office","text",optional),
 f("Return block","returnAddress","Return mailing address if different","address",optional),
 f("Instructions","filingContactName","Preparer name","text"),
 f("Instructions","filingContactPhone","Business telephone","text"),
 ],["Official July 2025 form and instructions reviewed. Staff reconcile actual signature/date, optional exhibits, name designator, return details and delayed date. Ordinary domestic entities only; professional, educational and ecclesiastical variants require separate review. For profit corporations reconcile share counts to total and fee calculation. For nonprofit stock/nonstock options, review applicable IRS clauses separately and certified delegation if used. No automatic state filing."],[llc?"https://www.michigan.gov/lara/bureau-list/cscl/corps/forms/limited-liability-company-forms":"https://www.michigan.gov/en/lara/bureau-list/cscl/corps/forms/corporation-forms"]),status:"verified" as const,reviewedAt:"2026-12-13"};
});

const maLaw = "https://malegislature.gov/Laws/GeneralLaws/PartI/TitleXXII/";
const maForms="https://www.sec.state.ma.us/divisions/corporations/filing-by-subject/";
const maMonth=["January","February","March","April","May","June","July","August","September","October","November","December"];
const massachusetts = [
 {...filing("MA","LLC","Massachusetts Certificate of Organization: official formation instructions",maForms+"limited-liability/corporations-limited-liability-company.htm",f=>[
 f("Certificate requirements","businessName","Massachusetts LLC legal name"),
 f("Certificate requirements","principalAddress","Massachusetts office address","address",{addressState:"MA",streetOnly:true}),
 f("Certificate requirements","purpose","General character of business"),
 f("Certificate requirements","professionalService","Will the LLC render a licensed professional service?","boolean"),
 f("Certificate requirements","professionalDescription","Professional service to be rendered","text",{requiredWhen:{field:"professionalService",equals:true}}),
 f("Certificate requirements","licensedPeople","Members/managers rendering services in Massachusetts","people",{min:1,personAddress:true,requiredWhen:{field:"professionalService",equals:true}}),
 f("Certificate requirements","insuranceConfirmation","Confirm required professional liability insurance provisions","authorization",{requiredWhen:{field:"professionalService",equals:true}}),
 f("Certificate requirements","agentName","Resident agent name"),
 f("Certificate requirements","agentAddress","Resident agent business address","address",{addressState:"MA",streetOnly:true}),
 f("Certificate requirements","agentConsent","Confirm written resident agent consent","authorization"),
 f("Certificate requirements","dissolutionDate","Latest dissolution date if specified","date",optional),
 f("Certificate requirements","hasManagers","Will there be managers at formation?","boolean"),
 f("Certificate requirements","managers","Manager names and business addresses","people",{min:1,personAddress:true,requiredWhen:{field:"hasManagers",equals:true}}),
 f("Certificate requirements","otherAuthorizedSigner","At least one authorized state-filing signer if no managers","people",{min:1,personAddress:true,requiredWhen:{field:"hasManagers",equals:false}}),
 f("Certificate requirements","additionalSigners","Additional authorized filing signers","people",{...optional,personAddress:true,requiredWhen:{field:"hasManagers",equals:true}}),
 f("Certificate requirements","realPropertySigners","Authorized real property instrument signers, if any","people",{...optional,personAddress:true}),
 f("Certificate requirements","provisions","Other permitted provisions","text",optional),
 f("Certificate requirements","effectiveDate","Later effective date if requested","date",optional),
 f("Signature","organizers","Person forming the LLC","people",{min:1}),
 ],["Reviewed official Secretary of Commonwealth detailed certificate instructions; staff confirms current certificate format, professional board certification, signatures, addresses and effective date before filing."],[maLaw+"Chapter156C/Section12"]),status:"verified" as const,reviewedAt:"2026-12-13"},
 {...filing("MA","Corporation","Massachusetts Articles of Organization c156D s2.02", "https://www.sec.state.ma.us/divisions/corporations/download/c156ds202950c11316.pdf",f=>[
 f("Article I","businessName","Massachusetts corporation legal name"),
 f("Article II","purpose","Limited purpose if not general lawful business","text",optional),
 f("Article III","authorizedShares","Total authorized shares","number",positiveInteger),
 f("Article III","stockDetails","Share counts by class, with or without par value and par value if specified"),
 f("Article IV","stockTerms","Preferences, limitations, rights and consideration terms if applicable","text",optional),
 f("Article V","shareTransferRestrictions","Share transfer restrictions if any","text",optional),
 f("Article VI","otherProvisions","Other lawful provisions","text",optional),
 f("Article VII","effectiveDate","Later effective date within 90 days","date",optional),
 f("Article VIII(a)","agentAddress","Massachusetts registered office street address","address",{addressState:"MA",streetOnly:true}),
 f("Article VIII(b)","agentName","Registered agent name"),
 f("Article VIII(c)","president","President name and business address","people",{min:1,max:1,personAddress:true}),
 f("Article VIII(c)","treasurer","Treasurer name and business address","people",{min:1,max:1,personAddress:true}),
 f("Article VIII(c)","secretary","Secretary name and business address","people",{min:1,max:1,personAddress:true}),
 f("Article VIII(c)","directors","Initial directors and business addresses","people",{min:1,personAddress:true}),
 f("Article VIII(d)","fiscalYear","Fiscal year end"),
 f("Article VIII(e)","businessDescription","Brief description of business"),
 f("Article VIII(f)","principalAddress","Principal office street address","address",{streetOnly:true}),
 f("Article VIII(g)","recordsAddress","Massachusetts records street address","address",{addressState:"MA",streetOnly:true}),
 f("Article VIII(g)","recordsLocationType","Records office type","choice",{options:["Principal office","Transfer agent","Secretary or assistant secretary","Registered office"]}),
 f("Signature","incorporators","Incorporator names and addresses","people",{min:1,personAddress:true}),
 f("Contact information","filingContactName","Filing contact name"),
 f("Contact information","filingContactPhone","Telephone"),
 f("Contact information","filingContactEmail","Email","email"),
 ],["Official ordinary domestic profit form reviewed. Staff verifies stock terms and fee, actual incorporator signature, effective date and supplemental information. Specialized corporations require review."],[maForms+"corporations/corporations-domestic.htm"]),status:"verified" as const,reviewedAt:"2026-12-13"},
 {...filing("MA","Nonprofit","Massachusetts Articles of Organization Chapter 180","https://www.sec.state.ma.us/divisions/corporations/download/180art.pdf",f=>[
 f("Article I","businessName","Nonprofit legal name"),
 f("Article II","purpose","Specific nonprofit activities"),
 f("Article III","hasMembers","Will the corporation have classes of members?","boolean"),
 f("Article III","memberClasses","Membership terms if included in articles rather than bylaws","text",{...optional,requiredWhen:{field:"hasMembers",equals:true}}),
 f("Article IV","otherProvisions","Other lawful provisions including dissolution, if applicable","text",optional),
 f("Article V","bylawsAdopted","Confirm bylaws adopted and initial officers/directors elected","authorization"),
 f("Article VI","effectiveDate","Later effective date within 30 days","date",optional),
 f("Article VII(a)","principalAddress","Massachusetts principal street address","address",{addressState:"MA",streetOnly:true}),
 f("Article VII(b)","president","President name and residential address","people",{min:1,max:1,personAddress:true}),
 f("Article VII(b)","treasurer","Treasurer name and residential address","people",{min:1,max:1,personAddress:true}),
 f("Article VII(b)","clerk","Clerk name and residential address","people",{min:1,max:1,personAddress:true}),
 f("Article VII(b)","directors","Directors or equivalent officers and residential addresses","people",{min:1,personAddress:true}),
 f("Article VII(b)","officerMail","Names and postal addresses of each director and officer","people",{min:1,personAddress:true}),
 f("Article VII(c)","fiscalYear","Fiscal year ends on last day of which month?","choice",{options:maMonth}),
 f("Article VII(d)","hasAgent","Appoint a resident agent?","boolean"),
 f("Article VII(d)","agentName","Resident agent name","text",{requiredWhen:{field:"hasAgent",equals:true}}),
 f("Article VII(d)","agentAddress","Massachusetts resident agent business address","address",{addressState:"MA",requiredWhen:{field:"hasAgent",equals:true}}),
 f("Signature","incorporators","Incorporator names and addresses","people",{min:1,personAddress:true}),
 f("Signature","hasCorporateIncorporator","Is any incorporator an existing corporation?","boolean"),
 f("Signature","corporateIncorporatorDetails","Corporate incorporator jurisdiction, authorized signer and title","text",{requiredWhen:{field:"hasCorporateIncorporator",equals:true}}),
 f("Contact information","filingContactName","Filing contact name"),
 f("Contact information","filingContactPhone","Telephone"),
 f("Contact information","filingContactEmail","Email","email"),
 ],["Official Chapter 180 paper form reviewed. Staff must obtain the form's actual signed alcohol/gaming conviction certification or explanation directly from incorporators through secure review, rather than collecting sensitive history in generic intake. Reconcile officer postal addresses and board roles, tax-exemption clauses and actual signatures before filing. Formation does not grant tax exemption."],[maForms+"corporations/corporations-domestic-non-profit.htm"]),status:"verified" as const,reviewedAt:"2026-12-13"},
];

const maineAgent = "https://legislature.maine.gov/statutes/5/title5sec105.html";
const maineForms = "https://www1.maine.gov/sos/sites/maine.gov.sos/files/content/assets/";
const maine = [
  filing("ME", "LLC", "Maine Certificate of Formation MLLC-6 (12/2023)", maineForms+"mllc6.pdf", f => [
    f("FIRST", "businessName", "Maine LLC legal name", "text", {help:"Use an appropriate LLC or L3C designator."}),
    f("SECOND", "delayedEffect", "Use a later effective date instead of the filing date?", "boolean"),
    f("SECOND", "effectiveDate", "Later effective date", "date", {requiredWhen:{field:"delayedEffect",equals:true}}),
    f("THIRD", "lowProfit", "Is this a low-profit LLC (L3C)?", "boolean"),
    f("THIRD", "lowProfitPurpose", "Specific charitable or educational purposes", "text", {requiredWhen:{field:"lowProfit",equals:true}}),
    f("THIRD", "lowProfitCertification", "Confirm the L3C satisfies the stated charitable, income and political-purpose qualifications", "authorization", {requiredWhen:{field:"lowProfit",equals:true}}),
    f("FOURTH", "professionalLLC", "Is this a professional LLC?", "boolean"),
    f("FOURTH", "professionalServices", "Professional services provided", "text", {requiredWhen:{field:"professionalLLC",equals:true}}),
    f("FIFTH", "agentType", "Registered agent classification", "choice", {options:["Commercial","Noncommercial"]}),
    f("FIFTH", "commercialAgent", "Commercial registered agent name", "text", {requiredWhen:{field:"agentType",equals:"Commercial"}}),
    f("FIFTH", "commercialAgentNumber", "CRA public number", "text", {requiredWhen:{field:"agentType",equals:"Commercial"}}),
    f("FIFTH", "noncommercialAgent", "Noncommercial registered agent name", "text", {requiredWhen:{field:"agentType",equals:"Noncommercial"}}),
    f("FIFTH", "agentAddress", "Noncommercial agent Maine physical address", "address", {addressState:"ME",streetOnly:true,requiredWhen:{field:"agentType",equals:"Noncommercial"}}),
    f("FIFTH", "agentMailingAddress", "Agent mailing address if different", "address", {...optional,requiredWhen:{field:"agentType",equals:"Noncommercial"}}),
    f("SIXTH", "agentConsent", "Confirm registered agent consent", "authorization"),
    f("SEVENTH", "provisions", "Optional statement of authority or other member provisions for exhibit", "text", optional),
    f("Signature", "organizers", "Authorized signer names and titles", "people", {min:1,personTitle:true}),
    f("Customer Contact Cover Letter", "filingContactName", "Filing contact name", "text"),
    f("Customer Contact Cover Letter", "filingContactPhone", "Daytime telephone", "text"),
    f("Customer Contact Cover Letter", "filingContactEmail", "Filing contact email", "email"),
    f("Customer Contact Cover Letter", "annualReportEmail", "Annual report reminder email", "email", optional),
    f("Customer Contact Cover Letter", "returnName", "Attested copy recipient", "text"),
    f("Customer Contact Cover Letter", "returnFirm", "Recipient firm or company, if applicable", "text", optional),
    f("Customer Contact Cover Letter", "returnAddress", "Attested copy return mailing address", "address"),
    f("Customer Contact Cover Letter", "holdForPickup", "Hold attested copy for pickup?", "boolean", optional),
    f("Customer Contact Cover Letter", "specialHandling", "Expedited service, if any", "choice", {...optional,options:["None","24-hour expedite","Immediate expedite"]}),
  ], ["Reviewed official MLLC-6 (12/2023) and cover letter (6/26/2024). Staff verifies legal name, at least one member, agent consent, effective-date limitations and any L3C or professional eligibility, exhibit and original dated signature. Optional expedite fees are not automatically charged from intake. Paper filing preparation only."], [maineAgent,"https://legislature.maine.gov/statutes/31/title31sec1531.html"]),
  filing("ME", "Corporation", "Maine Articles of Incorporation MBCA-6 (Rev. 9/19/2019)", "https://www.maine.gov/sos/sites/maine.gov.sos/files/inline-files/mbca6.pdf", f => [
    f("FIRST", "businessName", "Maine business corporation legal name"),
    f("SECOND", "professionalCorporation", "Is this a professional corporation?", "boolean"),
    f("SECOND", "professionalServices", "Professional services provided", "text", { requiredWhen: { field: "professionalCorporation", equals: true } }),
    f("THIRD", "benefitCorporation", "Is this a benefit corporation?", "boolean"),
    f("THIRD", "benefitVote", "Confirm the required minimum status vote has been adopted", "authorization", { requiredWhen: { field: "benefitCorporation", equals: true } }),
    f("FOURTH", "agentType", "Maine clerk classification", "choice", { options: ["Commercial", "Noncommercial"] }),
    f("FOURTH", "commercialAgent", "Commercial clerk name", "text", { requiredWhen: { field: "agentType", equals: "Commercial" } }),
    f("FOURTH", "commercialAgentNumber", "CRA public number", "text", { requiredWhen: { field: "agentType", equals: "Commercial" } }),
    f("FOURTH", "noncommercialAgent", "Noncommercial clerk name", "text", { requiredWhen: { field: "agentType", equals: "Noncommercial" } }),
    f("FOURTH", "agentAddress", "Noncommercial clerk Maine physical address", "address", { addressState: "ME", streetOnly: true, requiredWhen: { field: "agentType", equals: "Noncommercial" } }),
    f("FOURTH", "agentMailingAddress", "Clerk mailing address if different", "address", { ...optional, requiredWhen: { field: "agentType", equals: "Noncommercial" } }),
    f("FIFTH", "agentConsent", "Confirm that the Maine resident clerk consents to serve", "authorization"),
    f("SIXTH", "multipleClasses", "Are there two or more classes or series of shares?", "boolean"),
    f("SIXTH", "authorizedShares", "Number of authorized shares (one class)", "number", { ...positiveInteger, requiredWhen: { field: "multipleClasses", equals: false } }),
    f("SIXTH", "shareClassName", "Name of the single share class, if desired", "text", { ...optional, requiredWhen: { field: "multipleClasses", equals: false } }),
    f("SIXTH", "stockTerms", "Exhibit: classes or series and required share terms", "text", { requiredWhen: { field: "multipleClasses", equals: true } }),
    f("SEVENTH", "hasDirectors", "Will the corporation have a board of directors (rather than shareholder management)?", "boolean"),
    f("EIGHTH", "limitDirectors", "Set optional minimum and maximum numbers of directors?", "boolean", { requiredWhen: { field: "hasDirectors", equals: true } }),
    f("EIGHTH", "minBoardSize", "Minimum number of directors", "number", { ...positiveInteger, requiredWhen: { field: "limitDirectors", equals: true } }),
    f("EIGHTH", "maxBoardSize", "Maximum number of directors", "number", { ...positiveInteger, requiredWhen: { field: "limitDirectors", equals: true } }),
    f("EIGHTH", "directorLiability", "Elect optional director monetary-liability limitation?", "boolean", { ...optional, requiredWhen: { field: "hasDirectors", equals: true } }),
    f("EIGHTH", "indemnification", "Elect optional director and officer indemnification provision?", "boolean", { ...optional, requiredWhen: { field: "hasDirectors", equals: true } }),
    f("NINTH", "preemptiveRights", "Elect shareholder preemptive rights?", "boolean", optional),
    f("TENTH", "additionalProvisions", "Additional articles provisions for exhibit, if any", "text", optional),
    f("Signature", "signers", "Signing incorporator name", "people", { min: 1, max: 1 }),
    f("ELEVENTH", "incorporators", "Additional incorporators and addresses, if any", "people", { ...optional, personAddress: true }),
    f("Customer Contact Cover Letter", "filingContactName", "Filing contact name", "text"),
    f("Customer Contact Cover Letter", "filingContactPhone", "Daytime telephone", "text"),
    f("Customer Contact Cover Letter", "filingContactEmail", "Filing contact email", "email"),
    f("Customer Contact Cover Letter", "annualReportEmail", "Annual report reminder email", "email", optional),
    f("Customer Contact Cover Letter", "returnName", "Attested copy recipient", "text"),
    f("Customer Contact Cover Letter", "returnFirm", "Recipient firm or company, if applicable", "text", optional),
    f("Customer Contact Cover Letter", "returnAddress", "Attested copy return mailing address", "address"),
    f("Customer Contact Cover Letter", "holdForPickup", "Hold attested copy for pickup?", "boolean", optional),
    f("Customer Contact Cover Letter", "specialHandling", "Expedited service, if any", "choice", { ...optional, options: ["None", "24-hour expedite", "Immediate expedite"] }),
  ], ["Source reviewed: user-supplied Maine Secretary of State MBCA-6, two articles pages (Rev. 9/19/2019) and customer contact cover letter (Rev. 6/26/2024). Official PDF URL recorded; paper preparation for staff review.", "Staff must verify clerk classification, Maine residency, consent, professional name suffix, benefit election, any share or additional-incorporator exhibits, director count bounds, and actual original written signature/date. Cover-letter details and optional expedited service are handled separately; do not charge based on questionnaire choices alone."], ["https://legislature.maine.gov/statutes/13-C/title13-Csec202.html", maineAgent]),
  filing("ME", "Nonprofit", "Maine Articles of Incorporation MNPCA-6 (Rev. 9/6/2018)", maineForms+"mnpca6.pdf", f => [
    f("FIRST", "businessName", "Maine nonprofit corporation legal name"),
    f("SECOND", "corporationCategory", "Nonprofit category", "choice", { options: ["Public benefit", "Mutual benefit"] }),
    f("SECOND", "purpose", "Corporate purpose or purposes (mutual benefit may specify all Title 13-B purposes)", "text"),
    f("THIRD", "agentType", "Registered agent classification", "choice", { options: ["Commercial", "Noncommercial"] }),
    f("THIRD", "commercialAgent", "Commercial registered agent name", "text", { requiredWhen: { field: "agentType", equals: "Commercial" } }),
    f("THIRD", "commercialAgentNumber", "CRA public number", "text", { requiredWhen: { field: "agentType", equals: "Commercial" } }),
    f("THIRD", "noncommercialAgent", "Noncommercial registered agent name", "text", { requiredWhen: { field: "agentType", equals: "Noncommercial" } }),
    f("THIRD", "agentAddress", "Noncommercial agent Maine physical address", "address", { addressState: "ME", streetOnly: true, requiredWhen: { field: "agentType", equals: "Noncommercial" } }),
    f("THIRD", "agentMailingAddress", "Agent mailing address if different", "address", { ...optional, requiredWhen: { field: "agentType", equals: "Noncommercial" } }),
    f("FOURTH", "agentConsent", "Confirm registered agent consent", "authorization"),
    f("FIFTH", "initialBoardSize", "Initial director count, if designated or chosen", "number", { ...optional, min: 3, integer: true }),
    f("FIFTH", "minBoardSize", "Minimum number of directors", "number", { min: 3, integer: true }),
    f("FIFTH", "maxBoardSize", "Maximum number of directors", "number", { min: 3, integer: true }),
    f("SIXTH", "hasMembers", "Will there be one or more classes of members?", "boolean"),
    f("SIXTH", "membershipProvisions", "Membership classes and information required by 13-B MRSA §402 (exhibit)", "text", { requiredWhen: { field: "hasMembers", equals: true } }),
    f("SEVENTH", "politicalActivityRestriction", "Elect the optional political activity and lobbying restriction?", "boolean", optional),
    f("EIGHTH", "otherProvisions", "Optional internal affairs, dissolution, liquidation and applicable 501(c) provisions (exhibit)", "text", optional),
    f("Incorporators", "incorporators", "All individual or corporate incorporator names and addresses", "people", { min: 1, personAddress: true }),
    f("For Corporate Incorporators", "hasCorporateIncorporator", "Is any incorporator a corporation?", "boolean"),
    f("For Corporate Incorporators", "corporateSigners", "Authorized officers signing for corporate incorporators", "people", { min: 1, personTitle: true, requiredWhen: { field: "hasCorporateIncorporator", equals: true } }),
    f("For Corporate Incorporators", "corporateAuthorization", "Corporate incorporator authorization certificate details (different certifying officer)", "text", { requiredWhen: { field: "hasCorporateIncorporator", equals: true } }),
    f("Customer Contact Cover Letter", "filingContactName", "Filing contact name", "text"),
    f("Customer Contact Cover Letter", "filingContactPhone", "Daytime telephone", "text"),
    f("Customer Contact Cover Letter", "filingContactEmail", "Filing contact email", "email"),
    f("Customer Contact Cover Letter", "annualReportEmail", "Annual report reminder email", "email", optional),
    f("Customer Contact Cover Letter", "returnName", "Attested copy recipient", "text"),
    f("Customer Contact Cover Letter", "returnFirm", "Recipient firm or company, if applicable", "text", optional),
    f("Customer Contact Cover Letter", "returnAddress", "Attested copy return mailing address", "address"),
    f("Customer Contact Cover Letter", "holdForPickup", "Hold attested copy for pickup?", "boolean", optional),
    f("Customer Contact Cover Letter", "specialHandling", "Expedited service, if any", "choice", { ...optional, options: ["None", "24-hour expedite", "Immediate expedite"] }),
  ], ["Source reviewed: user-supplied Maine Secretary of State MNPCA-6, three articles pages (Rev. 9/6/2018) and customer contact cover letter (Rev. 6/26/2024). Official PDF URL recorded; paper preparation for staff review.", "Staff must check min/max and initial director count, member exhibits, at least one appropriate incorporator, corporate incorporator-officer pairing and separate officer certificate where applicable, signed and dated articles, and any tax-exemption language. Do not charge for optional special handling based on intake alone."], ["https://legislature.maine.gov/statutes/13-B/title13-Bsec403.html", maineAgent]),
];

const nebraskaForms = "https://sos.nebraska.gov/business-services/forms-and-fee-information";
const nebraska = [
  { entity: "LLC", section: "21-117", name: "Certificate of Organization" },
  { entity: "Corporation", section: "21-220", name: "Business Corporation Articles of Incorporation" },
  { entity: "Nonprofit", section: "21-1921", name: "Nonprofit Corporation Articles of Incorporation" },
] as const;
const nebraskaConfigs = nebraska.map(({ entity, section, name }) => {
  const llc = entity === "LLC";
  const stock = entity === "Corporation";
  const nonprofit = entity === "Nonprofit";
  const guide="https://sos.nebraska.gov/business-services/new-business-information";
  const delivery="https://sos.nebraska.gov/business-services/corporate-business-document-edelivery";
  const llcLaw="https://nebraskalegislature.gov/laws/display_html.php?begin_section=21-113&end_section=21-121";
  const publication=llc?"https://nebraskalegislature.gov/laws/statutes.php?print=true&statute=21-193":stock?"https://www.nebraskalegislature.gov/laws/statutes.php?statute=21-2%2C229":"https://nebraskalegislature.gov/laws/statutes.php?statute=21-19%2C173";
  return {...filing("NE", entity, "Nebraska " + name + " — self-prepared document under Neb. Rev. Stat. § " + section, llc?llcLaw:"https://nebraskalegislature.gov/laws/statutes.php?statute=" + section, f => [
    f("§ " + section, "businessName", "Nebraska entity legal name"),
    ...(llc ? [
      f("Subsection (b)(2)", "principalAddress", "Initial Nebraska designated office street address", "address", { streetOnly: true, addressState:"NE" }),
      f("Subsection (b)(2)", "principalMail", "Initial designated office mailing address", "address"),
      f("Subsection (b)(3)", "isProfessional", "Will the LLC render a licensed professional service?", "boolean"),
      f("Subsection (b)(3)", "professionalService", "Professional service authorized in Nebraska", "text", {requiredWhen:{field:"isProfessional",equals:true}}),
      f("Subsection (d)(1)", "hasMember", "Confirm at least one member at formation", "authorization"),
      f("§ 21-121(c)", "effectiveDate", "Later effective date if requested", "date", optional),
      f("§ 21-121(c)", "effectiveTime", "Effective time if specified (include AM or PM)", "text", optional),
    ] : []),
    ...(stock ? [
      f("Subsection (a)(2)", "authorizedShares", "Total authorized shares", "number", positiveInteger),
      f("Subsection (a)(2)", "stockTerms", "Par value and number of shares for each authorized class"),
      f("Subsection (a)(5)", "investmentMeeting", "Investment-company annual-meeting provision if applicable", "text", optional),
    ] : []),
    ...(nonprofit ? [
      f("Subsection (a)(2)", "corporationCategory", "Nebraska nonprofit category", "choice", { options: ["Public benefit", "Mutual benefit", "Religious"] }),
      f("Subsection (a)(5)", "hasMembers", "Will the corporation have members?", "boolean"),
      f("Subsection (a)(6)", "dissolution", "Asset distribution provisions on dissolution"),
    ] : []),
    f("§ " + section, "agentName", "Initial registered agent or agent for service of process legal name"),
    f("§ " + section, "agentAddress", "Initial Nebraska registered office or agent street address", "address", { addressState: "NE", streetOnly: true }),
    f("§ " + section, "agentMail", llc ? "Initial agent's mailing address" : "Initial registered office mailing address or additional post office box", "address", llc ? {} : optional),
    f("§ " + section, "agentPOBox", "Agent post office box number, if any", "text", optional),
    f("Registered Agent", "agentConsent", "Confirm the registered agent is willing and eligible to serve", "authorization", {sourceUrl:guide}),
    f("§ " + section, llc ? "organizers" : "incorporators", llc ? "Organizers signing the certificate" : "Each incorporator's name and street address", "people", { min: 1, personAddress: !llc }),
    ...(!llc ? [f("Subsection (b)", "directors", "Names and addresses of initial directors if listed", "people", { ...optional, personAddress: true }),
      f("Subsection (b)", "purpose", "Corporate purpose if included", "text", optional),
      f("Publication location", "principalAddress", "Principal office address for publication routing", "address", {streetOnly:true,sourceUrl:publication}),
    ] : []),
    f("Permitted additional provisions", "otherProvisions", "Additional provisions if any", "text", optional),
    f("Filing Tips", "filingContactName", "Private filing contact name (not in public articles)", "text", {sourceUrl:guide}),
    f("Filing Tips", "filingContactPhone", "Private filing contact telephone", "text", {sourceUrl:guide}),
    f("Publication", "publicationAcknowledgment", "Acknowledge the required publication and proof-of-publication step", "authorization", {sourceUrl:publication}),
  ], ["Reviewed Nebraska statutes and Secretary of State self-prepared document submission guidance on December 13, 2026. Staff prepare statutory document, check applicable publication and proof, name and registered agent eligibility, obtain actual signatures, and reconcile new online portal prompts before filing. For nonprofits, each named incorporator and director must sign. For professional LLCs obtain any required registration certificate; do not automatically file. Keep private filing contact off public documents."], [nebraskaForms,guide,delivery,publication]),status:"verified" as const,reviewedAt:"2026-12-13"};
});

const missouriLaw = "https://revisor.mo.gov/main/OneSection.aspx?section=";
const moIndex="https://www.sos.mo.gov/business/corporations/forms";
const moLlcForm="https://www.sos.mo.gov/CMSImages/Business/llc1.pdf?v=2025";
const moCorpForm="https://www.sos.mo.gov/CMSImages/Business/corp41.pdf?v=2025";
const moNpForm="https://www.sos.mo.gov/CMSImages/Business/corp52.pdf?v=2025";
const moLlcGuide="https://www.sos.mo.gov/CMSImages/Business/BRSGuides/RegisteringaLLC.pdf";
const moCorpGuide="https://www.sos.mo.gov/CMSImages/Business/BRSGuides/RegisteringaForProfit.pdf";
function missouriAppointment(f: FieldBuilder, section: string): Field[] {
  return [
    f(section, "agentName", "Missouri registered agent's legal name"),
    f(section, "agentAddress", "Missouri registered office street address", "address", { addressState: "MO", streetOnly: true }),
  ];
}
const moReturn=(f:FieldBuilder)=>[
 f("Return document block","returnName","Recipient name for filed documents","text",optional),
 f("Return document block","returnAddress","Recipient mailing address","address",optional),
];
const moReservation=(f:FieldBuilder,url:string)=>[
 f("Name screen","reservationNumber","Existing Missouri name reservation number, if any","text",{...optional,sourceUrl:url}),
];
const missouri = [
  {...filing("MO", "LLC", "Missouri Articles of Organization (LLC-1, rev. 01/2025) and online filing guide", moLlcForm, f => [
    f("Item 1", "businessName", "Missouri LLC legal name", "text",{help:"Use a permitted LLC designator; staff checks name availability and restrictions."}),
    ...moReservation(f,moLlcGuide),
    f("Item 2", "purpose", "LLC purpose, including general lawful purpose if applicable"),
    ...missouriAppointment(f, "Item 3"),
    f("Registered agent screen","agentType","Registered agent type","choice",{options:["Individual","Organization"],sourceUrl:moLlcGuide}),
    f("Item 4", "management", "LLC management", "choice", { options: ["Members", "Managers"] }),
    f("Item 5", "perpetual", "Will the LLC be perpetual?", "boolean"),
    f("Item 5", "dissolution", "Dissolution events or number of years the LLC will exist", "text", { requiredWhen: { field: "perpetual", equals: false } }),
    f("Item 6", "organizers", "Each organizer's legal name and physical business or residence address", "people", { min: 1, personAddress: true,streetOnly:true,help:"Identify all organizers; online filing supports up to five. Six or more require paper filing and a different fee." }),
    f("Item 7", "separateSeries", "Will the LLC form separate series?", "boolean"),
    f("Item 7", "seriesDetails", "Each series name and whether limited-liability notice is elected","text",{requiredWhen:{field:"separateSeries",equals:true}}),
    f("Item 8; online Address screen","principalAddress","Principal office physical address","address",{streetOnly:true}),
    f("Item 9","effectiveDate","Future effective date, if requested","date",{...optional,help:"Staff confirms date is no more than 90 days after filing."}),
    f("Item 7 / attachments", "otherProvisions", "Other permitted provisions, if any", "text", optional),
    ...moReturn(f),
  ], ["Official January 2025 LLC-1 and published online guide reconciled December 13, 2026 for standard domestic LLC intake. Staff confirms agent eligibility and consent, legal name and all organizer signatures; verify any organization signer authority.","The portal requires a principal office address. Standard online route supports up to five organizers; six or more require paper filing. Series LLCs require LLC-1A per series and specialized fee review; route these nonstandard cases to staff before payment/filing. Paper fee differs from online fee; do not use standard online pricing for paper filings.","Obtain actual dated signatures and affirmation; staff completes correspondence, filing payment and final effective-date review. No authenticated government filing has been performed."], [moIndex,moLlcGuide,missouriLaw+"347.039"]),status:"verified" as const,reviewedAt:"2026-12-13"},
  {...filing("MO", "Corporation", "Missouri Articles of Incorporation (Corp. 41, rev. 01/2025) and online filing guide", moCorpForm, f => [
    f("Article One", "businessName", "Missouri business corporation legal name"),
    ...moReservation(f,moCorpGuide),
    ...missouriAppointment(f, "Article Two"),
    f("Article Three", "authorizedShares", "Aggregate number of authorized shares", "number", positiveInteger),
    f("Article Three", "reportedStockThreshold", "Do authorized shares or aggregate par value exceed 30,000?", "boolean"),
    f("Article Three", "stockTerms", "Shares, par and no-par terms, preferences, qualifications, limitations and relative rights by class", "text", { requiredWhen: { field: "reportedStockThreshold", equals: true } }),
    f("Article Four", "incorporators", "Each incorporator's legal name and physical business or residence address", "people", { min: 1, personAddress: true,streetOnly:true }),
    f("Article Five", "perpetual", "Will the corporation be perpetual?", "boolean"),
    f("Article Five", "durationYears", "Number of years the corporation will continue", "number", { ...positiveInteger, requiredWhen: { field: "perpetual", equals: false } }),
    f("Article Six", "purpose", "Corporate purpose"),
    f("Article Seven", "directorCount", "Number of directors if specified", "number", { ...optional, ...positiveInteger }),
    f("Effective date block","effectiveDate","Future effective date, if requested","date",{...optional,help:"No more than 90 days after filing; staff verifies."}),
    f("§ 351.055.2", "otherProvisions", "Other permitted provisions", "text",{...optional,sourceUrl:missouriLaw+"351.055"}),
    ...moReturn(f),
  ], ["Current Corp. 41 and public online guide reviewed December 13, 2026 for ordinary domestic stock corporations. Check corporate name designator, agent eligibility and agreement, and actual authorized share classes and capital against fee snapshot. Confirm the threshold from stock terms rather than relying solely on the yes/no answer.","Obtain actual dated signatures from all incorporators, confirm effective date and complete staff correspondence. Specialized close, professional or other nonstandard corporations require separate review.","The public online guide confirms the filing steps but does not expose every authenticated prompt; staff reconciles final filing before delivery."], [moIndex,moCorpGuide,missouriLaw+"351.055"]),status:"verified" as const,reviewedAt:"2026-12-13"},
  {...filing("MO", "Nonprofit", "Missouri Articles of Incorporation (Corp. 52, rev. 01/2025) and domestic nonprofit instructions", moNpForm, f => [
    f("Item 1", "businessName", "Missouri nonprofit legal name"),
    f("Item 2", "corporationCategory", "Missouri nonprofit category", "choice", { options: ["Public benefit", "Mutual benefit"] }),
    f("Item 3","perpetual","Will the nonprofit be perpetual?","boolean"),
    f("Item 3","durationYears","Number of years the nonprofit will continue","number",{...positiveInteger,requiredWhen:{field:"perpetual",equals:false}}),
    ...missouriAppointment(f, "Item 4"),
    f("Item 5", "incorporators", "Names and addresses of all incorporators aged 18 or older", "people", { min: 1, personAddress: true }),
    f("Item 6", "hasMembers", "Will the corporation have members?", "boolean"),
    f("Item 7", "dissolution", "Asset distribution provisions on dissolution"),
    f("Item 8", "purpose", "Corporate purpose"),
    f("Domestic nonprofit instructions","seeking501c3","Will the nonprofit seek federal 501(c)(3) recognition?","boolean"),
    f("Domestic nonprofit instructions", "directors", "Initial directors' names and addresses for organizational records", "people", { min:3,personAddress: true }),
    f("§ 355.096.3(3)", "otherProvisions", "Other permitted provisions", "text",{...optional,sourceUrl:missouriLaw+"355.096"}),
    f("Item 9","effectiveDate","Future effective date, if requested","date",{...optional,help:"No more than 90 days after filing; staff verifies."}),
    ...moReturn(f),
  ], ["Current January 2025 Corp. 52 and its official instructions reviewed December 13, 2026. Standard Chapter 355 nonprofit paper intake: staff checks public/mutual benefit classification, agent consent, natural-person incorporators aged at least 18, at least three directors and original dated incorporator signatures.","For federal exemption, reconcile purpose, private inurement, political/legislative restrictions and dissolution with current IRS requirements. Formation alone does not establish exemption. Initial directors collected for organizational records; include in articles only if elected.","Staff handles return details and confirms effective date. Official paper channel is documented; authenticated electronic nonprofit prompts have not been inspected. Track annual report separately."], [moIndex,missouriLaw+"355.096"]),status:"verified" as const,reviewedAt:"2026-12-13"},
];

const reviewedFilingDocuments = new Set([
  "ME:LLC", "ME:Corporation", "ME:Nonprofit",
  "ND:Nonprofit", "ND:LLC", "ND:Corporation",
  "IL:LLC", "IL:Corporation", "IL:Nonprofit",
  "KS:LLC", "KS:Corporation", "KS:Nonprofit",
  "MN:LLC", "MN:Corporation", "MN:Nonprofit",
  "NY:LLC", "NY:Corporation", "NY:Nonprofit",
  "IA:LLC", "IA:Corporation", "IA:Nonprofit",
  "OH:LLC", "OH:Nonprofit",
  "RI:LLC", "RI:Corporation", "RI:Nonprofit",
  "SD:LLC", "SD:Corporation", "SD:Nonprofit",
  "WI:LLC", "WI:Corporation", "WI:Nonprofit",
]);

export const east: FilingConfig[] = [
  ...connecticut, ...kansas, ...ohio, ...wisconsin, ...newYork, ...rhodeIsland,
  ...minnesota, ...southDakotaConfigs, ...illinois, ...iowaConfigs, ...northDakotaConfigs,
  ...michiganConfigs, ...massachusetts, ...maine, ...nebraskaConfigs, ...missouri,
].map(config => reviewedFilingDocuments.has(`${config.jurisdiction}:${config.entity}`)
  ? { ...config, status: "verified", ...((config.jurisdiction==="IL"&&config.entity==="Corporation")||config.jurisdiction==="IA"||(config.jurisdiction==="NY"&&config.entity!=="LLC")?{reviewedAt:"2026-12-12"}:{}), ...(["ME","ND"].includes(config.jurisdiction)?{reviewedAt:"2026-12-13"}:{}), additionalRequirements: ["Reviewed against the cited state filing document or instructions. Filing staff prepare the actual filing and obtain signatures.", ...config.additionalRequirements] }
  : config);
