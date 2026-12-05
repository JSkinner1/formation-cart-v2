import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { sessionCookieName, unseal } from "@/lib/wix-session";

export const runtime = "nodejs";

type StoredSession = { accessToken: string; refreshToken: string; expiresAt: number };

export async function GET() {
  const cookieStore = await cookies();
  const value = cookieStore.get(sessionCookieName())?.value;
  if (!value) return NextResponse.json({ authenticated: false });

  try {
    const session = unseal<StoredSession>(value);
    if (!session.accessToken || !session.refreshToken) throw new Error("Invalid session");
    return NextResponse.json({ authenticated: true, expiresAt: session.expiresAt });
  } catch {
    cookieStore.delete(sessionCookieName());
    return NextResponse.json({ authenticated: false });
  }
}
