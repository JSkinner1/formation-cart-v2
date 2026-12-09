import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const key = process.env.WIX_CMS_API_KEY;
  const site = process.env.WIX_SITE_ID;
  if (!key || !site) return NextResponse.json({ ready: false }, { status: 503 });
  try {
    const response = await fetch("https://www.wixapis.com/wix-data/v2/items/query", {
      method: "POST",
      headers: { Authorization: key, "wix-site-id": site, "Content-Type": "application/json" },
      body: JSON.stringify({ dataCollectionId: "customerIntakeRecords", query: { paging: { limit: 1 }, fields: ["_id"] } }),
      cache: "no-store",
    });
    return NextResponse.json({ ready: response.ok }, { status: response.ok ? 200 : 503 });
  } catch {
    return NextResponse.json({ ready: false }, { status: 503 });
  }
}
