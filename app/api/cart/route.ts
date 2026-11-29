import { NextResponse } from "next/server";
import { getPricingConfiguration, getQuote, isEntityType, isPackageName, isStateCode } from "@/lib/pricing";

const WIX_API = "https://www.wixapis.com/ecom/v2";

function env(name: string) {
  return process.env[name]?.trim() || "";
}

function requireTestConfig() {
  const token = env("WIX_API_ACCESS_TOKEN");
  const siteId = env("WIX_SITE_ID");
  const storesAppId = env("WIX_STORES_APP_ID");
  if (env("WIX_CART_MODE").toLowerCase() !== "test") {
    throw new Error("Wix Cart V2 is disabled unless WIX_CART_MODE=test is explicitly set.");
  }
  if (!token || !siteId || !storesAppId || [token, siteId, storesAppId].some(value => value.startsWith("REPLACE"))) {
    throw new Error("Wix test configuration is not set. Add test-site credentials server-side to enable cart preparation.");
  }
  return { token, siteId };
}

async function wixFetch(path: string, method: string, body?: unknown) {
  const { token, siteId } = requireTestConfig();
  const response = await fetch(`${WIX_API}${path}`, {
    method,
    headers: {
      Authorization: token,
      "Wix-Site-Id": siteId,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Wix API ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

export async function POST(request: Request) {
  try {
    const input = await request.json();
    const stateCode = String(input.stateCode || "").toUpperCase();
    const entityType = String(input.entityType || "");
    const rawPackage = String(input.packageName || "");
    const packageName = rawPackage === "Elite" ? "Creator & Influencer" : rawPackage;

    if (!isStateCode(stateCode) || !isEntityType(entityType) || !isPackageName(packageName)) {
      return NextResponse.json({ error: "Invalid state/entity/package selection." }, { status: 400 });
    }

    const config = getPricingConfiguration();
    const quote = config.pricing ? getQuote(stateCode, entityType, packageName, config.pricing) : null;
    if (!quote) {
      return NextResponse.json({
        error: "A current, verified government fee record is not configured for this state, entity type and package. No cart was created.",
        pricingConfigured: false,
      }, { status: 409 });
    }

    requireTestConfig();
    const customItems = [{
      name: { original: `${packageName} formation service — ${entityType} (${stateCode})` },
      quantityInfo: { requestedQuantity: 1 },
      pricing: { price: { amount: quote.packagePrice } },
      attributes: { itemType: { preset: "SERVICE" } },
    }];
    if (Number(quote.remainingGovernmentFee) > 0) {
      customItems.push({
        name: { original: `Remaining state government filing fee — ${stateCode}` },
        quantityInfo: { requestedQuantity: 1 },
        pricing: { price: { amount: quote.remainingGovernmentFee } },
        attributes: { itemType: { preset: "SERVICE" } },
      });
    }

    const created = await wixFetch("/carts", "POST", {
      customItems,
      cart: {
        note: `Test formation selection: ${stateCode} / ${entityType} / ${packageName}. Included filing fee benefit: $${quote.includedCoverage}. Government fee source: ${quote.feeSource}`,
        source: { channelType: "WEB" },
      },
    });
    const cartId = created?.cart?.id;
    if (!cartId) throw new Error("Wix Create Cart response did not contain a cart ID.");

    const calculated = await wixFetch(`/carts/${encodeURIComponent(cartId)}/calculate`, "POST", { refreshCart: true });
    const checkout = await wixFetch(`/carts/${encodeURIComponent(cartId)}/get-checkout-url`, "POST", {});
    return NextResponse.json({
      mode: "test-only",
      selection: { stateCode, entityType, packageName },
      quote,
      cartId,
      cart: calculated?.cart,
      summary: calculated?.summary,
      checkoutUrl: checkout?.checkoutUrl,
      safety: { livePaymentsConfiguredByThisApp: false, orderPlaced: false, paymentInitiated: false },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
