import { NextResponse } from "next/server";
import { isEntityType, isPackageName, isStateCode } from "@/lib/pricing";
import { quoteFormation, validateQuoteInputs } from "@/lib/fee-matrix";
import feeRegister from "@/data/formation-fees.json";
import { readJsonBody } from "@/lib/api-request";

const WIX_API = "https://www.wixapis.com/ecom/v2";
const register = feeRegister as unknown as { records: Array<{ stateCode: string; entityType: "LLC" | "Corporation" | "Nonprofit"; status: "verified" | "needs_review" | "incomplete"; lastReviewedOn: string | null; components: unknown[] }> };

function env(name: string) { return process.env[name]?.trim() || ""; }

function requireTestConfig() {
  const token = env("WIX_API_ACCESS_TOKEN");
  const siteId = env("WIX_SITE_ID");
  const storesAppId = env("WIX_STORES_APP_ID");
  if (env("WIX_CART_MODE").toLowerCase() !== "test") throw new Error("Wix Cart V2 is disabled unless WIX_CART_MODE=test is explicitly set.");
  if (!token || !siteId || !storesAppId || [token, siteId, storesAppId].some(value => value.startsWith("REPLACE"))) {
    throw new Error("Wix test configuration is not set. Add test-site credentials server-side to enable cart preparation.");
  }
  return { token, siteId };
}

function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    if (new URL(origin).origin !== new URL(request.url).origin) return false;
  } catch {
    return false;
  }
  const fetchSite = request.headers.get("sec-fetch-site");
  return fetchSite === null || fetchSite === "same-origin" || fetchSite === "none";
}

async function wixFetch(path: string, method: string, body?: unknown) {
  const { token, siteId } = requireTestConfig();
  const response = await fetch(`${WIX_API}${path}`, {
    method,
    headers: { Authorization: token, "Wix-Site-Id": siteId, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Wix API ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin cart requests are not allowed." }, { status: 403 });
  }
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return NextResponse.json({ error: parsed.status === 413 ? "Request body is too large." : "Invalid cart request." }, { status: parsed.status });
    const input = parsed.value;
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return NextResponse.json({ error: "Invalid cart request." }, { status: 400 });
    }
    const body = input as Record<string, unknown>;
    const stateCode = String(body.stateCode || "").toUpperCase();
    const entityType = String(body.entityType || "");
    const rawPackage = String(body.packageName || "");
    const packageName = rawPackage === "Elite" ? "Creator & Influencer" : rawPackage;

    if (!isStateCode(stateCode) || stateCode === "PR" || !isEntityType(entityType) || !isPackageName(packageName)) {
      return NextResponse.json({ error: "Invalid state/entity/package selection." }, { status: 400 });
    }

    const inputErrors = validateQuoteInputs(body.inputs ?? {});
    if (inputErrors.length) return NextResponse.json({ error: inputErrors.join("; ") }, { status: 400 });

    // The register is the sole authority for cart eligibility. Legacy flat-fee
    // environment variables cannot override an incomplete or unverified record.
    const record = register.records.find(item => item.stateCode === stateCode && item.entityType === entityType);
    if (!record || record.status !== "verified") {
      return NextResponse.json({
        error: "This state's mandatory formation charges have not all been officially verified. No cart was created.",
        pricingConfigured: false,
        recordStatus: record?.status ?? "missing",
      }, { status: 409 });
    }

    const quote = quoteFormation(record as never, packageName, body.inputs ?? {});
    if (!quote.ready) {
      return NextResponse.json({ error: quote.reason, missingInputs: quote.missingInputs, sources: quote.sources }, { status: 409 });
    }

    requireTestConfig();
    const customItems: Array<Record<string, unknown>> = [{
      name: { original: `${packageName} formation service — ${entityType} (${stateCode})` },
      quantityInfo: { requestedQuantity: 1 },
      pricing: { price: { amount: quote.packagePrice.toFixed(2) } },
      attributes: { itemType: { preset: "SERVICE" } },
    }];
    if (quote.remainingGovernmentFee > 0) {
      customItems.push({
        name: { original: `Remaining mandatory government formation fees — ${stateCode}` },
        quantityInfo: { requestedQuantity: 1 },
        pricing: { price: { amount: quote.remainingGovernmentFee.toFixed(2) } },
        attributes: { itemType: { preset: "SERVICE" } },
      });
    }

    const created = await wixFetch("/carts", "POST", {
      customItems,
      cart: {
        note: `Test formation selection: ${stateCode} / ${entityType} / ${packageName}. Mandatory government fees: $${quote.governmentFee.toFixed(2)}; State Filing Fees Included: $${quote.includedCoverage.toFixed(2)}.`,
        source: { channelType: "WEB" },
        settings: { demoOverride: true },
      },
    });
    const cartId = created?.cart?.id;
    if (!cartId) throw new Error("Wix Create Cart response did not contain a cart ID.");
    if (created?.cart?.demo !== true) throw new Error("Wix did not confirm that the created cart is a demo cart.");

    const calculated = await wixFetch(`/carts/${encodeURIComponent(cartId)}/calculate`, "POST", { refreshCart: true });
    if (calculated?.cart?.demo !== true || calculated?.cart?.orderPlaced === true) {
      throw new Error("Wix returned a cart that did not satisfy the test-only safety checks.");
    }
    return NextResponse.json({
      mode: "test-only", selection: { stateCode, entityType, packageName }, quote,
      cartId, cart: calculated?.cart, summary: calculated?.summary,
      safety: { demoCartConfirmedByWix: true, livePaymentsConfiguredByThisApp: false, orderPlaced: false, paymentInitiated: false },
    });
  } catch (error) {
    // Avoid returning upstream Wix details, configuration hints, or payloads to clients.
    return NextResponse.json({ error: "Cart preparation is temporarily unavailable. Please try again later." }, { status: 503 });
  }
}
