# Formation Cart V2

Formation selection and itemized quote app for 50 U.S. states and three entity types (LLC, for-profit corporation, nonprofit corporation).

## Packages
- Starter — $149; $50 government-fee allowance
- Pro — $299; $100 government-fee allowance
- Creator & Influencer — $399; $150 government-fee allowance

Legacy `?package=Elite` is accepted as an alias for Creator & Influencer. Use the current package name in new links.

Package metadata describes resource and support tiers. Resource categories are descriptive/planned; this deployment does not provide member accounts, gated resource delivery, or an operational support SLA.

## Fee register and quote eligibility

The source of truth for state/entity formation fees is `data/formation-fees.json`. The current register contains 150 state/entity records (50 states × 3 entity types). Coverage is tracked per record; verified records are eligible only after mandatory one-time charges are reconciled against official sources. Variable-fee records remain quote-gated. As of 2026-12-02, 138 records are marked verified, including 48 states with at least one fully verified entity record; some states have partial entity coverage. The quote/cart endpoints intentionally fail closed for records that are not marked verified. Do not populate or mark fees verified without reconciling every mandatory one-time formation charge against official state sources.

Included scope: mandatory one-time formation charges, including filing-time taxes, required reservations, initial lists/licenses, mandatory publication and initial reports when applicable. The quote display distinguishes charges due after formation from charges payable at filing. Excluded: recurring annual taxes/reports, optional expedited processing, registered-agent services and other optional services. Variable mandatory amounts must be resolved using exact inputs or manual quote; do not guess. The quote engine supports fixed fees, linear per-unit fees, graduated marginal tiers, share-count brackets and per-block charges, county lookup fees, and unresolved manual-quote components. Massachusetts, Michigan, Ohio, and Virginia profit corporation fees are calculated from authorized-share counts using each state's official schedule. Ohio's graduated fee calculation applies the statutory $99 minimum and $100,000 maximum. Kentucky for-profit corporation fees now use a graduated authorized-share organization-tax calculation in addition to the $40 articles fee. Missouri domestic LLCs are verified at the $50 online filing rate (the paper filing fee is $105); the Secretary of State confirms LLCs do not file annual reports. Maryland LLCs use the $100 standard Articles of Organization fee (expedited filing is optional). Maryland nonstock nonprofits use a $100 Articles of Incorporation fee plus the $20 organization/capitalization fee; entities organized to operate under IRS sections 501(c)(3), (4), or (6) pay an additional $50 Program Fund fee, which the quote collects as a required yes/no input. Louisiana domestic business corporations use the current $95 Articles of Incorporation fee. Louisiana domestic LLCs use the $125 Articles of Organization fee, which includes the mandatory Initial Report; a $30 Supplemental Initial Report fee is conditionally added when first managers or members are not identified on the initial report. Maryland stock corporations add a progressive organization/capitalization fee to the $100 filing fee (aggregate par value; no-par shares are valued at $20 each). Nevada profit corporations use the authorized-stock-value filing schedule, with a $35,000 maximum, plus the $150 initial list and $500 initial state business license. New Mexico profit corporations use the authorized-share schedule ($1 per 1,000 shares, $100 minimum and $1,000 maximum). Oklahoma profit corporations use 0.1% of total authorized capital with a $50 minimum; no-par shares are valued at $50 each. Rhode Island domestic profit corporations pay a $70 articles fee plus a $160 license fee below 75 million authorized shares, or $0.002 per authorized share at 75 million or more. Delaware exempt nonprofit corporations have a $109 one-page certificate filing fee; the later annual report is recurring and excluded. Washington domestic nonprofit corporations are modeled at the $80 default online articles fee plus the $20 online processing fee; eligible nonprofits may voluntarily certify gross revenue below $500,000 to use the $40 reduced filing tier. The initial report can be filed with the articles at no charge. South Carolina nonprofit corporations add a conditional $25 CL-1 fee only for political associations. West Virginia LLCs, for-profit corporations, and nonprofits include a conditional $30 Business Registration Certificate fee when the Tax Division determines it applies; the quote collects that determination, while the Secretary of State online formation fee and $1 processing fee are itemized separately. Washington domestic LLCs and for-profit corporations use the $180 online filing fee plus the $20 online processing fee; the initial report is included at no charge when filed with the formation document. Missouri domestic profit corporations use the authorized-capital bracket schedule ($58 through $30,000, then $5 per additional $10,000 or fraction); the $3 certificate and $5 technology charges are included. Missouri nonprofit incorporation is $25. Georgia LLC recurring annual registration is excluded from the formation quote because its first filing is due in the following calendar year; Georgia corporations include the mandatory initial annual registration due within 90 days (with a special next-year window for late-year formations), and the quote UI labels this post-formation timing.

## Cart endpoint

The cart API is test-only. It requires server-side environment configuration:
- `WIX_CART_MODE=test` (any other value disables cart calls)
- `WIX_API_ACCESS_TOKEN`
- `WIX_SITE_ID`
- `WIX_STORES_APP_ID`

The endpoint validates the selection, requires a verified fee-register record and a ready quote, creates a Wix cart and calculates it. It currently does **not** expose a checkout URL, initiate payment, or place an order. Do not use live payment credentials or enable customer checkout until isolated Wix test configuration and end-to-end testing have been confirmed.

## Deployment

The GitHub branch `fee-matrix-accurate-model` is the active development branch. Vercel deployment status should be checked against the exact commit before treating it as deployed. Production branch merge and Wix live-button changes are pending fee verification and integration validation.

## Development

Use Node.js/npm with the project package scripts. Run the project's build and tests (if defined) before release. Validate package/state/entity selection, quote input validation, unverified fee gating, API error handling, and test-cart behavior in an isolated Wix test site.