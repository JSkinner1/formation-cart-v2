import { NextResponse } from "next/server";
import { isFilingQuestionnaireReady } from "@/lib/formation-requirements";
import { cookies } from "next/headers";
import { seal, sessionCookieName, unseal } from "@/lib/wix-session";
export const runtime = "nodejs";
type StoredSession = { accessToken: string; refreshToken: string; expiresAt: number };
const fields = ["businessName","businessPurpose","customerName","customerEmail","customerPhone","ownershipStructure","registeredAgentPreference","einStatus"] as const;
function readDetails(value: unknown): Record<string,string> {
  try { const parsed=JSON.parse(typeof value==="string"?value:"{}"); const details=parsed.entityDetails; return Object.fromEntries(["management","owners","address","agent","governance"].map(k=>[k,typeof details?.[k]==="string"?details[k]:""])); } catch { return {}; }
}
async function handle(request: Request) {
  const cookieStore = await cookies();
  const value = cookieStore.get(sessionCookieName())?.value;
  if (!value) return NextResponse.json({ error: "Sign in to save your formation application." }, { status: 401 });

  let session: StoredSession;
  try { session = unseal<StoredSession>(value); }
  catch { return NextResponse.json({ error: "Your sign-in session is invalid. Please sign in again." }, { status: 401 }); }

  // Wix member access tokens expire after 4 hours. Refresh before calling
  // member/CMS APIs so a returning customer can save drafts without re-authenticating.
  if (session.expiresAt <= Date.now() + 60_000) {
    const refreshResponse = await fetch("https://www.wixapis.com/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: process.env.NEXT_PUBLIC_WIX_CLIENT_ID,
        grantType: "refresh_token",
        refreshToken: session.refreshToken,
      }),
      cache: "no-store",
    });
    const refreshed = await refreshResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
    if (!refreshResponse.ok || !refreshed.access_token || !refreshed.refresh_token) {
      cookieStore.delete(sessionCookieName());
      return NextResponse.json({ error: "Your Wix sign-in expired. Please sign in again to save this application." }, { status: 401 });
    }
    session = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token,
      expiresAt: Date.now() + Math.max(60, refreshed.expires_in || 14400) * 1000,
    };
    cookieStore.set(sessionCookieName(), seal(session), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
  }

  const memberResponse = await fetch("https://www.wixapis.com/members/v1/members/my?fieldSet=FULL", {
    headers: { Authorization: session.accessToken },
    cache: "no-store",
  });
  const memberData = await memberResponse.json();
  const memberId = memberData.member?.id;
  if (!memberResponse.ok || !memberId) {
    return NextResponse.json({ error: "Your Wix member session could not be confirmed. Please sign in again." }, { status: 401 });
  }

  const cmsKey = process.env.WIX_CMS_API_KEY;
  if (process.env.WIX_CMS_LOCKED !== "true") return NextResponse.json({ error: "Application storage is undergoing security configuration." }, { status: 503 });
  if (!cmsKey) return NextResponse.json({ error: "Secure application storage is unavailable." }, { status: 503 });
  const lookup = await fetch("https://www.wixapis.com/wix-data/v2/items/query", {
    method: "POST",
    headers: { Authorization: cmsKey, "wix-site-id": process.env.WIX_SITE_ID || "", "Content-Type": "application/json" },
    body: JSON.stringify({ dataCollectionId: "customerIntakeRecords", query: { filter: { memberId }, paging: { limit: 2 } }, consistentRead: true }),
    cache: "no-store",
  });
  const found = await lookup.json().catch(() => null);
  if (!lookup.ok || !Array.isArray(found?.dataItems)) return NextResponse.json({ error: "Unable to check your existing application. No new draft was created." }, { status: 502 });
  if (found.dataItems.length > 1) return NextResponse.json({ error: "Multiple applications found. Contact support before continuing." }, { status: 409 });

  const item = found.dataItems[0];
  if (!item) return NextResponse.json({ application: null });
  const d = item.data;
  if (!d || d.memberId !== memberId || (d._owner !== memberId && d.createdBy !== "form-flow-server")) return NextResponse.json({error:"Ownership could not be verified."},{status:403});
  const view = (data: Record<string, unknown>) => ({id:item.id,state:data.formationState,entity:data.legalBusinessType,package:data.packageIdSnapshot,status:data.intakeStatus,progress:data.applicationProgress ?? 0,confirmation:data.submissionConfirmationId ?? null, entityDetails: readDetails(data.intakeAnswers), ...Object.fromEntries(fields.map(f=>[f,typeof data[f]==="string"?data[f]:""]))});
  if (request.method === "GET") return NextResponse.json({application:view(d)});
  if (d.intakeStatus !== "DRAFT") return NextResponse.json({error:"This application is no longer editable."},{status:409});
  const body = await request.json().catch(()=>null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({error:"Invalid application."},{status:400});
  const changes: Record<string, unknown> = {};
  for (const f of fields) {
    if (typeof body[f] !== "string" || body[f].length > (f==="businessPurpose"?2000:250)) return NextResponse.json({error:"Invalid "+f},{status:400});
    changes[f]=body[f].trim();
  }
  const keys = ["management","owners","address","agent","governance"];
  const details: Record<string,string> = {};
  for (const k of keys) {
    const v=body.entityDetails?.[k];
    if(typeof v!=="string" || v.length>1000) return NextResponse.json({error:"Invalid entity details."},{status:400});
    details[k]=v.trim();
  }
  let prior: Record<string,unknown> = {};
  try { prior=JSON.parse(typeof d.intakeAnswers==="string"?d.intakeAnswers:"{}"); } catch { return NextResponse.json({error:"Existing answers require review."},{status:409}); }
  changes.intakeAnswers=JSON.stringify({...prior,entityDetails:details});
  const complete = fields.filter(f=>Boolean(changes[f])).length + keys.filter(k=>Boolean(details[k])).length;
  changes.applicationProgress=Math.round(complete/(fields.length+keys.length)*100);
  changes.applicationStep="BUSINESS_DETAILS";
  if(body.submit===true){
    if(!isFilingQuestionnaireReady(String(d.formationState),String(d.legalBusinessType))) return NextResponse.json({error:"The official filing questionnaire for this jurisdiction and entity is not yet verified. You may save your draft."},{status:409});
    if(body.reviewConfirmed!==true || complete!==fields.length+keys.length || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(changes.customerEmail))) return NextResponse.json({error:"Complete all required details and confirm your review before submitting."},{status:400});
    changes.intakeStatus="SUBMITTED";
    changes.applicationStep="SUBMITTED";
    changes.reviewConfirmed=true;
    changes.submittedAt=new Date().toISOString();
    changes.submissionConfirmationId="FF-"+new Date().getUTCFullYear()+"-"+crypto.randomUUID().toUpperCase();
  }
  changes.updatedAt=new Date().toISOString();
  const response=await fetch("https://www.wixapis.com/wix-data/v2/items/"+encodeURIComponent(item.id),{method:"PATCH",headers:{Authorization:cmsKey,"wix-site-id":process.env.WIX_SITE_ID||"","Content-Type":"application/json"},body:JSON.stringify({dataCollectionId:"customerIntakeRecords",patch:{dataItemId:item.id,fieldModifications:Object.entries(changes).map(([fieldPath,value])=>({fieldPath,action:"SET_FIELD",setFieldOptions:{value}}))},condition:{filter:{memberId,intakeStatus:"DRAFT"}}}),cache:"no-store"});
  if (!response.ok) return NextResponse.json({error:"Unable to save application. Please reload and try again."},{status:502});
  const saved=await response.json().catch(()=>null);
  if(!saved?.dataItem?.data || saved.dataItem.id!==item.id) return NextResponse.json({error:"Save could not be confirmed. Reload your application."},{status:409});
  return NextResponse.json({application:view(saved.dataItem.data)});
}
export async function GET(request:Request){try{return await handle(request)}catch{return NextResponse.json({error:"Application service unavailable."},{status:503})}}
export async function PATCH(request:Request){if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Invalid origin."},{status:403});return GET(request)}
