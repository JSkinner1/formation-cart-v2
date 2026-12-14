import type { FilingConfig, FilingField } from "../filing-schema";

type Field = Omit<FilingField, "sourceUrl"> & { sourceUrl?: string };

const text = (id: string, label: string, section: string, required = true, rules: Partial<Field> = {}): Field =>
  ({ id, label, type: "text", sourceSection: section, required, ...rules });
const address = (id: string, label: string, section: string, required = true, rules: Partial<Field> = {}): Field =>
  ({ id, label, type: "address", sourceSection: section, required, ...rules });
const number = (id: string, label: string, section: string, min = 1, required = true): Field =>
  ({ id, label, type: "number", sourceSection: section, required, min, integer: true });
const people = (id: string, label: string, section: string, required = true, rules: Partial<Field> = {}): Field =>
  ({ id, label, type: "people", sourceSection: section, required, personAddress: true, ...rules });
const choice = (id: string, label: string, section: string, options: string[], required = true): Field =>
  ({ id, label, type: "choice", sourceSection: section, required, options });
const boolean = (id: string, label: string, section: string): Field =>
  ({ id, label, type: "boolean", sourceSection: section, required: true });
const date = (id: string, label: string, section: string, required = false): Field =>
  ({ id, label, type: "date", sourceSection: section, required });
const email = (id: string, label: string, section: string, required = true): Field =>
  ({ id, label, type: "email", sourceSection: section, required });
const when = (field: Field, id: string, equals: string | boolean): Field =>
  ({ ...field, requiredWhen: { field: id, equals } });
const source = (url: string, fields: Field[]) => fields.map(field => ({ ...field, sourceUrl: url }));
const business = (section: string, label = "Proposed legal entity name", pattern?: string): Field =>
  text("businessName", label, section, true, { pattern });
const agent = (jurisdiction: string, section: string): Field[] => [
  text("agentName", "Initial registered agent legal name", section),
  address("agentAddress", `${jurisdiction} registered office street address`, section, true, { addressState: jurisdiction, streetOnly: true }),
];
const signer = (id: string, label: string, section: string): Field =>
  people(id, label, section, true, { personAddress: false, personTitle: true });
const config = (
  jurisdiction: string, entity: FilingConfig["entity"], filingDocument: string, officialSource: string,
  fields: Field[], additionalRequirements: string[], status: FilingConfig["status"] = "unverified",
  extraSources: string[] = [],
): FilingConfig => ({
  jurisdiction, entity, filingDocument, officialSources: [...new Set([officialSource, ...extraSources, ...fields.flatMap(f => f.sourceUrl ? [f.sourceUrl] : [])])],
  reviewedAt: ((jurisdiction === "OK" && entity === "Corporation") || (jurisdiction === "LA" && entity === "LLC")) && status === "verified" ? "2026-12-13" : jurisdiction === "WV" && status === "verified" ? "2026-12-13" : jurisdiction === "AR" && entity !== "LLC" && status === "verified" ? "2026-12-13" : ["LA","NC"].includes(jurisdiction) && status === "verified" ? "2026-12-12" : "2026-12-09", status, fields: fields.map(f => ({ ...f, sourceUrl: f.sourceUrl ?? officialSource })),
  additionalRequirements,
});

const alNameReservation = "https://www.sos.alabama.gov/sites/default/files/2022-09/domesticEntityNameReservation.pdf";
const alOffice = (agentSection: string) => [
  ...agent("AL", agentSection),
  text("agentCounty", "County of the Alabama registered office", agentSection),
  address("agentMailing", "Alabama registered office mailing address if different", agentSection, false, { addressState: "AL" }),
];
const alPreparer = [
  text("preparerName", "Preparer’s printed name", "Page 1, This form was prepared by"),
  address("preparerAddress", "Preparer’s full address", "Page 1, This form was prepared by"),
];
const arFranchise = (label: string) => [
  text("taxContactName", "Franchise tax contact person", `${label} Franchise Tax, Contact person`),
  address("taxContactAddress", "Franchise tax mailing address", `${label} Franchise Tax, Address`),
  text("taxContactPhone", "Franchise tax contact telephone", `${label} Franchise Tax, Telephone`),
  email("taxContactEmail", "Franchise tax contact email", `${label} Franchise Tax, E-mail address`),
];
const kyDesignations = [
  boolean("veteranOwned", "Claim Kentucky veteran-owned business designation?", "Designation checkbox following the articles"),
  boolean("nicotineRetailer", "Retailer of authorized nicotine vapor products?", "Retailer checkbox following the articles"),
];
const kyConsent = [
  text("agentConsentSigner", "Printed name of agent or individual signing for entity agent", "Consent of registered agent"),
];
const kyFilingRequirements = [
  "Obtain signed registered agent consent and the organizer or incorporator signature under penalty of perjury.",
  "For veteran-owned designation, route redacted evidence directly to the filing team. Government ID images are outside this intake.",
];

export const south: FilingConfig[] = [
  config("AL", "LLC", "Domestic LLC Certificate of Formation (10/2022)", "https://www.sos.alabama.gov/sites/default/files/2026-03/DomesticLLCFormation.pdf", [
    business("Item 1", "Legal name including Limited Liability Company, LLC or L.L.C.", "(?:limited liability company|l[.]?l[.]?c[.]?)$"),
    text("reservationName", "Exact legal name on the Alabama name reservation certificate", "Item 2", true, {
      sameAs: "businessName", help: "Enter the name exactly as shown in the proposed legal name and on the reservation certificate.",
    }),
    ...alOffice("Item 3"),
    { ...boolean("hasMember", "Confirm the LLC has at least one member", "Item 4"), type: "authorization" },
    ...alPreparer,
    choice("llcDesignation", "LLC designation", "Item 5", ["Standard LLC", "Series LLC", "Professional LLC", "Nonprofit LLC"]),
    boolean("delayedEffect", "Request delayed effectiveness?", "Item 6"),
    when(date("effectiveDate", "Delayed effective date", "Item 6", true), "delayedEffect", true),
    when(text("effectiveTime", "Delayed effective time with AM or PM", "Item 6", true, {
      pattern: "^(?!12:00)(?:0?[1-9]|1[0-2]):[0-5][0-9] (?:AM|PM)$",
      help: "Enter the time in h:mm AM or PM format. The form excludes noon and midnight.",
    }), "delayedEffect", true),
    text("additionalMatters", "Additional provisions to attach", "Page 2, attachments", false),
    signer("organizers", "Organizer or attorney-in-fact, with title", "Page 2, signature block"),
  ], ["Attach the Alabama Name Reservation Certificate and require at least one member. Refer nonstandard designations to manual review.", "Obtain organizer or attorney-in-fact signatures. Check delayed date against signing and filing and reject noon or midnight."], "verified", [alNameReservation]),
  config("AL", "Corporation", "Domestic Business Corporation Certificate of Incorporation (10/2022)", "https://www.sos.alabama.gov/sites/default/files/2022-09/DomesticBusinessCorporationFormation.pdf", [
    business("Item 1", "Legal name including Corporation, Incorporated, Corp. or Inc.", "(?:corporation|incorporated|corp[.]?|inc[.]?)$"),
    text("reservationName", "Exact legal name on the Alabama name reservation certificate", "Item 2", true, {
      sameAs: "businessName", help: "Enter the name exactly as shown in the proposed legal name and on the reservation certificate.",
    }),
    address("principalAddress", "Principal office street address", "Item 3", true, { streetOnly: true }),
    address("principalMailing", "Principal office mailing address if different", "Item 3", false),
    ...alOffice("Item 4"),
    ...alPreparer,
    text("purpose", "Corporate purpose", "Item 5"),
    number("authorizedShares", "Authorized shares", "Item 6"),
    text("parValue", "Optional par value per authorized share", "Item 6", false),
    text("duration", "Nonperpetual duration for attached exhibit", "Item 7", false),
    people("incorporators", "Incorporator names and street addresses", "Item 8", true, { streetOnly: true }),
    text("incorporatorMailing", "Incorporator mailing addresses if different, identified by name", "Item 8", false),
    text("additionalProvisions", "Optional provisions to attach", "Page 2, attachments", false),
  ], ["Attach the name reservation certificate and reconcile the exact reserved name. Retain item 9's statutory liability clauses and obtain the actual authorized signature."], "verified", [alNameReservation]),
  config("AL", "Nonprofit", "Domestic Nonprofit Corporation Certificate of Incorporation (1/2024)", "https://www.sos.alabama.gov/sites/default/files/2023-12/NonProfitIncorporation.pdf", [
    business("Item 1"),
    text("reservationName", "Exact legal name on the Alabama name reservation certificate", "Item 2", true, {
      sameAs: "businessName", help: "Enter the name exactly as shown in the proposed legal name and on the reservation certificate.",
    }),
    boolean("hasMembers", "Will the nonprofit have members?", "Item 3"),
    ...alOffice("Item 4"),
    text("duration", "Nonperpetual duration for attached exhibit", "Item 6", false),
    ...alPreparer,
    people("directors", "Initial directors and addresses for optional attachment", "Item 7", false),
    text("additionalProvisions", "Optional governance and dissolution provisions", "Page 2, attachments", false),
    people("incorporators", "Incorporator names and street addresses", "Page 2, Incorporator signatures"),
    text("incorporatorMailing", "Incorporator mailing addresses if different, identified by name", "Page 2, Incorporator signatures", false),
  ], ["Attach the name reservation certificate. Obtain signatures of all incorporators. Review dissolution provisions for anticipated federal exemption."], "verified", [alNameReservation]),

  config("AR", "LLC", "Certificate of Organization (LL-01 rev. 1/25)", "https://www.sos.arkansas.gov/uploads/bcs/LL-01_1.pdf", [
    business("Item 1", "Legal name including a permitted LLC or LC designation", "(?:limited liability company|limited company|l[.]?l[.]?c[.]?|l[.]?c[.]?|ltd[.]? co[.]?)$"),
    address("principalAddress", "Principal office physical street address", "Item 2", true, { streetOnly: true }),
    ...agent("AR", "Item 3"),
    people("taxOfficers", "At least one franchise-tax officer and their member or manager title", "Item 4", true, { personAddress: false, personTitle: true }),
    people("organizers", "Printed names of the authorized organizers", "Execution block", true, { personAddress: false }),
    ...arFranchise("Limited Liability Company"),
  ], ["Submit the franchise-tax contact page with the formation filing. Obtain organizer signatures on the certificate’s penalty-of-perjury statement."], "verified"),
  config("AR", "Corporation", "Articles of Incorporation (DN-01 rev. 1/25) and Franchise Tax Registration (FT-11 rev. 1/25)", "https://www.sos.arkansas.gov/uploads/bcs/DN-01_1.pdf", [
    business("Item 1"),
    number("authorizedShares", "Total authorized shares", "Item 2"),
    text("classes", "For each share class, provide designation, series if any, number and par value or no-par statement", "Item 2"),
    ...agent("AR", "Item 3"),
    people("incorporators", "Names and addresses of all incorporators", "Item 4"),
    people("taxOfficers", "At least one officer’s name and title for franchise tax", "Item 5", true, { personAddress: false, personTitle: true }),
    text("primaryPurpose", "Primary corporate purpose", "Item 6(a)"),
    text("authorizingOfficer", "Printed name of authorizing officer", "Execution block"),
    text("authorizingOfficerTitle", "Title of authorizing officer", "Execution block"),
    ...source("https://www.sos.arkansas.gov/uploads/bcs/Corp_Tax_Contact_2.pdf", arFranchise("Corporation")),
    { ...boolean("hasFederalTaxId", "Has the corporation obtained a federal tax ID?", "FT-11 Federal Tax ID"), sourceUrl: "https://www.sos.arkansas.gov/uploads/bcs/Corp_Tax_Contact_2.pdf" },
    { ...boolean("franchiseTaxAcknowledgment", "Confirm franchise taxes are due May 1 of the year following formation", "FT-11 acknowledgment"), type: "authorization", sourceUrl: "https://www.sos.arkansas.gov/uploads/bcs/Corp_Tax_Contact_2.pdf" },
    { ...text("taxFormSigner", "Printed name of authorized officer signing FT-11", "FT-11 execution block"), sourceUrl: "https://www.sos.arkansas.gov/uploads/bcs/Corp_Tax_Contact_2.pdf" },
  ], ["Preserve the standard Item 6(b) and 6(c) provisions. Obtain the authorizing officer’s dated signature and reconcile stock class counts with the total.", "Complete FT-11 at formation, reuse the legal name, obtain its authorized signature and collect the federal tax ID securely through staff when applicable.", "Current official paper forms reviewed December 13, 2026; verified for staff-reviewed intake and paper preparation only. No automated electronic filing."], "verified", ["https://www.sos.arkansas.gov/business-commercial-services-bcs/forms-fees/corporations"]),
  config("AR", "Nonprofit", "Articles of Incorporation (NPD-01 / NPD-01-501 rev. 1/25) and annual report contact form", "https://www.sos.arkansas.gov/uploads/bcs/NPD-01_2.pdf", [
    business("Item 1"),
    choice("nonprofitType", "Nonprofit corporation classification", "Item 2", ["Public benefit", "Mutual benefit", "Religious"]),
    boolean("hasMembers", "Will the nonprofit have members?", "Item 3"),
    { ...boolean("useExemptForm", "Use the alternative IRS 501(c)(3) articles?", "NPD-01-501 form heading"), sourceUrl: "https://www.sos.arkansas.gov/uploads/bcs/NPD-01-501-c-3_2.pdf" },
    when(text("dissolution", "Distribution of assets on dissolution", "Item 4"), "useExemptForm", false),
    { ...when(choice("exempt_powersMode", "Corporate powers language", "NPD-01-501 Item 4", ["IRS suggested language", "Other language"]), "useExemptForm", true), sourceUrl: "https://www.sos.arkansas.gov/uploads/bcs/NPD-01-501-c-3_2.pdf" },
    { ...when(text("exempt_powersCustom", "Describe the alternative corporate powers language", "NPD-01-501 Item 4(B)"), "exempt_powersMode", "Other language"), sourceUrl: "https://www.sos.arkansas.gov/uploads/bcs/NPD-01-501-c-3_2.pdf" },
    { ...when(choice("exempt_purposeMode", "Corporate purpose language", "NPD-01-501 Item 5", ["IRS suggested language", "Other language"]), "useExemptForm", true), sourceUrl: "https://www.sos.arkansas.gov/uploads/bcs/NPD-01-501-c-3_2.pdf" },
    { ...when(text("exempt_purposeCustom", "Describe the alternative corporate purpose language", "NPD-01-501 Item 5(B)"), "exempt_purposeMode", "Other language"), sourceUrl: "https://www.sos.arkansas.gov/uploads/bcs/NPD-01-501-c-3_2.pdf" },
    { ...when(choice("exempt_dissolutionMode", "Asset distribution on dissolution language", "NPD-01-501 Item 6", ["IRS suggested language", "Other language"]), "useExemptForm", true), sourceUrl: "https://www.sos.arkansas.gov/uploads/bcs/NPD-01-501-c-3_2.pdf" },
    { ...when(text("exempt_dissolutionCustom", "Describe the alternative asset distribution on dissolution language", "NPD-01-501 Item 6(B)"), "exempt_dissolutionMode", "Other language"), sourceUrl: "https://www.sos.arkansas.gov/uploads/bcs/NPD-01-501-c-3_2.pdf" },
    ...agent("AR", "Item 5"),
    people("incorporators", "Names and addresses of all incorporators", "Item 6"),
    people("directors", "Initial directors and addresses, if included", "Optional attachments", false),
    when(text("purpose", "Purpose for optional attachment", "Optional attachments", false), "useExemptForm", false),
    text("provisions", "Optional powers and additional provisions", "Optional attachments", false),
    text("annualReportContact", "Annual report contact person", "Annual Report – Contact Information"),
    address("annualReportAddress", "Annual report contact mailing address", "Annual Report – Contact Information"),
    email("annualReportEmail", "Annual report contact email", "Annual Report – Contact Information"),
    text("annualReportPhone", "Annual report contact telephone", "Annual Report – Contact Information"),
    text("annualReportSigner", "Printed name of authorized annual report contact form signer", "Annual Report – Contact Information, execution block"),
  ], ["Obtain dated signatures from each incorporator and the authorized annual report contact form signer; mark the entity as domestic and reuse the legal name. For NPD-01-501 use items 7 and 8 for agent and incorporators. Use the elected language for items 4–6 and route custom tax-exemption clauses for staff review. State incorporation does not grant federal tax exemption. Both current paper forms reviewed December 13, 2026; verified for staff-reviewed intake and paper preparation only. Annual reports are due August 1 of the year following filing. No automated electronic filing."], "verified", ["https://www.sos.arkansas.gov/uploads/bcs/NPD-01-501-c-3_2.pdf"]),

  config("KY", "LLC", "Articles of Organization (KLC 7/25)", "https://web.sos.ky.gov/forms/corp/KLC-Articles%20of%20Organization-Profit%20Limited%20Liability%20Company.pdf", [
    business("Article I", "Legal name including a permitted LLC or LC designation", "(?:limited liability company|limited company|llc|lc|ltd co)$"),
    ...agent("KY", "Article II"),
    address("principalMailing", "Initial principal office mailing address", "Article III"),
    choice("management", "Who manages the LLC?", "Article IV", ["Manager(s)", "Member(s)"]),
    text("additionalArticles", "Additional articles, numbered from Article V", "Additional articles", false),
    ...kyDesignations,
    signer("organizers", "Printed organizer names and titles", "Organizer signature block"),
    ...kyConsent,
  ], kyFilingRequirements, "verified"),
  config("KY", "Corporation", "Articles of Incorporation (PAI 7/25)", "https://web.sos.ky.gov/forms/corp/PAI-Articles%20of%20Incorporation-Profit%20Corporation.pdf", [
    business("Article I", "Legal name including Corporation, Incorporated, Company, Limited, or an allowed abbreviation", "(?:corporation|incorporated|company|limited|corp[.]?|inc[.]?|co[.]?|ltd[.]?)$"),
    number("authorizedShares", "Number of authorized shares", "Article II"),
    boolean("multipleClasses", "Will the corporation authorize more than one class of shares?", "SHARES filing instructions"),
    when(text("stockClassTerms", "Designation, number, preferences, limitations and rights of each class", "SHARES filing instructions"), "multipleClasses", true),
    ...agent("KY", "Article III"),
    address("principalMailing", "Principal office mailing address", "Article IV"),
    people("incorporators", "Incorporator names and mailing addresses", "Article V"),
    text("additionalArticles", "Additional articles, numbered from Article VI", "Additional articles", false),
    ...kyDesignations,
    ...kyConsent,
  ], [...kyFilingRequirements, "Multiple share classes require custom articles. Route these for manual preparation."], "verified"),
  config("KY", "Nonprofit", "Articles of Incorporation (NAI 7/25)", "https://web.sos.ky.gov/forms/corp//NAI-Articles%20of%20Incorporation-Non-Profit%20Corporation.pdf", [
    business("Article I"),
    text("purpose", "Purpose for organizing the nonprofit", "Article II"),
    ...agent("KY", "Article III"),
    address("principalMailing", "Principal office mailing address", "Article IV"),
    people("directors", "At least three initial directors and mailing addresses", "Article V", true, { min: 3 }),
    people("incorporators", "Incorporator names and mailing addresses", "Article VI"),
    text("additionalArticles", "Additional articles, numbered from Article VII", "Additional articles", false),
    ...kyDesignations,
    ...kyConsent,
  ], [...kyFilingRequirements, "Use the number of directors listed as the Article V count. Review separately for federal exemption."], "verified"),
];

const gaLlcForm = "https://sos.ga.gov/sites/default/files/forms/Filing%20Template%20-%20Articles%20of%20Organization%20for%20LLC%20%28CD%20030%29.pdf";
const gaLlcTransmittal = "https://sos.ga.gov/sites/default/files/forms/Transmittal%20Form%20-%20Limited%20Liability%20Company%20%28CD%20231%29.pdf";
const gaCorporateGuide = "https://sos.ga.gov/sites/default/files/forms/Filing%20Procedure%20-%20Corporation_1.pdf";
const gaCorporateTransmittal = "https://sos.ga.gov/sites/default/files/forms/Transmittal%20Form%20-%20Corporation%20%28CD%20227%29.pdf";
const gaFiler = [
  email("primaryEmail", "Entity’s primary email", "Primary Email Address"),
  text("reservationNumber", "Georgia name reservation number, if obtained", "Item 1", false),
  text("filerName", "Legal name of person filing", "Item 2"),
  address("filerAddress", "Filer’s mailing address", "Item 2"),
  email("filerEmail", "Filer’s email address", "Item 2"),
];
const gaAgent = (section: string) => [
  ...agent("GA", section),
  text("agentCounty", "County of the Georgia registered office", section),
  email("agentEmail", "Registered agent’s email address", section),
];
const gaOfficers = "https://sos.ga.gov/how-to-guide/how-guide-register-domestic-entity";
const gaCorporateFields = (nonprofit: boolean): Field[] => [
  business("Preparation of Articles of Incorporation, Name"),
  ...(nonprofit ? [boolean("hasMembers", "Will the nonprofit have members?", "Nonprofit Corporations, Required membership statement")]
    : [number("authorizedShares", "Maximum authorized shares", "Profit Corporations, Item 2")]),
  people("incorporators", "Legal names and addresses of each incorporator", "Required articles provisions, Incorporators"),
  address("principalMailing", "Principal office mailing address if different from registered office", "Required articles provisions, Principal office", false),
  text("articleSigner", "Printed legal name of signing incorporator or attorney-in-fact", "Execution of articles"),
  choice("signerCapacity", "Capacity of person signing articles", "Execution of articles", ["Incorporator", "Attorney-in-fact"]),
  ...source(gaCorporateTransmittal, [...gaFiler, ...gaAgent("Item 3"), text("transmittalSigner", "Name of authorized transmittal signer", "Item 5, Certification")]),
  ...source(gaOfficers, [
    people("initialRegistrationOfficers", "Initial annual registration officers (CEO, CFO and Secretary), with addresses and titles", "After you file, Initial annual registration", true, { min: 3, personTitle: true }),
  ]),
];
const gaPublication = [
  "Obtain the actual articles and transmittal signatures. Send the notice and $40 to the qualifying newspaper no later than the next business day after filing.",
  "File initial annual registration on the date schedule in CD 227 Item 4. Verify each listed role and officer address before that filing.",
];

const okLlc = "https://oklahoma.gov/content/dam/ok/en/sos/documents/businesses/forms/Fm0074.pdf";
const okCorp = "https://oklahoma.gov/content/dam/ok/en/sos/documents/businesses/forms/Fm0001.pdf";
const okNonprofit = "https://oklahoma.gov/content/dam/ok/en/sos/documents/businesses/forms/Fm0008.pdf";
const okCorporateAgent = [
  ...agent("OK", "Item 2"),
  text("agentCounty", "County of the Oklahoma registered office", "Item 2"),
];
const scLlc = "https://businessfilings.sc.gov/BusinessFiling/Entity/DownloadForm?formName=F0006&entityType=2&filingType=Articles%20of%20Organization";
const scCorp = "https://businessfilings.sc.gov/BusinessFiling/Entity/DownloadForm?formName=F0001&entityType=1&filingType=Articles%20of%20Incorporation";
const scNonprofit = "https://businessfilings.sc.gov/BusinessFiling/Entity/DownloadForm?formName=F0014&entityType=6&filingType=Articles%20of%20Incorporation";

south.push(
  config("GA", "LLC", "Articles of Organization and Transmittal Form (CD 030 / CD 231)", gaLlcForm, [
    business("Article 1"),
    text("articleSigner", "Printed name of person signing articles", "Signature block"),
    text("signerCapacity", "Capacity of person signing articles", "Signature block"),
    ...source(gaLlcTransmittal, [
      ...gaFiler,
      address("principalMailing", "Principal office mailing address", "Item 3"),
      ...gaAgent("Item 4"),
      people("organizers", "Full legal names and addresses of all organizers", "Item 5"),
      text("transmittalSigner", "Printed name of authorized transmittal signer", "Item 6, Certification"),
    ]),
  ], ["Obtain the authorized signatures for articles and transmittal. Match the entity name on both forms and verify the Georgia physical office."], "verified"),
  config("GA", "Corporation", "Georgia profit Articles of Incorporation and Transmittal (CD 227)", gaCorporateGuide,
    gaCorporateFields(false), gaPublication, "verified"),
  config("GA", "Nonprofit", "Georgia nonprofit Articles of Incorporation and Transmittal (CD 227)", gaCorporateGuide, [
    ...gaCorporateFields(true),
    text("exemptPurpose", "Specific nonprofit purpose or tax-exemption provisions, if applicable", "Nonprofit Corporations, Federal tax exemption", false),
  ], [...gaPublication, "Check the current annual registration amount before filing because the older procedure PDF and current online guide differ."], "verified"),

  config("OK", "LLC", "Articles of Organization (0074 rev. 07/26)", okLlc, [
    business("Item 1", "Name including an allowed LLC or LC designation", "(?:limited liability company|limited company|l[.]?l[.]?c[.]?|l[.]?c[.]?|ltd[.]? co[.]?)$"),
    address("principalAddress", "Principal place of business street address", "Item 2", true, { streetOnly: true }),
    email("businessEmail", "Primary contact email for the registered business", "Item 3"),
    ...agent("OK", "Item 4"),
    email("agentEmail", "Registered agent email", "Item 4"),
    choice("durationType", "Term of existence", "Item 5", ["Perpetual", "Fixed number of years", "Future expiration date"]),
    when(number("durationYears", "Term in years", "Item 5"), "durationType", "Fixed number of years"),
    when(date("expirationDate", "Future expiration date", "Item 5", true), "durationType", "Future expiration date"),
    text("organizerName", "Printed name of person executing the articles", "Signature block"),
  ], ["Obtain the actual signer’s signature. Confirm the agent is eligible under the Item 4 instructions."], "verified"),
  config("OK", "Corporation", "Certificate of Incorporation (0001 rev. 07/26)", okCorp, [
    boolean("benefitCorporation", "Is this an Oklahoma benefit corporation?", "Benefit Corporation election"),
    business("Item 1"),
    ...okCorporateAgent,
    {...boolean("agentConsent","Confirm the registered agent agrees to serve","Item 2"),type:"authorization"},
    email("businessEmail", "Primary contact email for the registered business", "Item 3"),
    text("duration", "Duration, if not perpetual", "Item 4", false),
    text("purpose", "Lawful purpose for forming the corporation", "Item 5"),
    number("authorizedShares", "Total number of authorized shares", "Item 6"),
    text("shareClasses", "For every class or series, enter designation, count and par value or no-par statement", "Item 6"),
    people("incorporators", "Names and mailing addresses of incorporators", "Item 7", true,{min:1}),
    boolean("incorporatorPowersEnd", "Do incorporator powers end when the certificate is filed?", "Item 8"),
    when(people("directors", "Initial directors’ names and mailing addresses", "Item 8"), "incorporatorPowersEnd", true),
    boolean("electronicReturn","Request electronic return of filed documents?","Electronic return attachment"),
    when(text("returnName","Receipt recipient name","Electronic return attachment"),"electronicReturn",true),
    when(address("returnAddress","Receipt recipient mailing address","Electronic return attachment"),"electronicReturn",true),
    when(text("returnPhone","Receipt contact telephone","Electronic return attachment"),"electronicReturn",true),
    when(email("returnEmail","Receipt contact email","Electronic return attachment"),"electronicReturn",true),
  ], ["Official July 2026 Form 0001 reviewed for staff-prepared paper filing. Staff checks name designator, agent eligibility and county, actual dated signatures, and authorized capital against the fee quote (no-par stock valued at $50 per share for filing fees). Route benefit corporations for their distinct statutory review. Reconcile each class and the filing fee. Obtain every incorporator’s signature."], "verified"),
  config("OK", "Nonprofit", "Certificate of Incorporation (0008 rev. 08/26)", okNonprofit, [
    business("Item 1"),
    ...okCorporateAgent,
    boolean("isChurch", "Is this nonprofit a church?", "Item 3"),
    when(address("churchAddress", "Oklahoma church location street address", "Item 3", true, { addressState: "OK", streetOnly: true }), "isChurch", true),
    text("duration", "Duration, if not perpetual", "Item 4", false),
    text("purpose", "Lawful purpose for forming the nonprofit", "Item 5"),
    number("electedDirectors", "Number of trustees or directors to elect at first meeting", "Item 8"),
    people("directors", "Initial trustees or directors and mailing addresses", "Item 9"),
    people("incorporators", "At least three incorporator names and mailing addresses", "Item 10", true, { min: 3 }),
    email("businessEmail", "Primary contact email for the registered business", "Item 11"),
  ], ["Retain the mandatory Items 6 and 7 nonprofit statements. Obtain all incorporator signatures and review any intended federal exemption separately."], "verified"),

  config("SC", "LLC", "Articles of Organization (F0006)", scLlc, [
    business("Item 1", "Proposed legal name with South Carolina LLC designator"),
    address("designatedOffice", "Initial South Carolina designated office address", "Item 2", true, { addressState: "SC", streetOnly: true }),
    ...agent("SC", "Item 3"),
    people("organizers", "All organizer names and addresses", "Item 4"),
    boolean("isTermCompany", "Will the LLC have a specified term?", "Item 5"),
    when(text("term", "Specify the term", "Item 5"), "isTermCompany", true),
    boolean("managerManaged", "Will the LLC be manager-managed?", "Item 6"),
    when(people("managers", "Every initial manager's name and address", "Item 6"), "managerManaged", true),
    boolean("memberLiability", "Will any members be liable for specified company obligations?", "Item 7"),
    when(text("memberLiabilityTerms", "Affected members and obligations covered by their liability", "Item 7"), "memberLiability", true),
    date("effectiveDate", "Delayed effective date, if requested", "Item 8"),
    text("effectiveTime", "Delayed effective time, if requested", "Item 8", false),
    text("provisions", "Additional provisions to attach", "Item 9", false),
  ], ["Obtain the registered agent’s consent and each listed organizer’s actual signature. Check the delayed date and time against statutory limits before submitting."], "verified"),
  config("SC", "Corporation", "Articles of Incorporation (F0001, August 2016) and Initial Annual Report (CL-1, August 2023)", scCorp, [
    business("Item 1"),
    ...agent("SC", "Item 2"),
    boolean("multipleClasses", "Authorize more than one share class?", "Item 3"),
    when(number("authorizedShares", "Total authorized shares in the single class", "Item 3(a)"), "multipleClasses", false),
    when(text("shareClasses", "Authorized count and relative rights, preferences and limitations for each class and series", "Item 3(b)"), "multipleClasses", true),
    date("effectiveDate", "Delayed effective date, if requested", "Item 4"),
    text("provisions", "Optional articles provisions", "Item 5", false),
    people("incorporators", "Each incorporator’s name and address", "Item 6"),
    text("attorney", "South Carolina licensed attorney who will certify formation", "Item 7"),
    address("attorneyAddress", "Certifying attorney office street address", "Item 7", true, { streetOnly: true }),
    text("attorneyPhone", "Certifying attorney telephone", "Item 7"),
    { ...boolean("separateCL1Acknowledged", "I understand that CL-1 must be completed and signed separately, including required identification numbers through a restricted process", "CL-1 Sections A, D and E"), type: "authorization", sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...people("initialDirectors", "Initial directors named in the articles, if any", "§ 33-2-102(b)(1)", false), sourceUrl: "https://www.scstatehouse.gov/code/t33c002" },
    { ...date("cl1StartDate", "Actual or expected start of business in South Carolina", "CL-1 Section A", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...choice("cl1FiscalMonth", "Month the corporation closes its books", "CL-1 Section A", ["January","February","March","April","May","June","July","August","September","October","November","December","Not known"]), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...text("cl1BusinessActivity", "Brief description of business activity", "CL-1 Section A"), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...boolean("cl1SElection", "Has a Subchapter S election been made?", "CL-1 Section A"), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...boolean("cl1HasEIN", "Has the company obtained a federal employer identification number?", "CL-1 Section A"), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...text("cl1Phone", "Business contact telephone", "CL-1 Section B"), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...email("cl1Email", "Business contact email", "CL-1 Section B"), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...address("cl1PrincipalAddress", "Principal office street address", "CL-1 Section B", true, { streetOnly: true }), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...address("cl1TaxMailingAddress", "Mailing address for tax correspondence", "CL-1 Section B"), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...boolean("cl1SharesIssued", "Have any shares been issued?", "CL-1 Section C"), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...when(text("cl1IssuedStock", "Issued and outstanding shares by class and series", "CL-1 Section C"), "cl1SharesIssued", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...text("cl1AuthorizedStock", "Authorized shares itemized by class and series", "CL-1 Section C"), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...people("cl1KnownOfficials", "Known owners, officers and directors: names, titles and addresses", "CL-1 Section D", false, { personTitle: true }), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...text("cl1Preparer", "Printed name of CL-1 preparer", "CL-1 Section E", false), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...text("cl1Signer", "Name of incorporator or principal officer who will sign CL-1", "CL-1 Section E"), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
  ], [
    "Official F0001 and CL-1 paper forms and § 33-2-102 reviewed December 13, 2026. Staff obtains the licensed South Carolina attorney's dated certification, registered agent consent and every incorporator signature. Do not represent Form Flow as the certifying attorney.",
    "Prepare CL-1 with the same legal name, registered agent and authorized stock as the articles; derive domestic state/country and the actual incorporation date at filing. Use December if fiscal month is not established. If no stock has been issued, mark the issued-stock table not applicable. Verify stock totals against the articles.",
    "The CL-1 requires FEIN and identifying numbers of known owners, officers and directors. Do not collect SSNs or actual FEIN in general intake. Before filing approval confirm a restricted, secure staff process or direct customer completion of CL-1. Staff obtains the preparer's name and signed, dated report.",
    "The $25 CL-1 license fee is already included in the $135 state corporation filing total. Do not charge it twice. Attorney certification is separate from state filing fees; confirm an authorized attorney arrangement before offering this path.",
    "Electronic filing screen, secure identifier workflow and attorney certification arrangement remain unverified; intake may be submitted for staff review, but approval and filing require staff clearance."
  ], "unverified", ["https://dor.sc.gov/sites/dor/files/forms/CL1.pdf", "https://www.scstatehouse.gov/code/t33c002", "https://sos.sc.gov/faqs-about-business-entities/"]),
  config("SC", "Nonprofit", "Articles of Incorporation (F0014)", scNonprofit, [
    business("Item 1"),
    boolean("politicalAssociation", "Is the nonprofit being formed as a political association?", "Filing checklist"),
    { ...when(boolean("separateCL1Acknowledged", "I understand that political-association CL-1 must be completed and signed separately through a restricted process", "CL-1 Sections A, D and E"), "politicalAssociation", true), type: "authorization", sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    ...agent("SC", "Item 2"),
    choice("nonprofitType", "Classification of nonprofit", "Item 3", ["Public benefit", "Religious", "Mutual benefit"]),
    boolean("hasMembers", "Will the nonprofit have members?", "Item 4"),
    address("principalAddress", "Principal office street address", "Item 5", true, { streetOnly: true }),
    boolean("plans501c3", "Will the organization apply for § 501(c)(3) status?", "Item 6 instructions"),
    choice("dissolutionRoute", "Dissolution distribution clause applicable to the selected entity and tax status", "Items 6 and 7", ["6(a) Exempt purpose", "6(b) Public benefit or religious", "7(a) Members or beneficiaries", "7(b) Alternate lawful distribution"]),
    when(text("exemptRecipient", "Specific § 501(c)(3) recipient, if designated", "Item 6(a)", false), "dissolutionRoute", "6(a) Exempt purpose"),
    when(text("nonExemptRecipient", "Specific public benefit, religious, or § 501(c)(3) recipient, if designated", "Item 6(b)", false), "dissolutionRoute", "6(b) Public benefit or religious"),
    when(text("mutualRecipient", "Alternate distribution terms for mutual benefit nonprofit", "Item 7(b)"), "dissolutionRoute", "7(b) Alternate lawful distribution"),
    text("provisions", "Optional provisions to include", "Item 8", false),
    people("incorporators", "Each incorporator’s name and business address", "Item 9"),
    people("directors", "Original directors named in the articles, if any", "Item 10", false, { personAddress: false }),
    date("effectiveDate", "Delayed effective date, if requested", "Item 12"),
    text("effectiveTime", "Delayed effective time, if requested (HH:MM, 24-hour)", "Item 12", false, { pattern: "^(?:[01][0-9]|2[0-3]):[0-5][0-9]$" }),
    { ...when(date("cl1StartDate", "Actual or expected start of business in South Carolina", "CL-1 Section A", true), "politicalAssociation", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...when(choice("cl1FiscalMonth", "Month the organization closes its books", "CL-1 Section A", ["January","February","March","April","May","June","July","August","September","October","November","December","Not known"]), "politicalAssociation", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...when(text("cl1BusinessActivity", "Brief description of organizational activity", "CL-1 Section A"), "politicalAssociation", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...when(boolean("cl1HasEIN", "Has the organization obtained a federal employer identification number?", "CL-1 Section A"), "politicalAssociation", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...when(text("cl1Phone", "Organization contact telephone", "CL-1 Section B"), "politicalAssociation", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...when(email("cl1Email", "Organization contact email", "CL-1 Section B"), "politicalAssociation", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...when(address("cl1TaxMailingAddress", "Mailing address for tax correspondence", "CL-1 Section B"), "politicalAssociation", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...when(people("cl1KnownOfficials", "Known officers and directors: names, titles and addresses", "CL-1 Section D", false, { personTitle: true }), "politicalAssociation", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...when(text("cl1Preparer", "Printed name of CL-1 preparer", "CL-1 Section E", false), "politicalAssociation", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
    { ...when(text("cl1Signer", "Name of authorized CL-1 signer", "CL-1 Section E"), "politicalAssociation", true), sourceUrl: "https://dor.sc.gov/sites/dor/files/forms/CL1.pdf" },
  ], [
    "F0014 and CL-1 official forms reviewed December 13, 2026. Staff reconciles dissolution clauses 6(a), 6(b), 7(a), and 7(b) with entity classification. Public benefit or religious applicants for § 501(c)(3) use clause 6(a); route inconsistent or specialized elections to staff for correction. Do not promise federal exemption.",
    "Obtain registered agent consent, signatures of every incorporator and of each director actually named in the articles. Verify delayed effective date/time against filing limits.",
    "The $25 base fee applies to ordinary nonprofits. Political associations must file CL-1 and pay an additional $25. Reconcile the political-association answer with the existing quote input before staff submission.",
    "For political associations reuse the organization name, agent and principal office from articles; verify the actual incorporation date, domestic jurisdiction, stock applicability and tax election fields with staff. Confirm a secure FEIN/SSN process or direct customer completion before filing; never request SSNs in generic intake.",
    "Current electronic filing prompts, quote-to-intake political-association consistency and secure CL-1 handling still require staff clearance before filing; intake may be submitted for review."
  ], "unverified", ["https://dor.sc.gov/sites/dor/files/forms/CL1.pdf", "https://sos.sc.gov/faqs-about-business-entities/"]),
);

const tnLlc = "https://sos-prod.tnsosgovfiles.com/s3fs-public/document/SS-4270%20LLC_0.pdf?VersionId=SHQcvmBKLxqwiWe3Ficu3Iv3gOHscm6X";
const tnCorp = "https://sos-prod.tnsosgovfiles.com/s3fs-public/document/SS-4417%20Charter%20For-Profit.pdf?VersionId=RqXnvqQmtsCgeCTAv_nF3uyw6DmD2Xui";
const tnNonprofit = "https://sos-prod.tnsosgovfiles.com/s3fs-public/document/SS-4418%20Charter%20Non-Profit_0.pdf?VersionId=bHpKyWSRxvjGQXeUBTUL7Bx_hIPFJLCP";
const tnMonth = choice("fiscalYearEnd", "Fiscal year ending month (December by default)", "Item 4",
  ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], false);
const tnConsent = boolean("indistinguishableName", "Has an Application for Use of Indistinguishable Name been filed for this name?", "Item 2");
const tnDuration = (section: string) => [
  choice("duration", "Duration of the entity", section, ["Perpetual", "Specified end date"]),
  when(date("durationEnd", "Date the entity will end", section, true), "duration", "Specified end date"),
];
const tnOffice = (street: string, mailing: string, businessEmail: string) => [
  address("principalAddress", "Principal office street address", street, true, { streetOnly: true }),
  text("principalCounty", "Principal office county", street),
  boolean("differentMailing", "Does the entity use a different mailing address?", mailing),
  when(address("mailingAddress", "Different mailing address", mailing), "differentMailing", true),
  when(text("mailingCounty", "County of different mailing address", mailing), "differentMailing", true),
  email("businessEmail", "Business correspondence email", businessEmail),
];
const tnAgent = (typeSection: string, section: string) => [
  choice("agentType", "Initial registered agent type", typeSection, ["Individual", "Organization"]),
  ...agent("TN", section),
  text("agentCounty", "County of the Tennessee registered office", section),
  email("agentEmail", "Registered agent email", section),
];
const tnNaics = (section: string) => [
  text("naics", "Primary NAICS code", section, true, { pattern: "^[0-9]{6}$" }),
  text("naicsDescription", "Primary NAICS code description", section),
  text("additionalNaics", "Up to two additional NAICS codes and descriptions", section, false),
];
const tnEffective = (section: string) => [
  boolean("delayedEffect", "Request a date and time later than filing?", section),
  when(date("effectiveDate", "Delayed effective date", section, true), "delayedEffect", true),
  when(text("effectiveTime", "Delayed effective time", section, false), "delayedEffect", true),
];
const tnManual = [
  "Check delayed effectiveness against the 90-day limit. Collect an original or verified electronic or digital signature.",
  "After formation, record the charter or articles with the county Register of Deeds as applicable.",
];
const vaLlc = "https://www.scc.virginia.gov/media/sccvirginiagov-home/business-home/forms-and-fees/virginia-limited-liability-companies/llc1011.docx";
const vaCorp = "https://www.scc.virginia.gov/media/sccvirginiagov-home/business-home/forms-and-fees/virginia-stock-corporations/scc619.docx";
const vaNonprofit = "https://www.scc.virginia.gov/media/sccvirginiagov-home/business-home/forms-and-fees/virginia-nonstock-corporations/scc819.docx";
const vaOffice = (section: string) => [
  address("agentAddress", "Registered agent’s Virginia business office", section, true, { addressState: "VA" }),
  choice("agentLocalityType", "Is the registered office in a county or independent city?", section, ["County", "Independent city"]),
  text("agentLocality", "Name of county or independent city", section),
];
const vaCorpAgent = (agentSection: string, officeSection: string) => [
  text("agentName", "Registered agent legal name", agentSection),
  choice("agentQualification", "How does the registered agent qualify?", agentSection, [
    "Virginia resident and initial director",
    "Virginia resident and Virginia State Bar member",
    "Business entity authorized in Virginia",
  ]),
  ...vaOffice(officeSection),
];
const vaCorpDirectors = [
  when(people("directorsRequired", "Names and addresses of all initial directors", "Article VI"), "agentQualification", "Virginia resident and initial director"),
  when(people("directorsBarAgent", "Initial directors and addresses, if appointed on formation", "Article VI", false), "agentQualification", "Virginia resident and Virginia State Bar member"),
  when(people("directorsEntityAgent", "Initial directors and addresses, if appointed on formation", "Article VI", false), "agentQualification", "Business entity authorized in Virginia"),
];
const vaSigners = [
  people("incorporators", "Printed names of all signing incorporators", "Incorporator signatures", true, { personAddress: false }),
  text("entityIncorporators", "If signing for an entity incorporator, identify the entity, individual and role", "Incorporator signatures", false),
  email("contactEmail", "Entity contact email, if desired", "Incorporator signatures", false),
  text("contactPhone", "Entity contact telephone, if desired", "Incorporator signatures", false),
];
const vaManual = "Verify registered office physical-address rules, including the limited rural or small-locality PO box alternatives, and obtain actual signatures.";

south.push(
  config("TN", "LLC", "Articles of Organization (SS-4270 rev. 01/25)", tnLlc, [
    business("Item 1", "Legal name including Limited Liability Company, LLC or L.L.C.", "(?:limited liability company|l[.]?l[.]?c[.]?)$"),
    tnConsent,
    choice("designation", "Additional LLC designation", "Item 3", ["None", "Professional LLC", "Series LLC"]),
    when(text("licensedServices", "Licensed professional services", "Item 3"), "designation", "Professional LLC"),
    tnMonth,
    ...tnDuration("Item 5"),
    ...tnOffice("Item 6", "Item 7", "Item 8"),
    ...tnNaics("Item 9"),
    choice("management", "LLC management", "Item 10", ["Member managed", "Manager managed", "Director managed"]),
    number("memberCount", "Number of members at filing", "Item 11"),
    boolean("obligatedMemberEntity", "Elect obligated member entity status?", "Item 12"),
    when(date("omeDate", "Obligated member entity effective date", "Item 12", true), "obligatedMemberEntity", true),
    when(people("obligatedMembers", "All members obligated under the required signed addendum", "Item 12", true, { personAddress: false }), "obligatedMemberEntity", true),
    boolean("prohibitedTnBusiness", "Will the entity be prohibited from doing business in Tennessee?", "Item 13"),
    text("provisions", "Other provisions, if applicable", "Item 14", false),
    ...tnEffective("Item 15"),
    ...tnAgent("Item 16", "Item 17"),
    text("signer", "Printed name of authorized organizer", "Signature block"),
  ], [...tnManual, "Obtain and review the required addendum when OME status is elected. Review professional and series certifications separately."], "verified"),
  config("TN", "Corporation", "For-Profit Charter (SS-4417 rev. 01/25)", tnCorp, [
    business("Item 1"),
    tnConsent,
    choice("designation", "Additional corporate designation", "Item 3", ["None", "Professional corporation", "For-profit benefit corporation"]),
    when(text("licensedServices", "Licensed professional services", "Item 3"), "designation", "Professional corporation"),
    when(text("publicBenefits", "Organizational purposes and public benefits pursued", "Item 3"), "designation", "For-profit benefit corporation"),
    tnMonth,
    ...tnOffice("Item 5", "Item 6", "Item 7"),
    ...tnDuration("Item 8"),
    ...tnEffective("Item 9"),
    number("authorizedShares", "Number of authorized shares", "Item 10"),
    ...tnNaics("Item 11"),
    people("incorporators", "Each incorporator’s name and complete address", "Item 12"),
    text("provisions", "Other charter provisions", "Item 13", false),
    ...tnAgent("Item 15", "Item 16"),
    text("signer", "Printed name of authorized incorporator", "Signature block"),
  ], tnManual, "verified"),
  config("TN", "Nonprofit", "Nonprofit Charter (SS-4418 rev. 01/25)", tnNonprofit, [
    business("Item 1"),
    tnConsent,
    text("designation", "Additional nonprofit designation, if applicable", "Item 3", false),
    tnMonth,
    ...tnDuration("Item 5"),
    ...tnOffice("Item 6", "Item 7", "Item 8"),
    ...tnNaics("Item 9"),
    people("incorporators", "Names and complete addresses of all incorporators", "Item 10"),
    choice("nonprofitBenefit", "Benefit classification", "Item 11", ["Public benefit", "Mutual benefit"]),
    boolean("religious", "Is the nonprofit a religious corporation?", "Item 11"),
    boolean("hasMembers", "Will the nonprofit have members?", "Item 11"),
    text("dissolution", "Distribution of assets upon dissolution", "Item 12"),
    text("provisions", "Other charter provisions", "Item 14", false),
    ...tnEffective("Item 15"),
    ...tnAgent("Item 16", "Item 17"),
    text("signer", "Printed name of authorized incorporator", "Signature block"),
  ], tnManual, "verified"),

  config("VA", "LLC", "Articles of Organization (LLC1011 rev. 01/26)", vaLlc, [
    business("Section I", "Legal name including permitted Virginia LLC or LC designation", "(?:limited liability company|limited company|l[.]?l[.]?c[.]?|l[.]?c[.]?)$"),
    text("contactPhone", "LLC contact telephone, if desired", "Section I", false),
    email("contactEmail", "LLC contact email, if desired", "Section I", false),
    address("principalAddress", "Principal executive office physical address", "Section II", true, { streetOnly: true }),
    text("agentName", "Registered agent legal name", "Section III"),
    choice("agentQualification", "Registered agent qualification", "Section IV", [
      "Virginia resident and Virginia State Bar member",
      "Virginia resident and LLC member or manager",
      "Virginia resident and officer or director of a corporate member or manager",
      "Virginia resident and general partner of a partnership member or manager",
      "Virginia resident and trustee of a trust member or manager",
      "Virginia resident and member or manager of an LLC member or manager",
      "Authorized domestic or foreign entity",
    ]),
    ...vaOffice("Section V"),
    people("organizers", "Printed names of all signing organizers", "Section VI", true, { personAddress: false }),
    text("entityOrganizers", "If signing for an entity organizer, identify the entity, individual and title", "Section VI", false),
  ], [vaManual, "Check name availability in Virginia SCC CIS. Use the standard LLC1011 paper route for ordinary LLC formation."], "verified"),
  config("VA", "Corporation", "Articles of Incorporation (SCC619)", vaCorp, [
    business("Article I", "Legal name including a permitted Virginia stock corporation designator", "(?:corporation|incorporated|company|limited|corp[.]?|inc[.]?|co[.]?|ltd[.]?)$"),
    number("authorizedShares", "Total authorized shares", "Article II"),
    boolean("multipleClasses", "Will there be more than one share class or series?", "Article II"),
    when(text("shareTerms", "Each class or series designation, count, preferences, rights and limitations", "Article II"), "multipleClasses", true),
    ...vaCorpAgent("Article III", "Article IV"),
    address("principalAddress", "Principal executive office physical address", "Article V", true, { streetOnly: true }),
    ...vaCorpDirectors,
    ...vaSigners,
  ], [vaManual, "Reconcile authorized share counts with all share classes and series. Use separately prepared articles when additional provisions are required."], "verified"),
  config("VA", "Nonprofit", "Articles of Incorporation (SCC819)", vaNonprofit, [
    business("Article I"),
    choice("membership", "Membership provisions", "Article II", ["No members", "Classes governed by bylaws", "Classes defined in articles"]),
    when(text("memberClasses", "Each member class designation, qualifications and rights, including voting rights", "Article II"), "membership", "Classes defined in articles"),
    choice("directorSelection", "How are directors selected?", "Article III", ["Elected by members", "Elected by board", "Other appointment method"]),
    when(text("directorAppointment", "Method for electing or appointing directors", "Article III"), "directorSelection", "Other appointment method"),
    text("exOfficioDirectors", "Ex officio director designations, if applicable", "Article III", false),
    text("directorTerms", "Different or staggered director terms, if applicable", "Article III", false),
    ...vaCorpAgent("Article IV", "Article V"),
    ...vaCorpDirectors,
    ...vaSigners,
    boolean("federalExemption", "Will the corporation seek federal tax-exempt status?", "Instructions, Note"),
    when(text("federalPurpose", "Specific exempt purpose and anticipated distribution of assets", "Instructions, Note"), "federalExemption", true),
  ], [vaManual, "Check that director selection is compatible with the membership provisions. For exemption, review the SCC819NP template before preparing separate articles."], "verified"),
);

const txLlc = "https://www.sos.texas.gov/business/form-205-instructions";
const txCorp = "https://www.sos.texas.gov/business/form-201-instructions";
const txNonprofit = "https://www.sos.texas.gov/business/form-202-instructions";
const txAgent = [
  choice("agentType", "Texas agent type", "Article 2", ["Texas resident individual", "Domestic or registered foreign entity"]),
  when(text("individualAgent", "Texas resident individual legal name", "Article 2, option B"), "agentType", "Texas resident individual"),
  when(text("entityAgent", "Domestic or registered foreign entity legal name", "Article 2, option A"), "agentType", "Domestic or registered foreign entity"),
  address("agentAddress", "Texas physical registered office street address", "Article 2", true, { addressState: "TX", streetOnly: true }),
];
const txCommon = [
  address("initialMailing", "Initial mailing address for Comptroller correspondence", "Initial Mailing Address"),
  text("duration", "Limited duration, if requested", "Duration", false),
  text("supplemental", "Supplemental provisions or additional articles", "Supplemental Provisions/Information", false),
  text("organizerName", "Organizer’s legal name", "Organizer"),
  address("organizerAddress", "Organizer’s address", "Organizer"),
  choice("effectiveOption", "When will the formation become effective?", "Effectiveness of Filing", ["On filing", "Delayed date", "Future event or fact"]),
  when(date("delayedDate", "Delayed effective date", "Effectiveness of Filing, option B", true), "effectiveOption", "Delayed date"),
  when(text("delayedTime", "Time on delayed effective date, if specified", "Effectiveness of Filing, option B", false), "effectiveOption", "Delayed date"),
  when(text("effectiveEvent", "Describe the event or fact and how it triggers effectiveness", "Effectiveness of Filing, option C"), "effectiveOption", "Future event or fact"),
];
const txManual = [
  "Confirm the agent has consented in writing or electronically, is eligible, and is not the new entity. Obtain the actual organizer signature.",
  "Check the 90-day rule from the signature date. For an event-based effective date, enter the 90th day after signing and file the statutory event statement within 90 days of filing.",
];

const laLlc = "https://www.sos.la.gov/media/az4hakzc/365-articles-of-organization-louisiana-limited-liability-company.pdf";
const laCorp = "https://www.sos.la.gov/media/uupaqm3h/399-articles-of-incorporation-louisiana-business.pdf";
const laNonprofit = "https://www.sos.la.gov/media/ydif2j2a/395-articles-of-incorporation-louisiana-nonprofit.pdf";
const laSchedule = "https://www.sos.la.gov/business-services/forms-fee-schedule";
const laRecordation = [
  "Obtain notarized execution and the registered agent’s signed consent or acknowledgement required by the form.",
  "Record the qualifying copies of the articles and certificate with the recorder of mortgages in the registered-office parish within 30 days.",
];
const laPurpose = (section: string) => [
  choice("purposeType", "Purpose provision", section, ["Any lawful activity", "Limited activity"]),
  when(text("limitedPurpose", "Describe the limited activity", section), "purposeType", "Limited activity"),
];
const laPacketContact = [
  text("filingContactName", "Name of person to contact regarding filing", "Transmittal information"),
  address("filingContactAddress", "Filing contact address", "Transmittal information"),
  text("filingContactPhone", "Filing contact phone", "Transmittal information"),
  email("filingContactEmail", "Filing contact email", "Transmittal information", false),
  text("filingContactFax", "Filing contact fax, if applicable", "Transmittal information", false),
];

south.push(
  config("TX", "LLC", "Certificate of Formation (Form 205)", txLlc, [
    business("Article 1", "Legal name with Texas LLC designator"),
    ...txAgent,
    choice("governingAuthority", "Initial governing authority", "Article 3", ["Managers", "Members"]),
    when(people("managers", "Legal names and addresses of all initial managers", "Article 3, option A"), "governingAuthority", "Managers"),
    when(people("members", "Legal names and addresses of all initial members", "Article 3, option B"), "governingAuthority", "Members"),
    ...txCommon,
  ], [...txManual, "Use the statutory lawful purpose for Form 205. Route professional services to distinct Form 206."], "verified"),
  config("TX", "Corporation", "Certificate of Formation (Form 201)", txCorp, [
    business("Article 1", "Legal name with Texas for-profit corporation designator"),
    ...txAgent,
    people("directors", "Initial natural-person directors' names and addresses", "Article 3"),
    number("authorizedShares", "Total authorized shares", "Article 4"),
    choice("shareType", "Stock par value election", "Article 4", ["Stated par value", "No stated par value"]),
    when(text("parValue", "Positive stated par value per share, in dollars", "Article 4, option A", true, { pattern: "^(?=.*[1-9])[0-9]+(?:[.][0-9]+)?$" }), "shareType", "Stated par value"),
    ...txCommon,
  ], [...txManual, "Use Form 201 for a standard for-profit corporation. A close corporation or shareholder-managed corporation requires a separate filing path."], "verified"),
  config("TX", "Nonprofit", "Certificate of Formation (Form 202)", txNonprofit, [
    business("Article 1"),
    ...txAgent,
    choice("governingAuthority", "Who manages the nonprofit?", "Article 3", ["Board of directors", "Members only"]),
    when(people("directors", "At least three natural-person directors and addresses", "Article 3", true, { min: 3 }), "governingAuthority", "Board of directors"),
    when(boolean("hasMembers", "Will the board-managed nonprofit have members?", "Article 4"), "governingAuthority", "Board of directors"),
    text("purpose", "Lawful nonprofit purpose", "Article 5"),
    boolean("alternateDistribution", "Depart from the statutory default distribution on dissolution?", "Manner of Distribution"),
    when(text("dissolution", "Alternate distribution of remaining property", "Manner of Distribution"), "alternateDistribution", true),
    ...txCommon,
  ], [...txManual, "For member-managed nonprofits, use the required membership statement in Article 4. Review exemption-related language when applicable."], "verified"),

  config("LA", "LLC", "Articles of Organization and Initial Report (SS365 / SS973)", laLlc, [
    ...laPacketContact,
    business("Articles Item 1"),
    ...laPurpose("Articles Item 2"),
    text("duration", "Duration of the LLC, including perpetual if applicable", "Articles Item 3"),
    choice("management", "LLC management structure", "Articles Item 4", ["Member-managed", "Manager-managed"]),
    text("additionalProvisions", "Other LLC provisions, if applicable", "Articles Item 5", false),
    people("organizers", "Names of all persons signing articles and initial report", "Articles and Initial Report signature blocks", true, { personAddress: false }),
    address("registeredOffice", "Louisiana registered office municipal street address", "Initial Report Item 2", true, { addressState: "LA", streetOnly: true }),
    people("registeredAgents", "Every registered agent’s name and Louisiana municipal street address", "Initial Report Item 3",true,{min:1}),
    {...boolean("agentConsent","Confirm each agent has accepted appointment and will execute any required affidavit","Agent affidavit"),type:"authorization"},
    text("registeredOfficeParish","Parish of Louisiana registered office","Initial Report Item 2"),
    boolean("initialPersonsKnown", "Are the first managing members or managers known?", "Initial Report Item 4 and instructions"),
    when(people("governingPersons", "First managers or members and municipal street addresses", "Initial Report Item 4"), "initialPersonsKnown", true),
    date("effectiveDate", "Advance-delivery effective date if requested", "Articles filing instructions Item 2"),
    text("effectiveTime", "Time on advance-delivery effective date, if desired", "Articles filing instructions Item 2", false),
  ], ["Official SS365/SS973 packet reviewed December 13, 2026. Staff prepares the articles and initial report, checks physical municipal addresses, obtains the original signatures and notarized agent affidavits where required, and prepares written delayed-effect request within 30 days. Use geauxBIZ where the state mandates electronic filing; authenticated prompts are not reviewed. Staff reconciles applicable supplemental report and fee when first managing persons are omitted. Current published fee schedule controls over older form images; do not add optional expedition without approval."], "verified", [laSchedule,"https://www.sos.la.gov/business-services/start-a-business"]),
  config("LA", "Corporation", "Articles of Incorporation (399)", laCorp, [
    ...laPacketContact,
    business("Item 1"),
    ...laPurpose("Item 2"),
    text("duration", "Duration, including perpetual if applicable", "Item 3"),
    number("authorizedShares", "Number of authorized shares", "Item 4"),
    people("incorporators", "Each incorporator’s name and address", "Item 5"),
    address("agentAddress", "Louisiana registered office street address", "Item 6", true, { addressState: "LA", streetOnly: true }),
    text("registeredParish", "Parish of the Louisiana registered office", "Transmittal information, online filing parishes"),
    address("principalAddress", "Initial principal office street address", "Item 7", true, { streetOnly: true }),
    text("agentName", "Initial registered agent name", "Item 8"),
    address("agentStreet", "Street address of initial registered agent", "Item 8", true, { addressState: "LA", streetOnly: true }),
    people("directors", "Initial directors and street addresses", "Item 9"),
    text("liabilityTerms", "Different officer or director liability provision, if any", "Item 10", false),
    text("otherProvisions", "Other articles provisions", "Item 11", false),
    date("effectiveDate", "Requested delayed effective date, if any", "Filing instructions: advance delivery"),
    text("effectiveTime", "Requested effective time, if any", "Filing instructions: advance delivery", false),
  ], [laRecordation[0], "Confirm the required online filing route for the registered-office parish. Obtain any written advance-delivery request within the statutory 90-day limit. R.S. 12:205 nonprofit parish recordation does not apply to standard business corporations."], "verified", [laSchedule, "https://www.legis.la.gov/legis/LawPrint.aspx?d=920205", "https://www.legis.la.gov/legis/LawPrint.aspx?d=920215"]),
  config("LA", "Nonprofit", "Articles of Incorporation (395A rev. 10/26)", laNonprofit, [
    ...laPacketContact,
    business("Item 1"),
    ...laPurpose("Item 2"),
    text("duration", "Duration, including perpetual if applicable", "Item 3"),
    address("registeredOffice", "Louisiana municipal registered office street address", "Item 5", true, { addressState: "LA", streetOnly: true }),
    text("registeredParish", "Parish where the registered office is located", "Filing instructions, Parish recordation"),
    people("registeredAgents", "Each registered agent’s name and municipal street address", "Item 6"),
    people("incorporators", "Each incorporator’s name and address", "Item 7"),
    people("directors", "Initial directors’ names and municipal street addresses", "Item 8"),
    text("directorTerms", "Term of office for each named initial director", "Item 8"),
    text("otherProvisions", "Other provisions, including any tax-exemption clauses", "Item 10", false),
    date("effectiveDate", "Requested delayed effective date, if any", "Filing instructions: advance delivery"),
    text("effectiveTime", "Requested effective time, if any", "Filing instructions: advance delivery", false),
  ], [...laRecordation, "Retain the required nonprofit and non-stock statements in Articles 4 and 9. Confirm online filing requirements for the parish and any advance-delivery request within the applicable 30-day limit. Staff collects signed notarized documents, not card data."], "verified", [laSchedule, "https://legis.la.gov/Legis/LawPrint.aspx?d=76391"]),
);

const prLlc = "https://docs.pr.gov/files/Estado/Corporaciones/Formularios/34-CORPLLC02.pdf";
const prCorp = "https://docs.pr.gov/files/Estado/Corporaciones/Formularios/1-CORPREG01.pdf";
const prNonprofit = "https://docs.pr.gov/files/Estado/Corporaciones/Formularios/2-CORPREG02.pdf";
const prFormIndex = "https://www.estado.pr.gov/formularios-para-corporaciones";
const prDuration = (section: string) => [
  choice("duration", "Term of existence", section, ["Indefinite", "Perpetual", "Specific end date"]),
  when(date("durationEnd", "Specific end date", section, true), "duration", "Specific end date"),
  choice("effectiveOption", "When will formation take effect?", `${section}, Effectiveness`, ["Filing date", "Later date"]),
  when(date("effectiveDate", "Requested date within 90 days of filing", `${section}, Effectiveness`, true), "effectiveOption", "Later date"),
  email("entityEmail", "Entity’s email", "Execution and correspondence"),
];
const prCorpOffice = [
  address("designatedOffice", "Physical designated office in Puerto Rico, including municipality", "Second", true, { addressState: "PR", streetOnly: true }),
  address("designatedMailing", "Designated office mailing address in Puerto Rico", "Second", true, { addressState: "PR" }),
  text("agentName", "Resident agent legal name", "Second"),
  address("agentAddress", "Resident agent’s Puerto Rico street address", "Second", true, { addressState: "PR", streetOnly: true }),
  address("agentMailing", "Resident agent’s Puerto Rico mailing address", "Second", true, { addressState: "PR" }),
  text("purpose", "Nature or purposes of the corporation", "Third"),
];
const prCorporatePeople = (incorporatorsSection: string, directorsSection: string, directorMailingRequired: boolean) => [
  people("incorporators", "Incorporators’ names and physical addresses", incorporatorsSection),
  people("incorporatorMailing", "Incorporators’ names and mailing addresses", incorporatorsSection),
  boolean("powersEnd", "Will incorporators’ authority end upon filing?", directorsSection),
  when(people("directors", "Names and physical addresses of all initial directors", directorsSection), "powersEnd", true),
  ...(directorMailingRequired ? [when(people("directorsMailing", "Initial directors’ names and mailing addresses", directorsSection), "powersEnd", true)] : []),
];
const prManual = [
  "Match names across physical and mailing address lists and obtain all required signatures and attestations.",
  "Confirm delayed effectiveness stays within 90 days of filing and check the applicable filing route in the Department of State registry.",
];

const ncLlc = "https://www.ncleg.gov/EnactedLegislation/Statutes/PDF/BySection/Chapter_57D/GS_57D-2-21.pdf";
const ncCorp = "https://www.ncleg.gov/EnactedLegislation/Statutes/PDF/BySection/Chapter_55/GS_55-2-02.pdf";
const ncNonprofit = "https://www.ncleg.gov/EnactedLegislation/Statutes/PDF/BySection/Chapter_55A/GS_55A-2-02.pdf";
const ncLlcForm = "https://www.sosnc.gov/webfiles/documents/forms/Business_Registration/limited_liability_companies/articles_of_organization.pdf";
const ncCorpForm = "https://www.sosnc.gov/webfiles/documents/forms/Business_Registration/business_Corporations/articles_of_incorporation_for_business.pdf";
const ncNonprofitForm = "https://www.sosnc.gov/webfiles/documents/forms/Business_Registration/nonprofit_corporations/articles_of_incorporation_for_nonprofit.pdf";
const ncExtra = (form:string, officersItem:string, emailItem:string, dateItem:string):Field[] => source(form,[
  people("officials","Optional company officials: name, address and title",officersItem,false,{personTitle:true}),
  email("notificationEmail","Optional business email for state filing alerts",emailItem,false),
  date("effectiveDate","Requested delayed effective date, if applicable",dateItem),
  text("effectiveTime","Requested effective time, if applicable",dateItem,false),
]);
const ncAgent = (section: string) => [
  ...agent("NC", section),
  text("agentCounty", "North Carolina registered office county", section),
  address("agentMailing", "Registered office mailing address if different", section, false),
];
const ncPrincipal = (section: string, form: string, mandatory = false): Field[] => {
  const fields = [
    address("principalAddress", "Principal office street address", section, true, { streetOnly: true }),
    text("principalCounty", "Principal office county", section),
    address("principalMailing", "Principal office mailing address if different", section, false),
    {...text("principalPhone","Principal office telephone number","Principal office information"),sourceUrl:form},
  ];
  return mandatory ? fields : [
    boolean("hasPrincipalOffice", "Does the entity have a principal office?", section),
    ...fields.map(field => when(field, "hasPrincipalOffice", true)),
  ];
};

south.push(
  config("PR", "LLC", "Certificado de Organización de una Compañía de Responsabilidad Limitada", prLlc, [
    business("First", "Legal name including an allowed Puerto Rico LLC or CRL designator", "(?:compañía de responsabilidad limitada|limited liability company|c[.]?r[.]?l[.]?|l[.]?l[.]?c[.]?)$"),
    address("principalAddress", "Physical main office street address, including municipality", "Second", true, { streetOnly: true }),
    address("principalMailing", "Main office postal address", "Second"),
    text("agentName", "Resident agent in charge of the office", "Second"),
    text("purpose", "Nature or purposes of the company", "Third"),
    people("authorizedPersons", "All authorized persons’ names and physical addresses", "Fourth"),
    people("authorizedPersonsMailing", "All authorized persons’ names and mailing addresses", "Fourth"),
    boolean("powersEnd", "Will authorized persons’ powers end on filing?", "Fifth"),
    when(people("administrators", "Initial administrators’ names and physical addresses", "Fifth"), "powersEnd", true),
    ...prDuration("Sixth"),
  ], prManual, "verified", [prFormIndex]),
  config("PR", "Corporation", "Certificado de Incorporación, Corporación Autorizada a Emitir Acciones de Capital", prCorp, [
    business("First", "Legal name with Incorporado, Corporación, Incorporated, Corporation, Corp. or Inc.", "(?:incorporado|corporaci[oó]n|incorporated|corporation|corp[.]?|inc[.]?)$"),
    ...prCorpOffice,
    number("authorizedShares", "Total number of authorized shares", "Fourth"),
    text("shareClasses", "Each class of stock, number of shares and stated par value or no-par status", "Fourth"),
    text("shareTerms", "Stock powers, preferences, rights and restrictions, or board authority to fix them", "Fourth"),
    ...prCorporatePeople("Fifth", "Sixth", true),
    ...prDuration("Seventh"),
  ], [...prManual, "Reconcile total authorized shares with share-class counts and preserve the stated rights."], "verified", [prFormIndex]),
  config("PR", "Nonprofit", "Certificado de Incorporación, Corporación No Autorizada a Emitir Acciones de Capital", prNonprofit, [
    business("First", "Legal name with Incorporado, Corporación, Incorporated, Corporation, Corp. or Inc.", "(?:incorporado|corporaci[oó]n|incorporated|corporation|corp[.]?|inc[.]?)$"),
    ...prCorpOffice,
    choice("membershipTerms", "Where will the conditions of membership appear?", "Fifth", ["Bylaws", "Certificate"]),
    when(text("membershipConditions", "Membership conditions, if any", "Fifth", false), "membershipTerms", "Certificate"),
    ...prCorporatePeople("Sixth", "Seventh", false),
    ...prDuration("Eighth"),
    choice("feeWaiverClass", "Does a nonprofit formation-fee waiver category apply?", "Important, Art. 17(c)(15)", ["None", "Religious", "Fraternal", "Charitable", "Educational"]),
    choice("serviceCategory", "Principal nature of services or purposes", "Nonprofit Categories Attachment A", [
      "Social services", "Legal services and rights defense", "Education and research", "Health", "Arts and culture",
      "Recreation and sports", "Housing", "Environment", "Economic, social and community development", "Donations",
      "International activities", "Religious services", "Institutional services", "Other services",
    ]),
    choice("organizationCategory", "General organizational form", "Nonprofit Categories Attachment B", [
      "Professional organization", "Civic organization", "Foundation", "Philanthropic organization", "Social club",
      "Religious organization", "Community-based organization", "Institutional services",
    ]),
  ], [...prManual, "Retain the no-stock clause. Verify any religious, fraternal, charitable or educational formation-fee waiver under Article 17(c)(15)."], "verified", [prFormIndex]),

  config("NC", "LLC", "Articles of Organization (G.S. 57D-2-21)", ncLlc, [
    business("§ 57D-2-21(a)(1)"),
    people("executors", "Each person executing the articles, with address and capacity (member or organizer)", "§ 57D-2-21(a)(2)", true, { personTitle: true }),
    ...ncAgent("§ 57D-2-21(a)(3)"),
    ...ncPrincipal("§ 57D-2-21(a)(4)",ncLlcForm),
    boolean("professionalLlc", "Is this a professional LLC subject to G.S. 57D-2-02?", "§ 57D-2-21(a)(5)"),
    when(text("professionalServices", "Licensed professional services to be rendered", "§ 57D-2-21(a)(5)"), "professionalLlc", true),
    text("otherProvisions", "Other permitted articles provisions", "§ 57D-2-21(b)", false),
    ...ncExtra(ncLlcForm,"Item 8","Item 9","Item 10"),
  ], ["Form L-01: obtain execution by all listed organizers/members. Confirm each signer's capacity, registered agent eligibility and any delayed effective date within 90 days. For professional services, staff must review licensing requirements under G.S. 57D-2-02 before filing."], "verified", [ncLlcForm]),
  config("NC", "Corporation", "Articles of Incorporation (G.S. 55-2-02)", ncCorp, [
    business("§ 55-2-02(a)(1)"),
    number("authorizedShares", "Authorized shares", "§ 55-2-02(a)(2)"),
    ...source(ncCorpForm,[
      choice("shareStructure","Authorized share structure","Item 3",["Single class of common stock","Multiple classes or series"]),
      when(text("shareTerms","Class/series designations, preferences, limitations and rights for the attached schedule","Item 3(b)"),"shareStructure","Multiple classes or series"),
    ]),
    ...ncAgent("§ 55-2-02(a)(3)"),
    ...ncPrincipal("§ 55-2-02(a)(3a)",ncCorpForm),
    people("incorporators", "Every incorporator’s name and address", "§ 55-2-02(a)(4)"),
    people("directors", "Initial directors and addresses, where stated", "§ 55-2-02(b)(1)", false),
    text("articlesProvisions", "Purpose, share par value, term and other optional provisions", "§ 55-2-02(b)(2)", false),
    ...ncExtra(ncCorpForm,"Item 10","Item 11","Item 12"),
  ], ["Form B-01: obtain incorporator execution and confirm any share-class schedule against G.S. 55-6-01. Verify registered agent eligibility, any professional licensing requirements and any delayed effective date within 90 days."], "verified", [ncCorpForm]),
  config("NC", "Nonprofit", "Articles of Incorporation (G.S. 55A-2-02)", ncNonprofit, [
    business("§ 55A-2-02(a)(1)"),
    boolean("charitableReligious", "Is the corporation charitable or religious?", "§ 55A-2-02(a)(2)"),
    ...ncAgent("§ 55A-2-02(a)(3)"),
    people("incorporators", "Every incorporator’s name and address", "§ 55A-2-02(a)(4)"),
    boolean("hasMembers", "Will the corporation have members?", "§ 55A-2-02(a)(5)"),
    text("dissolution", "Lawful distribution of assets on dissolution", "§ 55A-2-02(a)(6)"),
    ...ncPrincipal("§ 55A-2-02(a)(7)",ncNonprofitForm,true),
    text("purpose", "Nonprofit purpose, if included in articles", "§ 55A-2-02(b)(1)", false),
    people("directors", "Initial directors and addresses, if named", "§ 55A-2-02(b)(2)", false),
    text("otherProvisions", "Optional governance and membership provisions", "§ 55A-2-02(b)(3)-(4)", false),
    ...ncExtra(ncNonprofitForm,"Item 10","Item 11","Item 12"),
  ], ["Form N-01: obtain incorporator execution, attach dissolution provisions and include the charitable or religious statement if applicable. Staff checks tax-exempt purpose/dissolution clauses, registered agent eligibility and any delayed effective date within 90 days."], "verified", [ncNonprofitForm]),
);

const mdForms = "https://dat.maryland.gov/Documents/Accessible%20Documents/Charter%20-%20Create%20or%20Start%20a%20Business/";
const mdLlc = mdForms + "Articles%20of%20Organization%20for%20a%20Limited%20Liability%20Company_0526-A.pdf";
const mdCorp = mdForms + "Articles%20of%20Incorporation%20for%20Stock%20Corporation_0326-A.pdf";
const mdNonprofit = mdForms + "Articles%20of%20Incorporation%20for%20Nonstock%20Corporation_0326-A.pdf";
const mdExemptNonprofit = mdForms + "Articles%20of%20Incorporation%20for%20Tax-exempt%20Nonstock%20Corporation_0326-A.pdf";
const mdStockStatute = "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gca&section=2-104";
const mdFeeStatute = "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gca&section=1-203";
const mdCorpFields = [
  people("incorporators", "Incorporators (18 or older), with mailing addresses", "First"),
  business("Second", "Legal name with a permitted Maryland corporate designator", "(?:corporation|incorporated|limited|corp[.]?|inc[.]?|ltd[.]?)$"),
  text("purpose", "Purpose for which the corporation is formed", "Third"),
  address("principalAddress", "Maryland principal office street address", "Fourth", true, { addressState: "MD", streetOnly: true }),
  ...agent("MD", "Fifth"),
  people("directors", "Names of initial adult directors (used for Article Seventh count)", "Seventh", true, { personAddress: false }),
  text("filerName", "Filing party name", "Filing party’s return address", false),
  address("filerReturnAddress", "Filing party’s return address", "Filing party’s return address"),
];
const mdManual = [
  "Obtain the incorporator signatures and Maryland resident agent’s written consent. Verify agent eligibility and Maryland street addresses.",
];
const wvLlc = "https://sos.wv.gov/sites/default/files/2026-10/lld-1.pdf";
const wvNonprofit = "https://sos.wv.gov/sites/default/files/2026-11/cd-1np.pdf";
const wvCorp = "https://sos.wv.gov/sites/default/files/2026-09/cd-1.pdf";
const wvFiling = "https://sos.wv.gov/register-new-wv-business";
const wvPrincipal = (section: string) => [
  address("principalAddress", "Principal office physical address", section, true, { streetOnly: true }),
  text("principalCounty", "County of principal office", section),
  address("principalMailing", "Principal office mailing address if different", section, false),
];
const wvLocalOffice = (section: string, optional: boolean) => [
  ...(optional ? [boolean("hasWvOffice", "Is there a physical principal place of business in West Virginia?", section)] : []),
  ...[
    address("wvAddress", "West Virginia physical business address", section, true, { addressState: "WV", streetOnly: true }),
    text("wvCounty", "County of West Virginia business address", section),
    address("wvMailing", "West Virginia business mailing address if different", section, false),
  ].map(field => optional ? when(field, "hasWvOffice", true) : field),
];
const wvOptionalAgent = (section: string) => [
  boolean("hasAgent", "Designate a person or company for notice of process?", section),
  when(text("agentName", "Name of agent for notice of process", section), "hasAgent", true),
  when(address("agentAddress", "Address of notice-of-process agent", section), "hasAgent", true),
];
const wvMultipleBusinesses = (section: string) => [
  choice("multipleBusinesses", "Do you own or operate more than one business in West Virginia?", section, ["Yes", "No", "Decline to answer"]),
  when(number("businessCount", "Number of West Virginia businesses", section, 2), "multipleBusinesses", "Yes"),
  when(number("businessCountyCount", "Counties containing those businesses", section), "multipleBusinesses", "Yes"),
];
const wvSigner = (section: string, includeCapacity: boolean) => [
  text("filingContact", "Contact person for questions about this filing", section),
  text("filingPhone", "Filing contact telephone", section),
  text("signerName", "Printed name of signer", section),
  ...(includeCapacity ? [text("signerTitle", "Signer’s title or capacity", section)] : []),
];

south.push(
  config("MD", "LLC", "Articles of Organization (Charter Legal rev. 05/2026)", mdLlc, [
    business("Item 1", "Legal name with a permitted Maryland LLC designator"),
    text("purpose", "Purpose or activity of the LLC", "Item 2", false),
    address("principalAddress", "Maryland principal office street address", "Item 3", true, { addressState: "MD", streetOnly: true }),
    text("agentName", "Maryland resident agent legal name", "Item 4"),
    address("agentAddress", "Maryland resident agent street address", "Item 5", true, { addressState: "MD", streetOnly: true }),
    people("authorizedSigners", "All persons authorized to sign the articles", "Item 6", true, { personAddress: false }),
    choice("agentType", "Resident agent type", "Item 7", ["Individual", "Business"]),
    when(text("agentSigner", "Legal name and title of person signing for the agent business", "Item 7"), "agentType", "Business"),
    address("filingReturnAddress", "Filing party’s return address", "Filing party’s return address"),
  ], ["Obtain the authorized person signatures and signed resident agent consent. Verify Maryland address and resident agent eligibility before filing."], "verified"),
  config("MD", "Corporation", "Articles of Incorporation for a Stock Corporation", mdCorp, [
    ...mdCorpFields,
    number("authorizedShares", "Total authorized shares of all classes", "Sixth"),
    boolean("hasParValue", "Are there shares with par value?", "Sixth"),
    when(text("parValue", "Par value per share, or per-class values if multiple classes", "Sixth"), "hasParValue", true),
    boolean("hasShareClasses", "Are authorized shares divided into different classes?", "Sixth"),
    ...source(mdStockStatute, [
      when(text("shareClasses", "Each class, share count, par value or no-par status, rights, terms and preferences", "§ 2-104(a)(6)–(7)"), "hasShareClasses", true),
    ]),
  ], [...mdManual, "Use zero for no-par shares on the sample stock form. Prepare custom articles when additional class terms are required and reconcile the capitalization fee."], "verified"),
  config("MD", "Nonprofit", "Articles of Incorporation for a Nonstock Corporation", mdNonprofit, [
    ...mdCorpFields,
    ...source(mdFeeStatute, [
      boolean("programFundFee", "Will the organization operate under § 501(c)(3), (4), or (6)?", "§ 1-203, Nonstock corporation program fee"),
    ]),
    ...source(mdExemptNonprofit, [
      boolean("use501c3Template", "Will the corporation use the Maryland 501(c)(3) nonstock articles template?", "Third and Eighth"),
      when(text("exemptPurpose", "Specific exempt purpose for the additional 501(c)(3) clauses", "Third"), "use501c3Template", true),
    ]),
  ], [...mdManual, "Keep the no-capital-stock statement. For 501(c)(3), preserve the exempt purpose, private inurement and dissolution clauses from the separate official template."], "verified"),

  config("WV", "LLC", "Articles of Organization (LLD-1 rev. 09/2026)", wvLlc, [
    business("Section 1"),
    choice("llcType", "LLC type", "Section 2", ["Standard LLC", "Professional LLC"]),
    when(text("profession", "Licensed profession to be provided", "Section 2"), "llcType", "Professional LLC"),
    when({...boolean("professionalBoardApproval", "Confirm required licensing board VOE will be provided", "Section 2"),type:"authorization"}, "llcType","Professional LLC"),
    ...wvPrincipal("Section 3"),
    address("wvAddress", "Initial designated physical office address", "Section 4", true, {streetOnly:true}),
    text("wvCounty", "County of initial designated office", "Section 4"),
    address("wvMailing", "Designated office mailing address if different", "Section 4", false),
    ...wvOptionalAgent("Section 5"),
    email("businessEmail", "Business correspondence email", "Section 6"),
    text("businessWebsite", "Business website, if available", "Section 7", false),
    ...wvMultipleBusinesses("Section 8"),
    people("organizers", "Names and street addresses of organizers", "Section 9"),
    choice("term", "LLC term", "Section 10", ["At will", "Term company"]),
    when(number("termYears", "Term in years", "Section 10"), "term", "Term company"),
    choice("management", "LLC management", "Section 11", ["Member-managed", "Manager-managed"]),
    when(people("members", "All member names and street addresses", "Section 11"), "management", "Member-managed"),
    when(people("managers", "All manager names and street addresses", "Section 11"), "management", "Manager-managed"),
    boolean("memberLiability", "Will specified members have personal liability for company obligations?", "Section 12"),
    when(text("memberLiabilityTerms", "Members accepting liability in writing and obligations covered", "Section 12"), "memberLiability", true),
    when({...boolean("memberLiabilityConsent","Confirm affected members have consented in writing","Section 12"),type:"authorization"},"memberLiability",true),
    text("purpose", "Describe the type of business activity", "Section 13(a)"),
    boolean("litigationFinancier", "Will the entity engage in consumer litigation financing?", "Section 13(b)"),
    boolean("scrapMetalDealer", "Will the business be a scrap metal dealer?", "Section 14"),
    text("otherProvisions", "Other operating agreement or articles provisions", "Section 15", false),
    boolean("delayedEffect","Request a delayed effective date?","Section 17"),
    when(date("effectiveDate", "Delayed effective date", "Section 17",true),"delayedEffect",true),
    when(text("effectiveTime", "Delayed effective time if requested", "Section 17", false),"delayedEffect",true),
    boolean("veteranOwned", "Claim veteran-owned registration relief?", "Section 18"),
    ...wvSigner("Section 19", true),
  ], [
    "Reviewed September 2026 LLD-1. Staff-reviewed paper preparation only. Collect actual signatures and check the 90-day delayed-date limit; verify the required name ending and compute attachment page count. Public filing must not include SSN, banking or tax identifier data.",
    "Route professional LLCs, consumer litigation financiers and scrap metal dealers for VOE, LF-1 or SMD-1 as applicable. Handle veteran evidence through the filing team.",
  ], "verified", [wvFiling]),
  config("WV", "Corporation", "Domestic Articles of Incorporation (CD-1 rev. 09/2026)", wvCorp, [
    business("Section 1"),
    ...wvPrincipal("Section 2"),
    ...wvLocalOffice("Section 3", true),
    ...wvOptionalAgent("Section 4"),
    email("businessEmail","Business correspondence email","Section 5"),
    text("businessWebsite","Business website if any","Section 6",false),
    ...wvMultipleBusinesses("Section 7"),
    number("authorizedShares","Number of authorized shares (0 if none)","Section 9",0),
    text("parValue","Par value per share (USD, 0 if no stock)","Section 9",true,{pattern:"^[0-9]+(?:[.][0-9]+)?$"}),
    text("capitalStockValue","Total authorized capital value (USD)","Section 9",true,{pattern:"^[0-9]+(?:[.][0-9]+)?$"}),
    text("purpose","Purpose for organizing the corporation","Section 10(a)"),
    boolean("professionalCorporation","Will the corporation provide regulated professional services?","Section 10(a)"),
    when({...boolean("professionalBoardApproval","Confirm required licensing board VOE will be provided","Section 10(a)"),type:"authorization"},"professionalCorporation",true),
    boolean("litigationFinancier","Will the entity engage in consumer litigation financing?","Section 10(b)"),
    boolean("benefitCorporation","Elect benefit corporation status?","Section 10(c)"),
    boolean("scrapMetalDealer","Will the business be a scrap metal dealer?","Section 10(d)"),
    people("incorporators","Name and address of each incorporator","Section 12"),
    boolean("veteranOwned","Claim veteran-owned registration relief?","Section 13"),
    text("landAcres","Acres held or expected to be held in West Virginia (0 if none)","Section 14"),
    ...wvSigner("Section 15",false),
    people("directors","Initial directors where named, including addresses","§ 31D-2-202(b)(1)",false,{sourceUrl:"https://code.wvlegislature.gov/31D-2-202/"}),
    text("otherProvisions","Optional governance provisions","§ 31D-2-202(b)",false,{sourceUrl:"https://code.wvlegislature.gov/31D-2-202/"}),
  ], ["Reviewed September 2026 CD-1. Staff-reviewed paper preparation only; preserve perpetual duration, verify designator, obtain actual incorporator signature/date, reconcile total share capital and quote, review benefit purpose statement, and arrange any required VOE, LF-1 or SMD-1 attachments. Handle veteran evidence securely and do not publish sensitive identifiers."], "verified", [wvFiling,"https://code.wvlegislature.gov/31D-2-202/"]),
  config("WV", "Nonprofit", "Domestic Nonprofit Articles of Incorporation (CD-1 / CD-1NP rev. 09/2026)", wvNonprofit, [
    business("Section 1", "Legal name with permitted West Virginia nonprofit corporation designator"),
    ...wvPrincipal("Section 2"),
    ...wvLocalOffice("Section 3", true),
    ...wvOptionalAgent("Section 4"),
    email("businessEmail", "Business correspondence email", "Section 5"),
    text("businessWebsite", "Business website, if available", "Section 6", false),
    ...wvMultipleBusinesses("Section 7"),
    boolean("intends501c3", "Does the nonprofit intend to apply for federal 501(c)(3) status?", "Section 8"),
    text("purpose", "Describe the nonprofit business or activity", "Section 9(a)"),
    boolean("scrapMetalDealer", "Will the business be a scrap metal dealer?", "Section 9(b)"),
    boolean("hasMembers", "Will the nonprofit have members?", "Section 10"),
    when(text("memberClasses", "Member class designations and rights, or specify applicable bylaws", "Section 10"), "hasMembers", true),
    when({...boolean("irsAttachment","Confirm staff should prepare and review the IRS attachment","CD-1NP page 4"),type:"authorization"},"intends501c3",true),
    people("incorporators", "At least one incorporator’s name and address", "Section 11"),
    boolean("veteranOwned", "Claim veteran-owned registration relief?", "Section 12"),
    text("landAcres", "Acres held or expected to be held in West Virginia", "Section 13"),
    ...wvSigner("Section 14", false),
  ], [
    "Reviewed September 2026 CD-1NP and CD-1. Use CD-1 for ordinary nonstock nonprofits and CD-1NP for intended 501(c)(3) applicants; preserve the appropriate nonprofit/nonstock statement and reconcile the different section numbering. Staff review official IRS attachment purpose, inurement, lobbying, campaign and dissolution provisions; incorporation does not grant exemption.",
    "Collect actual signatures and direct veteran evidence through the filing team. For scrap metal dealers include SMD-1. Do not publish tax or identity numbers.",
  ], "verified", [wvFiling,wvCorp]),
);

const delawareLlc = "https://delcode.delaware.gov/title6/c018/sc02/index.html";
const delawareCorp = "https://delcode.delaware.gov/title8/c001/sc01/index.html";
const delawareOffice = "https://delcode.delaware.gov/title8/c001/sc03/index.html";
const delawareNonprofitTemplate = "https://corpfiles.delaware.gov/Corp_Forms/Incorporation%20-%20Exempt.pdf";
const delawareStockTemplate = "https://corpfiles.delaware.gov/Corp_Forms/Incorporation%20-%20Stock.pdf";
const delawareExemptionLaw = "https://delcode.delaware.gov/title8/c005/index.html";
const delawareIRS = "https://www.irs.gov/charities-non-profits/charitable-organizations/charity-required-provisions-for-organizing-documents";
const delawareSubmissionSources = ["https://corp.delaware.gov/regguide/", "https://corp.delaware.gov/document-upload-service-information/"];
const delawareCorpCommon = (template: string, nonprofit: boolean): Field[] => [
  ...source(template, [
    business("Article 1", "Proposed legal corporate name"),
    ...agent("DE", "Article 2"),
    choice("agentCounty", "Registered office county", "Article 2", ["Kent", "New Castle", "Sussex"]),
    people("incorporators", "All incorporator names and mailing addresses", nonprofit ? "Article 6 and execution block" : "Article 5 and execution block"),
  ]),
  text("purpose", "Lawful activities or organizational purpose", "8 Del. C. § 102(a)(3)", nonprofit, { help: nonprofit ? "Describe the nonprofit's actual activities; staff prepares appropriate purpose clauses." : "Optional; staff can use the standard general lawful-purpose clause." }),
  boolean("incorporatorPowersEnd", "Will incorporators’ powers end upon filing?", "8 Del. C. § 102(a)(6)"),
  when(people("directors", nonprofit ? "Initial governing-body members’ names and mailing addresses" : "Names and mailing addresses of the initial directors", "8 Del. C. § 102(a)(6)"), "incorporatorPowersEnd", true),
  date("effectiveDate", "Delayed effective date, if requested", "8 Del. C. § 103(d)"),
  text("effectiveTime", "Delayed effective time, if requested (Eastern time, HH:MM)", "8 Del. C. § 103(d)", false, { pattern: "^(?:[01][0-9]|2[0-3]):[0-5][0-9]$" }),
  text("additionalProvisions", "Other lawful charter provisions, if requested", "8 Del. C. § 102(b)", false),
];

south.push(
  { ...config("DE", "LLC", "Certificate of Formation (rev. 8/2026)", delawareLlc, [
    { ...business("Article 1; 6 Del. C. § 18-102", "Legal LLC name including Limited Liability Company, L.L.C. or LLC", "(?:limited liability company|l[.]l[.]c[.]|llc)"), sourceUrl: "https://corpfiles.delaware.gov/LLC_Forms/LLC%20Formation.pdf" },
    ...source("https://corpfiles.delaware.gov/LLC_Forms/LLC%20Formation.pdf", agent("DE", "Article 2")),
    { ...people("authorizedPersons", "Printed names of authorized certificate signers", "Execution block; 6 Del. C. § 18-204", true, { personAddress: false, min: 1 }), sourceUrl: "https://corpfiles.delaware.gov/LLC_Forms/LLC%20Formation.pdf" },
    text("additionalMatters", "Other matters elected by members, if any", "6 Del. C. § 18-201(a)(3)", false),
    date("effectiveDate", "Later effective date, if requested", "6 Del. C. § 18-206(b)"),
    text("effectiveTime", "Later effective time, if requested (Eastern time, HH:MM)", "6 Del. C. § 18-206(b)", false, { pattern: "^(?:[01][0-9]|2[0-3]):[0-5][0-9]$" }),
  ], [
    "Standard domestic LLC certificate and instructions (August 2026) reviewed December 13, 2026 against §§ 18-102, 18-201, 18-204 and 18-206. Staff checks name availability and restrictions and confirms the registered agent has agreed to serve before filing.",
    "Obtain the actual authorized person's signature and print or type their name beneath it. If a delayed effective date or time or additional lawful matters are requested, staff prepares a custom certificate and checks the 180-day limit against the filing date. Series, statutory public benefit, conversion and foreign registration require separate staff review.",
    "Delaware's electronic service uploads the prepared certificate rather than collecting separate entity formation answers. Staff enters the actual submitter name, complete mailing address and contact details for the generated cover memo, and arranges payment; do not require the customer to supply staff submitter information.",
    "The current template specifies a $110 formation fee and $400 recurring annual tax. The annual tax and optional certified copies or expedition are outside the one-time formation fee. No live filing is implied by verified questionnaire status."
  ], "verified", ["https://corpfiles.delaware.gov/LLC_Forms/LLC%20Formation.pdf", "https://corp.delaware.gov/regguide/", "https://corp.delaware.gov/document-upload-service-information/", "https://delcode.delaware.gov/title6/c018/sc001/index.html", "https://corp.delaware.gov/corpformsllc09/"]), reviewedAt: "2026-12-13" },
  { ...config("DE", "Corporation", "Certificate of Incorporation for a Stock Corporation (rev. 8/2026)", delawareCorp, [
    ...delawareCorpCommon(delawareStockTemplate, false),
    { ...number("authorizedShares", "Total authorized shares", "Article 4"), sourceUrl: delawareStockTemplate },
    choice("stockStructure", "Authorized stock structure", "8 Del. C. § 102(a)(4)", ["Single class, par value", "Single class, no par value", "Multiple classes"]),
    when(text("parValue", "Stated positive par value per share (USD)", "8 Del. C. § 102(a)(4)", true, { pattern: "^(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+)$", help: "Enter a decimal amount without a dollar sign; staff verifies it is greater than zero." }), "stockStructure", "Single class, par value"),
    when(text("classes", "Each class or series designation, count, par value or no-par status, and related preferences and powers", "8 Del. C. § 102(a)(4)"), "stockStructure", "Multiple classes"),
  ], [
    "Reviewed the August 2026 stock corporation certificate and § 102–103. Verify the name, registered-office county, and agent agreement. The proposed corporation cannot be its own incorporator; obtain every actual incorporator signature and printed name.",
    "The standard template uses a general lawful-purpose statement and one class of par-value stock. Prepare custom articles for no-par or multiple classes, additional provisions, or initial directors named in the certificate. Check stock counts and rights, and route public-benefit, close, and other specialized corporations to staff.",
    "Verify any delayed effective date/time under § 103(d) at filing. The online document-upload service generates a cover memo from actual staff submitter contact details; do not require these from the customer.",
    "The minimum one-page filing charge is $109, with stock-dependent charges and $9 for each extra page. Staff must obtain the official calculator result for the actual document before accepting a final price. The corporation fee record remains gated independently of this questionnaire.",
    "Annual franchise tax and annual report charges are separate recurring obligations."
  ], "verified", [delawareStockTemplate, delawareOffice, ...delawareSubmissionSources, "https://corp.delaware.gov/fee/", "https://corpfiles.delaware.gov/Fee_Schedule/AugustFee2026.pdf"]), reviewedAt: "2026-12-13" },
  { ...config("DE", "Nonprofit", "Certificate of Incorporation for an Exempt Corporation (rev. 8/2026)", delawareCorp, [
    ...delawareCorpCommon(delawareNonprofitTemplate, true),
    { ...choice("membershipTerms", "Where will membership criteria be stated?", "Article 5", ["Certificate", "Bylaws"]), sourceUrl: delawareNonprofitTemplate },
    when(text("membershipClasses", "Membership qualifications and any class rights or voting terms", "8 Del. C. § 102(a)(4)"), "membershipTerms", "Certificate"),
    { ...choice("exemptionBasis", "Basis for Delaware exempt corporation treatment", "8 Del. C. § 501(b)", ["Federal tax exemption under section 501(c)", "Qualifying civic organization", "Qualifying charitable or fraternal organization", "Organization listed in Title 9 section 8106(a)", "Qualifying religious, charitable or other organization under section 501(b)(5)", "Nonprofit with no private inurement", "Unsure — staff review"]), sourceUrl: delawareExemptionLaw },
    { ...boolean("seeking501c3", "Will the nonprofit seek federal section 501(c)(3) recognition?", "Federal organizing-document requirements"), sourceUrl: delawareIRS },
    { ...when(text("exemptPurpose", "Specific charitable or other section 501(c)(3) purposes", "Federal purpose clause"), "seeking501c3", true), sourceUrl: delawareIRS },
    { ...when(text("dissolution", "Proposed distribution of assets to qualifying exempt purposes or government on dissolution", "Federal dissolution clause"), "seeking501c3", true), sourceUrl: delawareIRS },
  ], [
    "Reviewed the August 2026 exempt-corporation template, § 102–103, § 501(b) and IRS organizing-document requirements. Use the exempt nonprofit template, not the ordinary nonstock form. Include the nonprofit designation and no-capital-stock statement; verify the exemption basis, registered agent agreement and every incorporator signature.",
    "If membership criteria are deferred to bylaws, state that in the certificate. Staff reviews membership classes, any named governing body members, additional provisions and delayed effective date/time.",
    "For section 501(c)(3) applicants, prepare custom articles with appropriate exempt-purpose, private-inurement and dissolution restrictions; the state's blank template is not sufficient. Refer other federal exemptions and uncertain eligibility to staff. Incorporation does not grant IRS recognition.",
    "The current filing fee is $109 for one page and $9 for every additional page. Before finalizing a quote for custom or multi-page articles, staff confirms page count and any difference from the base fee. The $25 annual report is recurring, not a formation fee.",
    "Staff enters submitter contact information for the online document-upload cover memo and obtains signed articles before filing."
  ], "verified", [delawareNonprofitTemplate, delawareOffice, delawareExemptionLaw, delawareIRS, ...delawareSubmissionSources, "https://corp.delaware.gov/corpformsexemptcorp09/", "https://corpfiles.delaware.gov/Fee_Schedule/AugustFee2026.pdf"]), reviewedAt: "2026-12-13" },
);
