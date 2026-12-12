import "server-only";
import { asRecord, readIntakeAnswers, type IntakeItem } from "@/lib/formation-cms";

export function checkoutSummary(item: IntakeItem) {
  const answers = readIntakeAnswers(item);
  const test = asRecord(answers.checkoutSimulation);
  if (test?.mode === "simulation-only" && test.realPayment === false &&
      typeof test.reference === "string" && /^TEST-[a-f0-9-]{36}$/.test(test.reference) &&
      typeof test.totalCents === "number" && Number.isSafeInteger(test.totalCents) && test.totalCents > 0 &&
      test.receiptDelivery === "simulated") {
    return { status: "SIMULATED" as const, reference: test.reference, totalCents: test.totalCents, realPayment: false };
  }
  // A quote, registration, or submitted application is never proof of payment.
  return { status: "NOT_COLLECTED" as const, reference: null, totalCents: null, realPayment: false };
}
