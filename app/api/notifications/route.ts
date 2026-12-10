import {listNotifications,markNotificationRead} from "@/lib/client-notifications";
import {asRecord,intakeError,intakeJson,IntakeError,verifyIntakeOrigin} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){try{return intakeJson(await listNotifications());}catch(e){return intakeError(e);}}
export async function PATCH(request:Request){try{verifyIntakeOrigin(request);const parsed=await readJsonBody(request);if(!parsed.ok)throw new IntakeError("Invalid notification update.",parsed.status);return intakeJson(await markNotificationRead(asRecord(parsed.value)?.id));}catch(e){return intakeError(e);}}
