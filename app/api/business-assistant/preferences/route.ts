import {checkoutPreviewEnabled} from "@/lib/checkout-handoff";
import {asRecord,findMemberIntake,IntakeError,intakeError,intakeJson,intakeRevision,patchIntake,readIntakeAnswers,requireIntakeMember,verifyIntakeOrigin,type IntakeItem} from "@/lib/formation-cms";
import {readJsonBody} from "@/lib/api-request";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function owned(){if(!checkoutPreviewEnabled())throw new IntakeError("Cody preferences preview is unavailable.",404);const member=await requireIntakeMember(),item=await findMemberIntake(member);if(!item)throw new IntakeError("Create your business application before saving personalization.",404);return {member,item};}
function view(item:IntakeItem){
 const saved=asRecord(readIntakeAnswers(item).codyPreferences);
 const useBusinessName=saved?.useBusinessName===true;
 const nickname=typeof saved?.nickname==="string"?saved.nickname:"";
 const businessName=useBusinessName&&typeof item.data.businessName==="string"?item.data.businessName.trim().slice(0,250):"";
 return {revision:intakeRevision(item),useBusinessName,nickname,businessName};
}
export async function GET(){try{return intakeJson(await view((await owned()).item));}catch(e){return intakeError(e);}}
export async function PATCH(request:Request){try{
 verifyIntakeOrigin(request);const {member,item}=await owned();const parsed=await readJsonBody(request),body=parsed.ok?asRecord(parsed.value):null;
 if(!body||Object.keys(body).some(k=>!["revision","useBusinessName","nickname"].includes(k))||typeof body.useBusinessName!=="boolean"||typeof body.nickname!=="string"||body.nickname.length>30||!/^[\p{L}\p{N} ._'’-]*$/u.test(body.nickname))throw new IntakeError("Choose a nickname of up to 30 letters, numbers or ordinary punctuation.",422);
 if(body.revision!==intakeRevision(item))throw new IntakeError("Your account changed. Refresh your preferences before saving.",409);
 const nickname=body.nickname.trim();if(/\d{5,}/.test(nickname))throw new IntakeError("Do not include private identifiers in your nickname.",422);
 const prior=readIntakeAnswers(item);
 const saved=await patchIntake(item,{memberId:member},{intakeAnswers:JSON.stringify({...prior,codyPreferences:{useBusinessName:body.useBusinessName,nickname}}),updatedBy:"form-flow-server"});
 return intakeJson(view(saved));
}catch(e){return intakeError(e);}}
