import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ENTITY_TYPES, PACKAGE_DETAILS, PACKAGE_NAMES, STATES, type PackageName } from "@/lib/pricing";
import { seal, sessionCookieName, unseal } from "@/lib/wix-session";

export const runtime = "nodejs";

type StoredSession = { accessToken: string; refreshToken: string; expiresAt: number };

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  }

  const cookieStore = await cookies();
  const value = cookieStore.get(sessionCookieName())?.value;
  if (!value) return NextResponse.json({ error: "Sign in to save your formation application." }, { status: 401 });

  let session: StoredSession;
  try { session = unseal<StoredSession>(value); }
  catch { return NextResponse.json({ error: "Your sign-in session is invalid. Please sign in again." }, { status: 401 }); }

  const body = await request.json().catch(() => null) as { stateCode?: string; entityType?: string; packageName?: string } | null;
  if (!body || !body.stateCode || !body.entityType || !body.packageName) {
    return NextResponse.json({ error: "Choose a formation state, business type, and package." }, { status: 400 });
  }

  const state = STATES.find(([code]) => code === body.stateCode);
  if (!state) return NextResponse.json({ error: "Select a supported formation jurisdiction." }, { status: 400 });
  if (!ENTITY_TYPES.includes(body.entityType as typeof ENTITY_TYPES[number])) {
    return NextResponse.json({ error: "Select a supported business type." }, { status: 400 });
  }
  if (!PACKAGE_NAMES.includes(body.packageName as PackageName)) {
    return NextResponse.json({ error: "Select a valid formation package." }, { status: 400 });
  }

  // Wix member access tokens expire after 4 hours. Refresh before calling
  // member/CMS APIs so a returning customer can save drafts without re-authenticating.
  if (session.expiresAt <= Date.now() + 60_000) {
    const refreshResponse = await fetch("https://www.wixapis.com/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: process.env.NEXT_PUBLIC_WIX_CLIENT_ID,
        grantType: "refresh_token",
        refreshToken: session.refreshToken,
      }),
      cache: "no-store",
    });
    const refreshed = await refreshResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
    if (!refreshResponse.ok || !refreshed.access_token || !refreshed.refresh_token) {
      cookieStore.delete(sessionCookieName());
      return NextResponse.json({ error: "Your Wix sign-in expired. Please sign in again to save this application." }, { status: 401 });
    }
    session = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token,
      expiresAt: Date.now() + Math.max(60, refreshed.expires_in || 14400) * 1000,
    };
    cookieStore.set(sessionCookieName(), seal(session), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
  }

  const memberResponse = await fetch("https://www.wixapis.com/members/v1/members/my?fieldSet=FULL", {
    headers: { Authorization: session.accessToken },
    cache: "no-store",
  });
  const memberData = await memberResponse.json();
  const memberId = memberData.member?.id;
  if (!memberResponse.ok || !memberId) {
    return NextResponse.json({ error: "Your Wix member session could not be confirmed. Please sign in again." }, { status: 401 });
  }

  const cmsKey = process.env.WIX_CMS_API_KEY;
  if (process.env.WIX_CMS_LOCKED !== "true") return NextResponse.json({ error: "Application storage is undergoing security configuration." }, { status: 503 });
  if (!cmsKey) return NextResponse.json({ error: "Secure application storage is unavailable." }, { status: 503 });
  const lookup = await fetch("https://www.wixapis.com/wix-data/v2/items/query", {
    method: "POST",
    headers: { Authorization: cmsKey, "wix-site-id": process.env.WIX_SITE_ID || "", "Content-Type": "application/json" },
    body: JSON.stringify({ dataCollectionId: "customerIntakeRecords", query: { filter: { memberId }, paging: { limit: 2 } }, consistentRead: true }),
    cache: "no-store",
  });
  const found = await lookup.json().catch(() => null);
  if (!lookup.ok || !Array.isArray(found?.dataItems)) return NextResponse.json({ error: "Unable to check your existing application. No new draft was created." }, { status: 502 });
  if (found.dataItems.length > 1) return NextResponse.json({ error: "Multiple applications found. Contact support before continuing." }, { status: 409 });
  if (found.dataItems.length === 1) {
    const existing = found.dataItems[0];
    if (existing.data?.memberId !== memberId || (existing.data?._owner !== memberId && existing.data?.createdBy !== "form-flow-server") || !existing.id) return NextResponse.json({ error: "Application ownership could not be verified." }, { status: 403 });
    if (existing.data.formationState !== body.stateCode || existing.data.legalBusinessType !== body.entityType || existing.data.packageIdSnapshot !== body.packageName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")) return NextResponse.json({ error: "An application already exists for this account. Resume it instead of creating another." }, { status: 409 });
    return NextResponse.json({ ok: true, recordId: existing.id, memberId, stateCode: existing.data.formationState, entityType: existing.data.legalBusinessType, packageName: body.packageName, status: existing.data.intakeStatus, resumed: true });
  }
  const packageName = body.packageName as PackageName;
  const packagePrice = Number(PACKAGE_DETAILS[packageName].price);
  const packageId = packageName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const now = new Date().toISOString();
  const item = {
    dataCollectionId: "customerIntakeRecords",
    dataItem: {
      data: {
        memberId,
        createdBy: "form-flow-server",
        formationState: state[0],
        selectedStateSnapshot: state[0],
        legalBusinessType: body.entityType,
        packageIdSnapshot: packageId,
        packagePriceSnapshot: packagePrice,
        intakeAnswers: JSON.stringify({
          formationState: state[0],
          formationStateName: state[1],
          legalBusinessType: body.entityType,
          packageName,
          packageId,
          packagePrice,
        }),
        intakeFormVersion: "formation-cart-v2",
        intakeStatus: "DRAFT",
        intakeProcess: "FORMATION",
        createdAt: now,
        updatedAt: now,
      },
    },
  };

  const insertResponse = await fetch("https://www.wixapis.com/wix-data/v2/items", {
    method: "POST",
    headers: {
      Authorization: cmsKey,
      "wix-site-id": process.env.WIX_SITE_ID || "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(item),
    cache: "no-store",
  });
  const insertData = await insertResponse.json();
  if (!insertResponse.ok || !insertData.dataItem?.id) {
    return NextResponse.json({
      error: "Your account is signed in, but Wix could not save the draft application. Please try again.",
    }, { status: 502 });
  }

  return NextResponse.json({
    ok: true,
    recordId: insertData.dataItem.id,
    memberId,
    stateCode: state[0],
    entityType: body.entityType,
    packageName,
    status: "DRAFT",
  });
}
