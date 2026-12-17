# Phase 7 — unpublished Wix presentation handoff and real-session acceptance

## Locked target
Use only Form Flow Test Site (07296dba-b0ce-4e8f-a78a-328c809ca5c4) and obsidian-phase7-integration. Never publish or replace a Wix site or change production payment, member or email settings. Existing source, names and destinations are preserved. The test site already hosts CMS, media and OAuth; its native page canvas has not been edited.

## Wix draft integration
In the authenticated Wix editor, inventory each existing page, link and native form before editing. Use the approved original dark and light photographs already uploaded to Media Manager. Preserve the existing page text, native forms, accessibility and links. Use the centralized capsule control design and transparent surfaces. Do not implement a static photo as a replacement for scroll-responsive water in the integrated application. For Harmony, test an Embed a Site element only for a public, non-authenticated demonstration; the embed does not change the parent site's material or scroll behavior. Keep all account, checkout and protected workspace links as top-level navigation to the existing integrated application. Do not allow Wix signup to circumvent checkout. Review draft on desktop, tablet and mobile, and stop before publish.

Official editor guidance: https://support.wix.com/en/article/wix-harmony-editor-embedding-a-link-or-html-code

Preview origin: https://formation-cart-v2-git-obsidian-phase7-integration-form-flow3.vercel.app
Formation: /
Client login: /login
Staff login: /admin/login
Building demonstration (no mutations): /design-preview/building
Preserve the original package query parameters and button destinations; inspect them in the editor before replacing preview links.

## Authenticated acceptance protocol
Use two newly designated, owner-controlled test-site member identities and isolated inboxes. Do not grant an existing customer staff access. Configure FORM_FLOW_FILING_ADMIN_MEMBER_IDS for only the designated test staff member, preview branch only. Do not copy production document keys or webhooks. The CMS health probe only establishes connectivity, not every permission or role. Verify test-only document credential scope before enabling document operations. Keep payment and paid activation disabled. Leave all notifications disabled until exact test recipient and test webhook are verified.

1. Signed-out account, admin and portfolio routes denied; no registration before a valid simulation handoff.
2. Test checkout declined: no tracking record or entitlement. Test checkout success: TEST-only record, no provider payment, no paid entitlement; immutable quote and order correlation.
3. Customer completes normal sign-in and verifies member identity and account linkage. No programmatic credential bypass or forged session.
4. Complete an official-source verified intake path with synthetic information; save/reload; submit. Verify the customer progress floor states.
5. Staff signs in independently. Verify customer session cannot perform staff operations, staff can review only the isolated test record, stale revision rejected.
6. Staff requests additional information; customer sees matching status and resolves it. Review, filing and acceptance remain distinct.
7. Upload a synthetic document only with isolated credentials. Verify owner isolation and unpublished document restriction. Release test portfolio only after acceptance and document verification; verify final gold state.
8. Test notification delivery only to designated controlled inboxes using existing recipient and idempotency safeguards. Record actual receipt, not merely webhook success.
9. Capture screenshots, response status and record IDs without tokens/passwords or private details. Retain only labeled test data; use authorized cleanup.

## Current runtime evidence
Latest verified deployed commit d22652b6e2e4a7d3d22fb3f4a95a1adc403e1f5b: CMS ready true; variable quote endpoint enabled true, checkoutEnabled false; unauthenticated account, administrator and portfolio access denied; OAuth redirect targets the test site. GET on POST-only staff or checkout endpoints is not a test of their mutation security. Native Wix draft editing and genuine signed-in customer/staff workflow are still blocked by editor/identity access. No production deployment authorized.
