import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "prototype-ready",
    wixConnected: false,
    paymentsEnabledByThisApp: false,
    note: "No Wix credentials are configured or required for this health check."
  });
}
