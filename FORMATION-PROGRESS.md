# Form Flow progress

Filing questionnaires: 153 combinations, 153 mapped, 146 source-verified, 7 available with supplemental staff review, 0 gated, 0 unmapped. 153/153 available for intake.

All available paths accept intake for staff review; supplemental paths require separate staff attestation before approval or filing. Source verification and final fee approval remain distinct.

| Jurisdiction | LLC | Corporation | Nonprofit |
| --- | --- | --- | --- |
| AL | Verified | Verified | Verified |
| AK | Verified | Verified | Verified |
| AZ | Verified | Staff review | Staff review |
| AR | Verified | Verified | Verified |
| CA | Verified | Verified | Verified |
| CO | Verified | Verified | Verified |
| CT | Verified | Verified | Verified |
| DE | Verified | Verified | Verified |
| FL | Verified | Verified | Verified |
| GA | Verified | Verified | Verified |
| HI | Verified | Verified | Verified |
| ID | Verified | Verified | Verified |
| IL | Verified | Verified | Verified |
| IN | Staff review | Staff review | Staff review |
| IA | Verified | Verified | Verified |
| KS | Verified | Verified | Verified |
| KY | Verified | Verified | Verified |
| LA | Verified | Verified | Verified |
| ME | Verified | Verified | Verified |
| MD | Verified | Verified | Verified |
| MA | Verified | Verified | Verified |
| MI | Verified | Verified | Verified |
| MN | Verified | Verified | Verified |
| MS | Verified | Verified | Verified |
| MO | Verified | Verified | Verified |
| MT | Verified | Verified | Verified |
| NE | Verified | Verified | Verified |
| NV | Verified | Verified | Verified |
| NH | Verified | Verified | Verified |
| NJ | Verified | Verified | Verified |
| NM | Verified | Verified | Verified |
| NY | Verified | Verified | Verified |
| NC | Verified | Verified | Verified |
| ND | Verified | Verified | Verified |
| OH | Verified | Verified | Verified |
| OK | Verified | Verified | Verified |
| OR | Verified | Verified | Verified |
| PA | Verified | Verified | Verified |
| RI | Verified | Verified | Verified |
| SC | Verified | Staff review | Staff review |
| SD | Verified | Verified | Verified |
| TN | Verified | Verified | Verified |
| TX | Verified | Verified | Verified |
| UT | Verified | Verified | Verified |
| VT | Verified | Verified | Verified |
| VA | Verified | Verified | Verified |
| WA | Verified | Verified | Verified |
| WV | Verified | Verified | Verified |
| WI | Verified | Verified | Verified |
| WY | Verified | Verified | Verified |
| PR | Verified | Verified | Verified |

Fee register: 153/153 modeled; 142 fully verified fee records, 8 researched conditional-pricing rules (AZ/LLC, AZ/Corporation, AZ/Nonprofit, DE/Corporation, LA/Nonprofit, NY/LLC, PA/Corporation, PA/Nonprofit), and 3 Puerto Rico routes with additional registry-charge applicability pending official confirmation.
All 11 variable records have order-specific pricing plans. Conditional-pricing rules are complete as research items; confirm required customer facts, applicable external charges and staff-approved evidence before finalizing each order. Unknown amounts are not zero. The register's existing incomplete/provisional checkout guards remain unchanged.


Backend: member-owned draft, revision checks, source-aware submission validation, linked identifiers, unique receipt and staff filing record implemented. Local tests used mocked Wix identity and storage. An isolated Wix test row confirmed conditional updates, stale-write rejection and cleanup. Authenticated end-to-end preview testing still needs an isolated Wix member and matching preview credentials.

## Final website completion checklist

- [x] Open all 153 formation questionnaires for staff-reviewed intake.
- [ ] Resolve remaining supplemental filing requirements, actual signed documents and secure separate handling before filing.
- [x] Implement preview-only conditional quote request, staff review, evidence expiry and customer acceptance for all 11 variable routes.
- [x] Provision private Wix conditional quote storage, verify synthetic CRUD and stale revision rejection, and bind accepted quotes to test checkout and account handoff in code.
- [ ] Deploy and browser-test the protected preview customer/staff flow; complete live payment binding and reconciliation before any payment. Confirm remaining Puerto Rico registry charges and nonprofit waiver evidence.
- [x] Implement Form Flow assistant first batch: guided public formation/pricing topics, authenticated read-only status/resources, optional staff-only AI Gateway test integration.
- [ ] Validate assistant browser/Wix embedding, actual provider budget and credentials, durable abuse protection, staff escalation and approved paid package access before release.
- [ ] Complete customer and administrator end-to-end preview testing, including test checkout, post-payment account creation, intake, dashboard, status tracker, documents, email notifications and AI assistant.
- [ ] Review production readiness and retain test-only payment safeguards until live payment activation is explicitly approved.

Regenerate with `npm run test:intake -- --write-manifest`. Run `npm run test:intake -- --require-all` to check that all intake routes are available.

## Active launch addition — premium formation delivery

- [ ] Deliver a premium branded completion screen and organized formation portfolio for every package, only after verified government acceptance and required document publication. Include the gold building completion celebration, business summary, unchanged official records, individually accessible files, secure downloadable bundle, authorized resources, personalized Cody next steps and document-ready notification. Validate authorization, test/real separation, manifest and browser presentation. See `docs/deferred-business-expansion.md` (premium delivery is ACTIVE; website-development expansion is DEFERRED).

### Latest preview implementation

- [x] Implement premium portfolio release and branded customer delivery UI, printable cover, inventory, private ZIP of original PDFs, and account inbox release notice in code.
- [x] Implement private synthetic supplemental PDF submission and staff retrieval linked to a follow-up request in code.
- [ ] Verify actual Wix media storage, signed download host, ZIP limits, staff release and supplemental upload in authenticated browser preview. Production payment/entitlement, malware screening, retention, actual signature verification, live email delivery and provider gates remain open.

### Held release batch (no branch update or deployment)

- [x] Verified prior supplemental portfolio/notification fixtures passed CI (49213922232).
- [x] Configure project-scoped AI Gateway budget ($1 monthly, soft cap, OIDC scope). No live AI calls or paid activation.
- [x] Prepare local FAQ knowledge, restored Wix FAQ retrieval, ambiguous-state clarification, request-specific notifications, and portfolio-ready celebration gate.
- [ ] Run held batch CI and local Chromium/WebKit smoke suite after authorized branch update; verify actual Safari, authenticated Wix simulation and email delivery independently. See `docs/release-verification.md`.

- [x] Prepare optional model-assisted conversation fallback restricted to verified submitted simulations, explicit consent, public source IDs, OIDC, and durable per-account quotas. Remains off pending provider and release verification.

- [x] Audit Wix automation activation and saved template subjects (1 active, 7 inactive); actual email receipt evidence outstanding. See `docs/notification-delivery-audit.md`.
- [x] Prepare strict approved Wix manifest and stream-bounded document input security checks, included in local release test script. Wix source approval, CI, browser execution and production security gate remain open.


### Guided release decision and verified checks
- [x] Owner decision: keep current guided Cody for initial release. External AI provider verification/activation and generative conversation are deferred, not launch blockers. Read-only Vercel inventory confirms no model activation flags present.
- [x] Independently run exact Git-blob release guard fixtures and strict typecheck of request/manifest modules; pass.
- [x] Verify four Wix private collection permission configurations (all CMS_EDITOR for read/insert/update/remove; zero special permissions).
- [ ] Approved Wix FAQ content handoff.
- [ ] Real email receipt verification with isolated authorized recipient.
- [ ] Confirm Puerto Rico additional registry charges/waivers; order-specific review retained.
- [ ] Full CI, authenticated browser journey and production security review. No deployment or live actions until authorized.

### Final four-objective reconciliation (no deployment)
- [x] Recover historical test email receipt evidence and earlier authenticated journey through document publication; retain distinct current-build acceptance gates.
- [x] Prepare ten FAQ answers from existing local application knowledge for Wix agent handoff; no approved Wix source copy imported yet.
- [x] Reconfirm all three PR standard charges, review official OPAL fiscal report and retain order-specific additional registry/waiver verification.
- [ ] Actual Wix approved-copy import, individual automatic email receipt verification, latest authenticated browser journey and PR order-specific evidence remain open. See `docs/release-evidence-reconciliation.md` and `docs/wix-faq-handoff.md`.
- Deployment excluded; guided Cody remains unchanged and live AI deferred.
