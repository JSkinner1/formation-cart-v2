import { NextResponse } from "next/server";
import { PACKAGE_DETAILS, STATES, ENTITY_TYPES } from "@/lib/pricing";
import { isFilingQuestionnaireReady } from "@/lib/formation-requirements";
import feeRegister from "@/data/formation-fees.json";
export const dynamic="force-dynamic";
export async function GET(){
 const records=feeRegister.records,expected=STATES.length*ENTITY_TYPES.length;
 const keys=new Set(records.map(r=>r.stateCode+"/"+r.entityType));
 const configured=records.length===expected&&keys.size===expected&&STATES.every(([code])=>ENTITY_TYPES.every(entity=>keys.has(code+"/"+entity)));
 const verifiedRecords=records.filter(r=>r.status==="verified").length;
 const needsReviewRecords=records.filter(r=>r.status==="needs_review").length;
 const readyRecords=records.filter(r=>r.status==="verified"&&isFilingQuestionnaireReady(r.stateCode,r.entityType)).length;
 return NextResponse.json({configured,allRecordsVerified:configured&&verifiedRecords===expected,cartEligibleRecords:0,checkoutEnabled:false,packages:PACKAGE_DETAILS,
 message:configured?"Formation fee records mapped for all 51 jurisdictions. Verified fee records can be quoted; unresolved charges require review. Payment processing is disabled.":"Formation fee register requires reconciliation.",
 coverage:{states:STATES.length,entityTypes:ENTITY_TYPES.length,records:records.length,verifiedRecords,cartEligibleRecords:0,needsReviewRecords,incompleteRecords:records.length-verifiedRecords-needsReviewRecords,questionnaireAndFeeReadyRecords:readyRecords},
 records});
}
