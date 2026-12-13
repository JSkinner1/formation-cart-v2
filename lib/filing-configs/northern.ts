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

const nhPaper = {
 LLC:"https://sos.nh.gov/media/btrcez0p/form_llc-1_-10-2018.pdf",
 Corporation:"https://sos.nh.gov/media/wxjd5w1c/form_11_-10-2018.pdf",
 Nonprofit:"https://www.sos.nh.gov/sites/g/files/ehbemt561/files/documents/2023-12/form_np-1_-07-2016.pdf",
};
const nhl=source(nhPaper.LLC),nhc=source(nhPaper.Corporation),nhn=source(nhPaper.Nonprofit);
function nhBusinessInfo(f:Field):FilingField[]{
 return [
  f("Principal Business Information","principalAddress","Principal office address (defaults to registered office if omitted)","address",optional),
  f("Principal Business Information","mailingAddress","Principal mailing address if different","address",optional),
  f("Principal Business Information","businessPhone","Business phone","text",optional),
  f("Principal Business Information","businessEmail","Business email","email",optional),
  f("Principal Business Information","emailReminder","Request annual report reminder by email?","boolean"),
  f("Business purpose","naics","NAICS code and subcode if known","text",optional),
 ];
}
function nhReviewed(entity:FilingConfig["entity"],title:string,fields:FilingField[],notes:string[]):FilingConfig{
 const base=statutoryIntake("NH",entity,title,fields,notes);
 return {...base,status:"verified",reviewedAt:"2026-12-13",officialSources:[...new Set([...base.officialSources,nhPaper[entity]])]};
}
export const northern: FilingConfig[] = [
 nhReviewed("LLC","Form LLC-1 Certificate of Formation (10/2018)",[
  nhl("FIRST","businessName","New Hampshire LLC legal name"),
  ...nhBusinessInfo(nhl),
  nhl("SECOND","primaryBusiness","Specific nature of primary business or purpose (not merely any lawful activity)"),
  ...newHampshireAgent(nhl,"THIRD",nhLLCAgent,"RSA 304-C:36 I"),
  nhl("FOURTH","management","Management structure","choice",{options:["Member-managed","Manager-managed"]}),
  nhl("Page 2","publicManagersMembers","Managers or members to list publicly, if any (names, business addresses, titles)","people",{...optional,personAddress:true,personTitle:true}),
  nhl("Page 2","authorizedSigners","Signing manager, member or other qualified signer; name and title","people",{min:1,personTitle:true}),
  nhLLCEffective("RSA 304-C:29 II–III","effectiveDate","Delayed effective date if elected","date",optional),
  nhLLCEffective("RSA 304-C:29 II–III","effectiveTime","Delayed effective time if elected","text",optional),
  nhLLC("RSA 304-C:31 II(e)","additionalArticles","Additional provisions if desired","text",optional),
 ],["Official LLC-1 instructions and form reviewed. Staff obtains actual dated signature, reconciles title with management or statutory signing exception, verifies agent eligibility and applies the securities statement. Review any delayed date/time (90-day limit). Form information becomes public. Staff-reviewed document preparation only."]),
 nhReviewed("Corporation","Form 11 Articles of Incorporation (10/2018)",[
  nhc("FIRST","businessName","New Hampshire business corporation legal name"),
  ...nhBusinessInfo(nhc),
  nhc("SECOND","authorizedShares","Total authorized shares","number",positiveInteger),
  nhShares("RSA 293-A:6.01(a)","multipleClasses","More than one share class or series?","boolean"),
  nhShares("RSA 293-A:6.01(a)–(b)","shareTerms","Share class and series names, totals, rights, preferences and limitations","text",whenTrue("multipleClasses")),
  nhc("SECOND","parValueComments","Share type, par value and comments if supplied","text",optional),
  ...newHampshireAgent(nhc,"THIRD",nhCorpAgent,"RSA 293-A:5.01(a)"),
  nhc("FOURTH","purpose","Principal business purpose, if included","text",optional),
  nhc("FIFTH","benefitElection","Elect benefit corporation status?","boolean"),
  nhc("FIFTH","benefitVote","Confirm the required minimum status vote","authorization",whenTrue("benefitElection")),
  nhc("FIFTH","benefitFiscalYear","Benefit corporation fiscal year end (month/day)","text",{...whenTrue("benefitElection"),pattern:"^(?:0[1-9]|1[0-2])/(?:0[1-9]|[12][0-9]|3[01])$"}),
  nhc("Page 2","initialDirectors","Officers and directors to list publicly, if any","people",{...optional,personAddress:true,personTitle:true}),
  nhc("SIXTH","incorporators","All incorporator names and business addresses","people",{min:1,personAddress:true}),
  nhCorp("RSA 293-A:2.02(b)","additionalArticles","Additional lawful articles if desired","text",optional),
 ],["Official Form 11 and instructions reviewed. Staff obtains every incorporator signature and date, verifies stock rights and totals, checks benefit corporation purpose and vote when elected, and preserves securities statement. Public-record filing; professional entities require separate review."]),
 nhReviewed("Nonprofit","Form NP-1 Articles of Agreement (7/2016)",[
  nhn("FIRST","businessName","Nonprofit corporation legal name"),
  nhn("SECOND","purpose","Object and purpose of the corporation"),
  nhn("THIRD","membership","Provisions for membership and participation"),
  nhn("FOURTH","dissolution","Disposition of assets and priority of shareholder or member rights on dissolution"),
  nhn("FIFTH","businessAddress","New Hampshire principal business street address","address",{addressState:"NH",streetOnly:true}),
  nhn("FIFTH","mailingAddress","Principal mailing address if different","address",optional),
  nhn("FIFTH","businessEmail","Business email if supplied","email",optional),
  nhn("FIFTH","emailReminder","Request nonprofit report reminder by email?","boolean"),
  nhn("SIXTH","issuesCapitalOrCertificates","Will there be capital stock, shares or membership certificates?","boolean"),
  nhn("SIXTH","capitalOrCertificateTerms","Amount of capital stock or number of shares or membership certificates","text",whenTrue("issuesCapitalOrCertificates")),
  nhn("SIXTH","redemptionTerms","Retirement, reacquisition and redemption provisions","text",whenTrue("issuesCapitalOrCertificates")),
  nhn("SEVENTH","liabilityProvisions","Optional director/officer liability provisions (staff inserts NONE if omitted)","text",optional),
  nhn("EIGHTH","associates","Names and postal addresses of at least five persons of lawful age","people",{min:5,personAddress:true}),
 ],["Official Form NP-1 reviewed. Obtain actual signatures of at least five associates. Under RSA 292:4–5 file a copy with the clerk of the municipality of the corporate mailing address and confirm the $5 local charge. Review tax-exemption provisions. All submitted details become public."]),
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
    vtLLC("11 V.S.A. § 4023(b)(2)", "initialPrincipals", "Owners, officers or other principals to list in articles, if any (names, roles, addresses)", "people", {...optional,personAddress:true,personTitle:true}),
    vtLLC("11 V.S.A. § 4023(b)(2)", "principalEmails", "Email addresses of any listed principals, identified by name", "text", optional),
    vtLLC("11 V.S.A. § 4023(b)", "additionalArticles", "Other permitted provisions for the articles of organization", "text", optional),
  ], [
    "Include a statement if the company will have no members at filing. If L3C status is elected, review the separate low-profit requirements and naming rules.",
    "Obtain execution by a qualified signer. The current statutes include the July 2025 amendments. Reconcile the authenticated portal fields or use the permitted paper submission route before actual filing.",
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
    "Obtain the required signer execution and reconcile the authenticated portal fields or permitted paper submission route before actual filing.",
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
    "Review any federal tax-exemption clauses and reconcile the authenticated portal or permitted paper submission route before actual filing.",
  ]),
].map(record=>{
 if(record.jurisdiction!=="VT")return record;
 const guide="https://sos.vermont.gov/business-services/business-filings/domestic-formation/"+(record.entity==="LLC"?"llc":record.entity==="Corporation"?"profit-corporation":"nonprofit-corporation");
 return {...record,status:"verified" as const,reviewedAt:"2026-12-13",officialSources:[...new Set([...record.officialSources,guide,"https://sos.vermont.gov/business-services/business-filings/domestic-formation"])],additionalRequirements:[...record.additionalRequirements,"Statutory contents reviewed against Vermont legislature's current 2026 session compilation and official domestic formation guidance. Verified for staff-reviewed statutory intake only; entity-specific authenticated portal screens and requested paper form have not been inspected. Staff confirms all required portal fields before filing."]};
});
