# Conditional quote review — preview implementation

All eleven incomplete/variable fee records use the existing server-owned fee register and customer facts. No fee status has been promoted and no live checkout has been enabled.

## Flow

1. Customer selects state, entity and package, supplies applicable business facts, and requests review on the existing quote screen. No customer membership, order or payment is created.
2. Staff opens `/admin/variable-quotes`, reviews the frozen facts and automatically selected filing tasks, confirms the actual external rates/document details, and records a non-sensitive evidence reference, HTTPS source and expiration (maximum 30 days). The server recomputes the total using the existing fee matrix and validates every required input.
3. Customer retrieves the request using the UUID and private random 256-bit access code (only its hash is stored). Customer accepts the current unexpired revision. No payment or checkout entitlement is created. The approved price remains a case-specific estimate, not a globally verified tariff.
4. Later work: verified guest identity, abuse protection, rate-card/evidence maintenance, revised-quote renewal and revocation, receipt and notification delivery, secure payment binding with current evidence and explicit acceptance, post-payment handoff and actual Wix testing. Never charge an unapproved surcharge. Current simulation and production gates are deliberately unchanged.

## Required Wix configuration

Use a separate **private, administrator-only** CMS collection in the existing Wix site, ID `formationQuoteRequests`, with no public/member read or write permissions. Do not add it to public datasets. Required fields: `title`, `mode`, `status`, `formationState`, `entityType`, `packageName`, `customerEmail`, `accessHash`, `payload`, `revisionToken` (text; payload long text), `createdAt` (date/time). The API uses the existing server-side Wix CMS API credentials and revision-conditional updates. Verify actual schema and permissions using isolated synthetic rows before setting `FORM_FLOW_QUOTE_STORAGE_LOCKED=true` and `FORM_FLOW_VARIABLE_QUOTE_PREVIEW_ENABLED=true` in **preview only**. Production is disabled regardless of these flags. Do not log access codes or include sensitive data in evidence references. Use synthetic contact emails in preview; provision retention and abuse controls before public launch.

## Remaining research

Puerto Rico registry charge applicability and nonprofit waiver confirmation still require official order-specific evidence. Delaware's official calculator output and final document page count, Louisiana recorder quotes, and applicable newspaper charges must be confirmed for each order; no unknown amount is treated as zero. County or stock facts alone do not prove a final payable total. 
