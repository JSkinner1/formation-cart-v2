import { NextResponse } from "next/server";
import { getPricingConfiguration } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export async function GET() {
  const configuration = getPricingConfiguration();
  return NextResponse.json({
    configured: configuration.configured,
    message: configuration.configured
      ? "Pricing is configured. Final amounts are confirmed by the Wix test cart."
      : "Pricing configuration needed. No package prices or state filing fees have been configured.",
    pricing: configuration.pricing,
  });
}
