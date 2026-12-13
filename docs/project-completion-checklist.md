# Form Flow completion checklist
## Customer journey
Wix homepage → existing Wix formation packages page → Vercel package configuration and quote → Wix sign-in or registration → saved business intake in Wix CMS → review → verified checkout/payment → customer dashboard → official document delivery.
Wix remains primary site, authentication and CMS/private media storage. Vercel provides application and admin functionality. No additional backend or duplicate marketing pages.
## Desktop-only (deferred while owner is on mobile)
- Edit existing Wix Harmony package buttons: Starter, Pro, Creator & Influencer. Keep the formation packages menu tab on Wix.
- Link Client Login and My Account to final integrated routes; test same-window navigation. Leave Cart unchanged until checkout works. Use preview first, publish final production URLs only after testing.
- Create restricted Wix Media Manager credential; enter in Vercel sensitive env WIX_DOCUMENTS_API_KEY, never chat or GitHub.
- Identify and authorize owner's staff member ID through authenticated account; configure FORM_FLOW_FILING_ADMIN_MEMBER_IDS. Verify admin access.
- Configure actual branded domain/subdomain and exact Wix OAuth callbacks. Do not purchase a domain without approval.
- Perform real new-account, returning-member, two-customer document security and checkout tests; verify payment provider configuration before live activation.
## Remaining development
- Verify official fee and questionnaire coverage for 153 state/entity combinations. Keep unresolved items gated.
- Preserve selection and quote through sign-in; persist server-recomputed verified snapshot. No client price accepted.
- Checkout review implemented: owner-only submitted application, server-recomputed quote, current fee-register match, tamper/staleness rejection, fingerprint and disabled payment gate. Remaining: Wix hosted checkout creation, idempotent cart binding, verified order/payment reconciliation and customer receipts. No live payments yet.
- Admin filing UI implemented in development; authenticated staff integration test pending. Document notification and audit history, document replacement, larger files remain.
- Final production security, accessibility, mobile and end-to-end acceptance.

- Isolated staff-only demo cart and order reconciliation adapter implemented; real Wix test site, credentials and integration test pending. Live customer payment remains disabled.

- Account notification center implemented for current submission/review/filing status and up to 25 visible ready documents, with persisted per-customer read state. Wix transactional email setup and delivery tests remain outstanding. No email automation activated.

- Staged document replacement and staff activity history implemented in development. Two additive Wix document fields provisioned with existing CMS-editor restrictions intact. Prior private file versions retained. Document history capped at 100 events and filing history at 200 events, with further writes blocked rather than silently discarding history. Live integration and retention/export workflow remain required.

- Pricing API now checks all 153 combinations across 51 jurisdictions and reports intersection of verified fees and filing questionnaire readiness; no live cart eligible records while payment disabled. Fee audit and arithmetic checks added to prebuild. Puerto Rico base charges reconfirmed; full totals remain gated pending registry and waiver reconciliation.

- Arizona statutory county distinction corrected; server derives publication route and validates manual quote amounts for AZ, DE, LA, NY and PA. Illinois allocation rejects individual in-state amounts greater than worldwide values. No unresolved record promoted; publisher, recorder and official calculator evidence still required.

- Customer workspace navigation and resource library built: 12 original Markdown worksheets, three signed-in preparation downloads, nine package-specific resources locked pending real payment entitlement. No selection or demo payment grants paid access. Full legal agreement library and verified paid entitlement activation remain outstanding.

- Customer-facing /login and /signup screens recreated from Wix screenshots. Client Login should link to preview /login, signed-out dashboard redirects there. Custom Wix member login, social OAuth and password recovery implemented; registration requires verified Terms/Privacy URLs and explicit enable flag, with Wix-hosted fallback. Live authentication and abuse protection testing still needed. Never store passwords in CMS.

- Owner-selected active, approved Wix member matched by exact login email and authorized by immutable member ID in branch-specific preview settings. Email verification is not yet confirmed; verify ownership/email before production staff access. Actual staff sign-in and customer denial tests pending. Document delivery and payment flags unchanged.

- Staff authorization denial now has authenticated self-account diagnostics (own email/member ID, allowlist match and presence only), switch-account link and retry. No permission bypass; live browser identity remains to be confirmed.

- User confirmed staff sign-in, application retrieval and administrative workflow worked in browser. Saved $189 legacy quote independently verified in Wix. Scoped document preview test guard added; restricted Media Manager credential still required, delivery flag remains disabled. No production document activation.

- Customer session clarity: display authenticated Wix login email in shared header, label staff accounts, add switch-account link and explicit no-application/no-document guidance. Test application and both synthetic document ownerships independently matched to original Wix member; one visible, one internal. Old Wix member pages still contain mock content; route navigation to integrated preview portal and hide obsolete member pages in Wix editor before production. Actual customer view/download and cross-member denial remain to be tested.

- Recreated original Wix customer workspace from owner's screenshots: sidebar, business status, next requirement, important documents, services, activity, and grouped document center with Date / Status / Actions. Existing owner-scoped APIs and application form retained. No placeholder businesses, documents, compliance dates or paid services. Customer-side visual and browser tests pending. Wix old member page navigation still requires owner edits.

- Filing management redesigned as a full-width staff workspace with dark olive navigation, loaded-record metrics, filterable application table, exact-reference search, tabbed case details and separate filing status editor. Existing API, access controls and payment restrictions preserved. Unsaved changes prompt on case switch/reload. Browser visual and live staff acceptance pending.

- Added explicit customer acceptance of changed fixed-fee quotes for unfiled, pending-review applications; preserves previous quote, submission and filing answers. Real checkout is still disabled. Future tutorial library planned: short educational videos and illustrated lessons with topic categories, captions/transcripts and progress tracking; visual redesign deferred until functionality complete.

- Added demo order transaction reconciliation against Wix documented payment/refund API, with conservative evidence checks and fixture tests. No real payment or order activation. Existing isolated test site ID could not be resolved; must obtain accessible test site and credentials.

## Final implementation backlog — owner customer-simulator feedback (2026-12-13)

Requested tasks, not implemented features. Preserve Wix CMS/Vercel, existing payment gates and test-account isolation.

- [ ] **Admin formation requirements library and case checklist (P0).** Create versioned, staff-only requirement templates for all 153 jurisdiction/entity combinations, conditional filing and post-formation requirements, source URLs, fee rules, deadlines, evidence and purchased package deliverables. Reuse the existing verified filing and pricing configurations rather than duplicating rules. Create per-order checklist records linked to immutable order/application/business/member IDs on verified payment; populate formation details when the application is submitted. Test orders remain isolated and labeled. Add a Formation Checklist tab in the existing administrator filing workspace: progress, status, assignee, notes, due date, official links, evidence, confirmed charges, blockers, completion timestamp and audit history. Require reasons for not-applicable items, prevent mandatory phase steps from being skipped, retain historical template versions, and preserve concurrent edits. Separate state acceptance from completion of all package deliverables. Apply existing refund/dispute and staff access policies.
- [ ] **Variable fee workflow (P0).** Auto-create checklist tasks for AZ county and publication route; DE stock calculator and final page count; LA nonprofit parish recording; NY two newspaper quotes, affidavits and publication certificate; PA publication county, quotes and proof; PR registry charge and nonprofit waiver. Obtain actual fee evidence and explicit customer acceptance of revised pricing before final payment/filing; no unverified automatic charges. A quote-review flow should occur before collecting the final variable total, not discover an unapproved surcharge after payment. Preserve existing quote gates until tested.
- [ ] **Address dropdowns (P0).** Searchable country and state/province fields across shared address and person forms; default US where appropriate, include US states/DC/territories for mailing, allow international region fallback and preserve existing drafts. Enforce in-state registered-agent address and physical-address rules server-side; test mobile, accessibility, country changes and save/resume.
- [ ] **Form Flow registered agent (P0).** Add “Form Flow — Registered Agent (FREE for 1 year)” as a selectable agent/service-of-process option for eligible formation customers. Maintain staff-controlled jurisdiction-specific actual legal agent name, physical address, registration/authorization, availability and consent; if a partner provides service, disclose actual legal agent. Auto-populate verified data server-side. Keep existing agent options. Include first 12 months at $0, separate government fees, finalize service start, renewal price and terms, cancellation, legal-document handling and forwarding before launch; no automatic paid renewal without consent. Do not offer service in jurisdictions where eligibility/fulfillment has not been verified. Add related checklist tasks.
- [ ] **Reuse existing people (P0).** In organizer legal names and other incorporator/manager/director/signatory fields where permitted, offer selection from people already entered in the same application, plus “Add a new person.” Use stable application-local person IDs and role-specific validation; avoid duplicate data entry, support multiple selections and preserve role-specific signatures, titles, addresses and authorizations. Resolve person data server-side, snapshot submitted answers, test edits/deletion, existing drafts, role requirements and cross-account isolation.
- [ ] Final customer/admin simulation and regression pass for all above; no production activation until acceptance and existing launch checks pass.
