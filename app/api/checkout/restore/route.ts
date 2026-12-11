import {getMissingQuote,confirmMissingQuote} from "@/lib/checkout-review";
import {intakeError,intakeJson,IntakeError,verifyIntakeOrigin,asRecord} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){try{return intakeJson(await getMissingQuote());}catch(e){return intakeError(e);}}
export async function POST(request:Request){try{verifyIntakeOrigin(request);const parsed=await readJsonBody(request);const body=parsed.ok?asRecord(parsed.value):null;if(!body||typeof body.fingerprint!=="string"||body.confirm!==true)throw new IntakeError("Confirm the displayed quote before saving.",400);return intakeJson(await confirmMissingQuote(body.fingerprint));}catch(e){return intakeError(e);}}
