import {registeredAgentAvailability} from "@/lib/registered-agent-policy";
import {isStateCode} from "@/lib/pricing";
import {intakeJson} from "@/lib/formation-cms";
export async function GET(request:Request){const state=new URL(request.url).searchParams.get("state")??"";if(!isStateCode(state))return intakeJson({error:"Select a valid jurisdiction."},400);return intakeJson(registeredAgentAvailability(state));}
