import {NextResponse} from "next/server";
import {authRedirect,visitorToken} from "@/lib/member-auth";
import {intakeError} from "@/lib/formation-cms";
export const runtime="nodejs";
export async function GET(request:Request){
 try{const url=new URL(request.url);const dest=await authRedirect(url.origin,url.searchParams.get("returnTo")??"/dashboard",await visitorToken(),undefined,url.searchParams.get("provider")??undefined);
 return NextResponse.redirect(dest,{headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
 }catch(e){return intakeError(e);}
}
