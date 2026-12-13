import type { FilingConfig, FilingField } from "../filing-schema";

const code = "https://nmonesource.com/nmos/nmsa/en/item/4400/index.do";
const portal = "https://enterprise.sos.nm.gov/forms/business/";
const filingHelp = "https://api.realfile.rtsclients.com/PublicFiles/ee3072ab0d43456cb15a51f7d82c77a2/c32ddb0d-44ba-4b43-aa86-b6ebdbb624ba/Business%20Online%20Filing%20Help.pdf";
const stateGuide = "https://www.sos.nm.gov/business-services/statutes-governing-business-in-nm/";

function field(id: string, label: string, type: FilingField["type"], section: string, options: Partial<FilingField> = {}): FilingField {
  return { id, label, type, sourceSection: section, sourceUrl: code, required: true, ...options };
}

function common(section: string, registeredOffice: string) {
  return [
    field("businessName", "Proposed legal name", "text", section),
    field("agentName", "Initial registered agent at the registered office", "text", registeredOffice),
    field("agentAddress", "New Mexico initial registered office street address", "address", registeredOffice, { addressState: "NM", streetOnly: true }),
  ];
}

function limitedDuration(section: string) {
  return [
    field("perpetual", "Will the entity have perpetual duration?", "boolean", section),
    field("duration", "Period of duration", "text", section, { requiredWhen: { field: "perpetual", equals: false } }),
  ];
}

function configuration(entity: FilingConfig["entity"], filingDocument: string, fields: FilingField[], instructions: string[]): FilingConfig {
  const sourceCopy = "https://law.justia.com/codes/new-mexico/chapter-53/article-" + (entity==="LLC"?"19/section-53-19-8/":entity==="Corporation"?"12/section-53-12-2/":"8/section-53-8-31/");
  const allFields = [...fields,
    field("agentConsent","Confirm the registered agent has agreed to serve","authorization","Registered Agent Statement of Acceptance",{sourceUrl:filingHelp}),
    field("acceptanceSigner","Name and capacity of individual or representative signing agent acceptance","text","Registered Agent Statement of Acceptance",{sourceUrl:filingHelp}),
    field("filingContactEmail","Email for filing correspondence","email","Online filing help: registration",{sourceUrl:filingHelp}),
    field("filingAuthorization","Confirm the information is accurate for staff signature review","authorization","Filing wizard review",{sourceUrl:filingHelp}),
  ];
  return {
    jurisdiction: "NM", entity, filingDocument, reviewedAt: "2026-12-13", status: "verified",
    officialSources: [code, stateGuide, portal, filingHelp, sourceCopy], fields:allFields,
    additionalRequirements: [
      ...instructions,
      "Statutory contents checked against the 2025 published code text and December 2024 official Business Online Filing Help. Verified for staff-reviewed statutory intake only; entity-specific authenticated screens were not inspected. New Mexico requires online submission. Staff obtains the signed registered agent acceptance and prepares its PDF upload, confirms all wizard fields and signatures, and checks fees before actual submission. Do not mail a paper application.",
    ],
  };
}

export const newMexico: FilingConfig[] = [
  configuration("LLC", "Articles of Organization", [
    ...common("§ 53-19-8(A)", "§ 53-19-8(B)"),
    field("separatePrincipalOffice", "Is the principal place of business different from the registered office?", "boolean", "§ 53-19-8(B)"),
    field("principalAddress", "Current principal place of business street address", "address", "§ 53-19-8(B)", {
      streetOnly: true, requiredWhen: { field: "separatePrincipalOffice", equals: true },
    }),
    ...limitedDuration("§ 53-19-8(C)"),
    field("hasManager", "Will management be vested to any extent in a manager?", "boolean", "§ 53-19-8(D)"),
    field("singleMemberPermitted", "May the LLC carry on its affairs as a single-member LLC?", "boolean", "§ 53-19-8(E)"),
    field("additionalArticles", "Other provisions to include in the articles", "text", "§ 53-19-8(F)", { required: false }),
    field("organizers", "Organizer legal names", "people", "§ 53-19-9(A)(1)",{min:1}),
  ], ["Include the manager and single-member statements when applicable. Obtain each applicable organizer signature and the agent’s acceptance under § 53-19-9."]),
  configuration("Corporation", "Articles of Incorporation under the Business Corporation Act", [
    ...common("§ 53-12-2(A)(1)", "§ 53-12-2(A)(8)"),
    field("newMexicoName", "Name used in New Mexico, if different", "text", "§ 53-12-2(A)(1)", { required: false }),
    ...limitedDuration("§ 53-12-2(A)(2)"),
    field("purpose", "Corporate purpose", "text", "§ 53-12-2(A)(3)"),
    field("authorizedShares", "Total authorized shares", "number", "§ 53-12-2(A)(4)", { min: 1, integer: true }),
    field("multipleShareClasses", "Will authorized shares be divided into classes?", "boolean", "§ 53-12-2(A)(4)–(5)"),
    field("shareClasses", "Each class designation, share count, preferences, limitations and relative rights", "text", "§ 53-12-2(A)(4)–(5)", {
      requiredWhen: { field: "multipleShareClasses", equals: true },
    }),
    field("hasShareSeries", "Will preferred or special shares be issued in series?", "boolean", "§ 53-12-2(A)(6)"),
    field("shareSeries", "Series designations, variations in rights and preferences, and board authority", "text", "§ 53-12-2(A)(6)", {
      requiredWhen: { field: "hasShareSeries", equals: true },
    }),
    field("preemptiveRightsLimit", "Any provision limiting or denying preemptive rights", "text", "§ 53-12-2(A)(7)", { required: false }),
    field("directors", "Initial consenting directors’ legal names and addresses", "people", "§ 53-12-2(A)(9)", { personAddress: true,min:1 }),
    field("directorConsent","Confirm all named directors consent to serve","authorization","§ 53-12-2(A)(9)"),
    field("otherProvisions","Additional lawful corporate provisions","text","§ 53-12-2(B)–(E)",{required:false}),
    field("incorporators", "Each incorporator’s legal name and address", "people", "§ 53-12-2(A)(10)", { personAddress: true,min:1 }),
  ], ["Obtain signed articles and the registered agent’s acceptance. Review share-class totals, series terms and any special provisions before filing."]),
  configuration("Nonprofit", "Articles of Incorporation under the Nonprofit Corporation Act", [
    ...common("§ 53-8-31(A)(1)", "§ 53-8-31(A)(5)"),
    ...limitedDuration("§ 53-8-31(A)(2)"),
    field("purpose", "Nonprofit corporate purpose", "text", "§ 53-8-31(A)(3)"),
    field("additionalArticles", "Internal affairs or dissolution provisions to include", "text", "§ 53-8-31(A)(4)", { required: false }),
    field("directors", "Initial consenting directors’ names and addresses", "people", "§ 53-8-31(A)(6) and § 53-8-18", { personAddress: true, min: 3 }),
    field("directorConsent","Confirm each named director consents to serve","authorization","§ 53-8-31(A)(6)"),
    field("incorporators", "Each incorporator’s legal name and address", "people", "§ 53-8-31(A)(7)", { personAddress: true,min:1 }),
  ], ["Collect executed articles and acceptance from the individual agent or the corporate agent’s authorized officer under § 53-8-32. Review any applicable tax-exemption provisions."]),
];
