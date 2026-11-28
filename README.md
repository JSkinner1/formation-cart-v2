# Formation Cart V2

Existing Next.js app for choosing a formation location, entity type, and Starter, Pro, or Elite package, then preparing a Wix Cart V2 test cart. Wix credentials remain server-side. The app does not place orders or initiate payments.

## Selection and Wix buttons

The page accepts optional query parameters and keeps selections editable:

- `?package=Starter`, `?package=Pro`, or `?package=Elite`
- `&state=CA` (state code or full state/territory name)
- `&entityType=LLC` (or `&entity=LLC`)

Visible location options include all 50 states and Puerto Rico; internal values are postal codes.

## Configure real prices

Set `FORMATION_PRICING_JSON` as a server-side environment variable in the deployment. Supply verified values only. The shape is a nested state-code / entity-type / package map, with decimal strings for service package price and filing fee:

```json
{
  "CA": {
    "LLC": {
      "Starter": { "packagePrice": "<verified amount>", "filingFee": "<verified amount>" },
      "Pro": { "packagePrice": "<verified amount>", "filingFee": "<verified amount>" },
      "Elite": { "packagePrice": "<verified amount>", "filingFee": "<verified amount>" }
    }
  }
}
```

Add only known state/entity/package combinations; absent or invalid combinations show “Pricing configuration needed.” The browser receives the validated price matrix to display selection totals. Do not put credentials in this variable or in client code.

## Wix test-cart setup

Configure these server environment variables only after an isolated Wix test site is ready:

- `WIX_CART_MODE=test` (required; any other value disables cart calls)
- `WIX_API_ACCESS_TOKEN`
- `WIX_SITE_ID`
- `WIX_STORES_APP_ID`

`POST /api/cart` creates and calculates a cart from the selected configured package and filing fee, and returns a checkout URL without redirecting. It never initiates payment or places an order. No fake product prices or $1 test fees are used. `/api/health` remains an independent no-credentials health check.

## Local development

Run `npm install`, then `npm run dev`; run `npm run build` to build. Configure a test environment and verified price matrix before testing cart creation. Never configure live Wix credentials or payment processing for this prototype. The live Wix site is not modified or published by these changes.
