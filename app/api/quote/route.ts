import { checkoutPreviewEnabled } from "@/lib/checkout-handoff";
import { NextResponse } from "next/server";
import { isEntityType, isPackageName, isStateCode } from "@/lib/pricing";
import { quoteFormation, validateQuoteInputs, simulationQuoteEligible, customerFeeFacts, automaticFeePlan, type StateEntityFeeRecord, type QuoteInputs } from "@/lib/fee-matrix";
import feeRegister from "@/data/formation-fees.json";
import { readJsonBody } from "@/lib/api-request";
import { isFilingQuestionnaireReady } from "@/lib/formation-requirements";

export const dynamic = "force-dynamic";
const register = feeRegister as unknown as { records: StateEntityFeeRecord[] };

export async function POST(request: Request) {
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return NextResponse.json({ error: parsed.status === 413 ? "Request body is too large." : "Invalid quote request." }, { status: parsed.status });
    const input = parsed.value;
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return NextResponse.json({ error: "Invalid quote request." }, { status: 400 });
    }
    const body = input as Record<string, unknown>;
    const stateCode = String(body.stateCode || "").toUpperCase();
    const entityType = String(body.entityType || "");
    const packageName = String(body.packageName || "");
    if (!isStateCode(stateCode) || !isEntityType(entityType) || !isPackageName(packageName)) {
      return NextResponse.json({ error: "Invalid state/entity/package selection." }, { status: 400 });
    }
    const inputErrors = validateQuoteInputs(body.inputs ?? {});
    if (inputErrors.length) return NextResponse.json({ error: inputErrors.join("; ") }, { status: 400 });
    const record = register.records.find(r => r.stateCode === stateCode && r.entityType === entityType);
    const facts = customerFeeFacts(record,(body.inputs??{}) as QuoteInputs);
    const feePlan = automaticFeePlan(record,facts);
    const quote = quoteFormation(record,packageName,facts);
    return NextResponse.json({ selection: { stateCode, entityType, packageName }, recordStatus: record?.status ?? "missing", questionnaireReady: isFilingQuestionnaireReady(stateCode, entityType), simulationQuoteEligible: checkoutPreviewEnabled() && simulationQuoteEligible(record, quote, facts), quote, feePlan }, { status: quote.ready ? 200 : 409 });
  } catch {
    return NextResponse.json({ error: "Quote calculation is temporarily unavailable." }, { status: 500 });
  }
}
