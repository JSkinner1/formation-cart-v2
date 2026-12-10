import type { FilingConfig } from "../filing-schema";

const law = "https://pub.njleg.state.nj.us/Bills/2012/PL12/50_.PDF";
const portal = "https://www.njportal.com/DOR/BusinessFormation/Home/Welcome";

export const newJersey: FilingConfig[] = [{
  jurisdiction: "NJ", entity: "LLC", filingDocument: "Business Formation – Certificate of Formation",
  officialSources: [law, portal], status: "unverified", reviewedAt: "2026-12-09",
  fields: [
    { id: "businessName", label: "Proposed LLC legal name", type: "text", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(1) and C.42:2C-8" },
    { id: "agentName", label: "Initial registered agent’s legal name", type: "text", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(2)" },
    { id: "agentAddress", label: "New Jersey initial registered office street address", type: "address", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(2)", addressState: "NJ", streetOnly: true },
    { id: "registeredOfficeMailing", label: "Initial registered office mailing address", type: "address", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(b)(2)" },
    { id: "organizers", label: "Organizer legal names", type: "people", required: true, sourceUrl: law, sourceSection: "C.42:2C-18(a), C.42:2C-21(a)(2)" },
    { id: "effectiveDate", label: "Requested delayed effective date, if any", type: "date", required: false, sourceUrl: law, sourceSection: "C.42:2C-22(c)" },
    { id: "additionalProvisions", label: "Other provisions to include in the certificate", type: "text", required: false, sourceUrl: law, sourceSection: "C.42:2C-18(c)" },
  ],
  additionalRequirements: [
    "Confirm that the LLC will have at least one member and obtain the required organizer signature.",
    "Confirm the current Business Formation portal prompts and any additional required agent, contact or filing information.",
  ],
}];
