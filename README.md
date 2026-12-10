# Formation Cart V2

Formation intake for the 50 U.S. states and Puerto Rico. The application supports LLCs, for-profit corporations and nonprofit corporations, with a separate fee register for all 51 jurisdictions.

## Packages
- Starter — $149; $50 government-fee allowance
- Pro — $299; $100 government-fee allowance
- Creator & Influencer — $399; $150 government-fee allowance

Legacy `?package=Elite` is accepted as an alias for Creator & Influencer. Use the current package name in new links.

Package metadata describes resource and support tiers. Members can sign in through Wix to manage formation applications. The resource categories describe package benefits planned outside the intake workflow.

## Fee register and quote eligibility

The source of truth for state/entity formation fees is `data/formation-fees.json`. The register contains 153 jurisdiction/entity records (50 states and Puerto Rico × 3 entity types). Puerto Rico’s three published base fees are in review pending reconciliation of all mandatory charges and waivers. Coverage is tracked per record; verified records are eligible only after mandatory one-time charges are reconciled against official sources. Variable-fee records remain quote-gated. As of 2026-12-02, 140 records are marked verified, including 49 states with at least one fully verified entity record; 10 records remain incomplete; some states have partial entity coverage. The quote/cart endpoints intentionally fail closed for records that are not marked verified. Do not populate or mark fees verified without reconciling every mandatory one-time formation charge against official state sources.

Included scope: mandatory one-time formation charges, including filing-time taxes, required reservations, initial lists/licenses, mandatory publication and initial reports when applicable. The quote display distinguishes charges due after formation from charges payable at filing. Excluded: recurring annual taxes/reports, optional expedited processing, registered-agent services and other optional services. Variable mandatory amounts must be resolved using exact inputs or manual quote; do not guess. The current unresolved publication-cost records explicitly model Arizona's post-approval online-posting versus newspaper route for LLCs, corporations and nonprofits; New York LLC's two county-designated newspapers for six consecutive weeks and 120-day Certificate of Publication deadline; and Pennsylvania's one-time county newspaper notice for business and nonprofit corporations (with the statutory one-newspaper exception where only one newspaper of general circulation exists). These variable publication charges remain manual-quote blockers; the records are not quote eligible until resolved. Delaware stock-corporation incorporation fees remain quote-gated pending the correct official new-company filing-fee calculator result for par-value or no-par-value stock; the August 1, 2026 schedule lists $109 for one page, marks the amount as stock-dependent, and adds $9 per additional page. These filing-fee calculators are distinct from Delaware's annual franchise-tax calculator, which is outside the one-time formation quote. Illinois corporation initial franchise tax remains quote-gated pending the paid-in-capital and statutory Illinois-allocation calculation at $1.50 per $1,000, the $10,000 tax-liability exemption in current statute for filings on or after January 1, 2025, and the $25 minimum when tax remains due. The [March 2026 BCA 2.10 PDF](https://www.ilsos.gov/content/dam/publications/pdf_publications/bca210.pdf) still prints the $1,000 exemption that began in 2021. The current statute provides a $10,000 exemption for filings from January 1, 2025. The initial amount remains dependent on the corporation's paid-in capital and Illinois-versus-everywhere property and gross-business allocation figures.  Alaska LLCs, business corporations, and nonprofit corporations must also file an Initial Report within six months of creation; the Alaska Division of Corporations confirms this report has no filing fee, so it is shown as a required $0 item. Alaska biennial report fees are recurring and remain excluded. The quote engine supports fixed fees, linear per-unit fees, graduated marginal tiers, share-count brackets and per-block charges, county lookup fees, and unresolved manual-quote components. Massachusetts, Michigan, Ohio, and Virginia profit corporation fees are calculated from authorized-share counts using each state's official schedule. Ohio's graduated fee calculation applies the statutory $99 minimum and $100,000 maximum. Kentucky for-profit corporation fees now use a graduated authorized-share organization-tax calculation in addition to the $40 articles fee. Missouri domestic LLCs are verified at the $50 online filing rate (the paper filing fee is $105); the Secretary of State confirms LLCs do not file annual reports. Maryland LLCs use the $100 standard Articles of Organization fee (expedited filing is optional). Maryland nonstock nonprofits use a $100 Articles of Incorporation fee plus the $20 organization/capitalization fee; entities organized to operate under IRS sections 501(c)(3), (4), or (6) pay an additional $50 Program Fund fee, which the quote collects as a required yes/no input. Louisiana domestic business and nonprofit corporations use the current Secretary of State fee-schedule listing of $95 for Articles of Incorporation. The nonprofit Form 395 PDF still displays $75 (revision 01/24), so that stale form discrepancy should be confirmed with the Commercial Division before filing. Both domestic business and nonprofit corporations must also record a multiple original or certified copy of the Articles and a copy of the Certificate of Incorporation with the recorder of mortgages in the parish of the registered office within 30 days; the parish recording charge is variable and remains a manual-quote blocker for both entity types. Louisiana domestic LLCs use the $125 Articles of Organization fee, which includes the mandatory Initial Report; a $30 Supplemental Initial Report fee is conditionally added when first managers or members are not identified on the initial report. Maryland stock corporations add a progressive organization/capitalization fee to the $100 filing fee (aggregate par value; no-par shares are valued at $20 each). Nevada profit corporations use the authorized-stock-value filing schedule, with a $35,000 maximum, plus the $150 initial list and $500 initial state business license. New Mexico profit corporations use the authorized-share schedule ($1 per 1,000 shares, $100 minimum and $1,000 maximum). Oklahoma profit corporations use 0.1% of total authorized capital with a $50 minimum; no-par shares are valued at $50 each. Rhode Island domestic profit corporations pay a $70 articles fee plus a $160 license fee below 75 million authorized shares, or $0.002 per authorized share at 75 million or more. Delaware exempt nonprofit corporations have a $109 one-page certificate filing fee; the later annual report is recurring and excluded. Washington domestic nonprofit corporations are modeled at the $80 default online articles fee plus the $20 online processing fee; eligible nonprofits may voluntarily certify gross revenue below $500,000 to use the $40 reduced filing tier. The initial report can be filed with the articles at no charge. South Carolina nonprofit corporations add a conditional $25 CL-1 fee only for political associations. West Virginia LLCs, for-profit corporations, and nonprofits include a conditional $30 Business Registration Certificate fee when the Tax Division determines it applies; the quote collects that determination, while the Secretary of State online formation fee and $1 processing fee are itemized separately. Tennessee LLCs use $50 per member with a $300 minimum and $3,000 maximum; Tennessee corporations and nonprofits use the $100 charter fee. All three include county Register of Deeds recording ($5 for the first five pages, $0.50 per additional page) plus a conditional $2 data-processing fee, with Morgan, Scott, and Sevier counties exempt; the app collects page count and fee applicability. Washington domestic LLCs and for-profit corporations use the $180 online filing fee plus the $20 online processing fee; the initial report is included at no charge when filed with the formation document. Missouri domestic profit corporations use the authorized-capital bracket schedule ($58 through $30,000, then $5 per additional $10,000 or fraction); the $3 certificate and $5 technology charges are included. Missouri nonprofit incorporation is $25. Georgia LLC recurring annual registration is excluded from the formation quote because its first filing is due in the following calendar year; Georgia corporations include the mandatory initial annual registration due within 90 days (with a special next-year window for late-year formations), and the quote UI labels this post-formation timing. Georgia profit and nonprofit corporations also must publish a notice of intent to incorporate in the county legal organ or a qualifying newspaper once weekly for two consecutive weeks; the Georgia Secretary of State's filing guide specifies a $40 publisher fee, due no later than the next business day after filing. This mandatory publication cost is included for both corporation types, not LLCs. The current online Georgia guide lists the nonprofit initial annual registration total as $50 ($40 filing fee plus $10 service charge); the older November 2024 corporation PDF states $30 plus applicable service charge, so the current online guide amount is used pending reconciliation of that stale PDF.


## Remaining quote blockers (10 records)

These ten records have their mandatory state filing components and governing rules identified, but cannot produce a defensible all-in amount without the case-specific inputs below. They remain excluded from quote/cart eligibility; do not substitute zero or a statewide average for a publisher/recorder quote. The JSON records now carry structured `requiredInputs` definitions (input IDs, types, conditional requirements, and reasons) for all ten blockers so a form or quote workflow can collect the exact missing data rather than relying on free-text notes.

| Record | Required input to finish the amount |
|---|---|
| Arizona LLC | County and ACC approval-letter publication route. If newspaper publication is directed, the selected qualifying newspaper's quote. |
| Arizona corporation | County/known place of business and ACC approval-letter route; if newspaper publication is directed, qualifying newspaper quote. |
| Arizona nonprofit | County/known place of business and ACC approval-letter route; if newspaper publication is directed, qualifying newspaper quote. |
| Delaware corporation | Par-value or no-par-value stock, authorized stock terms, official new-company calculator result, and incorporation document page count. |
| Illinois corporation | Paid-in capital represented in Illinois, Illinois and total property values, Illinois and total gross-business figures, and the resulting statutory initial franchise-tax calculation. |
| Louisiana corporation | Parish of registered office and recorder of mortgages' charge for the required certified/multiple-original documents. |
| Louisiana nonprofit | Parish of registered office and recorder of mortgages' charge; confirm the $95 current SOS fee against the stale $75 Form 395 before filing. |
| New York LLC | County clerk-designated newspapers (two) and each publisher's price for six weekly insertions; $50 Certificate of Publication fee is already included. |
| Pennsylvania corporation | County of initial registered office, whether a legal journal is available, applicable newspaper(s), and publisher quote(s). |
| Pennsylvania nonprofit | County of initial registered office, whether a legal journal is available, applicable newspaper(s), and publisher quote(s). |

**Completion rule:** mark a record verified only after its remaining input is resolved and its full mandatory one-time amount can be calculated. A legal rule being verified is not the same as the final variable amount being known. The current verified count therefore remains 140/150 until these inputs are actually supplied and reconciled.

The county/parish fields for the remaining records are now structured enumerations: Arizona (15 counties), Louisiana (64 parishes), New York (62 counties), and Pennsylvania (67 counties). Arizona LLC publication routing is determined directly from the statutory agent's street-address county under A.R.S. § 29-3201(G): Maricopa and Pima use ACC database posting; the other counties require three consecutive newspaper publications within 60 days. This LLC-specific rule is not applied to Arizona corporations or nonprofits, whose route remains governed by the ACC approval letter. Louisiana corporation records collect the physical registered-office parish. New York LLC records collect the county designated in the Articles, which determines the county clerk's two newspaper designations. Pennsylvania corporation records collect either the physical registered-office county or, when using a contracted CROP, the statutory county of venue for official-publication purposes under 15 Pa.C.S. § 109.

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

## Provisional estimates for the remaining variable-fee records

The 150 state combinations and the three Puerto Rico combinations are represented in the fee register. A record is counted as **verified** only when every mandatory government charge can be calculated from official fee rules and supported inputs; as of this update, 140/150 meet that standard and 10 remain incomplete.

The quote UI now exposes the county/parish selector and a separate amount field for each unresolved manual-quote component. Users can enter an actual publisher quote, parish recorder charge, Delaware new-company calculator result, or Illinois initial franchise-tax calculation and receive a clearly labelled **provisional estimate**. The entered amount is shown as user-supplied, not as a state-verified fee.

Provisional estimates do not change the record's verification status and cannot be used to create a cart. The cart API independently rejects every record whose status is not `verified`; this safeguard remains in place. No estimated publisher or recorder amounts are fabricated.

### Remaining ten records and why they are not yet verified

- Arizona LLC: statutory-agent county and, outside Maricopa/Pima, actual newspaper quote.
- Arizona corporation and nonprofit: ACC approval-letter notice route and any resulting newspaper quote.
- Delaware corporation: stock-specific official new-company calculator output and certificate page count.
- Illinois corporation: calculated initial franchise tax using paid-in capital, Illinois property, total property, Illinois gross business, and total gross business; the first $10,000 of tax liability is exempt for filings on/after Jan. 1, 2025.
- Louisiana corporation and nonprofit: registered-office parish recording charge; nonprofit fee schedule/form discrepancy also needs confirmation before filing.
- New York LLC: county-designated weekly and daily newspaper charges for six weeks.
- Pennsylvania corporation and nonprofit: county publication charges and whether a designated legal journal / single-newspaper exception applies.

GitHub Actions validates each push and pull request to the development and main branches by installing dependencies, running `npm run audit:fees`, running `npm run test:fees`, and building the Next.js application. Check the latest workflow run for the exact commit before treating a change as validated. A passing build and fee-engine test suite do not replace browser testing, Wix test-site integration testing, or independent legal review of the underlying fee sources.


## Remaining-record research notes (planning only)

The following ranges were supplied as budgeting context for the ten incomplete records. They are **not verified statutory amounts**, must not be used as automatic quote inputs, and do not change any record's eligibility. Obtain the exact publisher/recorder quote or company-specific calculation before marking a record verified.

| Record | Planning context only | Required treatment |
|---|---:|---|
| Arizona LLC | $0 where the statutory-agent county qualifies for ACC database posting; otherwise roughly $60–$120+ for three newspaper runs | County and statutory route control. For LLCs, A.R.S. §29-3201(G) uses the county population threshold; do not apply the LLC rule to corporations or nonprofits. |
| Arizona corporation | Roughly $60–$120+ if the ACC approval route requires newspaper publication | Follow the ACC approval notice; A.R.S. §10-3203(D) permits publication or ACC database entry. Do not assume a Maricopa/Pima exemption solely from the LLC rule. |
| Arizona nonprofit | Roughly $30–$80+ or more if newspaper publication is required | Follow the ACC approval notice and verify the actual publication route/quote. |
| Delaware corporation | User-supplied $175–$400+ figures concern **annual franchise tax**, not the one-time incorporation filing fee | Keep annual franchise tax outside the formation quote. Resolve the initial filing charge using the official new-company stock-type calculator and document page count. |
| Illinois corporation | 0.15% rate and first $10,000 of franchise-tax liability exempt for filings on/after Jan. 1, 2025 | The app calculates using actual paid-in capital and Illinois allocation inputs, including the $10,000 liability exemption and the statutory $2,000,000 plus 0.10% basis ceiling; do not assume every small company owes zero. |
| Louisiana corporation | Approximately $105+ was supplied as a parish recording budget estimate | Parish recording is not optional for an ordinary domestic business corporation: R.S. 12:205(D) requires filing the articles/certificate copy with the parish recorder within 30 days. Obtain the parish's exact fee. |
| Louisiana nonprofit | Approximately $105+ was supplied as a parish recording budget estimate | The nonprofit instructions likewise require parish recordation within 30 days. The current SOS fee schedule lists $95 for nonprofit articles; the older Form 395 PDF still displays $75, so use the current fee schedule and confirm at filing. |
| New York LLC | Roughly $300–$600+ in many upstate counties; $400–$1,000+ suburban; $1,100–$2,650+ New York County/NYC as reported planning ranges | Obtain quotes from the two county-clerk-designated newspapers for six weekly insertions. Add the mandatory $50 Certificate of Publication fee (already represented separately in the record). |
| Pennsylvania corporation | Roughly $100–$400+ for one-time notices | Obtain county-specific quotes. Publish in two newspapers of general circulation, one being the designated legal journal if any; if only one general-circulation newspaper exists in the county, one is sufficient. |
| Pennsylvania nonprofit | Roughly $100–$500 as reported planning ranges | Same county-specific publication treatment; retain proofs in corporate records. |

Official cross-checks:
- [Arizona LLC publication statute, A.R.S. §29-3201](https://www.azleg.gov/ars/29/03201.htm); [Arizona corporation publication/database statute, A.R.S. §10-3203](https://www.azleg.gov/ars/10/03203.htm); [Arizona nonprofit incorporation statute](https://www.azleg.gov/ars/10/03203.htm).
- [Delaware annual franchise tax method](https://corp.delaware.gov/frtaxcalc/) (annual tax, not formation filing fee).
- [Illinois Business Corporation Act, 805 ILCS 5/15.35](https://www.ilga.gov/legislation/ilcs/fulltext?DocName=080500050K15.35) (rate/exemption) and [§15.40](https://www.ilga.gov/legislation/ilcs/fulltext?DocName=080500050K15.40) (Illinois allocation basis), and [§15.45](https://www.ilga.gov/legislation/ilcs/fulltext?DocName=080500050K15.45) (rate, minimum and ceiling).
- [Louisiana R.S. 12:205](https://legis.la.gov/Legis/Law.aspx?d=76391); [Louisiana current SOS fee schedule](https://www.sos.la.gov/business-services/forms-fee-schedule); [Louisiana nonprofit Articles Form 395 instructions](https://www.sos.la.gov/BusinessServices/PublishedDocuments/395ArticlesofIncorporationLouisianaNonProfit.pdf).
- [New York LLC Law §206](https://www.nysenate.gov/legislation/laws/LLC/206); [New York DOS publication instructions](https://dos.ny.gov/forming-limited-liability-company-new-york).
- [Pennsylvania nonprofit publication guidance](https://www.pa.gov/agencies/dos/programs/business/types-of-filings-and-registrations/pennsylvania-nonprofit-corporations); [Pennsylvania Title 15](https://www.palegis.us/statutes/consolidated/view-statute?chpt=1&div=0&iFrame=true&ttl=15&txtType=HTM).

These notes are deliberately informational only. The data register remains 140 verified / 10 incomplete until each remaining mandatory charge has been resolved from authoritative inputs.


### Provisional quote input handling

The formation page now renders each record's structured required inputs (including conditional county/parish and publication fields) and passes them to server-side validation. County newspaper quotes for New York and Pennsylvania, Arizona publication quotes, Louisiana parish recording quotes, and Delaware's official calculator result are mapped into their corresponding provisional line items. Illinois initial franchise tax is calculated from the five company allocation inputs using the statutory rate and exemption. These provisional totals remain non-cartable until every record is fully verified; no live order or payment is initiated by this workflow.


## Full matrix audit

Run `npm run audit:fees` to validate all 153 jurisdiction/entity combinations, unique records, three entity types per state, required fee components, source URLs and verification dates, incomplete-record blockers and required inputs, and the published coverage counters. This is a structural integrity check; it does not independently establish the legal accuracy of every fee amount or replace a review of the linked government authority. Records with location- or business-specific mandatory costs remain incomplete until the necessary county/parish or company inputs and actual quotes are supplied. Do not mark those records verified merely because the structural audit passes.

## Deferred operational hardening

The current Vercel Hobby project has one published Firewall rate-limit rule, protecting `POST /api/cart`. A separate durable rate limit for `POST /api/quote` is intentionally deferred; do not add a new external backend service as part of the current website/fee-matrix completion work. Before broad public launch, review quote-endpoint abuse controls and either use an available platform-level rule or approve a shared durable limiter. Do not treat same-origin checks, request-size limits, or the cart Firewall rule as a complete substitute for quote API rate limiting.

## Formation intake deployment and filing records

The filing registry covers 153 combinations of jurisdiction and entity type. Each mapped questionnaire cites the official document and the relevant section for each field. A questionnaire becomes available for customer submission when its supported filing path is verified. Customers can still save their selection and contact details for a combination under review. Puerto Rico is selectable for intake. The 153-record fee register controls checkout eligibility.

Run `npm run test:intake` to check registry structure, source references, condition dependencies, validation, and submission gates. Pass `-- --require-all` to require a verified questionnaire for all 153 combinations.

The dashboard resumes a signed-in Wix member’s application from the `customerIntakeRecords` collection. Keep its read, insert, update and remove permissions restricted to Wix administrators and CMS editors. The application’s Wix CMS API key must remain server-side, scoped to the same `WIX_SITE_ID` as the member OAuth client. Set `WIX_CMS_LOCKED=true` only after verifying collection permissions. Configure `NEXT_PUBLIC_WIX_CLIENT_ID` and the server-only `FORM_FLOW_SESSION_SECRET` of at least 32 characters in each Vercel environment. Register that environment’s `/auth/callback` URL with its Wix OAuth app. Use a separate Wix test site and credentials for preview integration tests.

Submission writes the validated questionnaire, source document metadata, linked member/application/business IDs and the confirmation reference in one conditional update. A retry returns the existing reference. The customer dashboard can read the submission and receipt, and Wix CMS staff can manage its Review Status, Formation Status, Formation Record ID, Filing Confirmation and Internal Notes in Customer Intake Records. The filing record tracks staff work after submission. Staff obtain any required signatures and file with the jurisdiction separately.

The optional `/api/admin/filings` staff API requires an active Wix member session whose member ID appears in the server-only `FORM_FLOW_FILING_ADMIN_MEMBER_IDS` comma-separated allowlist. `GET` lists submissions or reads one using `?applicationId=...`. `PATCH` accepts `applicationId`, the current `revision`, and any changes to `reviewStatus`, `formationStatus`, `filingConfirmation` and `internalNotes`. A stale revision requires reloading the record before updating it.

### Customer application API

- `POST /api/intake` accepts `stateCode`, `entityType` and `packageName` for the signed-in member. It returns the existing record when the selection matches and HTTP 409 when the member already has an application for another selection.
- `GET /api/application` returns `{ application }`. It includes the linked IDs, current `revision`, saved `applicationStep`, `filingAnswers` and the receipt after submission. `application` is null until a selection is saved.
- `GET /api/formation-requirements?state=AL&entity=LLC` returns the official document and field definitions for a verified configuration. A field with `requiredWhen` applies only when its controlling answer matches.
- `PATCH /api/application` accepts the current `revision`, contact fields, the visible `filingAnswers` and the step to resume. Use `submit: true` and `reviewConfirmed: true` to submit. HTTP 422 returns `fieldErrors` keyed by input ID. HTTP 409 requires a reload or indicates the questionnaire is gated. Retrying a completed submission returns the original receipt.

See [formation progress](FORMATION-PROGRESS.md) for jurisdiction and fee status. Run `npm run test:backend` to exercise the application and staff routes with only synthetic records.
