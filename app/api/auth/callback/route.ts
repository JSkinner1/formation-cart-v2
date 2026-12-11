import { NextResponse } from "next/server";
import { safeReturnTo } from "@/lib/auth-return";
import { requireIntakeMemberProfile, intakeJson } from "@/lib/formation-cms";
import { staffAccess } from "@/lib/staff-access";
import { cookies } from "next/headers";
import { seal, sessionCookieName, stateCookieName, unseal } from "@/lib/wix-session";

export const runtime = "nodejs";

type OAuthState = { state: string; verifier: string; redirectUri: string; returnTo?: string; expiresAt: number };
type WixTokens = { access_token: string; refresh_token: string; expires_in: number; token_type?: string };

export async function POST(request: Request) {
  const clientId = process.env.NEXT_PUBLIC_WIX_CLIENT_ID;
  if (!clientId) return NextResponse.json({ error: "Wix sign-in is not configured." }, { status: 503 });

  const body = await request.json().catch(() => null) as { code?: string; state?: string } | null;
  if (!body?.code || !body.state || body.code.length > 4096 || body.state.length > 512) {
    return NextResponse.json({ error: "The Wix sign-in response was incomplete." }, { status: 400 });
  }

  const cookieStore = await cookies();
  const stateCookie = cookieStore.get(stateCookieName())?.value;
  if (!stateCookie) return NextResponse.json({ error: "Your sign-in session expired. Please try again." }, { status: 400 });

  let saved: OAuthState;
  try { saved = unseal<OAuthState>(stateCookie); }
  catch { return NextResponse.json({ error: "Your sign-in session could not be verified." }, { status: 400 }); }

  if (saved.state !== body.state || !Number.isFinite(saved.expiresAt) || saved.expiresAt <= Date.now()) {
    return NextResponse.json({ error: "The sign-in security check failed. Please try again." }, { status: 400 });
  }

  const tokenResponse = await fetch("https://www.wixapis.com/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientId,
      grantType: "authorization_code",
      redirectUri: saved.redirectUri,
      code: body.code,
      codeVerifier: saved.verifier,
    }),
    cache: "no-store",
  });
  const tokens = await tokenResponse.json() as WixTokens & { error?: string };
  if (!tokenResponse.ok || !tokens.access_token || !tokens.refresh_token) {
    return NextResponse.json({ error: "Wix could not complete sign-in. Please try again." }, { status: 502 });
  }

  cookieStore.set(sessionCookieName(), seal({
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: Date.now() + Math.max(60, tokens.expires_in || 14400) * 1000,
  }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  cookieStore.delete(stateCookieName());
  const returnTo = safeReturnTo(saved.returnTo, new URL(request.url).origin);
  if (returnTo.startsWith("/admin/")) {
    const path = new URL(returnTo, request.url).pathname;
    try {
      const member = await requireIntakeMemberProfile();
      if (staffAccess(member.id).role === "administrator") {
        return intakeJson({ ok: true, returnTo: path === "/admin/login" ? "/admin/filings" : returnTo });
      }
      return intakeJson({ ok: true, returnTo: "/admin/login?status=denied" });
    } catch {
      return intakeJson({ ok: true, returnTo: "/admin/login?status=unavailable" });
    }
  }
  return intakeJson({ ok: true, returnTo });
}
