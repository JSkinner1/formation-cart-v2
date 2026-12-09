import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { pkceChallenge, randomOAuthValue, seal, stateCookieName } from "@/lib/wix-session";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const clientId = process.env.NEXT_PUBLIC_WIX_CLIENT_ID;
  const siteId = process.env.WIX_SITE_ID;
  if (!clientId || !siteId) {
    return NextResponse.json({ error: "Wix sign-in is not configured yet." }, { status: 503 });
  }

  const origin = new URL(request.url).origin;
  const redirectUri = `${origin}/auth/callback`;
  const verifier = randomOAuthValue(48);
  const challenge = pkceChallenge(verifier);
  const state = randomOAuthValue(32);
  const requestedReturnTo = new URL(request.url).searchParams.get("returnTo") || "/";
  const destination = new URL(requestedReturnTo, origin);
  const returnTo = requestedReturnTo.startsWith("/") && !requestedReturnTo.includes("\\") && destination.origin === origin && ["/","/dashboard"].includes(destination.pathname) ? destination.pathname + destination.search : "/dashboard";

  const visitorResponse = await fetch("https://www.wixapis.com/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId, grantType: "anonymous" }),
    cache: "no-store",
  });
  const visitorTokens = await visitorResponse.json();
  if (!visitorResponse.ok || !visitorTokens.access_token) {
    return NextResponse.json({ error: "Unable to start a secure Wix sign-in session." }, { status: 502 });
  }

  const redirectResponse = await fetch("https://www.wixapis.com/_api/redirects-api/v1/redirect-session", {
    method: "POST",
    headers: {
      Authorization: visitorTokens.access_token,
      "wix-site-id": siteId,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      auth: {
        authRequest: {
          redirectUri,
          clientId,
          codeChallenge: challenge,
          codeChallengeMethod: "S256",
          responseMode: "fragment",
          responseType: "code",
          scope: "offline_access",
          state,
        },
      },
    }),
    cache: "no-store",
  });
  const redirectData = await redirectResponse.json();
  const loginUrl = redirectData.redirectSession?.fullUrl;
  if (!redirectResponse.ok || !loginUrl) {
    return NextResponse.json({ error: "Wix could not create the sign-in redirect." }, { status: 502 });
  }

  const cookieStore = await cookies();
  cookieStore.set(stateCookieName(), seal({ state, verifier, redirectUri, returnTo }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return NextResponse.redirect(loginUrl);
}
