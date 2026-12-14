# Conditional quote review — preview implementation

All eleven incomplete/variable fee records use the existing server-owned fee register and customer facts. No fee status has been promoted and no live checkout has been enabled.

## Flow

1. Customer selects state, entity and package, supplies applicable business facts, and requests review on the existing quote screen. No customer membership, order or payment is created.
2. Staff opens `/admin/variable-quotes`, reviews the frozen facts and automatically selected filing tasks, confirms the actual external rates/document details, and records a non-sensitive evidence reference, HTTPS source and expiration (maximum 30 days). The server recomputes the total using the existing fee matrix and validates every required input.
3. Customer retrieves the request using the UUID and private random 256-bit access code (only its hash is stored). Customer accepts the current unexpired revision. No payment or checkout entitlement is created. The approved price remains a case-specific estimate, not a globally verified tariff.
4. Accepted quotes can explicitly run the existing TEST checkout. The server re-resolves the accepted revision and checks expiry, rule version, immutable customer facts and computed total. The quote UUID is the deterministic test order ID; the accepted revision is recorded in private order evidence and signed handoff. The same email is required for account linking; the server rechecks the accepted record at claim. No actual charge, paid entitlement or provider order is created. Normal fixed-fee and production payment gates remain unchanged.
5. Later work: browser-based preview verification, verified guest identity, abuse protection, rate-card/evidence maintenance, quote renewal/revocation, actual receipt and notification delivery, secure live payment binding and reconciliation. Never charge an unapproved surcharge.

## Required Wix configuration

Use a separate **private, administrator-only** CMS collection in the existing Wix site, ID `formationQuoteRequests`, with no public/member read or write permissions. Do not add it to public datasets. Required fields: `title`, `mode`, `status`, `formationState`, `entityType`, `packageName`, `customerEmail`, `accessHash`, `payload`, `revisionToken` (text; payload long text), `createdAt` (date/time). The API uses the existing server-side Wix CMS API credentials and revision-conditional updates. Verify actual schema and permissions using isolated synthetic rows before setting `FORM_FLOW_QUOTE_STORAGE_LOCKED=true` and `FORM_FLOW_VARIABLE_QUOTE_PREVIEW_ENABLED=true` in **preview only**. Production is disabled regardless of these flags. Do not log access codes or include sensitive data in evidence references. Use synthetic contact emails in preview; provision retention and abuse controls before public launch.

## Remaining research

Puerto Rico registry charge applicability and nonprofit waiver confirmation still require official order-specific evidence. Delaware's official calculator output and final document page count, Louisiana recorder quotes, and applicable newspaper charges must be confirmed for each order; no unknown amount is treated as zero. County or stock facts alone do not prove a final payable total. 

## Wix provisioning and storage verification — December 13, 2026

Created the private `formationQuoteRequests` collection on the existing Form Flow Wix site used by this project's preview (not the separate Wix Test Site). All 11 required fields were verified; `payload` is TEXT. Read, insert, update and remove are ADMIN-only. Synthetic row `8f48192c-e677-4e53-93c2-3eb42601ca17` was inserted, conditionally patched, read back, rejected on stale revision (WDE0193 / HTTP 428), deleted and absence confirmed. No existing collection or customer data changed. Both preview flags were set on `premium-journey-phase-1-2` only. Vercel automatic deployment remains rate-limited; no new browser test has occurred. The production feature remains disabled.

## Owner-approved Puerto Rico manual review completion policy
Accept the existing manual review path as the implementation solution for Puerto Rico's unresolved additional fee. All three entity types remain eligible for a staff quote rather than being blocked as unsupported; public checkout cannot use an unknown amount or self-asserted waiver. Customer-facing text now states the known base fees and staff review requirement. Staff approval requires an official government source URL and non-sensitive order-specific evidence; the link alone is not proof of the amount. No additional universal fee or waiver has been inferred. Case-specific official evidence remains an operational requirement, not a new website development dependency.
