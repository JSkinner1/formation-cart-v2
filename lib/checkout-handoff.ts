import "server-only";
import { cookies } from "next/headers";
import { seal, unseal } from "@/lib/wix-session";
import { isEntityType, isPackageName, isStateCode, type EntityType, type PackageName } from "@/lib/pricing";
import { validateQuoteInputs, type QuoteInputs } from "@/lib/fee-matrix";

export const checkoutHandoffCookie = "form_flow_checkout_preview";
export const checkoutCompletePath = "/checkout/complete";
export type CheckoutHandoff = {
  mode: "simulation-only"; email: string; stateCode: string; entityType: EntityType;
  packageName: PackageName; inputs: QuoteInputs; totalCents: number; testReference: string; expiresAt: number; variableQuoteRevision?:string;
};
export function checkoutPreviewEnabled() {
  return process.env.VERCEL_ENV === "preview" || (!process.env.VERCEL_ENV && process.env.NODE_ENV === "development");
}
export function normalizeCheckoutEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}
export async function readCheckoutHandoff(): Promise<CheckoutHandoff | null> {
  if (!checkoutPreviewEnabled()) return null;
  try {
    const store = await cookies();
    const value = store.get(checkoutHandoffCookie)?.value;
    if (!value) return null;
    const data = unseal<CheckoutHandoff>(value);
    if (data.mode !== "simulation-only" || !Number.isFinite(data.expiresAt) || data.expiresAt <= Date.now() ||
      (data.variableQuoteRevision!==undefined&&!/^[0-9a-f-]{36}$/i.test(data.variableQuoteRevision)) || normalizeCheckoutEmail(data.email) !== data.email || !isStateCode(data.stateCode) ||
      !isEntityType(data.entityType) || !isPackageName(data.packageName) || validateQuoteInputs(data.inputs).length ||
      !Number.isSafeInteger(data.totalCents) || data.totalCents <= 0 || !/^TEST-[a-f0-9-]{36}$/.test(data.testReference)) return null;
    return data;
  } catch { return null; }
}
export async function writeCheckoutHandoff(data: CheckoutHandoff) {
  if (!checkoutPreviewEnabled()) throw Error("Preview checkout unavailable.");
  const value = seal(data);
  if (value.length > 3700) throw Error("Checkout details exceed secure handoff size.");
  (await cookies()).set(checkoutHandoffCookie, value, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60,
  });
}
export async function clearCheckoutHandoff() {
  (await cookies()).delete(checkoutHandoffCookie);
}
