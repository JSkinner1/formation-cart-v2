import type { FilingConfig, FilingField } from "../filing-schema";

type FieldOptions = Partial<Omit<FilingField, "id" | "label" | "type" | "sourceSection">>;

function field(sourceUrl: string) {
  return (
    id: string, label: string, type: FilingField["type"], sourceSection: string,
    options: FieldOptions = {},
  ): FilingField => ({ id, label, type, required: true, sourceUrl, sourceSection, ...options });
}

function config(
  jurisdiction: string, entity: FilingConfig["entity"], filingDocument: string,
  sourceUrl: string, fields: FilingField[], additionalRequirements: string[],
  status: FilingConfig["status"] = "verified",
): FilingConfig {
  return {
    jurisdiction, entity, filingDocument, status, reviewedAt: "2026-12-09",
    officialSources: [...new Set([sourceUrl, ...fields.map(item => item.sourceUrl)])],
    fields, additionalRequirements,
  };
}

const optional = { required: false };
const count = { integer: true, min: 1 };
const people = { personAddress: true };
const trueWhen = (name: string, equals: string | boolean): FieldOptions =>
  ({ requiredWhen: { field: name, equals } });
const street = (addressState: string): FieldOptions => ({ streetOnly: true, addressState });

const hawaiiLLC = "https://files.hawaii.gov/dcca/breg/registration/forms/llc-1.pdf";
const hawaiiProfit = "https://files.hawaii.gov/dcca/breg/registration/forms/dc-1-pdf.pdf";
const hawaiiNonprofit = "https://www.cca.hawaii.gov/wp-content/uploads/2026/01/DNP-1-Articles-of-Incorporation-Oct-2023.pdf";

function hawaiiOfficeAndAgent(source: string, office: number, agent: number) {
  const h = field(source);
  return [
    h("mailingAddress", "Initial principal office mailing address", "address", String(office)),
    h("principalAddress", "Principal office address, if different", "address", String(office), optional),
    h("agentType", "Registered agent type", "choice", `${agent}a`, { options: ["Entity", "Individual"] }),
    h("agentName", "Registered agent legal name", "text", `${agent}a`),
    h("agentJurisdiction", "Registered agent entity’s jurisdiction of formation", "text", `${agent}a`, trueWhen("agentType", "Entity")),
    h("agentAddress", "Registered agent's Hawaii business address", "address", `${agent}b`, street("HI")),
  ];
}

const hl = field(hawaiiLLC);
const hc = field(hawaiiProfit);
const hn = field(hawaiiNonprofit);
const hawaii = [
  config("HI", "LLC", "Articles of Organization for a Hawaii Limited Liability Company (LLC-1, November 2025)", hawaiiLLC, [
    hl("businessName", "Limited liability company legal name", "text", "1", {
      pattern: "(?:limited liability (?:company|co\\.?)|ltd\\.? liability (?:company|co\\.?)|l\\.?l\\.?c\\.?)$",
    }),
    ...hawaiiOfficeAndAgent(hawaiiLLC, 2, 3),
    hl("organizers", "Each organizer’s name and address", "people", "4", people),
    hl("duration", "Period of duration", "choice", "5", { options: ["At-will", "Specified term"] }),
    hl("expirationDate", "Date the specified term expires", "date", "5", trueWhen("duration", "Specified term")),
    hl("management", "Management structure", "choice", "6a–6b", { options: ["Manager-managed", "Member-managed"] }),
    hl("initialMemberCount", "Number of initial members", "number", "6a", { ...count, ...trueWhen("management", "Manager-managed") }),
    hl("managers", "All initial managers and addresses", "people", "6c", { ...people, ...trueWhen("management", "Manager-managed") }),
    hl("members", "All initial members and addresses", "people", "6d", { ...people, ...trueWhen("management", "Member-managed") }),
    hl("managerManagedMembers", "Initial member names and addresses, if included", "people", "6d", { ...people, ...optional, ...trueWhen("management", "Manager-managed") }),
    hl("memberLiability", "Member liability for company debts and obligations", "choice", "7", { options: ["No liability", "All debts and obligations", "Specified debts and obligations"] }),
    hl("specifiedLiability", "Specify covered debts and obligations", "text", "7", trueWhen("memberLiability", "Specified debts and obligations")),
    hl("memberLiabilityConsent", "Members have provided the required written consent", "authorization", "7", trueWhen("memberLiability", "Specified debts and obligations")),
    hl("organizerSigner", "Signing organizer’s name and capacity", "text", "Organizer certification and signature"),
    hl("filingAuthorization", "An organizer is authorized to execute these articles", "authorization", "Organizer certification and signature"),
  ], [
    "Confirm whether each organizer, manager and member is an individual or entity before completing the state document.",
    "Retain written consent when members assume specified liability. Obtain a signature from at least one organizer.",
  ]),
  config("HI", "Corporation", "Articles of Incorporation for a Hawaii Domestic Profit Corporation (DC-1, November 2025)", hawaiiProfit, [
    hc("businessName", "Corporation legal name", "text", "1", {
      pattern: "(?:corporation|incorporated|limited|corp\\.?|inc\\.?|ltd\\.?)$",
    }),
    hc("authorizedShares", "Number of authorized common shares of a single class", "number", "2", count),
    ...hawaiiOfficeAndAgent(hawaiiProfit, 3, 4),
    hc("incorporators", "Each individual incorporator’s name and address", "people", "5", people),
    hc("officers", "Officers and their titles and addresses, if included", "people", "6a", { ...optional, ...people, personTitle: true }),
    hc("directors", "Directors and their addresses, if included", "people", "6b", { ...optional, ...people }),
    hc("purpose", "Corporate purpose, if included", "text", "7", optional),
    hc("filingAuthorization", "An incorporator is authorized to execute these articles", "authorization", "Incorporator certification and signature"),
  ], [
    "Use custom articles for capital structures beyond the form’s single common-share class. Obtain at least one incorporator’s certification and signature.",
  ]),
  config("HI", "Nonprofit", "Articles of Incorporation for a Hawaii Nonprofit Corporation (DNP-1, November 2025)", hawaiiNonprofit, [
    hn("businessName", "Nonprofit corporation legal name", "text", "1"),
    ...hawaiiOfficeAndAgent(hawaiiNonprofit, 2, 3),
    hn("incorporators", "Each individual incorporator’s name and address", "people", "4", people),
    hn("hasMembers", "Will the nonprofit have members?", "boolean", "5"),
    hn("purpose", "Nonprofit purpose, if included", "text", "7", optional),
    hn("officers", "Officers and their titles and addresses, if included", "people", "8a", { ...optional, ...people, personTitle: true }),
    hn("directors", "Directors and their addresses, if included", "people", "8b", { ...optional, ...people }),
    hn("filingAuthorization", "An incorporator is authorized to execute these articles", "authorization", "Incorporator certification and signature"),
  ], [
    "Include the form’s restriction on issuing shares and distributing profits. Review any tax-exemption clauses separately and obtain at least one incorporator’s signature.",
  ]),
];

const idahoIndex = "https://sos.idaho.gov/business-forms/";
const idahoLLC = "https://archive.sos.idaho.gov/CORP/forms/LLC/LLC%20Cert%20Org.pdf";
const idahoProfit = "https://archive.sos.idaho.gov/CORP/forms/CORP/Art%20of%20Incorp%20General.pdf";
const idahoNonprofit = "https://archive.sos.idaho.gov/CORP/forms/CORP/Art%20of%20Incorp%20Nonprofit.pdf";
const il = field(idahoLLC);
const ic = field(idahoProfit);
const inon = field(idahoNonprofit);
const idaho = [
  config("ID", "LLC", "Certificate of Organization (April 2026)", idahoIndex, [
    il("businessName", "Limited liability company legal name", "text", "1", {
      pattern: "(?:limited liability company|limited company|l\\.?l\\.?c\\.?|l\\.?c\\.?)$",
    }),
    il("principalAddressMethod", "Which address will serve as the principal office?", "choice", "2", {
      options: ["Residential or business street address", "Consenting commercial registered agent address"],
    }),
    il("principalAddress", "Principal office street address", "address", "2", { streetOnly: true }),
    il("mailingAddress", "Principal office mailing address, if different", "address", "2", optional),
    il("agentName", "Registered agent’s legal name", "text", "3"),
    il("agentAddress", "Registered agent’s Idaho street address", "address", "3", street("ID")),
    il("governors", "At least one governor and address", "people", "4", people),
    il("correspondenceAddress", "Mailing address for annual report notices", "address", "5"),
    il("organizers", "Organizer names", "people", "Organizer signature"),
    il("contactPhone", "Filing contact phone", "text", "Instructions — filing contact"),
    il("contactEmail", "Filing contact email", "email", "Instructions — filing contact"),
    il("filingAuthorization", "An organizer is authorized to execute the certificate", "authorization", "Organizer signature"),
  ], ["Obtain the commercial registered agent’s consent before using its address as the principal office. Obtain the organizer signatures."]),
  config("ID", "Corporation", "General Business Articles of Incorporation (March 2023)", idahoIndex, [
    ic("isBenefitCorporation", "Will this be an Idaho benefit corporation?", "boolean", "Benefit corporation election"),
    ic("businessName", "Corporation legal name", "text", "Article 1"),
    ic("authorizedShares", "Number of authorized shares", "number", "Article 2", count),
    ic("agentName", "Registered agent’s legal name", "text", "Article 3"),
    ic("agentAddress", "Registered agent’s Idaho street address", "address", "Article 3", street("ID")),
    ic("incorporators", "Incorporator names and addresses", "people", "Article 4", people),
    ic("mailingAddress", "Corporation mailing address", "address", "Article 5"),
    ic("optionalArticles", "Optional articles, if included", "text", "Optional Articles", optional),
    ic("contactPhone", "Filing contact phone", "text", "Instructions — filing contact"),
    ic("contactEmail", "Filing contact email", "email", "Instructions — filing contact"),
    ic("filingAuthorization", "An incorporator is authorized to execute the articles", "authorization", "Incorporator signature"),
  ], ["Review Idaho Code title 30, chapter 20 if a benefit corporation is elected. Obtain at least one incorporator’s signature."]),
  config("ID", "Nonprofit", "Non-Profit Articles of Incorporation (January 2019)", idahoIndex, [
    inon("businessName", "Nonprofit corporation legal name", "text", "Article 1"),
    inon("purpose", "Purpose for which the nonprofit is organized", "text", "Article 2"),
    inon("agentName", "Registered agent’s legal name", "text", "Article 3"),
    inon("agentAddress", "Registered agent’s Idaho street address", "address", "Article 3", street("ID")),
    inon("directors", "At least three initial directors and addresses", "people", "Article 4", { ...people, min: 3 }),
    inon("incorporators", "Incorporator names and addresses", "people", "Article 5", people),
    inon("mailingAddress", "Nonprofit corporation mailing address", "address", "Article 6"),
    inon("hasVotingMembers", "Will the nonprofit have voting members?", "boolean", "Article 7"),
    inon("dissolution", "Dissolution asset distribution provisions", "text", "Article 8"),
    inon("contactPhone", "Filing contact phone", "text", "Instructions — filing contact"),
    inon("contactEmail", "Filing contact email", "email", "Instructions — filing contact"),
    inon("filingAuthorization", "An incorporator is authorized to execute the articles", "authorization", "Incorporator signature"),
  ], ["Review federal tax-exemption requirements separately. Obtain an incorporator signature."]),
];

const wyomingLLC = "https://sos.wyo.gov/Forms/Business/LLC/LLC-ArticlesOrganization.pdf";
const wyomingProfit = "https://sos.wyo.gov/Forms/Business/PROF/P-ArticlesIncorporation.pdf";
const wyomingNonprofit = "https://sos.wyo.gov/Forms/Business/NP/NP-ArticlesIncorporation.pdf";

function wyomingAddresses(source: string) {
  const w = field(source);
  return [
    w("agentName", "Registered agent legal name", "text", "3"),
    w("agentAddress", "Registered agent’s physical Wyoming address", "address", "3", street("WY")),
    w("agentPOBox", "Registered agent’s additional post office box, if used", "text", "3", optional),
    w("mailingAddress", "Entity mailing address", "address", "4"),
    w("principalAddress", "Entity principal office address", "address", "5"),
  ];
}

function wyomingConsent(source: string, item: string) {
  const w = field(source);
  return [
    w("electronicServiceConsent", "I consent on behalf of the entity to accept electronic service as specified in W.S. 17-28-104(e)", "authorization", item),
    w("contactName", "Filing contact person", "text", "Execution — contact information"),
    w("contactPhone", "Daytime filing contact phone", "text", "Execution — contact information"),
    w("contactEmail", "Filing contact email", "email", "Execution — contact information"),
    w("agentSigner", "Registered agent consent signer’s name", "text", "Consent to Appointment by Registered Agent"),
    w("agentSignerTitle", "Registered agent signer title, if applicable", "text", "Consent to Appointment by Registered Agent", optional),
    w("agentPhone", "Registered agent daytime phone", "text", "Consent to Appointment by Registered Agent"),
    w("agentEmail", "Registered agent email", "email", "Consent to Appointment by Registered Agent"),
    w("agentConsent", "The registered agent has agreed to serve at the address listed", "authorization", "Consent to Appointment by Registered Agent"),
  ];
}

const wl = field(wyomingLLC);
const wc = field(wyomingProfit);
const wn = field(wyomingNonprofit);
const wyoming = [
  config("WY", "LLC", "Limited Liability Company Articles of Organization", wyomingLLC, [
    wl("businessName", "Limited liability company legal name", "text", "1", {
      pattern: "(?:limited liability (?:company|co\\.?)|ltd\\.? liability (?:company|co\\.?)|limited company|l\\.?l\\.?c\\.?|l\\.?c\\.?)$",
    }),
    wl("electCloseLLC", "Elect to be a Wyoming close limited liability company?", "boolean", "2"),
    ...wyomingAddresses(wyomingLLC),
    wl("organizerName", "Organizer signing the articles", "text", "Execution"),
    ...wyomingConsent(wyomingLLC, "6"),
  ], ["Prepare the close LLC election using the state’s supplement if elected. Obtain the organizer and registered agent’s signed forms."]),
  config("WY", "Corporation", "Profit Corporation Articles of Incorporation", wyomingProfit, [
    wc("businessName", "Corporation legal name", "text", "1"),
    wc("electCloseCorporation", "Elect statutory close corporation status?", "boolean", "2"),
    ...wyomingAddresses(wyomingProfit),
    wc("shareClasses", "For each class, list its name and number of authorized shares", "text", "6"),
    wc("incorporators", "All incorporator names and addresses", "people", "7", people),
    ...wyomingConsent(wyomingProfit, "8"),
  ], ["Check the statutory close corporation supplement if elected. Every incorporator and the agent must sign the applicable forms."]),
  config("WY", "Nonprofit", "Nonprofit Corporation Articles of Incorporation", wyomingNonprofit, [
    wn("businessName", "Nonprofit corporation legal name", "text", "1"),
    wn("nonprofitType", "Nonprofit classification", "choice", "2", { options: ["Religious", "Public Benefit", "Mutual Benefit"] }),
    ...wyomingAddresses(wyomingNonprofit),
    wn("hasMembers", "Will the nonprofit have members who elect directors?", "boolean", "6"),
    wn("dissolution", "How will assets be distributed at dissolution?", "text", "7"),
    wn("purpose", "What type of business will the nonprofit conduct?", "text", "8"),
    wn("incorporators", "All incorporator names and addresses", "people", "9", people),
    ...wyomingConsent(wyomingNonprofit, "10"),
  ], ["Every incorporator and the agent must sign the applicable forms. Review federal tax-exemption language separately."]),
];

const coloradoLLC = "https://www.coloradosos.gov/pubs/business/helpFiles/LLCChecklist.pdf";
const coloradoProfit = "https://www.coloradosos.gov/pubs/business/helpFiles/ProfitCorpChecklist.pdf";
const coloradoNonprofit = "https://www.coloradosos.gov/pubs/business/helpFiles/NonprofitCorpChecklist.pdf";

function coloradoOffice(source: string) {
  const c = field(source);
  return [
    c("principalAddress", "Principal office street address", "address", "Principal office address", { streetOnly: true }),
    c("mailingAddress", "Mailing address, if different", "address", "Mailing address", optional),
    c("agentType", "Registered agent type", "choice", "Registered agent name", { options: ["Individual", "Entity"] }),
    c("agentName", "Colorado registered agent legal name", "text", "Registered agent name"),
    c("agentAddress", "Colorado registered agent street address", "address", "Registered agent address", street("CO")),
    c("agentMailAddress", "Colorado registered agent mailing address, if different", "address", "Registered agent mailing address", { ...optional, addressState: "CO" }),
    c("agentConsent", "The registered agent has agreed to serve", "authorization", "Registered agent consent"),
  ];
}

function coloradoFiling(source: string) {
  const c = field(source);
  return [
    c("additionalProvisions", "Additional provisions for the public filing, if any", "text", "Additional information", optional),
    c("effectiveDate", "Requested delayed effective date, if any", "date", "Delayed effective date", { ...optional, help: "Up to 90 days after filing." }),
    c("effectiveTime", "Requested delayed effective time, if any", "text", "Delayed effective date", optional),
    c("filers", "Names and addresses of individuals causing the document to be filed", "people", "Name and address of individuals causing filing", people),
    c("writtenConsent", "Written consent to use the listed names and addresses has been obtained", "authorization", "C.R.S. § 7-90-314(1) — written consent"),
  ];
}

const col = field(coloradoLLC);
const coc = field(coloradoProfit);
const con = field(coloradoNonprofit);
const colorado = [
  config("CO", "LLC", "Colorado online Articles of Organization checklist", coloradoLLC, [
    col("businessName", "Limited liability company legal name", "text", "Limited Liability Company Name"),
    ...coloradoOffice(coloradoLLC),
    col("management", "Who manages the company?", "choice", "Who manages the limited liability company?", { options: ["Managers", "Members"] }),
    col("hasMember", "The LLC has at least one member", "authorization", "There is at least one member"),
    col("organizers", "Name and address of each person forming the LLC", "people", "Name and address of persons forming the company", people),
    ...coloradoFiling(coloradoLLC),
  ], ["Confirm Colorado’s registered agent identity verification at filing and retain written consent to use every person’s name or address."]),
  config("CO", "Corporation", "Colorado online Articles of Incorporation checklist (profit)", coloradoProfit, [
    coc("businessName", "Corporation legal name", "text", "Corporation name"),
    ...coloradoOffice(coloradoProfit),
    coc("shareClasses", "For each share class, list the class and number of authorized shares", "text", "Classification of shares"),
    coc("incorporators", "Names and mailing addresses of all incorporators", "people", "Name and mailing address of the incorporators", people),
    ...coloradoFiling(coloradoProfit),
  ], ["Confirm Colorado’s registered agent identity verification and review share class rights and any attachments before filing."]),
  config("CO", "Nonprofit", "Colorado online Articles of Incorporation checklist (nonprofit)", coloradoNonprofit, [
    con("businessName", "Nonprofit corporation legal name", "text", "Nonprofit Corporation name"),
    ...coloradoOffice(coloradoNonprofit),
    con("incorporators", "Names and mailing addresses of all incorporators", "people", "Name and mailing address of the incorporators", people),
    con("hasVotingMembers", "Will the nonprofit have voting members?", "boolean", "Voting Members & Distribution of Assets"),
    con("dissolution", "How will the nonprofit’s assets be distributed if it dissolves?", "text", "Voting Members & Distribution of Assets"),
    ...coloradoFiling(coloradoNonprofit),
  ], ["Confirm Colorado’s registered agent identity verification and review any federal tax-exemption clauses or attachments before filing."]),
];

const arizonaLLC = "https://www.azcc.gov/docs/default-source/corps-files/forms/l010-articles-of-organizationc30bf6131a40424786c1fd169bacd88d.pdf?sfvrsn=930da41f_12";
const arizonaProfit = "https://www.azcc.gov/docs/default-source/corps-files/forms/c010-articles-of-incorporation-for-profit3ae99388b11040309af797ff41729563.pdf?sfvrsn=536df745_6";
const arizonaNonprofit = "https://www.azcc.gov/docs/default-source/corps-files/forms/c011-articles-of-incorporation-nonprofit5b59714c0ce54f1cb7cd70b269a4e20e.pdf?sfvrsn=3c8a5b5e_6";
const azManagers = field("https://www.azcc.gov/docs/default-source/corps-files/forms/l040-manager-structure-attachment3cc7a5fad60b4e0f91016dfa92e067a3.pdf?sfvrsn=ca8b7deb_10");
const azMembers = field("https://www.azcc.gov/docs/default-source/corps-files/forms/l041-member-structure-attachment959dcfb0f1c24d89b4a521ecd65502cc.pdf?sfvrsn=ceb9f754_4");

const azDisclosure = field("https://www.azcc.gov/docs/default-source/corps-files/forms/c003-certificate-of-disclosured21c8bf275b44c2583b694d9f40ee882.pdf");
const al = field(arizonaLLC);
const ac = field(arizonaProfit);
const an = field(arizonaNonprofit);

function arizonaCorporation(source: string, knownPlace: number, directors: number, agent: number, incorporator: number) {
  const a = field(source);
  return [
    a("knownPlaceUsesAgent", "Is the Arizona known place of business the statutory agent’s street address?", "boolean", `${knownPlace}.1`),
    a("knownPlaceAddress", "Arizona known place of business street address", "address", `${knownPlace}.2`, {
      ...street("AZ"), ...trueWhen("knownPlaceUsesAgent", false),
    }),
    a("directors", "All initial directors and addresses", "people", String(directors), people),
    a("agentName", "Statutory agent legal name", "text", `${agent}.1`),
    a("agentAddress", "Statutory agent’s Arizona street address", "address", `${agent}.1`, street("AZ")),
    a("agentMailAddress", "Statutory agent’s Arizona mailing address, if different", "address", `${agent}.2`, { ...optional, addressState: "AZ" }),
    a("agentConsent", "The statutory agent has agreed to serve", "authorization", `${agent}.3 — M002`),
    a("incorporators", "Each incorporator’s name and address", "people", String(incorporator), people),
    azDisclosure("disclosureAcknowledged", "I understand all incorporators must sign the separate Certificate of Disclosure (C003) and complete any required attachments through the designated filing process", "authorization", "C003 pages 1–2", { help: "Do not provide criminal-history, judgment, bankruptcy or personal identification details in general intake. This acknowledgement is not the certificate or a filing signature." }),
  ];
}

const arizona = [
  config("AZ", "LLC", "Articles of Organization and Management Attachments (L010, L040, L041)", arizonaLLC, [
    al("businessName", "Limited liability company legal name", "text", "2"),
    al("agentName", "Statutory agent legal name", "text", "4.1"),
    al("agentAddress", "Statutory agent’s Arizona street address", "address", "4.1", street("AZ")),
    al("agentMailUsesStreet", "Does the statutory agent receive mail at the street address?", "boolean", "4.2"),
    al("agentMailAddress", "Statutory agent’s Arizona mailing address", "address", "4.2", { addressState: "AZ", ...trueWhen("agentMailUsesStreet", false) }),
    al("agentConsent", "The statutory agent has agreed to serve", "authorization", "4.3 — M002"),
    al("principalUsesAgent", "Is the principal address the statutory agent’s street address?", "boolean", "5.1"),
    al("principalAddress", "Principal address", "address", "5.2", trueWhen("principalUsesAgent", false)),
    al("management", "Management structure", "choice", "6–7", { options: ["Manager-managed", "Member-managed"] }),
    azManagers("managers", "Every manager and address", "people", "L040 § 2", { ...people, ...trueWhen("management", "Manager-managed") }),
    azManagers("reportableMembers", "Members owning at least 20% of capital or profits and their addresses, if any", "people", "L040 § 2", { ...people, ...optional, ...trueWhen("management", "Manager-managed") }),
    azMembers("members", "Every member and address", "people", "L041 § 2", { ...people, ...trueWhen("management", "Member-managed") }),
    al("organizerName", "Signing organizer printed legal name", "text", "Signature"),
    al("filingAuthorization", "The organizer is authorized to execute the articles", "authorization", "Acceptance and Signature"),
  ], [
    "Standard domestic LLC only. Obtain the actual organizer signature and signed M002 acceptance, and submit the management attachment matching the selection.",
    "Apply A.R.S. § 29-3201(G) for post-approval publication based on the statutory agent’s street-address county.",
  ]),
  config("AZ", "Corporation", "For-Profit Articles of Incorporation (C010)", arizonaProfit, [
    ac("businessName", "Corporation legal name", "text", "2"),
    ac("purpose", "Character of business initially to be conducted", "text", "4"),
    ac("shareClasses", "For each class, list its name and number of authorized shares", "text", "5"),
    ...arizonaCorporation(arizonaProfit, 6, 7, 8, 10),
  ], ["C003 reviewed December 13, 2026. Obtain the signed certificate from all incorporators; any affirmative answer in items 2.1–2.3 requires C004, and an affirmative item 3.1 requires C005. Use C084 if extra signature space is needed. Check the supplemental-certificate requirement for changes within 60 days of delivery. Intake is available for staff review; do not approve or file until actual signed disclosures and applicable attachments are verified separately. Follow the ACC approval notice for publication."], "unverified"),
  config("AZ", "Nonprofit", "Nonprofit Articles of Incorporation (C011)", arizonaNonprofit, [
    an("businessName", "Nonprofit corporation legal name", "text", "1"),
    an("purpose", "Character of affairs initially to be conducted", "text", "2"),
    an("hasMembers", "Will the nonprofit corporation have members?", "boolean", "3"),
    ...arizonaCorporation(arizonaNonprofit, 4, 5, 6, 8),
  ], ["C003 reviewed December 13, 2026. Obtain the signed certificate from all incorporators; any affirmative answer in items 2.1–2.3 requires C004, and an affirmative item 3.1 requires C005. Use C084 if extra signature space is needed. Check the supplemental-certificate requirement for changes within 60 days of delivery. Intake is available for staff review; do not approve or file until actual signed disclosures and applicable attachments are verified separately. Follow the ACC approval notice for publication."], "unverified"),
];

const washingtonInstructions = "https://www.sos.wa.gov/corporations-charities/business-entities/online-filing-instructions/";
const washingtonLLC = washingtonInstructions + "start-domestic-wa-limited-liability-company-llc-online";
const washingtonProfit = washingtonInstructions + "start-domestic-wa-profit-corporation-online";
const washingtonNonprofit = washingtonInstructions + "start-domestic-wa-nonprofit-corporation-online";

function washingtonBase(source: string) {
  const w = field(source);
  return [
    w("hasUBI", "Does the business already have a Washington UBI?", "boolean", "Unified Business Identifier (UBI)"),
    w("ubi", "Existing nine-digit UBI", "text", "Unified Business Identifier (UBI)", {
      pattern: "^\\d{9}$", ...trueWhen("hasUBI", true),
    }),
    w("businessName", "Entity legal name", "text", "Business Name"),
    w("hasReservedName", "Is this name already reserved?", "boolean", "Business Name"),
    w("reservationNumber", "Reserved name number", "text", "Business Name", trueWhen("hasReservedName", true)),
    w("agentType", "Registered agent type", "choice", "Select Agent Type", { options: ["Commercial", "Noncommercial"] }),
    w("agentName", "Registered agent legal name", "text", "Registered Agent"),
    w("agentAddress", "Noncommercial registered agent’s Washington street address", "address", "Noncommercial Registered Agent", {
      ...street("WA"), ...trueWhen("agentType", "Noncommercial"),
    }),
    w("agentEmail", "Noncommercial registered agent email", "email", "Noncommercial Registered Agent", trueWhen("agentType", "Noncommercial")),
    w("agentMailingAddress", "Noncommercial registered agent mailing address, if different", "address", "Noncommercial Registered Agent", {
      ...optional, ...trueWhen("agentType", "Noncommercial"),
    }),
    w("agentPhone", "Noncommercial registered agent phone, if supplied", "text", "Noncommercial Registered Agent", {
      ...optional, ...trueWhen("agentType", "Noncommercial"),
    }),
    w("agentConsent", "The registered agent has agreed to serve", "authorization", "Registered Agent Consent"),
    w("otherProvisions", "Other provisions, if any", "text", "Other Provisions", optional),
    w("duration", "Duration of the entity", "choice", "Duration", { options: ["Perpetual", "Through a specific date", "Number of years"] }),
    w("endDate", "Duration end date", "date", "Duration", trueWhen("duration", "Through a specific date")),
    w("durationYears", "Duration in years", "number", "Duration", { ...count, ...trueWhen("duration", "Number of years") }),
    w("effectiveDate", "Future effective date, if requested", "date", "Effective Date", { ...optional, help: "Up to 90 days after filing." }),
  ];
}

function washingtonPrincipalOffice(source: string) {
  const w = field(source);
  return [
    w("principalAddress", "Principal office street address", "address", "Principal Office", { streetOnly: true }),
    w("mailingAddress", "Principal office mailing address, if different", "address", "Principal Office", optional),
    w("principalEmail", "Principal office email", "email", "Principal Office"),
    w("principalPhone", "Principal office phone, if supplied", "text", "Principal Office", optional),
  ];
}

function washingtonReport(source: string) {
  const w = field(source);
  return [
    w("includeInitialReport", "Include the initial report with the formation filing?", "boolean", "Defer Initial Report"),
    w("governors", "Initial governors, including any entity governors", "people", "Governors", trueWhen("includeInitialReport", true)),
    w("natureOfBusiness", "Nature of business for the initial report", "text", "Nature of Business", trueWhen("includeInitialReport", true)),
    w("notificationOptIn", "Opt in to email notifications from the Secretary of State?", "boolean", "Email Opt-In"),
  ];
}

function washingtonFiling(source: string) {
  const w = field(source);
  return [
    w("returnAddress", "Additional return address for filing confirmation, if needed", "address", "Return Address for this Filing", optional),
    w("filerName", "Authorized filer’s first and last name", "text", "Authorized Person"),
    w("filingAuthorization", "The filer is authorized to submit these facts as true and correct", "authorization", "Authorized Person"),
  ];
}

const wal = field(washingtonLLC);
const wac = field(washingtonProfit);
const waNpPaper="https://www.sos.wa.gov/sites/default/files/2025-06/6.2025%20-%20NP%2024.03A%20AOI.pdf";
const waNp=field(waNpPaper);
const washington = [
  config("WA", "LLC", "Online Certificate of Formation — Washington domestic LLC", washingtonLLC, [
    ...washingtonBase(washingtonLLC),
    ...washingtonPrincipalOffice(washingtonLLC),
    wal("executors", "Executor names and addresses", "people", "Executor Information", people),
    ...washingtonReport(washingtonLLC),
    ...washingtonFiling(washingtonLLC),
  ], [
    "Confirm the commercial agent’s state listing where selected and handle Address Confidentiality Program participation directly with the filer.",
    "If the initial report is deferred, track its separate deadline within 120 days of formation and reconcile any separate filing charge.",
  ]),
  config("WA", "Corporation", "Online Articles of Incorporation — Washington domestic profit corporation", washingtonProfit, [
    ...washingtonBase(washingtonProfit),
    wac("shareClasses", "For each share class, list the class and number of authorized shares", "text", "Corporate Shares – New Formation"),
    wac("incorporators", "Each incorporator’s name and address", "people", "Incorporator", people),
    ...washingtonPrincipalOffice(washingtonProfit),
    ...washingtonReport(washingtonProfit),
    ...washingtonFiling(washingtonProfit),
  ], [
    "Confirm the commercial agent’s state listing where selected, handle any Address Confidentiality Program request directly with the filer, and review share rights before filing.",
    "If the initial report is deferred, track its separate deadline within 120 days of formation and reconcile any separate filing charge.",
  ]),
  {...config("WA", "Nonprofit", "Articles of Incorporation — RCW 24.03A, revised June 2025", waNpPaper, [
    ...washingtonBase(waNpPaper).map(f=>f.id==="agentName"?{...f,label:"Registered agent name or office/position title"}:f.id==="agentMailingAddress"?{...f,addressState:"WA"}:f),
    waNp("reducedFeeCertification", "Voluntarily certify initial gross revenue below $500,000?", "boolean", "3"),
    waNp("isCharitable", "Is the entity a charitable nonprofit under RCW 24.03A.010(5)?", "boolean", "4"),
    waNp("hasMembers", "Will the nonprofit have members?", "boolean", "5"),
    waNp("members", "Member names if desired", "people", "5", {...optional,...trueWhen("hasMembers",true)}),
    waNp("purpose", "Purpose of the nonprofit", "text", "6"),
    waNp("noncommercialAgentKind", "Noncommercial agent category", "choice", "7", {options:["Individual","Business","Office or position"],...trueWhen("agentType","Noncommercial")}),
    waNp("directors", "Name and address of each initial director", "people", "11", {...people,min:1}),
    waNp("incorporators", "Incorporator names and addresses", "people", "14", {...people,min:1}),
    waNp("incorporatorSignatures", "Confirm the information for incorporator signature review", "authorization", "14"),
    waNp("dissolution", "Distribution of net assets after liabilities on dissolution", "text", "12"),
    waNp("returnName", "Return attention name, if requested", "text", "13", optional),
    waNp("returnAddress", "Additional return mailing address", "address", "13", optional),
    waNp("returnEmail", "Additional return email", "email", "13", optional),
    waNp("includeInitialReport", "Include an initial report with formation?", "boolean", "Initial report (online instructions)", {sourceUrl:washingtonNonprofit}),
  ], [
    "Official June 2025 paper form reviewed; paper preparation only. Staff verify charitable classification and applicable minimum director count, noncommercial agent physical address (no PO box or PMB), agent consent signature, revenue certification against quote, and all actual incorporator signatures.",
    "Staff reconcile current 2026 initial report rules and authenticated filing prompts before submission; no automatic government filing. Review IRS clauses separately."
  ]),reviewedAt:"2026-12-13"},

];

const oregonForms = "https://sos.oregon.gov/business/Documents/business-registry-forms/";
const oregonInstructions = "https://sos.oregon.gov/business/register/Pages/";
const oregonLLC = oregonForms + "llc-articles.pdf";
const oregonProfit = oregonForms + "dbc-articles.pdf";
const oregonNonprofit = oregonForms + "np-articles.pdf";

function oregonAgent(source: string, item: number) {
  const o = field(source);
  return [
    o("agentName", "Oregon registered agent legal name", "text", String(item)),
    o("agentAddress", "Registered agent’s publicly available Oregon street address", "address", String(item + 1), {
      ...street("OR"), help: "No commercial mail receiving agency, mail forwarding business, or virtual office.",
    }),
    o("correspondenceAddress", "Public mailing address for Corporation Division notices", "address", String(item + 2)),
  ];
}

function oregonFiling(source: string, item: number) {
  const o = field(source);
  return [
    o("filingAuthorization", "The listed organizers or incorporators are authorized to execute the document", "authorization", `${item} — execution and signature`),
    o("contactName", "Name of contact for questions about this filing", "text", "Contact name"),
    o("contactPhone", "Contact phone with area code", "text", "Phone number"),
  ];
}

function oregonOptional(source: string, item: number, allowBenefit: boolean) {
  const o = field(source);
  const options = [
    o("electIndemnification", "Elect the form’s statutory indemnification provision?", "boolean", String(item)),
    o("otherProvisions", "Additional provisions to attach, if any", "text", String(item), optional),
  ];
  if (allowBenefit) options.unshift(o("electBenefit", "Elect to be an Oregon benefit company?", "boolean", String(item)));
  return options;
}

const ol = field(oregonLLC);
const oc = field(oregonProfit);
const on = field(oregonNonprofit);
const oli = field(oregonInstructions + "articles-of-organization-form-instructions.aspx");
const oci = field(oregonInstructions + "articles-of-incorporation-form-instructions.aspx");
const oni = field(oregonInstructions + "articles-of-incorporation-form-instructions-nonprofit.aspx");
const oregon = [
  config("OR", "LLC", "Oregon Limited Liability Company Articles of Organization", oregonLLC, [
    ol("businessName", "Limited liability company legal name", "text", "1", { pattern: "(?:limited liability company|l\\.?l\\.?c\\.?)$" }),
    ol("duration", "Duration", "choice", "2", { options: ["Perpetual", "Through a specified date"] }),
    ol("expirationDate", "Latest date the LLC is to dissolve", "date", "2", trueWhen("duration", "Through a specified date")),
    ol("principalAddress", "Principal office physical street address", "address", "3", { streetOnly: true }),
    ...oregonAgent(oregonLLC, 4),
    oli("agentConsent", "A registered agent other than the LLC has agreed to serve", "authorization", "Registered Agent"),
    ol("management", "How will the LLC be managed?", "choice", "7", { options: ["Member-managed", "Manager-managed"] }),
    ol("providesLicensedService", "Will this LLC render licensed professional services?", "boolean", "8"),
    ol("licensedServices", "Licensed professional services rendered", "text", "8", trueWhen("providesLicensedService", true)),
    ...oregonOptional(oregonLLC, 9, true),
    ol("organizers", "Each organizer’s name and address", "people", "10", people),
    oli("members", "Members and addresses, if listed", "people", "Owners (members)", { ...optional, ...people }),
    oli("managers", "Managers and addresses, if listed", "people", "Managers", { ...optional, ...people }),
    ol("individualsWithKnowledge", "Member, manager or authorized individual with direct knowledge, and address", "people", "13", people),
    ...oregonFiling(oregonLLC, 14),
  ], ["Obtain each organizer’s actual signature. Review professional-service restrictions and Oregon benefit-company obligations when applicable."]),
  config("OR", "Corporation", "Oregon Business Corporation Articles of Incorporation", oregonProfit, [
    oc("businessName", "Corporation legal name", "text", "1", { pattern: "(?:corporation|company|incorporated|limited|corp\\.?|co\\.?|inc\\.?|ltd\\.?)$" }),
    oc("principalAddress", "Principal office physical street address", "address", "2", { streetOnly: true }),
    ...oregonAgent(oregonProfit, 3),
    oci("agentConsent", "A registered agent other than the corporation has agreed to serve", "authorization", "Registered Agent"),
    oc("authorizedShares", "Number of authorized shares", "number", "6", count),
    ...oregonOptional(oregonProfit, 8, true),
    oc("incorporators", "Each incorporator’s name and address", "people", "9", people),
    oci("president", "Initial president and address, if included", "people", "Initial President", { ...optional, ...people, max: 1 }),
    oci("secretary", "Initial secretary and address, if included", "people", "Initial Secretary", { ...optional, ...people, max: 1 }),
    oc("individualsWithKnowledge", "Director, controlling shareholder or authorized individual with direct knowledge, and address", "people", "12", people),
    ...oregonFiling(oregonProfit, 13),
  ], ["Standard business corporation. Obtain every incorporator signature. Review benefit-company obligations when elected and use the professional corporation pathway when applicable."]),
  config("OR", "Nonprofit", "Oregon Nonprofit Corporation Articles of Incorporation", oregonNonprofit, [
    on("businessName", "Nonprofit corporate legal name", "text", "1"),
    ...oregonAgent(oregonNonprofit, 2),
    oni("agentConsent", "A registered agent other than the nonprofit has agreed to serve", "authorization", "Registered Agent"),
    on("nonprofitType", "Type of nonprofit corporation", "choice", "5", { options: ["Public benefit", "Mutual benefit", "Religious"] }),
    on("hasMembers", "Will this nonprofit corporation have members?", "boolean", "6"),
    on("dissolution", "Distribution of assets upon dissolution", "text", "7"),
    ...oregonOptional(oregonNonprofit, 8, false),
    on("incorporators", "Each incorporator’s name and address", "people", "9", people),
    oni("president", "Initial president and address, if included", "people", "Initial President", { ...optional, ...people, max: 1 }),
    oni("secretary", "Initial secretary and address, if included", "people", "Initial Secretary", { ...optional, ...people, max: 1 }),
    oni("treasurer", "Initial treasurer and address, if included", "people", "Initial Treasurer", { ...optional, ...people, max: 1 }),
    ...oregonFiling(oregonNonprofit, 13),
  ], ["Review the dissolution language for the selected nonprofit category and any federal tax-exemption requirements. Obtain every incorporator signature."]),
];

function statutoryDraft(
  jurisdiction: string, entity: FilingConfig["entity"], title: string, source: string,
  fields: FilingField[], additionalRequirements: string[],
) {
  return config(jurisdiction, entity, title, source, fields, additionalRequirements, "unverified");
}

const alaskaStatute = (start: string, end: string) =>
  `https://www.akleg.gov/basis/statutes.asp?media=print&secStart=${start}&secEnd=${end}`;
const alaskaLLC = alaskaStatute("10.50.065", "10.50.085");
const alaskaProfit = alaskaStatute("10.06.205", "10.06.218");
const alaskaNonprofit = alaskaStatute("10.20.145", "10.20.156");
const akGuide="https://www.commerce.alaska.gov/web/cbpl/Corporations/CreateFileNewEntity";
const akIndex="https://www.commerce.alaska.gov/web/cbpl/Corporations/CorporationFormsFees";
const akLlcForm="https://www.commerce.alaska.gov/web/Portals/5/pub/corp0484.pdf";
const akCorpForm="https://www.commerce.alaska.gov/web/Portals/5/pub/corp0400.pdf";
const akNpForm="https://www.commerce.alaska.gov/web/Portals/5/pub/corp0438.pdf";
const akl=field(akLlcForm),akc=field(akCorpForm),akn=field(akNpForm);
function akAgent(f:ReturnType<typeof field>,section:string){
 return [
  f("agentName","Alaska registered agent legal name","text",section),
  f("agentAddress","Alaska registered agent physical street address","address",section,street("AK")),
  f("agentMailingAddress","Alaska registered agent mailing address","address",section,{addressState:"AK"}),
 ];
}
function akPurpose(f:ReturnType<typeof field>,section:string){
 return [
  f("purpose","Purpose or lawful activity statement","text",section),
  f("naics","Six-digit NAICS code describing the main activity","text",section,{pattern:"^\\d{6}$",help:"Staff checks the applicable Alaska business activity code."}),
 ];
}
const akCommon=["Official May 7, 2026 formation forms reviewed December 13, 2026. Verify legal name availability, registered agent eligibility (Alaska individual or eligible corporation, not LLC/LP/LLP), physical and mailing addresses, and consent. Staff prepares filing contact and return information and collects actual dated signatures; do not collect card data in intake.","File the no-fee Initial Report within six months; collect the required officials/ownership and entity addresses for that separate filing. Obtain an applicable Alaska business license before conducting business and review occupational and local licensing. Biennial reports are separate recurring obligations. Paper filing supported; live government submissions have not been tested."];
const alaska = [
  {...config("AK", "LLC", "Articles of Organization 08-0484 (rev. 05/07/2026)", akLlcForm, [
    akl("businessName","Limited liability company legal name","text","Article 1"),
    ...akPurpose(akl,"Article 2"),
    ...akAgent(akl,"Article 3"),
    akl("management","Management structure","choice","Article 4",{options:["Member-managed","Manager-managed"]}),
    akl("additionalProvisions","Optional provisions or additional articles","text","Optional provisions; Article 5 onward",optional),
    akl("organizers","Printed legal names of signing organizers","people","Signatures",{min:1}),
  ], [...akCommon,"Obtain at least one organizer signature; confirm LLC designator and management selection. Route nonstandard provisions to staff."],"verified"),reviewedAt:"2026-12-13",officialSources:[akLlcForm,alaskaLLC,akGuide,akIndex]},
  {...config("AK", "Corporation", "Articles of Incorporation 08-0400 (rev. 05/07/2026)", akCorpForm, [
    akc("businessName","Business corporation legal name","text","Article 1"),
    ...akPurpose(akc,"Article 2"),
    ...akAgent(akc,"Article 3"),
    akc("hasAlienAffiliates","Are there controlling non-US persons or foreign-organized entities meeting Alaska's alien-affiliate definition?","boolean","Article 4; AS 10.06.990"),
    akc("alienAffiliates","All applicable alien affiliate legal names and mailing addresses","people","Article 4",{...people,min:1,...trueWhen("hasAlienAffiliates",true)}),
    akc("shareStructure","Authorized stock structure","choice","Article 5",{options:["Single share class","Multiple classes or series"]}),
    akc("authorizedShares","Total authorized shares","number","Article 5",count),
    akc("singleShareClass","Class of authorized shares","choice","Article 5",{options:["Common","Preferred"],...trueWhen("shareStructure","Single share class")}),
    akc("parValue","Par value per share (zero permitted)","number","Article 5",{min:0,...trueWhen("shareStructure","Single share class")}),
    akc("shareClasses","For each class/series: share count, common/preferred, series, par value and rights","text","Article 5",trueWhen("shareStructure","Multiple classes or series")),
    akc("incorporators","Signing natural-person incorporators aged 18 or older","people","Signatures",{min:1}),
    akc("directors","Initial directors and addresses, if included in articles","people","AS 10.06.210(3)",{...optional,...people,sourceUrl:alaskaProfit}),
    akc("additionalProvisions","Optional provisions or additional articles","text","Optional provisions; Article 6 onward",optional),
  ], [...akCommon,"Confirm at least one eligible incorporator signs, stock totals and class/series rights, and whether any alien affiliates meet the statutory definition. Do not infer status from name or nationality alone."],"verified"),reviewedAt:"2026-12-13",officialSources:[akCorpForm,alaskaProfit,akGuide,akIndex]},
  {...config("AK", "Nonprofit", "Articles of Incorporation 08-0438 (rev. 05/07/2026)", akNpForm, [
    akn("businessName","Nonprofit corporation legal name","text","Article 1"),
    akn("duration","Duration","choice","Article 2",{options:["Perpetual","Specified period"]}),
    akn("specifiedPeriod","Duration end date","date","Article 2",trueWhen("duration","Specified period")),
    ...akPurpose(akn,"Article 3"),
    ...akAgent(akn,"Article 4"),
    akn("directors","All initial directors and mailing addresses (minimum three)","people","Article 5",{...people,min:3}),
    akn("incorporators","All initial incorporators aged 19 or older and mailing addresses (minimum three)","people","Article 5 and signatures",{...people,min:3}),
    akn("dissolution","Distribution of assets on dissolution or final liquidation","text","AS 10.20.151(a)(4)",{sourceUrl:alaskaNonprofit}),
    akn("seeking501c3","Will the nonprofit seek federal section 501(c)(3) recognition?","boolean","Optional provisions; Article 6 onward"),
    akn("additionalProvisions","Optional provisions or additional articles","text","Optional provisions; Article 6 onward",optional),
  ], [...akCommon,"Use the actual director list length for the initial board count. Directors and incorporators may overlap; staff checks at least three distinct eligible individuals in each role and obtains at least three dated incorporator signatures. Include statutory dissolution and appropriate federal exemption clauses in additional articles; incorporation does not grant tax exemption."],"verified"),reviewedAt:"2026-12-13",officialSources:[akNpForm,alaskaNonprofit,akGuide,akIndex]},
];

const montanaCode = "https://mca.legmt.gov/bills/mca/";
const montanaAgent = montanaCode + "title_0350/chapter_0070/part_0010/section_0050/0350-0070-0010-0050.html";
const montanaLLC = montanaCode + "title_0350/chapter_0080/part_0020/section_0020/0350-0080-0020-0020.html";
const montanaProfit = montanaCode + "title_0350/chapter_0140/part_0020/section_0020/0350-0140-0020-0020.html";
const montanaNonprofit = montanaCode + "title_0350/chapter_0020/part_0020/section_0130/0350-0020-0020-0130.html";
const mta = field(montanaAgent);
const montanaAgentFields = [
  mta("agentType", "Registered agent type", "choice", "MCA 35-7-105(1)", { options: ["Commercial", "Noncommercial"] }),
  mta("agentName", "Montana registered agent legal name", "text", "MCA 35-7-105(1)"),
  mta("agentAddress", "Montana noncommercial registered agent street address", "address", "MCA 35-7-105(1)(b)", {
    ...street("MT"), ...trueWhen("agentType", "Noncommercial"),
  }),
  mta("agentConsent", "The registered agent has consented to serve", "authorization", "MCA 35-7-105(2)"),
];
const mtl = field(montanaLLC);
const mtc = field(montanaProfit);
const mtn = field(montanaNonprofit);
const montana = [
  statutoryDraft("MT", "LLC", "Montana Articles of Organization — staff-reviewed statutory intake", montanaLLC, [
    mtl("businessName", "Limited liability company legal name", "text", "MCA 35-8-202(1)(a)"),
    mtl("isTermCompany", "Will this be a term company?", "boolean", "MCA 35-8-202(1)(b)"),
    mtl("term", "Specify the term of the company", "text", "MCA 35-8-202(1)(b)", trueWhen("isTermCompany", true)),
    mtl("mailingAddress", "Complete business mailing address of the principal office", "address", "MCA 35-8-202(1)(c)"),
    ...montanaAgentFields,
    mtl("management", "Management structure", "choice", "MCA 35-8-202(1)(e)", { options: ["Manager-managed", "Member-managed"] }),
    mtl("managers", "Initial managers and business mailing addresses", "people", "MCA 35-8-202(1)(e)(i)", { ...people, ...trueWhen("management", "Manager-managed") }),
    mtl("members", "Initial members and business mailing addresses", "people", "MCA 35-8-202(1)(e)(ii)", { ...people, ...trueWhen("management", "Member-managed") }),
    mtl("membersLiable", "Will any members be liable for company debts under MCA 35-8-304(3)?", "boolean", "MCA 35-8-202(1)(f)"),
    mtl("professionalLLC","Will the LLC render regulated professional services?","boolean","MCA 35-8-202(1)(g)"),
    mtl("professionalServices","Professional services to be rendered","text","MCA 35-8-202(1)(g)",trueWhen("professionalLLC",true)),
    mtl("seriesLLC","Will the LLC have series of members?","boolean","MCA 35-8-202(1)(h)–(j)"),
    mtl("seriesTerms","Series names, rights, powers and duties or operating-agreement reference","text","MCA 35-8-202(1)(j)",trueWhen("seriesLLC",true)),
    mtl("seriesLiability","Limit each series liability to that series assets?","boolean","MCA 35-8-202(1)(i)",trueWhen("seriesLLC",true)),
    mtl("additionalProvisions", "Other provisions affecting company authority or internal affairs", "text", "MCA 35-8-202(1)(k)", optional),
  ], ["Staff obtains actual signatures and the written operating agreement for each series if applicable. Review professional and series eligibility and any additional fee separately."]),
  statutoryDraft("MT", "Corporation", "Montana Articles of Incorporation — staff-reviewed statutory intake", montanaProfit, [
    mtc("businessName", "Corporation legal name", "text", "MCA 35-14-202(1)(a)"),
    mtc("authorizedShares", "Number of authorized shares", "number", "MCA 35-14-202(1)(b)", count),
    mtc("agentName", "Initial registered agent legal name", "text", "MCA 35-14-202(1)(c)"),
    mtc("agentAddress", "Initial registered office street address", "address", "MCA 35-14-202(1)(c)", street("MT")),
    mta("agentConsent","Confirm registered agent consent","authorization","MCA 35-7-105(2)"),
    mtc("agentMailingAddress", "Initial registered office mailing address", "address", "MCA 35-14-202(1)(c)"),
    mtc("incorporators", "Each incorporator and address", "people", "MCA 35-14-202(1)(d)", people),
    mtc("directors", "Initial directors and addresses, if included", "people", "MCA 35-14-202(2)(a)", { ...optional, ...people }),
    mtc("purpose", "Specific corporate purpose, if included", "text", "MCA 35-14-202(2)(b)(i)", optional),
    mtc("stockTerms","Share classes, share counts, par value and rights as applicable","text","MCA 35-14-202(1)(b), (2)(b)(iv)",optional),
    mtc("additionalProvisions","Additional lawful provisions","text","MCA 35-14-202(2)",optional),
  ], ["Staff reconciles any attachments and obtains actual signatures before filing."]),
  statutoryDraft("MT", "Nonprofit", "Montana Nonprofit Articles of Incorporation — staff-reviewed statutory intake", montanaNonprofit, [
    mtn("businessName", "Nonprofit corporate legal name", "text", "MCA 35-2-213(1)(a)"),
    mtn("nonprofitType", "Nonprofit classification", "choice", "MCA 35-2-213(1)(b)", { options: ["Public benefit", "Mutual benefit", "Religious"] }),
    ...montanaAgentFields,
    mtn("incorporators", "Each incorporator’s name and business mailing address", "people", "MCA 35-2-213(1)(d)", people),
    mtn("hasMembers", "Will this corporation have members?", "boolean", "MCA 35-2-213(1)(e)"),
    mtn("dissolution", "Distribution of assets on dissolution", "text", "MCA 35-2-213(1)(f)"),
    mtn("purpose", "Purpose, if included", "text", "MCA 35-2-213(2)(a)", optional),
    mtn("directors", "Initial directors and business mailing addresses, if included", "people", "MCA 35-2-213(2)(b)", { ...optional, ...people }),
  ], ["Staff reconciles any attachments and obtains actual signatures before filing."]),
].map(record=>{
 const guide="https://help.sosmt.gov/en-us/article/register-a-business-anp1kv/";
 const f=field(guide);
 const fields=[...record.fields,
  f("filingContactEmail","Filing correspondence email","email","Business registration and approval notice"),
  f("filingAuthorization","Confirm the information is accurate and ready for staff signature review","authorization","Business registration"),
 ];
 return {...record,status:"verified" as const,reviewedAt:"2026-12-13",fields,officialSources:[...new Set([...record.officialSources,guide])],additionalRequirements:[...record.additionalRequirements,"Verified for statutory staff-reviewed intake only, against Montana Code Annotated 2025 and August 2026 registration guidance. Authenticated portal fields were not inspected; staff must reconcile required fields before submission."]};
});
 
const nevadaCode = "https://www.leg.state.nv.us/NRS/";
const nevadaAgent = nevadaCode + "NRS-077.html#NRS077Sec310";
const nevadaLLC = nevadaCode + "NRS-086.html#NRS086Sec161";
const nevadaProfit = nevadaCode + "NRS-078.html#NRS078Sec035";
const nevadaNonprofit = nevadaCode + "NRS-082.html#NRS082Sec086";
const nva = field(nevadaAgent);
const nevadaAgentFields = [
  nva("agentType", "Nevada registered agent appointment route", "choice", "NRS 77.310(1)", {
    options: ["Commercial", "Noncommercial", "Office or position with entity"],
  }),
  nva("commercialAgentName", "Commercial agent’s legal name", "text", "NRS 77.310(1)(a)", trueWhen("agentType", "Commercial")),
  nva("noncommercialAgentName", "Noncommercial agent’s legal name", "text", "NRS 77.310(1)(b)(1)", trueWhen("agentType", "Noncommercial")),
  nva("agentAddress", "Noncommercial agent’s Nevada street address", "address", "NRS 77.310(1)(b)(1)", {
    ...street("NV"), ...trueWhen("agentType", "Noncommercial"),
  }),
  nva("agentOfficeTitle", "Office or position designated for service", "text", "NRS 77.310(1)(b)(2)", trueWhen("agentType", "Office or position with entity")),
  nva("agentOfficeAddress", "Designated office or position’s Nevada business address", "address", "NRS 77.310(1)(b)(2)", {
    ...street("NV"), ...trueWhen("agentType", "Office or position with entity"),
  }),
  nva("agentConsent", "The registered agent has agreed to serve", "authorization", "NRS 77.310(2) — certificate of acceptance"),
];
const nvl = field(nevadaLLC);
const nvc = field(nevadaProfit);
const nvn = field(nevadaNonprofit);
const nevada = [
  statutoryDraft("NV", "LLC", "Nevada Articles of Organization — staff-reviewed statutory intake", nevadaLLC, [
    nvl("businessName", "Limited liability company legal name", "text", "NRS 86.161(1)(a)"),
    ...nevadaAgentFields,
    nvl("organizers", "Each signing organizer and their residence or business address", "people", "NRS 86.161(1)(c)", people),
    nvl("management", "Management structure", "choice", "NRS 86.161(1)(d)", { options: ["Manager-managed", "Member-managed"] }),
    nvl("managers", "Each initial manager and residence or business address", "people", "NRS 86.161(1)(d)(1)", { ...people, ...trueWhen("management", "Manager-managed") }),
    nvl("members", "Each initial member and residence or business address", "people", "NRS 86.161(1)(d)(2)", { ...people, ...trueWhen("management", "Member-managed") }),
    nvl("isSeriesLLC", "Will the company be authorized to have series of members?", "boolean", "NRS 86.161(1)(e)"),
    nvl("additionalProvisions","Other permitted provisions if desired","text","NRS 86.161",optional),
    nvl("isRestrictedLLC", "Will this be a restricted limited liability company?", "boolean", "NRS 86.161(1)(f)"),
  ], ["Obtain signed agent acceptance, articles and initial list; reconcile the initial state business license with the existing fee quote before filing."]),
  statutoryDraft("NV", "Corporation", "Nevada Profit Articles of Incorporation — staff-reviewed statutory intake", nevadaProfit, [
    nvc("businessName", "Corporation legal name", "text", "NRS 78.035(1)"),
    ...nevadaAgentFields,
    nvc("authorizedShares","Total authorized shares","number","NRS 78.035(3)",count),
    nvc("shareClasses", "Each authorized class or series, number of shares, and share terms", "text", "NRS 78.035(3)"),
    nvc("directors", "First directors or trustees and their residence or business addresses", "people", "NRS 78.035(4)", people),
    nvc("additionalProvisions","Additional lawful provisions if desired","text","NRS 78.037",optional),
    nvc("incorporators", "Each signing incorporator and residence or business address", "people", "NRS 78.035(5)", people),
  ], ["Obtain signed agent acceptance, articles and initial list; reconcile the initial state business license with the existing fee quote before filing."]),
  statutoryDraft("NV", "Nonprofit", "Nevada Nonprofit Articles of Incorporation — staff-reviewed statutory intake", nevadaNonprofit, [
    nvn("businessName", "Nonprofit corporation legal name", "text", "NRS 82.086(1)"),
    ...nevadaAgentFields,
    nvn("purpose", "Business, objectives or purposes of the nonprofit corporation", "text", "NRS 82.086(4)"),
    nvn("directors", "First directors or trustees and their mailing or street addresses", "people", "NRS 82.086(5)", people),
    nvn("directorNumberTerms","Terms for changing the number of directors if desired","text","NRS 82.086(5)",optional),
    nvn("additionalProvisions","Additional nonprofit provisions including dissolution if desired","text","NRS 82.091",optional),
    nvn("incorporators", "Signing incorporators and their mailing or street addresses", "people", "NRS 82.086(6)", people),
  ], ["Obtain signed registered agent acceptance, articles and initial list. Verify applicable license exemption and charitable solicitation registration before filing."]),
].map(record=>{
 const llc=record.entity==="LLC",np=record.entity==="Nonprofit";
 const listSource=nevadaCode+(llc?"NRS-086.html#NRS086Sec263":"NRS-078.html#NRS078Sec150");
 const f=field(listSource);
 const guide="https://nvsos.gov/sos/businesses/start-a-business/"+(llc?"limited-liability-company":"corporation");
 const formsGuide="https://nvsos.gov/sos/businesses/commercial-recordings/forms-fees/all-business-forms";
 const g=field(formsGuide);
 const fields=[...record.fields,
  ...(llc?[f("initialListManagers","All managers or managing members with titles and residence or business addresses","people","NRS 86.263",{min:1,personAddress:true,personTitle:true})]:[
   f("initialPresident","President or equivalent, name and address","people","NRS 78.150",{min:1,max:1,personAddress:true}),
   f("initialSecretary","Secretary or equivalent, name and address","people","NRS 78.150",{min:1,max:1,personAddress:true}),
   f("initialTreasurer","Treasurer or equivalent, name and address","people","NRS 78.150",{min:1,max:1,personAddress:true}),
   f("initialListDirectors","All initial list directors, names and addresses","people","NRS 78.150",{min:1,personAddress:true}),
  ]),
  f("initialListSigner","Initial list authorized signer name and title","people","Initial list certification",{min:1,max:1,personTitle:true}),
  f("initialListCertification","Confirm initial list is true, complete and accurate for signer review","authorization","Initial list certification"),
  g("licenseExemption","Will the entity request a state business license exemption?","boolean","Initial list and business license"),
  g("licenseExemptionBasis","Basis of claimed exemption","text","Initial list and business license",trueWhen("licenseExemption",true)),
  ...(np?[g("solicitsContributions","Will the nonprofit solicit charitable contributions in Nevada?","boolean","Charitable solicitation registration")]:[]),
 ];
 return {...record,fields,status:"verified" as const,reviewedAt:"2026-12-13",officialSources:[...new Set([...record.officialSources,...fields.map(x=>x.sourceUrl),guide,formsGuide,...(np?[nevadaCode+"NRS-082.html#NRS082Sec193"]:[])])],additionalRequirements:[...record.additionalRequirements,"Verified statutory intake for staff review from the April 2026 NRS compilation and the Secretary of State form index. Current official downloadable packets and Orion authenticated prompts could not be opened in this review. Staff reconciles every required field, signatures, initial list roles, effective date, licensing or exemption evidence, and restricted names before actual filing. Never treat an unchecked exemption as approved. Specialized entities require separate review."]};
});
 
const utahGuide = "https://commerce.utah.gov/corporations/business-entities/";
const utahCode = "https://le.utah.gov/xcode/Title16/";
const utahAgent = utahCode + "Chapter1A/16-1a-S404.html?v=C16-1a-S404_2026050620261001";
const utahLLC = utahCode + "Chapter20/C16-20-S201_2026050620261001.html";
const utahProfit = utahCode + "Chapter10A/C16-10a-S202_2026050620261001.html";
const utahNonprofit = utahCode + "Chapter6A/16-6a-S202.html?v=C16-6a-S202_1800010118000101";
const uta = field(utahAgent);
const utahAgentFields = [
  uta("agentType", "Utah registered agent designation route", "choice", "Utah Code 16-1a-404(1)", {
    options: ["Commercial", "Noncommercial", "Office or position within the entity"],
  }),
  uta("commercialAgentName", "Commercial agent’s legal name", "text", "Utah Code 16-1a-404(1)(a)", trueWhen("agentType", "Commercial")),
  uta("noncommercialAgentName", "Noncommercial agent’s legal name", "text", "Utah Code 16-1a-404(1)(b)(i)", trueWhen("agentType", "Noncommercial")),
  uta("agentAddress", "Noncommercial agent’s Utah street address", "address", "Utah Code 16-1a-404(1)(b)(i)", {
    ...street("UT"), ...trueWhen("agentType", "Noncommercial"),
  }),
  uta("agentOfficeTitle", "Title of the internal office or position designated for service", "text", "Utah Code 16-1a-404(1)(b)(ii)(A)", trueWhen("agentType", "Office or position within the entity")),
  uta("agentOfficeAddress", "Utah address of the designated business office", "address", "Utah Code 16-1a-404(1)(b)(ii)(B)", {
    ...street("UT"), ...trueWhen("agentType", "Office or position within the entity"),
  }),
  uta("agentConsent", "The designated registered agent has consented to serve", "authorization", "Utah Code 16-1a-404(2)"),
];
const utl = field(utahLLC);
const utc = field(utahProfit);
const utn = field(utahNonprofit);
const utah = [
  statutoryDraft("UT", "LLC", "Utah Certificate of Organization — staff-reviewed statutory intake",
    utahGuide + "domestic-limited-liability-company/", [
      utl("businessName", "Limited liability company legal name", "text", "Utah Code 16-20-201(2)(a)"),
      utl("principalAddress", "Principal office street address", "address", "Utah Code 16-20-201(2)(b)", { streetOnly: true }),
      utl("mailingAddress", "Principal office mailing address", "address", "Utah Code 16-20-201(2)(b)"),
      ...utahAgentFields,
      utl("organizers", "Organizer names", "people", "Utah Code 16-20-201(1)", {min:1}),
      utl("llcType","LLC classification","choice","Utah Code 16-20-201(2)(d)–(f)",{options:["Standard","Low-profit","Professional","Series"]}),
      utl("specialProvisions","Special classification details for staff review","text","Utah Code 16-20-201(2)(d)–(f)",optional),
      utl("hasMember","Confirm at least one person becomes a member at formation","authorization","Utah Code 16-20-201(4)"),
      field("https://commerce.utah.gov/corporations/online-registration-instructions/")("management","Management structure","choice","Principal information",{options:["Member-managed","Manager-managed"]}),
      field("https://commerce.utah.gov/corporations/online-registration-instructions/")("members","Initial member names and addresses","people","Principal information",{min:1,personAddress:true}),
      field("https://commerce.utah.gov/corporations/online-registration-instructions/")("managers","Manager names and addresses","people","Principal information",{min:1,personAddress:true,...trueWhen("management","Manager-managed")}),
      utl("additionalProvisions", "Other statements for the certificate, if any", "text", "Utah Code 16-20-201(3)", optional),
    ], ["Reviewed October 2026 statutory requirements and published registration instructions. Staff verifies principal data, signatures and any specialized LLC classification or attachments."]),
  statutoryDraft("UT", "Corporation", "Utah Profit Articles of Incorporation — staff-reviewed statutory intake",
    utahGuide + "domestic-profit-corporation/", [
      utc("purpose", "Corporate purposes", "text", "Utah Code 16-10a-202(1)(a)"),
      utc("businessName", "Corporation legal name", "text", "Utah Code 16-10a-202(1)(b)"),
      utc("authorizedShares", "Total number of authorized shares", "number", "Utah Code 16-10a-202(1)(c)", count),
      utc("shareClasses", "Each stock class and the applicable terms under Section 16-10a-601", "text", "Utah Code 16-10a-202(1)(d)"),
      ...utahAgentFields,
      utc("incorporators", "Each incorporator’s name and address", "people", "Utah Code 16-10a-202(1)(f)", people),
      utc("directors", "Initial directors and addresses, if included", "people", "Utah Code 16-10a-202(2)(a)", { ...optional, ...people }),
      utc("otherProvisions","Additional permitted provisions","text","Utah Code 16-10a-202(2)",optional),
    ], ["Reviewed October 2026 statutory requirements and official corporation preparation guide. Staff verifies share classes, actual signatures and filing authority."]),
  statutoryDraft("UT", "Nonprofit", "Utah Nonprofit Articles of Incorporation — staff-reviewed statutory intake",
    utahGuide + "domestic-non-profit-corporation/", [
      utn("purpose", "Nonprofit corporate purposes", "text", "Utah Code 16-6a-202(1)(a)"),
      utn("businessName", "Nonprofit corporate legal name", "text", "Utah Code 16-6a-202(1)(b)"),
      ...utahAgentFields,
      utn("incorporators", "Each incorporator’s name and address", "people", "Utah Code 16-6a-202(1)(d)", people),
      utn("hasVotingMembers", "Will the nonprofit have voting members?", "boolean", "Utah Code 16-6a-202(1)(e)"),
      utn("issuesShares", "Will the nonprofit issue shares evidencing membership or water or other property rights?", "boolean", "Utah Code 16-6a-202(1)(f)"),
      utn("authorizedShares", "Aggregate number of authorized shares", "number", "Utah Code 16-6a-202(1)(f)(i)", { ...count, ...trueWhen("issuesShares", true) }),
      utn("multipleClasses","Are the shares divided into classes?","boolean","Utah Code 16-6a-202(1)(f)(ii)",trueWhen("issuesShares",true)),
      utn("shareClasses", "List each class, number of shares and rights", "text", "Utah Code 16-6a-202(1)(f)(ii)", trueWhen("multipleClasses", true)),
      utn("dissolution", "Provisions for distribution of assets on dissolution", "text", "Utah Code 16-6a-202(1)(g)"),
      utn("directors", "Initial directors and addresses, if included", "people", "Utah Code 16-6a-202(2)(a)", { ...optional, ...people,min:3 }),
      field("https://commerce.utah.gov/corporations/business-entities/preparing-articles/preparing-articles-of-incorporation-for-a-non-profit-corporation/")("boardSize","Number of initial directors for organizational records","number","Directors",{integer:true,min:3}),
      field("https://commerce.utah.gov/corporations/business-entities/preparing-articles/preparing-articles-of-incorporation-for-a-non-profit-corporation/")("seeking501c3","Will the nonprofit seek federal 501(c)(3) status?","boolean","Purpose and dissolution"),
    ], ["Reviewed current statutory requirements and official nonprofit preparation guide. Staff verifies actual signatures, charitable disclosures, board size and tax-exemption clauses; formation does not grant tax exemption."]),
].map(record => {
  const guide = "https://commerce.utah.gov/corporations/online-registration-instructions/";
  const f = field(guide);
  const fields = [...record.fields,
    f("filingContactEmail","Filing correspondence email","email","Filing authority and notification"),
    f("filingAuthorization","Confirm accuracy and authority for staff signature review","authorization","Signature section"),
  ];
  return {...record,fields,status:"verified" as const,reviewedAt:"2026-12-13",
    officialSources:[...new Set([...record.officialSources,...fields.map(x=>x.sourceUrl),
      ...(record.entity==="Corporation"?["https://commerce.utah.gov/corporations/business-entities/preparing-articles/corp-preparing-articles-of-incorporation/"]:[])])],
    additionalRequirements:[...record.additionalRequirements,"Staff-reviewed statutory document preparation; Utah publishes a paper-filing upload option. Authenticated UtahID prompts not independently reviewed; staff must reconcile before actual filing. Preserve fee register rather than outdated guide fees."]};
});

export const west: FilingConfig[] = [
  ...alaska, ...arizona, ...colorado, ...hawaii, ...idaho, ...montana,
  ...nevada, ...oregon, ...utah, ...washington, ...wyoming,
];
