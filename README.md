# Cart V2 prototype (not deployed)

This is a non-production scaffold for an external cart app using Wix eCommerce Cart V2.

## What it does now
- Simple UI for selecting a state, entity type, and package (Starter only in this prototype).
- `POST /api/cart` prepares a Wix Cart V2 request with the Starter catalog product and a $1.00 custom `TEST Filing Fee`.
- Server-side calls to Create Cart, Calculate Cart, and Get Checkout URL.
- Secrets are read only from server environment variables.

## What it does NOT do
- Does not connect to a Wix site until credentials and IDs are configured.
- Does not create OAuth credentials.
- Does not enable or connect payment processing.
- Does not place orders or initiate transactions.
- Does not have production state/entity/package fee data yet. The real price matrix must be provided and configured before dynamic pricing is enabled.
- Does not deploy itself.

## Recommended hosting
Vercel (Next.js) with source in a private GitHub repository. Use Vercel environment variables for secrets after a separate test site/app is prepared. Keep production secrets out of source, browser code, screenshots, and chat.

## Local preparation
1. Install Node.js LTS.
2. Copy `.env.example` to `.env.local` (leave placeholders until a test Wix site and credentials are deliberately created).
3. Run `npm install`, then `npm run dev`.
4. Open `http://localhost:3000`.
5. The UI can be viewed, but the Wix cart API will return a configuration error until test credentials and product/site IDs are supplied.

## Wix API calls prepared
- `POST https://www.wixapis.com/ecom/v2/carts`
- `POST https://www.wixapis.com/ecom/v2/carts/{cartId}/calculate`
- `POST https://www.wixapis.com/ecom/v2/carts/{cartId}/get-checkout-url`

The checkout URL is returned as data. This scaffold does not redirect automatically, does not place orders, and does not charge anything.

## Important test-safety note
The $1.00 line is named `TEST Filing Fee`. Do not use it in a live cart or publish the prototype. Wix Cart V2 API cart creation/calculation/checkout URL retrieval is not itself a payment transaction, but opening a checkout URL on a site with active live payment methods could allow a buyer to proceed. Only test on a dedicated Wix test site or after safe test checkout configuration has been established.

## Remaining setup (account-dependent)
- Create a dedicated Wix test site or confirm an isolated test environment.
- Create an app/OAuth setup only after approval; determine exact required scopes for Cart V2.
- Configure the Wix site ID and Starter product ID.
- Confirm product catalog app ID for the target Wix product.
- Supply the state/entity/package price matrix from verified fee sources.
- Decide whether the custom state filing fee and service-price components are separate custom line items.
- Test cart calculation and checkout URL against the isolated Wix test site.
- Research and confirm payment-provider eligibility before connecting a provider.
