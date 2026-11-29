import { NextResponse } from "next/server";
import { PACKAGE_DETAILS, getPricingConfiguration } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export async function GET() {
  const configuration = getPricingConfiguration();
  return NextResponse.json({
    configured: configuration.configured,
    packages: PACKAGE_DETAILS,
    message: configuration.configured
      ? "Only verified state filing fee records are eligible for quotes. Package service prices are fixed."
      : "Verified state filing fee configuration needed. No state fee estimates or checkout carts are available.",
    pricing: configuration.pricing,
  });
}
