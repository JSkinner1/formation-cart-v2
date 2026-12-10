import type { FilingConfig, FilingField } from "../filing-schema";

type FieldOptions = Partial<Omit<FilingField, "id" | "label" | "type" | "sourceUrl" | "sourceSection">>;
type Field = (
  section: string, id: string, label: string, type?: FilingField["type"], options?: FieldOptions,
) => FilingField;

const optional = { required: false };
const positiveInteger = { integer: true, min: 1 };
const whenTrue = (field: string) => ({ requiredWhen: { field, equals: true } });
const nhForms = "https://www.sos.nh.gov/corporations-0/forms-and-fees";
const vtPortal = "https://bizfilings.vermont.gov/online/BusinessInquire/";
const vtAgentLaw = "https://legislature.vermont.gov/statutes/section/11/015/01655";

function source(sourceUrl: string): Field {
  return (sourceSection, id, label, type = "text", options = {}) => ({
    id, label, type, required: true, sourceUrl, sourceSection, ...options,
  });
}

function statutoryIntake(
  jurisdiction: "NH" | "VT", entity: FilingConfig["entity"], filingDocument: string,
  fields: FilingField[], additionalRequirements: string[],
): FilingConfig {
  return {
    jurisdiction, entity, filingDocument, fields, additionalRequirements,
    status: "unverified",
    reviewedAt: "2026-12-09",
    officialSources: [...new Set([...fields.map(field => field.sourceUrl), jurisdiction === "NH" ? nhForms : vtPortal])],
  };
}

const nhLLC = source("https://gc.nh.gov/rsa/html/XXVIII/304-C/304-C-31.htm");
const nhLLCAgent = source("https://gc.nh.gov/rsa/html/XXVIII/304-C/304-C-36.htm");
const nhCorp = source("https://gc.nh.gov/rsa/html/XXVII/293-A/293-A-202.htm");
const nhCorpAgent = source("https://gc.nh.gov/rsa/html/XXVII/293-A/293-A-501.htm");
const nhShares = source("https://gc.nh.gov/rsa/html/XXVII/293-A/293-A-601.htm");
const nhNonprofit = source("https://gc.nh.gov/rsa/html/XXVII/292/292-2.htm");
const nhNonprofitAssociates = source("https://gc.nh.gov/rsa/html/XXVII/292/292-1.htm");
const nhNonprofitRecording = source("https://gc.nh.gov/rsa/html/XXVII/292/292-4.htm");
const nhLLCEffective = source("https://gc.nh.gov/rsa/html/XXVIII/304-C/304-C-29.htm");
const vtLLC = source("https://legislature.vermont.gov/statutes/section/11/025/04023");
const vtLLCSigning = source("https://legislature.vermont.gov/statutes/section/11/025/04025");
const vtCorp = source("https://legislature.vermont.gov/statutes/section/11A/002/00002.02");
const vtNonprofit = source("https://legislature.vermont.gov/statutes/section/11B/002/00002.02");
const vtAgent = source(vtAgentLaw);

function newHampshireAgent(field: Field, section: string, eligibility: Field, eligibilitySection: string): FilingField[] {
  return [
    field(section, "agentName", "Initial registered agent legal name"),
    field(section, "agentAddress", "New Hampshire registered office and agent street address", "address", {
      addressState: "NH", streetOnly: true,
    }),
    eligibility(eligibilitySection, "agentType", "Registered agent type", "choice", {
      options: ["New Hampshire resident individual", "Eligible corporation", "Eligible LLC", "Eligible LLP"],
      help: "The agent's qualifying office must be the same as the registered office.",
    }),
  ];
}

function vermontAgent(field: Field, section: string): FilingField[] {
  return [
    field(section, "agentName", "Initial agent for service of process legal name"),
    field(section, "agentAddress", "Initial agent's Vermont street address", "address", { addressState: "VT", streetOnly: true }),
    vtAgent("11 V.S.A. § 1655(a)", "agentEmail", "Agent for service of process email address", "email"),
    vtAgent("11 V.S.A. § 1655(a)", "agentType", "Agent type", "choice", {
      options: ["Vermont resident individual", "Business authorized in Vermont"],
      help: "A business agent must have a place of business in Vermont.",
    }),
    vtAgent("11 V.S.A. § 1655(b)", "agentConsent", "The designated agent has consented to serve", "authorization"),
  ];
}

export const northern: FilingConfig[] = [
  statutoryIntake("NH", "LLC", "Certificate of Formation — RSA 304-C:31", [
    nhLLC("RSA 304-C:31 II(a)", "businessName", "New Hampshire limited liability company legal name"),
    ...newHampshireAgent(nhLLC, "RSA 304-C:31 II(b)", nhLLCAgent, "RSA 304-C:36 I"),
    nhLLC("RSA 304-C:31 II(c)", "primaryBusiness", "Nature of the primary business or purpose"),
    nhLLC("RSA 304-C:31 II(d)", "management", "Management structure", "choice", {
      options: ["Member-managed", "Manager-managed"],
    }),
    nhLLC("RSA 304-C:31 I", "authorizedSigners", "Authorized persons delivering the certificate", "people", { min: 1 }),
    nhLLCEffective("RSA 304-C:29 II–III", "effectiveDate", "Delayed effective date, if elected", "date", {
      ...optional, help: "Choose a date no more than 90 days after the filing date.",
    }),
    nhLLCEffective("RSA 304-C:29 II–III", "effectiveTime", "Delayed effective time, if elected", "text", optional),
    nhLLC("RSA 304-C:31 II(e)", "additionalArticles", "Other matters the members or managers elect to include", "text", optional),
  ], [
    "Check the current Secretary of State paper form and QuickStart prompts, including contact and signer requirements, before enabling submission.",
    "Obtain the authorized execution of the certificate. Confirm any delayed effective date and time under RSA 304-C:29.",
  ]),
  statutoryIntake("NH", "Corporation", "Articles of Incorporation — RSA 293-A:2.02", [
    nhCorp("RSA 293-A:2.02(a)(1)", "businessName", "New Hampshire business corporation legal name"),
    nhCorp("RSA 293-A:2.02(a)(2)", "authorizedShares", "Total number of authorized shares", "number", positiveInteger),
    nhShares("RSA 293-A:6.01(a)", "multipleClasses", "Will more than one share class or series be authorized?", "boolean"),
    nhShares("RSA 293-A:6.01(a)–(b)", "shareTerms", "Class and series designations, share totals, preferences, rights and limitations", "text", {
      ...whenTrue("multipleClasses"),
      help: "Identify the classes or series with unlimited voting rights and those entitled to net assets at dissolution.",
    }),
    ...newHampshireAgent(nhCorp, "RSA 293-A:2.02(a)(3)", nhCorpAgent, "RSA 293-A:5.01(a)"),
    nhCorp("RSA 293-A:2.02(a)(4)", "incorporators", "All incorporator names and addresses", "people", { min: 1, personAddress: true }),
    nhCorp("RSA 293-A:2.02(b)(1)", "initialDirectors", "Initial director names and addresses, if included", "people", { ...optional, personAddress: true }),
    nhCorp("RSA 293-A:2.02(b)(2)(i)", "purpose", "Specific corporate purpose, if included", "text", optional),
    nhCorp("RSA 293-A:2.02(b)(2)–(5)", "additionalArticles", "Other elected lawful articles, including any par value", "text", optional),
  ], [
    "Check the current Secretary of State paper form and QuickStart prompts before enabling submission.",
    "Confirm authorized share totals and all class rights. Obtain the required execution of the articles.",
  ]),
  statutoryIntake("NH", "Nonprofit", "Articles of Agreement — RSA 292:2", [
    nhNonprofit("RSA 292:2 I", "businessName", "Nonprofit corporation legal name"),
    nhNonprofit("RSA 292:2 II", "purpose", "Object for which the corporation is being established"),
    nhNonprofit("RSA 292:2 II-a", "membership", "Membership and participation criteria and procedures"),
    nhNonprofit("RSA 292:2 III", "dissolution", "Distribution of assets on dissolution and priority of shareholder or member rights"),
    nhNonprofit("RSA 292:2 IV", "businessAddress", "Address where the corporation will carry on its activities", "address"),
    nhNonprofitRecording("RSA 292:4", "mailingAddress", "Corporate mailing address used to determine where to record a copy locally", "address"),
    nhNonprofit("RSA 292:2 V", "issuesCapitalOrCertificates", "Will there be capital stock, shares or membership certificates?", "boolean"),
    nhNonprofit("RSA 292:2 V", "capitalOrCertificateTerms", "Amount of capital stock or number of shares or membership certificates", "text", whenTrue("issuesCapitalOrCertificates")),
    nhNonprofit("RSA 292:2 V", "redemptionTerms", "Retirement, reacquisition and redemption provisions", "text", whenTrue("issuesCapitalOrCertificates")),
    nhNonprofit("RSA 292:2 V-a", "liabilityProvisions", "Optional limits on director or officer liability", "text", optional),
    nhNonprofitAssociates("RSA 292:1 and RSA 292:2 VI", "associates", "Names and postal addresses of the people associating to form the nonprofit", "people", {
      min: 5, personAddress: true, help: "List at least five persons of lawful age.",
    }),
  ], [
    "Obtain the signature of each person associating to form the corporation. Check the current Secretary of State form and filing instructions before enabling submission.",
    "After filing with the Secretary of State, file a copy of the articles with the clerk of the municipality where the corporate mailing address is located. RSA 292:5 sets the local charge at $5.",
    "Review the purpose and dissolution provisions for the organization's chosen federal tax treatment.",
  ]),
  statutoryIntake("VT", "LLC", "Articles of Organization — 11 V.S.A. § 4023", [
    vtLLC("11 V.S.A. § 4023(a)(1)", "businessName", "Vermont limited liability company legal name"),
    vtLLC("11 V.S.A. § 4023(a)(2)", "designatedOffice", "Initial designated office address", "address", {
      help: "The designated office is used for notifications and may be located outside Vermont.",
    }),
    ...vermontAgent(vtLLC, "11 V.S.A. § 4023(a)(3)"),
    vtLLC("11 V.S.A. § 4023(a)(4)", "organizers", "All organizer names and addresses", "people", { min: 1, personAddress: true }),
    vtLLC("11 V.S.A. § 4023(a)(5)", "hasMembers", "Will the company have members at the time of filing?", "boolean"),
    vtLLC("11 V.S.A. § 4023(a)(6)", "lowProfitLLC", "Will the company be a low-profit limited liability company (L3C)?", "boolean"),
    vtLLCSigning("11 V.S.A. § 4025(a)–(b)", "organizerSigner", "Authorized signer name and capacity"),
    vtLLC("11 V.S.A. § 4023(b)", "additionalArticles", "Other permitted provisions for the articles of organization", "text", optional),
  ], [
    "Include a statement if the company will have no members at filing. If L3C status is elected, review the separate low-profit requirements and naming rules.",
    "Obtain execution by a qualified signer. Confirm the Secretary of State's current online fields and filing instructions before enabling submission.",
  ]),
  statutoryIntake("VT", "Corporation", "Articles of Incorporation — 11A V.S.A. § 2.02", [
    vtCorp("11A V.S.A. § 2.02(a)(1)", "businessName", "Vermont business corporation legal name"),
    vtCorp("11A V.S.A. § 2.02(a)(3)", "authorizedShares", "Total number of authorized shares", "number", positiveInteger),
    vtCorp("11A V.S.A. § 2.02(a)(2)", "hasShareClasses", "Will the authorized stock be divided into share classes?", "boolean"),
    vtCorp("11A V.S.A. § 2.02(a)(2)", "shareClasses", "Share class designations and share totals for each class", "text", whenTrue("hasShareClasses")),
    vtCorp("11A V.S.A. § 2.02(a)(6)", "votingClasses", "Class or classes with unlimited voting rights"),
    vtCorp("11A V.S.A. § 2.02(a)(7)", "dissolutionClasses", "Class or classes entitled to receive net assets upon dissolution"),
    ...vermontAgent(vtCorp, "11A V.S.A. § 2.02(a)(4)"),
    vtCorp("11A V.S.A. § 2.02(a)(5)", "incorporators", "All incorporator names and addresses", "people", { min: 1, personAddress: true }),
    vtCorp("11A V.S.A. § 2.02(b)(1)", "initialPrincipals", "Initial directors or other principals, if listed", "people", { ...optional, personAddress: true }),
    vtCorp("11A V.S.A. § 2.02(b)", "additionalArticles", "Other elected lawful articles, including specific corporate purposes if desired", "text", optional),
  ], [
    "Confirm that the share totals and voting and liquidation rights match the final articles.",
    "Confirm the Secretary of State's current online fields and required signer execution before enabling submission.",
  ]),
  statutoryIntake("VT", "Nonprofit", "Articles of Incorporation — 11B V.S.A. § 2.02", [
    vtNonprofit("11B V.S.A. § 2.02(a)(1)", "businessName", "Vermont nonprofit corporation legal name"),
    vtNonprofit("11B V.S.A. § 2.02(a)(2)", "benefitType", "Nonprofit classification", "choice", {
      options: ["Public benefit corporation", "Mutual benefit corporation"],
    }),
    ...vermontAgent(vtNonprofit, "11B V.S.A. § 2.02(a)(3)"),
    vtNonprofit("11B V.S.A. § 2.02(a)(4)", "incorporators", "All incorporator names and addresses", "people", { min: 1, personAddress: true }),
    vtNonprofit("11B V.S.A. § 2.02(a)(5)", "hasMembers", "Will the corporation have members?", "boolean"),
    vtNonprofit("11B V.S.A. § 2.02(a)(6)", "dissolution", "Provisions for distribution of assets on dissolution"),
    vtNonprofit("11B V.S.A. § 2.02(b)(1)", "purpose", "Purpose, if stated in the articles", "text", optional),
    vtNonprofit("11B V.S.A. § 2.02(b)(2)", "initialDirectors", "Initial directors, if named in the articles", "people", { ...optional, personAddress: true }),
    vtNonprofit("11B V.S.A. § 2.02(b)(3)–(4)", "additionalArticles", "Other elected lawful articles", "text", optional),
  ], [
    "Obtain signatures from every incorporator and every director named in the articles under 11B V.S.A. § 2.02(c).",
    "Review any federal tax-exemption clauses and confirm the Secretary of State's current online fields before enabling submission.",
  ]),
];
