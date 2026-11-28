import { NextResponse } from "next/server";

const WIX_API = "https://www.wixapis.com/ecom/v2";
const TEST_FEE_AMOUNT = "1.00";
const TEST_FEE_NAME = "TEST Filing Fee ($1.00)";

function env(name: string) {
  return process.env[name]?.trim() || "";
}

function requireConfig() {
  const token = env("WIX_API_ACCESS_TOKEN");
  const siteId = env("WIX_SITE_ID");
  const starterProductId = env("WIX_STARTER_PRODUCT_ID");
  const storesAppId = env("WIX_STORES_APP_ID");
  if (!token || !siteId || !starterProductId || !storesAppId ||
      [token, siteId, starterProductId].some(v => v.startsWith("REPLACE"))) {
    throw new Error("Wix test configuration is not set. This prototype is intentionally disconnected.");
  }
  return { token, siteId, starterProductId, storesAppId };
}

async function wixFetch(path: string, method: string, body?: unknown) {
  const { token, siteId } = requireConfig();
  const res = await fetch(`${WIX_API}${path}`, {
    method,
    headers: {
      Authorization: token,
      "Wix-Site-Id": siteId,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Wix API ${res.status}: ${JSON.stringify(payload)}`);
  }
  return payload;
}

export async function POST(request: Request) {
  try {
    const input = await request.json();
    const stateCode = String(input.stateCode || "").toUpperCase();
    const entityType = String(input.entityType || "");
    const packageName = String(input.packageName || "");

    // This prototype accepts selection keys only. Never accept a client-supplied price.
    if (!stateCode || !["LLC", "Corporation", "Nonprofit"].includes(entityType) ||
        packageName !== "Starter") {
      return NextResponse.json({ error: "Invalid state/entity/package selection." }, { status: 400 });
    }

    const { starterProductId, storesAppId } = requireConfig();

    // Cart V2: catalog Starter product + fixed $1 test custom service fee.
    // Dynamic state/entity/package price components are intentionally not added
    // until the authoritative price matrix is configured and reviewed.
    const createResponse = await wixFetch("/carts", "POST", {
      catalogItems: [{
        catalogReference: {
          catalogItemId: starterProductId,
          appId: storesAppId
        },
        quantity: 1
      }],
      customItems: [{
        name: { original: TEST_FEE_NAME },
        quantityInfo: { requestedQuantity: 1 },
        pricing: { price: { amount: TEST_FEE_AMOUNT } },
        attributes: { itemType: { preset: "SERVICE" } }
      }],
      cart: {
        note: `Prototype selection: ${stateCode} / ${entityType} / ${packageName}`,
        source: { channelType: "WEB" }
      }
    });

    const cartId = createResponse?.cart?.id;
    if (!cartId) throw new Error("Wix Create Cart response did not contain a cart ID.");

    const calculated = await wixFetch(`/carts/${cartId}/calculate`, "POST", {
      refreshCart: true
    });
    const checkoutResponse = await wixFetch(`/carts/${cartId}/get-checkout-url`, "POST", {});

    return NextResponse.json({
      mode: "prototype-test-only",
      selection: { stateCode, entityType, packageName },
      cartId,
      cart: calculated?.cart,
      summary: calculated?.summary,
      checkoutUrl: checkoutResponse?.checkoutUrl,
      safety: {
        livePaymentsConfiguredByThisApp: false,
        orderPlaced: false,
        paymentInitiated: false,
        note: "Checkout URL returned only. Do not use a live Wix site/payment setup for testing."
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
