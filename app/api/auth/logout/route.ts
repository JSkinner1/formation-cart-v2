import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { sessionCookieName, stateCookieName, unseal } from "@/lib/wix-session";

export const runtime = "nodejs";

type StoredSession = { accessToken: string; refreshToken: string; expiresAt: number };

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const requested = requestUrl.searchParams.get("returnTo");
  const returnUrl = new URL(requested === "/admin/login" ? "/admin/login" : requested === "/login" ? "/login" : requested === "/login?returnTo=%2Fcheckout%2Fcomplete" ? "/login?returnTo=%2Fcheckout%2Fcomplete" : "/", requestUrl);
  const cookieStore = await cookies();
  const value = cookieStore.get(sessionCookieName())?.value;
  const clientId = process.env.NEXT_PUBLIC_WIX_CLIENT_ID;
  if (!value || !clientId) {
    cookieStore.delete(sessionCookieName());
    return NextResponse.redirect(returnUrl);
  }

  try {
    const session = unseal<StoredSession>(value);
    const response = await fetch("https://www.wixapis.com/_api/redirects-api/v1/redirect-session", {
      method: "POST",
      headers: { Authorization: session.accessToken, "Content-Type": "application/json" },
      body: JSON.stringify({
        logout: { clientId },
        callbacks: { postFlowUrl: returnUrl.toString() },
      }),
      cache: "no-store",
    });
    const data = await response.json();
    const target = data.redirectSession?.fullUrl;
    cookieStore.delete(sessionCookieName());
    cookieStore.delete(stateCookieName());
    if (response.ok && target) return NextResponse.redirect(target);
  } catch {
    cookieStore.delete(sessionCookieName());
    cookieStore.delete(stateCookieName());
  }
  return NextResponse.redirect(returnUrl);
}
