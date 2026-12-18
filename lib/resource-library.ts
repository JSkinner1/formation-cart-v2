import "server-only";
import {findMemberIntake,requireIntakeMember,IntakeError} from "@/lib/formation-cms";
import {PACKAGE_NAMES} from "@/lib/pricing";
import {canAccessResource,lockedResourceEntitlement,type ResourceTier as Tier} from "@/lib/resource-entitlement-policy";
type Resource={id:string;title:string;description:string;tier:Tier;category:string;body:string};
const resources:Resource[]=[
 {id:"formation-preparation",title:"Business formation preparation checklist",description:"Organize the information needed to start your application.",tier:"preview",category:"Getting started",body:`# Business formation preparation checklist
- [ ] Choose your proposed legal name and alternatives.
- [ ] Select your formation jurisdiction and entity type.
- [ ] Identify the principal business address and registered agent.
- [ ] Gather owner, organizer or incorporator information.
- [ ] Identify management roles and ownership arrangements.
- [ ] Review the official state-specific questions in your application.
- [ ] Confirm the itemized quote and any unresolved filing charges.
- [ ] Review and submit the application.
- [ ] Retain official filing documents once available.

Do not put Social Security numbers, bank credentials or card details in this worksheet. This is an organizational aid, not a filing form.`},
 {id:"startup-budget",title:"Startup budget worksheet",description:"Separate formation costs from ongoing operating expenses.",tier:"preview",category:"Finance",body:`# Startup budget worksheet
Business name: __________
Planning period: __________

| Expense | Estimated | Actual |
|---|---:|---:|
| Formation package | | |
| Government filing fees | | |
| Registered agent | | |
| Permits and licenses | | |
| Insurance | | |
| Website and software | | |
| Equipment and supplies | | |
| Marketing | | |
| Working capital reserve | | |

Total one-time costs: ______
Monthly recurring expenses: ______
Available cash: ______
Estimated cash remaining after setup: ______

Use confirmed prices for commitments. Do not assume grants, credit approval or financing.`},
 {id:"business-records",title:"Business records organizer",description:"Keep your formation, tax and operational documents organized.",tier:"preview",category:"Organization",body:`# Business records organizer
Create a restricted folder for each category:
- Formation certificates and amendments
- Governance documents and signed resolutions
- Tax correspondence and EIN confirmation
- Licenses, permits and renewal notices
- Bank and insurance records
- Contracts, invoices and receipts
- Compliance calendar and evidence of filings

Record each document's title, issuer, date, version and next action. Restrict access to people who need it. Avoid sharing tax identification documents by unsecured email.`},
 {id:"owner-decisions",title:"Ownership and management planning worksheet",description:"Prepare governance decisions before drafting entity documents.",tier:"starter",category:"Governance",body:`# Ownership and management planning worksheet
Business: ______
Participants and intended roles: ______
Proposed ownership percentages or membership arrangements: ______
Initial contributions and timing: ______
Decision-making authority: ______
Ordinary and major decision approval process: ______
Financial reporting responsibilities: ______
Exit, transfer and dispute resolution topics: ______
Questions for a qualified adviser: ______

This is not an operating agreement, bylaws or binding contract. Have entity-specific governing documents reviewed before signing.`},
 {id:"service-agreement-brief",title:"Service agreement preparation template",description:"Gather the terms for a customer or vendor agreement.",tier:"starter",category:"Contracts",body:`# Service agreement preparation template
Parties and legal names: ______
Scope and deliverables: ______
Timeline and acceptance criteria: ______
Fees, payment milestones and expenses: ______
Change request procedure: ______
Confidential information: ______
Intellectual property and usage rights: ______
Cancellation and dispute resolution topics: ______
Applicable law and professional review: ______

Use this brief to prepare an agreement with a qualified professional. It is not a ready-to-sign contract.`},
 {id:"banking-readiness",title:"Business banking and credit readiness guide",description:"Organize questions and documents before applying for a business account.",tier:"starter",category:"Banking and credit",body:`# Banking and credit readiness
- Gather your formation confirmation, governing documents and tax identification documentation as requested by the bank.
- Identify authorized signers and ownership information.
- Compare monthly fees, minimum balances, transaction costs, cash handling and online access.
- Ask about credit underwriting, guarantees, reporting, rates and repayment terms.
- Record actual offers separately from advertised rates.
- Track application dates and required follow-up.

Requirements vary by institution. This guide does not guarantee approval or recommend borrowing without reviewing costs.`},
 {id:"compliance-calendar",title:"Business compliance calendar worksheet",description:"Track government deadlines and evidence of completion.",tier:"pro",category:"Compliance",body:`# Compliance calendar worksheet
| Obligation | Jurisdiction or agency | Official source | Due date | Responsible person | Completed | Receipt |
|---|---|---|---|---|---|---|
| Initial filing follow-up | | | | | | |
| Annual or periodic report | | | | | | |
| Registered agent review | | | | | | |
| Tax filing review | | | | | | |
| License renewal | | | | | | |
| Insurance renewal | | | | | | |

Confirm the obligations and actual dates with official agencies or qualified advisers. This blank calendar does not establish legal deadlines.`},
 {id:"operations-playbook",title:"Business operations playbook template",description:"Create repeatable procedures for daily work.",tier:"pro",category:"Operations",body:`# Operations playbook
Procedure name: ______
Purpose and owner: ______
Trigger and required inputs: ______
Step-by-step procedure: ______
Approval points: ______
Quality checks: ______
Exceptions and escalation: ______
Records retained: ______
Review date and responsible person: ______

Repeat for sales, customer onboarding, invoicing, complaints, data security and vendor management.`},
 {id:"cash-flow-planner",title:"Monthly cash flow planner",description:"Plan and monitor cash inflows, expenses and reserves.",tier:"pro",category:"Finance",body:`# Monthly cash flow planner
Opening cash: ______
Expected customer receipts: ______
Other confirmed inflows: ______
Payroll and contractor costs: ______
Rent, utilities and subscriptions: ______
Supplier and operating costs: ______
Taxes and debt payments: ______
Closing cash = opening cash + inflows - outflows.
Minimum reserve target: ______
Cash shortfall and corrective action: ______

Track actual payments and update projections monthly. Do not count unapproved financing as available cash.`},
 {id:"brand-partnership-brief",title:"Brand partnership agreement brief",description:"Define deliverables, compensation and usage rights before signing.",tier:"creator",category:"Creator business",body:`# Brand partnership agreement brief
Creator and brand: ______
Campaign objective and platforms: ______
Content formats and posting schedule: ______
Approval and revision rounds: ______
Compensation and payment dates: ______
Usage rights, duration and territories: ______
Paid media, whitelisting and exclusivity: ______
Disclosure responsibilities: ______
Cancellation, takedown and reporting: ______

Review applicable advertising disclosure rules and obtain agreement-specific legal advice. This brief is not a binding contract.`},
 {id:"music-collaboration",title:"Music collaboration and split planning worksheet",description:"Document proposed credits, ownership and revenue allocations.",tier:"creator",category:"Music and entertainment",body:`# Music collaboration and split planning
Project and working title: ______
Contributors and roles: ______
Composition ownership proposals: ______
Recording ownership proposals: ______
Producer fees, royalties and expenses: ______
Credit wording: ______
Sample or third-party permissions: ______
Distribution and reporting responsibilities: ______
Unresolved questions: ______

Confirm composition and recording rights separately. Obtain signed, professionally reviewed agreements before release. This worksheet does not transfer rights.`},
 {id:"creator-revenue-tracker",title:"Creator revenue and campaign tracker",description:"Track sponsorships, content revenue and outstanding payments.",tier:"creator",category:"Creator business",body:`# Creator revenue tracker
| Campaign or project | Platform/client | Deliverable | Invoice date | Amount due | Paid | Follow-up |
|---|---|---|---|---:|---:|---|
| | | | | | | |

Record platform fees, expenses, refunds and payment dates separately. Reconcile against actual bank records; consult a tax professional about reporting.`},
 {"id":"contract-review-checklist","title":"Contract review checklist","description":"Educational planning worksheet; not a ready-to-sign agreement.","tier":"starter","category":"Contracts","body":"# Contract review checklist\n\nBefore signing, record the parties, scope, price, deliverables, dates, termination, liability, intellectual property, confidentiality, dispute terms and governing law. Identify missing terms and questions for qualified counsel. Do not sign until reviewed. This is educational, not an agreement.\n\nReview jurisdiction-specific obligations with a qualified professional."},
 {"id":"customer-onboarding","title":"Customer onboarding playbook","description":"Educational planning worksheet; not a ready-to-sign agreement.","tier":"starter","category":"Operations","body":"# Customer onboarding playbook\n\nDefine inquiry, qualification, scope confirmation, payment verification, delivery, acceptance and follow-up. Assign an owner and record a secure reference for each stage. Do not collect unnecessary private identifiers.\n\nReview jurisdiction-specific obligations with a qualified professional."},
 {"id":"funding-readiness","title":"Funding readiness workbook","description":"Educational planning worksheet; not a ready-to-sign agreement.","tier":"pro","category":"Banking and credit","body":"# Funding readiness workbook\n\nList business records, cash flow, use of funds, repayment capacity, collateral or guarantees, actual terms, fees and deadlines. Verify eligibility and avoid treating advertised credit as an offer. Compare total cost and risks before accepting financing.\n\nReview jurisdiction-specific obligations with a qualified professional."},
 {"id":"vendor-evaluation","title":"Vendor and contractor evaluation","description":"Educational planning worksheet; not a ready-to-sign agreement.","tier":"pro","category":"Operations","body":"# Vendor and contractor evaluation\n\nRecord vendor scope, reference checks, licensing where applicable, pricing, data access, insurance, service standards, intellectual property and exit plan. Obtain reviewed written terms before authorizing work.\n\nReview jurisdiction-specific obligations with a qualified professional."},
 {"id":"sponsorship-proposal","title":"Sponsorship proposal worksheet","description":"Educational planning worksheet; not a ready-to-sign agreement.","tier":"creator","category":"Creator business","body":"# Sponsorship proposal worksheet\n\nDefine audience, campaign goals, content formats, deliverables, milestones, rights requested, approval process, disclosure plan, compensation, reporting and cancellation questions. Do not promise performance metrics or grant rights without a reviewed contract.\n\nReview jurisdiction-specific obligations with a qualified professional."},
 {"id":"creator-rights","title":"Creator rights and licensing checklist","description":"Educational planning worksheet; not a ready-to-sign agreement.","tier":"creator","category":"Music and entertainment","body":"# Creator rights and licensing checklist\n\nInventory original and third-party material, composition and recording rights, collaborators, releases, permissions, territories, term, usage, exclusivity and payment. Seek qualified review before licensing, publication or distribution.\n\nReview jurisdiction-specific obligations with a qualified professional."},
 {"id":"media-kit","title":"Creator media kit planner","description":"Educational planning worksheet; not a ready-to-sign agreement.","tier":"creator","category":"Creator business","body":"# Creator media kit planner\n\nRecord verified audience metrics and dates, brand fit, prior work with permission, sample packages, disclosure approach, contact information and measurement plan. Never fabricate endorsements, engagement or revenue.\n\nReview jurisdiction-specific obligations with a qualified professional."},
];
export async function getResourceCatalog(){
 const member=await requireIntakeMember(),item=await findMemberIntake(member);
 const selected=PACKAGE_NAMES.find(name=>name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")===item?.data.packageIdSnapshot)??null;
 // No real order/payment reconciliation exists yet. Selection, submission, or
 // a demo order must NEVER unlock paid resources.
 const entitlement=lockedResourceEntitlement();
 return {selectedPackage:selected,paidAccessEnabled:entitlement.paidAccessEnabled,resources:resources.map(({body,...entry})=>({...entry,available:canAccessResource(entry.tier,entitlement)}))};
}
export async function getResourceDownload(id:string){
 await requireIntakeMember();
 const resource=resources.find(r=>r.id===id);
 if(!resource)throw new IntakeError("Resource not found.",404);
 if(!canAccessResource(resource.tier,lockedResourceEntitlement()))throw new IntakeError("Package resources are not available until verified payment access is enabled.",403);
 return resource;
}

/** Cody uses the exact same authorization rules as resource downloads. No locked body is returned. */
export async function getCodyResourceAnswer(question:string){
 const catalog=await getResourceCatalog();
 const query=question.toLowerCase();
 const terms=query.match(/[a-z]{4,}/g)??[];
 const stop=new Set(["what","which","about","help","with","please","show","have","want","need","could","would","business","resource","resources","give","tell"]);
 const relevant=terms.filter(t=>!stop.has(t));
 const ranked=catalog.resources.map(r=>({r,score:relevant.filter(t=>(r.title+" "+r.description+" "+r.category).toLowerCase().includes(t)).length})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
 const first=ranked[0]?.r;
 if(!first)return {text:"Available preview resources:\n"+catalog.resources.filter(r=>r.available).map(r=>r.title).join("\n")+"\nPaid resources remain locked until verified payment access is enabled.",links:[{label:"Resource library",href:"/resources"}]};
 if(!first.available)return {text:first.title+" is a package resource. "+first.description+" Its contents are locked until verified payment access is enabled. I won't display restricted material here.",links:[{label:"Resource library",href:"/resources"}]};
 const allowed=await getResourceDownload(first.id);
 return {text:allowed.body,links:[{label:"Open resource library",href:"/resources"}]};
}

