import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { isEntityType, isPackageName, isStateCode } from "@/lib/pricing";
import { quoteFormation, validateQuoteInputs, type StateEntityFeeRecord, type QuoteInputs } from "@/lib/fee-matrix";
import { isFilingQuestionnaireReady } from "@/lib/formation-requirements";
import feeRegister from "@/data/formation-fees.json";
import { readJsonBody } from "@/lib/api-request";
import { checkoutPreviewEnabled, normalizeCheckoutEmail, writeCheckoutHandoff, clearCheckoutHandoff } from "@/lib/checkout-handoff";

export const runtime = "nodejs";
const records = feeRegister.records as unknown as StateEntityFeeRecord[];
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

// A simulation is never a purchase, never calls Wix payments and never writes
// customer data, orders, entitlements, sessions, receipts or emails.
export async function POST(request: Request) {
  if (!checkoutPreviewEnabled())
    return json({ error: "Checkout simulation is available only in development previews." }, 404);
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return json({ error: "Request origin could not be verified." }, 403);
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return json({ error: "Invalid simulation request." }, parsed.status);
    if (!parsed.value || typeof parsed.value !== "object" || Array.isArray(parsed.value))
      return json({ error: "Invalid simulation request." }, 400);
    const body = parsed.value as Record<string, unknown>;
    await clearCheckoutHandoff();
    const email = normalizeCheckoutEmail(body.email);
    if (!email) return json({ error: "Enter a valid receipt email address." }, 400);
    const state = typeof body.stateCode === "string" ? body.stateCode : "";
    const entity = typeof body.entityType === "string" ? body.entityType : "";
    const plan = typeof body.packageName === "string" ? body.packageName : "";
    if (!isStateCode(state) || !isEntityType(entity) || !isPackageName(plan) || !["success", "declined"].includes(String(body.outcome)))
      return json({ error: "Choose a valid formation selection and test outcome." }, 400);
    if (validateQuoteInputs(body.inputs ?? {}).length)
      return json({ error: "Complete valid filing inputs before simulating checkout." }, 422);
    const record = records.find(r => r.stateCode === state && r.entityType === entity);
    if (!record || record.status !== "verified" || !isFilingQuestionnaireReady(state, entity))
      return json({ error: "This filing path requires additional verification before checkout testing." }, 409);
    const quote = quoteFormation(record, plan, (body.inputs ?? {}) as QuoteInputs);
    if (!quote.ready || quote.provisional || !Number.isFinite(quote.total))
      return json({ error: "A complete verified quote is required." }, 409);
    const cents = Math.round(quote.total * 100);
    if (!Number.isSafeInteger(cents) || cents <= 0) return json({ error: "Invalid quote amount." }, 409);
    const testReference = "TEST-" + randomUUID();
    if (body.outcome === "success") {
      await writeCheckoutHandoff({ mode: "simulation-only", email, stateCode: state, entityType: entity, packageName: plan, inputs: (body.inputs ?? {}) as QuoteInputs, totalCents: cents, testReference, expiresAt: Date.now() + 60 * 60 * 1000 });
    }
    return json({ mode: "simulation-only", outcome: body.outcome, testReference, totalCents: cents, currency: "USD", realPayment: false, accountEntitlement: false, orderCreated: false, receiptEmail: email, receiptDelivery: "simulated", handoffReady: body.outcome === "success" });
  } catch {
    return json({ error: "The checkout simulation is temporarily unavailable." }, 503);
  }
}
