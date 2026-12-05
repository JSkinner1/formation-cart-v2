import { NextResponse } from "next/server";
import { PACKAGE_DETAILS } from "@/lib/pricing";
import feeRegister from "@/data/formation-fees.json";

export const dynamic = "force-dynamic";

export async function GET() {
  const records = feeRegister.records;
  const verifiedRecords = records.filter(record => record.status === "verified").length;
  const needsReviewRecords = records.filter(record => record.status === "needs_review").length;
  return NextResponse.json({
    configured: records.length === 150,
    allRecordsVerified: verifiedRecords === records.length,
    cartEligibleRecords: verifiedRecords,
    packages: PACKAGE_DETAILS,
    message: verifiedRecords === records.length
      ? "All state/entity formation fee records are verified and eligible for quotes."
      : `${records.length} of ${records.length} state/entity fee combinations are mapped; ${verifiedRecords} have fully verified fee totals. The remaining records can produce provisional estimates only after variable fees are entered, and cannot be added to a cart.`,
    coverage: { states: 50, entityTypes: 3, records: records.length, verifiedRecords, cartEligibleRecords: verifiedRecords, needsReviewRecords, incompleteRecords: records.length - verifiedRecords - needsReviewRecords },
    records,
  });
}
