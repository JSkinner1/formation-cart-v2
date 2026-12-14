# Form Flow release verification — held batch, no deploy
## Verified baseline
Commit 0034676968260721a1a5babb1379b4825e3c8b61 passed GitHub Actions 49213922232. Vercel automatic deployment rejected by rate limit. Do not retry until the agreed recheck. The $1/month project-scoped AI Gateway budget was created and read back active with $0 reported spend on Dec 13, 2026. Vercel documents project budgets apply to project OIDC credentials and are soft caps; use only project OIDC, never fall back to an unrelated API key. https://vercel.com/docs/ai-gateway/observability-and-spend/budgets. No provider calls, activation or purchases were made.

## Current held changes
Local application FAQ answers use existing preview workflows and actual permissions; this is not a claim that unpublished Wix page or FAQ content was ingested. The Wix manifest is still empty until approved agent text is supplied; its previously unreachable lookup is now connected. Cody asks for clarification when more than one jurisdiction is named in a quote. Sensitive identifiers matching the client detector are omitted before submission; server checks remain. Follow-up inbox notices have request-specific identifiers and distinct open/response/resolved states. Document list and portfolio notice errors are isolated. The dashboard's final gold milestone waits for the actual portfolio release, not acceptance alone.

## Repeatable isolated browser test
Use a temporary working copy of the intended commit with no production .env files or credentials. Install project dependencies and Playwright, then build/run locally in preview mode:
```sh
npm ci
npm install --no-save --package-lock=false playwright
npx playwright install --with-deps chromium webkit
VERCEL_ENV=preview npm run build
VERCEL_ENV=preview npm run start -- --hostname 127.0.0.1
# In a separate terminal:
node scripts/test-browser-smoke.cjs
```
The script checks desktop/mobile Chromium and WebKit, opt-in launcher, clipping, discovery, minimize persistence, package quote comparison, one-time handoff and unauthenticated access rejection. WebKit is not a substitute for testing actual Safari. No real payment/identity/media/API keys needed. These are prepared tests, not executed in this held batch.

## Authenticated release test
Use isolated designated synthetic Wix accounts and PDFs only. Run two customer accounts with different packages and one administrator; document each result, timestamp, exact commit, screenshots where needed, and cleanup. Verify success/decline simulation, one-time post-payment registration, account ownership, saved state-specific answers, required conditional fields, stale edits, submission, staff review, supplemental PDF upload and staff retrieval, status transitions, government acceptance simulation, portfolio release/invalidation, original-byte archive, per-account download denial, notification read/unread and repeat requests, resource lock and Cody personalization. Check actual Safari/macOS, iOS and mobile Android. Test separately the approved conditional quote route and expiry. Validate address lookup only through configured provider and use fictional addresses where appropriate. Check Wix notification automation history and received messages with an explicitly approved test recipient and non-sensitive content; do not turn on real payment or mass emails.

## Outstanding gates
Approved Wix FAQ/site copy and source URLs; official order-specific PR registry-charge/waiver confirmation; live AI authentication, consent/retention, distributed abuse quota, and public model evaluation; real payment entitlement and provider reconciliation; secure upload screening/retention/orphan cleanup; actual Wix private-media archive hostname and size testing; real email delivery and protected authenticated E2E; production release authorization. Public model calls and real customer payments remain disabled. Website development is deferred.


## Model-assisted conversational preview (held code)
Optional fallback for otherwise-unresolved generic questions. Requires an independently enabled preview flag `FORM_FLOW_AI_GROUNDED_PREVIEW_ENABLED`, budget confirmation, project OIDC token, approved model ID, verified linked TEST order, submitted application, and per-message consent. Model receives only the current generic typed question and approved public reference packet, never account records or transcripts. Private CMS revision-checked counters reserve up to 5 attempts/day and 15/month before calling; no question content retained there. Model selects an approved answer and approved follow-up ID; the app renders exact reference text, not unconstrained model-generated facts. Invalid model output or provider failure falls back to guided support. Quotes, requirements, account status and paid-resource entitlements never delegate to the model. The $1 monthly project soft cap applies to OIDC calls, not a standalone key. Model and live credential verification, provider data-retention review, public access design, further evaluation and full generative conversation remain release gates. All feature flags remain off; no paid request or deployment is performed. Mock tests added but not run on held code.


## Four-task continuation (held, no deployment)
- Read-only Wix automation and template audit completed; see `docs/notification-delivery-audit.md`. 1 active / 7 inactive. Actual inbox evidence, test recipient and live event binding remain required.
- Validated approved Wix manifest format and added fail-closed retrieval and build-time fixture guard. No completed, approved Wix FAQ content report is available; do not substitute invented copy. The local application FAQ remains available. Owner/agent approval is still required before adding any Wix source.
- Added bounded streamed request parsing for PDF uploads and staff document updates, single-valued multipart fields, authentication before supplemental parsing, per-typed-message model consent, nosniff and referrer controls. This is not a completed penetration test. Malware screening, retention/orphan reconciliation, signed-media verification and actual browser checks remain gates.
- `npm run test:release` runs local guard fixtures, included in prebuild. Combined backend/document and browser tests still need execution against the exact held commit. No CI run was started by creating a Git object. No deploy or real provider request.


## Owner decision: guided Cody is the initial release target
Keep Cody's current guided conversation, discovery, approved knowledge, quotes and account-specific permissions. External model activation, provider verification, generative conversation and paid model usage are deferred enhancements, not blockers for the guided release. Preserve the optional code disabled. The Dec 13 read-only Vercel environment inventory returned 25 entries and no FORM_FLOW_AI_GROUNDED_PREVIEW_ENABLED, FORM_FLOW_AI_STAFF_PREVIEW or FORM_FLOW_AI_BUDGET_CONFIRMED entries. No environment settings were changed. Keep these activation flags absent/off; do not supply external AI consent controls to customers during the guided release. The existing project budget is not authorization to spend.

## Actual independent release guard verification
Locally executed Node v22.16.0 and TypeScript 5.8.3 with the exact held Git blobs, confirmed by git hash-object:
- lib/api-request.ts: 2b3891fd90e20f6c32574588f6e0af9d9668471e
- lib/cody-wix-manifest.ts: 9f9fa33db92ecf11af1c136a33c50cf0dd9b7e85
- scripts/test-release-guards.cjs: cc477a383b6954a0763391aa4b2f5312296c7f12
- data/cody-approved-wix-knowledge.json: 7f19696e7be79af4fbab91db7075dbcfa734f62e

Strict no-emit typecheck of both library files passed. Release-guard fixtures passed, including malformed requests, false content-length oversized bodies, duplicate fields and invalid manifest entries. Approved Wix FAQ count remains zero. No full repository install, full build, authenticated browser execution or CI was performed.

## Actual read-only Wix collection permission audit
December 13, 2026 Pacific. Each of customerIntakeRecords, formationOrderRegister, formationQuoteRequests and customerBusinessDocuments returned HTTP 200 from the collection permissions endpoint. Read, insert, update and remove are CMS_EDITOR for all four; specialPermissions count zero for each. No records read, created, changed or deleted. This verifies the collection permission configuration, not end-to-end backend ownership, collaborators' privileges or media access. Recheck after schema or collaborator changes.

## Remaining handoff
- FAQ: import approved agent text and matching URLs only; empty approved manifest is intentionally not a completed content integration.
- Email: eight configured templates, only registration confirmation active; obtain actual receipt evidence with authorized isolated recipient. Do not turn on live automations or send real payment receipts to simulate completion.
- Puerto Rico: three standard base fees reconfirmed; retain variable quote review. Use official phone contact for confirmation of registry amount and nonprofit waiver; no invented fee or zero assumption.
- Run the full held-batch CI and isolated browser checks after the authorized deployment window; authenticate synthetic customer/staff sessions to verify actual Wix storage, application and premium portfolio workflow. Production safety gates still apply.

No deployment, paid AI request, live payment, email dispatch, Wix edits or government filing in this continuation.
