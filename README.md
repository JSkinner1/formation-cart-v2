# Formation Cart V2

Next.js formation selection app for 50 U.S. states, LLCs, for-profit corporations and nonprofits. The current flow prepares Wix Cart V2 test carts only; it does not place orders or initiate payment.

## Packages

- Starter — $149
- Pro — $299
- Creator & Influencer — $399

The legacy `?package=Elite` query parameter is accepted as an alias for Creator & Influencer during transition. New links should use `?package=Creator%20%26%20Influencer`.

Package metadata defines resource and support tiers. Resource descriptions currently communicate planned library categories; this deployment does not itself provide member accounts, gated resource delivery, or an operational support SLA.

## State fee configuration

Set `FORMATION_PRICING_JSON` as a server-side Vercel environment variable. The app intentionally does not guess state filing fees. Each configured state/entity/package record must include a verified official fee amount, package fee coverage, official source URL, verification date and verified status.

Example shape (illustrative values only; do not deploy these example amounts):

```json
{
  "CA": {
    "LLC": {
      "Starter": {
        "filingFee": "70.00",
        "includedFilingCoverage": "70.00",
        "sourceUrl": "https://www.sos.ca.gov/",
        "verifiedOn": "2026-11-29",
        "status": "verified"
      }
    }
  }
}
```

The example is schema-only and must not be copied as a verified fee ledger without confirming the specific fee against the agency's current filing instructions. Unconfigured or invalid records are excluded from quotes and cart creation.

The quote separates Formation Cart's package service price, state government filing fee, included filing-fee benefit, remaining government filing fee and total due. Payment-method processing costs are treated as internal business costs, not customer-facing surcharges. Variable mandatory state fees require additional state/entity-specific inputs and must not be represented by guessed flat amounts.

## Wix test-cart setup

Configure server-side environment variables only for an isolated Wix test site:

- `WIX_CART_MODE=test` (required; other values disable cart calls)
- `WIX_API_ACCESS_TOKEN`
- `WIX_SITE_ID`
- `WIX_STORES_APP_ID`

The cart endpoint uses only configured, verified pricing. It prepares and calculates a test cart and returns a checkout URL; it does not place an order or initiate payment. Do not configure live payment credentials for this prototype.

## Vercel

Connect the GitHub repository to the Vercel project and allow the default-branch commit to trigger the existing deployment. Set server-side environment variables in Vercel only after the fee ledger and isolated Wix test credentials are ready. Never expose Wix credentials in client-side variables.

## Local development

Run `npm install`, then `npm run dev`; run `npm run build` before deployment. Test all entity types, all packages, legacy Elite links, unavailable/unverified fee records and cart creation in Wix test mode.
