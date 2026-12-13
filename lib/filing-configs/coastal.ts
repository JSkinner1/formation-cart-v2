import type { FilingConfig, FilingField } from "../filing-schema";

const reviewedAt = "2026-12-09";

function sourceFields(sourceUrl: string) {
  return (
    id: string, label: string, type: FilingField["type"], sourceSection: string,
    options: Partial<FilingField> = {},
  ): FilingField => ({ id, label, type, sourceUrl, sourceSection, required: true, ...options });
}

function californiaCore(source: string, physicalOffice: string) {
  const field = sourceFields(source);
  return [
    field("businessName", "Proposed legal name", "text", "Item 1"),
    field("principalAddress", physicalOffice, "address", "Item 2a", { streetOnly: true }),
    field("mailingAddress", "Initial mailing address, if different", "address", "Item 2b", { required: false }),
    field("agentType", "Agent for service of process", "choice", "Item 3", { options: ["Individual", "Registered corporation"] }),
    field("agentName", "California agent’s full legal name", "text", "Item 3a", {
      requiredWhen: { field: "agentType", equals: "Individual" },
    }),
    field("agentAddress", "California agent’s street address", "address", "Item 3b", {
      requiredWhen: { field: "agentType", equals: "Individual" }, addressState: "CA", streetOnly: true,
    }),
    field("corporateAgent", "Registered corporate agent’s exact name", "text", "Item 3c", {
      requiredWhen: { field: "agentType", equals: "Registered corporation" },
      help: "Use the exact name registered with the California Secretary of State. Obtain the agent’s approval first.",
    }),
  ];
}

const californiaLLC = "https://bpd.cdn.sos.ca.gov/llc/forms/llc-1.pdf";
const californiaStock = "https://bpd.cdn.sos.ca.gov/corp/pdf/articles/arts-gs.pdf";
const californiaPublic = "https://bpd.cdn.sos.ca.gov/corp/pdf/articles/arts-pb.pdf";
const californiaMutual = "https://bpd.cdn.sos.ca.gov/corp/pdf/articles/arts-mu.pdf";
const californiaReligious = "https://bpd.cdn.sos.ca.gov/corp/pdf/articles/arts-re.pdf";
const llc = sourceFields(californiaLLC);
const stock = sourceFields(californiaStock);
const nonprofit = sourceFields(californiaPublic);
const mutual = sourceFields(californiaMutual);
const religious = sourceFields(californiaReligious);

const ca: FilingConfig[] = [
  {
    jurisdiction: "CA", entity: "LLC", status: "verified", reviewedAt,
    filingDocument: "Articles of Organization, LLC-1 (rev. 11/2023)",
    officialSources: [californiaLLC],
    fields: [
      ...californiaCore(californiaLLC, "Initial principal office street address"),
      llc("management", "Management structure", "choice", "Item 4", {
        options: ["One manager", "More than one manager", "All LLC members"],
      }),
      llc("organizers", "Organizer legal names", "people", "Item 6"),
    ],
    additionalRequirements: [
      "Use the statutory purpose statement in item 5. Include the LLC identifier specified in item 1.",
      "Obtain the organizer’s signed certification and attach any additional organizer signatures as directed in item 6.",
    ],
  },
  {
    jurisdiction: "CA", entity: "Corporation", status: "verified", reviewedAt,
    filingDocument: "Articles of Incorporation of a General Stock Corporation, ARTS-GS (rev. 11/2024)",
    officialSources: [californiaStock],
    fields: [
      ...californiaCore(californiaStock, "Initial street address of corporation"),
      stock("authorizedShares", "Authorized shares of the single class", "number", "Item 4", { integer: true, min: 1 }),
      stock("incorporators", "Incorporator legal names", "people", "Item 6"),
    ],
    additionalRequirements: [
      "Use the general stock corporation’s statutory purpose statement in item 5.",
      "The standard ARTS-GS form authorizes one share class. Route other share structures, professional corporations and entities requiring custom articles to staff.",
      "Obtain each incorporator’s signature before filing.",
    ],
  },
  {
    jurisdiction: "CA", entity: "Nonprofit", status: "verified", reviewedAt,
    filingDocument: "Nonprofit Articles of Incorporation, ARTS-PB-501(c)(3), ARTS-MU or ARTS-RE",
    officialSources: [californiaPublic, californiaMutual, californiaReligious],
    fields: [
      nonprofit("nonprofitSubtype", "California nonprofit corporation type", "choice", "Form instructions", {
        options: ["Public benefit", "Mutual benefit", "Religious"],
      }),
      ...californiaCore(californiaPublic, "Initial street address of corporation"),
      nonprofit("publicBenefitPurposeType", "Public benefit purpose designation", "choice", "Item 4a", {
        options: ["Public", "Charitable", "Public and charitable"],
        requiredWhen: { field: "nonprofitSubtype", equals: "Public benefit" },
      }),
      nonprofit("publicBenefitPurpose", "Specific public benefit purpose", "text", "Items 4b and 5", {
        requiredWhen: { field: "nonprofitSubtype", equals: "Public benefit" },
        help: "Required for filings seeking tax exemption using this form. Staff will confirm the purpose and tax provisions before filing.",
      }),
      mutual("mutualBenefitPurpose", "Specific mutual benefit purpose for tax-exemption provisions", "text", "Item 5a", {
        required: false, requiredWhen: { field: "nonprofitSubtype", equals: "Mutual benefit" },
      }),
      religious("religiousPurpose", "Specific religious purpose for tax-exemption provisions", "text", "Item 5a", {
        required: false, requiredWhen: { field: "nonprofitSubtype", equals: "Religious" },
      }),
      nonprofit("incorporators", "Incorporator legal names", "people", "Item 6"),
    ],
    additionalRequirements: [
      "Use the form for the selected subtype and retain its required purpose language. Staff must confirm which additional tax-exemption statements apply.",
      "Route exemptions outside the selected form’s provisions and custom articles to staff for preparation.",
      "Obtain each incorporator’s signature before filing. Omit titles in the signature block.",
    ],
  },
];

function floridaStatute(chapter: string, section: string) {
  return `https://www.leg.state.fl.us/Statutes/index.cfm?App_mode=Display_Statute&URL=0600-0699/${chapter}/Sections/${chapter}.${section}.html`;
}

const floridaLLC = floridaStatute("0605", "0201");
const floridaStock = floridaStatute("0607", "0202");
const floridaNonprofit = floridaStatute("0617", "0202");

const fl: FilingConfig[] = ([
  ["LLC", floridaLLC, "fl-llc", "Articles of Organization"],
  ["Corporation", floridaStock, "fl-profit-corporation", "Profit Corporation Articles of Incorporation"],
  ["Nonprofit", floridaNonprofit, "fl-nonprofit-corporation", "Not for Profit Articles of Incorporation"],
] as const).map(([entity, law, path, filingDocument]) => {
  const instructions = `https://dos.fl.gov/sunbiz/start-business/efile/${path}/instructions/`;
  const field = sourceFields(law);
  const online = sourceFields(instructions);
  const isLLC = entity === "LLC";
  const chapter = isLLC ? "0605" : entity === "Corporation" ? "0607" : "0617";
  const effectiveDateLaw = floridaStatute(chapter, isLLC ? "0207" : "0123");
  const boardLaw = floridaStatute("0617", "0803");
  const dateField = sourceFields(effectiveDateLaw);
  const boardField = sourceFields(boardLaw);
  return {
    jurisdiction: "FL", entity, status: "verified", reviewedAt: "2026-12-13", filingDocument,
    officialSources: [law, instructions, effectiveDateLaw, ...(entity === "Nonprofit" ? [boardLaw] : [])],
    fields: [
      field("businessName", "Proposed legal name", "text", "Required articles contents"),
      field("principalAddress", "Principal office street address", "address", "Principal office provision", { streetOnly: true }),
      online("mailingAddress", "Mailing address if different from the principal office", "address", "Mailing Address", { required: false }),
      field("agentName", "Initial registered agent’s legal name", "text", "Registered agent provision"),
      field("agentAddress", "Florida registered office street address", "address", "Registered office provision", { addressState: "FL", streetOnly: true }),
      online("agentSigner", "Registered agent or authorized representative who will sign", "text", "Registered Agent’s Signature"),
      online("agentConsent", "Confirm the registered agent has agreed to serve", "authorization", "Registered Agent’s Signature"),
      ...(entity !== "Nonprofit" ? [
        online("professionalEntity", "Is this a professional entity?", "boolean", "Entity Purpose"),
        online("professionalPurpose", "Single specific licensed professional purpose", "text", "Entity Purpose", { requiredWhen: { field: "professionalEntity", equals: true } }),
      ] : []),
      ...(isLLC ? [
        field("management", "Management structure disclosed in the articles", "choice", "§ 605.0201(3)", {
          required: false, options: ["Manager-managed", "Member-managed"],
        }),
        online("managers", "Managers (MGR) and addresses, if included", "people", "Manager/Authorized Representative", { required: false, personAddress: true }),
        online("filingRepresentatives", "Authorized representatives (AR) and addresses, if included", "people", "Manager/Authorized Representative", { required: false, personAddress: true }),
        online("llcPurpose", "Ordinary LLC purpose, if desired", "text", "Limited Liability Company Purpose", { required: false, requiredWhen: { field: "professionalEntity", equals: false } }),
        field("authorizedRepresentatives", "Authorized organizers who will sign", "people", "§ 605.0201(1), (4)"),
      ] : [
        field("incorporators", "Each incorporator’s legal name and address", "people", "Incorporator provision", { personAddress: true }),
        field("purpose", "Corporate purpose", "text", "Purpose provision", { required: entity === "Nonprofit" }),
        online("officers", "Initial officers, if listed", "people", "Officer/Director", {
          required: false, personAddress: true, personTitle: true,
        }),
        online("directors", "Initial individual directors, if listed", "people", "Officer/Director", { required: false, personAddress: true, min: entity === "Nonprofit" ? 3 : 1 }),
      ]),
      ...(entity === "Corporation" ? [
        field("authorizedShares", "Number of authorized shares", "number", "§ 607.0202(1)(c)", { integer: true, min: 1 }),
      ] : []),
      ...(entity === "Nonprofit" ? [
        field("directorSelection", "Where will the method of electing or appointing directors appear?", "choice", "§ 617.0202(1)(d)", { options: ["Articles", "Bylaws"] }),
        online("directorMethod", "Method for electing or appointing directors (e.g., as specified in bylaws)", "text", "Manner of Election"),
        field("corporatePowerLimitations", "Limitations on corporate powers, if applicable", "text", "§ 617.0202(1)(e)", { required: false }),
        boardField("seeking501c3", "Will the corporation seek federal 501(c)(3) exemption?", "boolean", "§ 617.0803"),
        boardField("planned501c3BoardSize", "Planned number of directors for 501(c)(3) governance", "number", "§ 617.0803", {
          integer: true, min: 3, requiredWhen: { field: "seeking501c3", equals: true },
        }),
      ] : []),
      dateField("effectiveDate", "Alternate effective date, if requested", "date", isLLC ? "§ 605.0207" : `§ ${Number(chapter)}.0123`, {
        required: false, help: "Staff will confirm the date against the filing date. Initial articles allow up to five business days before filing or up to 90 days after filing.",
      }),
      online("correspondenceName", "Correspondence contact name", "text", "Correspondence Name and Email"),
      online("correspondenceEmail", "Correspondence email", "email", "Correspondence Name and Email"),
      online("requestCertificateOfStatus", "Request optional certificate of status?", "boolean", "Certificate of Status", { required: false }),
      online("requestCertifiedCopy", "Request optional certified copy?", "boolean", "Certified Copy", { required: false }),
    ],
    additionalRequirements: [
      "Obtain written acceptance from the registered agent and the authorized organizer or incorporator signatures.",
      "Official Sunbiz published filing instructions reviewed December 13, 2026. Staff reconcile any live portal details, professional eligibility and actual signatures before filing. Optional certificates and copies require separate quote approval; no automatic charges. LLC members are not to be entered in the published manager/authorized representative section.",
      ...(entity === "Nonprofit" ? ["Review applicable tax-exemption language and solicitation registration separately."] : []),
    ],
  };
});

export const coastal = [...ca, ...fl];
