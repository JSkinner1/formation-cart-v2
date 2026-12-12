import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { seal, sessionCookieName, unseal } from "@/lib/wix-session";
import { staffAccess } from "@/lib/staff-access";

const collection = "customerIntakeRecords";
const wixOrigin = "https://www.wixapis.com";

type Session = { accessToken: string; refreshToken: string; expiresAt: number };
export type IntakeItem = { id: string; data: Record<string, unknown> };

export class IntakeError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function intakeJson(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function intakeError(error: unknown) {
  return error instanceof IntakeError
    ? intakeJson({ error: error.message }, error.status)
    : intakeJson({ error: "The formation application service is unavailable." }, 503);
}

export function verifyIntakeOrigin(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    throw new IntakeError("Request origin could not be verified.", 403);
  }
}

export async function requireIntakeMemberProfile() {
  const store = await cookies();
  const value = store.get(sessionCookieName())?.value;
  let session: Session;
  try {
    if (!value) throw new Error("No session");
    session = unseal<Session>(value);
    if (!session.accessToken || !session.refreshToken || !Number.isFinite(session.expiresAt)) throw new Error("Invalid session");
  } catch {
    throw new IntakeError("Sign in to access your formation application.", 401);
  }

  if (session.expiresAt <= Date.now() + 60_000) {
    const response = await fetch(wixOrigin + "/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: process.env.NEXT_PUBLIC_WIX_CLIENT_ID, grantType: "refresh_token", refreshToken: session.refreshToken }),
      cache: "no-store",
    });
    const data = await response.json().catch(() => null);
    if (response.status >= 500) throw new IntakeError("Wix sign-in is temporarily unavailable.", 502);
    if (!response.ok || !data?.access_token || !data?.refresh_token) {
      throw new IntakeError("Your Wix sign-in expired. Please sign in again.", 401);
    }
    session = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + Math.max(60, Number(data.expires_in) || 14400) * 1000,
    };
    store.set(sessionCookieName(), seal(session), {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 14,
    });
  }

  const response = await fetch(wixOrigin + "/members/v1/members/my?fieldSet=FULL", {
    headers: { Authorization: session.accessToken }, cache: "no-store",
  });
  const data = await response.json().catch(() => null);
  if (response.status >= 500) throw new IntakeError("Wix sign-in is temporarily unavailable.", 502);
  if (!response.ok || typeof data?.member?.id !== "string" || !data.member.id) {
    throw new IntakeError("Your Wix member session could not be confirmed. Please sign in again.", 401);
  }
  return {id:data.member.id as string,loginEmail:typeof data.member.loginEmail==='string'?data.member.loginEmail:null};
}

export async function requireIntakeMember(){
  const member = await requireIntakeMemberProfile();
  // Launch guard: no production customer entitlement is implemented yet.
  // Wix identity alone, a test receipt, or a demo payment is never proof of payment.
  // Existing staff authorization remains independent of customer purchase access.
  if (process.env.VERCEL_ENV === "production" && staffAccess(member.id).role !== "administrator") {
    throw new IntakeError("Customer access opens after a verified formation purchase. Checkout is not yet enabled.", 403);
  }
  return member.id;
}

async function cms(path: string, method: "POST" | "PATCH", body: unknown) {
  const key = process.env.WIX_CMS_API_KEY;
  const site = process.env.WIX_SITE_ID;
  if (process.env.WIX_CMS_LOCKED !== "true" || !key || !site) {
    throw new IntakeError("Secure formation application storage is unavailable.", 503);
  }
  const response = await fetch(wixOrigin + "/wix-data/v2/items" + path, {
    method,
    headers: { Authorization: key, "wix-site-id": site, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json().catch(() => null);
  return { response, data };
}

export async function queryIntakeItems(filter: Record<string, unknown>, limit: number, offset = 0) {
  const { response, data } = await cms("/query", "POST", {
    dataCollectionId: collection,
    query: { filter, sort: [{ fieldName: "_id", order: "ASC" }], paging: { limit, offset } },
    consistentRead: true,
  });
  if (!response.ok || !Array.isArray(data?.dataItems)) {
    throw new IntakeError("Unable to check existing applications.", 502);
  }
  const items = data.dataItems as unknown[];
  if (!items.every(isIntakeItem)) throw new IntakeError("Application storage returned an invalid record.", 502);
  return items;
}

function isIntakeItem(item: unknown): item is IntakeItem {
  const record = asRecord(item);
  return !!record && typeof record.id === "string" && !!record.id && !!asRecord(record.data);
}

export async function findMemberIntake(memberId: string) {
  const items = await queryIntakeItems({ memberId }, 2);
  if (items.length > 1) throw new IntakeError("Multiple applications found. Contact support before continuing.", 409);
  const item = items[0];
  if (!item) return null;
  if (item.data.memberId !== memberId || (item.data._owner !== memberId && item.data.createdBy !== "form-flow-server")) {
    throw new IntakeError("Application ownership could not be verified.", 403);
  }
  return item;
}

export function stableIntakeId(kind: "application" | "business" | "filing", id: string) {
  const hex = createHash("sha256").update(`form-flow:${kind}:${id}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export async function insertMemberIntake(memberId: string, values: Record<string, unknown>) {
  const id = stableIntakeId("application", memberId);
  const { response, data } = await cms("", "POST", {
    dataCollectionId: collection,
    dataItem: { id, data: { ...values, memberId, createdBy: "form-flow-server" } },
  });
  if (response.ok && isIntakeItem(data?.dataItem) && data.dataItem.id === id && data.dataItem.data.memberId === memberId) {
    return { item: data.dataItem, created: true };
  }

  // A retry or concurrent creation can have committed even when this request failed.
  const existing = await findMemberIntake(memberId);
  if (existing) return { item: existing, created: false };
  throw new IntakeError("Wix could not save your draft application. Please try again.", 502);
}

export function wixDate(value: string) {
  return { $date: value };
}

function dateString(value: unknown) {
  if (typeof value === "string") return value;
  const date = asRecord(value)?.$date;
  return typeof date === "string" ? date : undefined;
}

export function intakeRevision(item: IntakeItem) {
  return [dateString(item.data._updatedDate), dateString(item.data.updatedAt)].join("|");
}

export async function patchIntake(item: IntakeItem, filter: Record<string, unknown>, changes: Record<string, unknown>) {
  const previous = dateString(item.data.updatedAt);
  const previousMillis = previous ? Date.parse(previous) : 0;
  const updatedAt = new Date(Math.max(Date.now(), Number.isFinite(previousMillis) ? previousMillis + 1 : 0)).toISOString();
  const modifiedDate = dateString(item.data._updatedDate);
  const { response, data } = await cms("/" + encodeURIComponent(item.id), "PATCH", {
    dataCollectionId: collection,
    patch: {
      dataItemId: item.id,
      fieldModifications: Object.entries({ ...changes, updatedAt: wixDate(updatedAt) }).map(([fieldPath, value]) => ({
        fieldPath, action: "SET_FIELD", setFieldOptions: { value },
      })),
    },
    condition: { filter: {
      ...filter,
      ...(modifiedDate ? { _updatedDate: wixDate(modifiedDate) } : {}),
      updatedAt: item.data.updatedAt ?? { $exists: false },
    } },
  });
  if (response.ok && isIntakeItem(data?.dataItem) && data.dataItem.id === item.id && dateString(data.dataItem.data.updatedAt) === updatedAt &&
    Object.entries(changes).every(([key, value]) => {
      const saved = data.dataItem.data[key];
      return asRecord(value)?.$date ? dateString(saved) === dateString(value) : saved === value;
    })) {
    return data.dataItem;
  }
  const unmetCondition = response.status === 428 && data?.details?.applicationError?.code === "WDE0193";
  if (response.ok || unmetCondition || [404, 409, 412].includes(response.status)) {
    throw new IntakeError("The application changed. Reload before saving again.", 409);
  }
  throw new IntakeError("Unable to save the application. Reload before trying again.", 502);
}

export function readIntakeAnswers(item: IntakeItem) {
  const value = item.data.intakeAnswers;
  if (value === undefined || value === null || value === "") return {};
  try {
    const parsed = asRecord(typeof value === "string" ? JSON.parse(value) : value);
    if (parsed) return parsed;
  } catch {
    // Preserve any unrecognized legacy data for manual reconciliation.
  }
  throw new IntakeError("Existing application answers require review.", 409);
}
