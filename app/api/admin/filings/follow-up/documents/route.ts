import {staffSupplemental} from "@/lib/client-documents";
import {intakeJson,intakeError} from "@/lib/formation-cms";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:Request){try{const p=new URL(request.url).searchParams,result=await staffSupplemental(p.get("applicationId")??"",p.get("requestId")??"",p.get("id")??undefined);return result instanceof Response?result:intakeJson(result);}catch(e){return intakeError(e);}}
