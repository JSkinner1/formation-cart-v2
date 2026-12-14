import "server-only";
import {cookies} from "next/headers";
import {pkceChallenge,randomOAuthValue,seal,stateCookieName,unseal} from "@/lib/wix-session";
import {safeReturnTo} from "@/lib/auth-return";
import {checkoutPreviewEnabled,readCheckoutHandoff,normalizeCheckoutEmail} from "@/lib/checkout-handoff";
import {IntakeError} from "@/lib/formation-cms";
const wix="https://www.wixapis.com";
const cookieOptions={httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax" as const,path:"/",maxAge:600};
const challengeCookie="form_flow_auth_challenge",visitorCookie="form_flow_auth_visitor";
const providers={google:"0e6a50f5-b523-4e29-990d-f37fa2ffdd69",facebook:"3ecad13f-52c3-483d-911f-31dbcf2a6d23"} as const;
export function authConfig(){
 const clientId=process.env.NEXT_PUBLIC_WIX_CLIENT_ID,siteId=process.env.WIX_SITE_ID;
 if(!clientId||!siteId)throw new IntakeError("Wix sign-in is not configured.",503);
 return {clientId,siteId};
}
async function post(path:string,body:unknown,token?:string){
 const {siteId}=authConfig();
 const response=await fetch(wix+path,{method:"POST",headers:{"Content-Type":"application/json","wix-site-id":siteId,...(token?{Authorization:token}:{})},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 const data=await response.json().catch(()=>null);
 return {response,data};
}
export async function visitorToken(){
 const {clientId}=authConfig();
 const {response,data}=await post("/oauth2/token",{clientId,grantType:"anonymous"});
 if(!response.ok||typeof data?.access_token!=="string")throw new IntakeError("Unable to start secure Wix authentication.",502);
 return data.access_token as string;
}
export async function authRedirect(origin:string,requestedReturn:unknown,visitor:string,sessionToken?:string,provider?:string){
 const {clientId}=authConfig(),redirectUri=origin+"/auth/callback",verifier=randomOAuthValue(48),state=randomOAuthValue(32);
 const idp=provider==="google"||provider==="facebook"?providers[provider]:undefined;
 const returnTo=safeReturnTo(requestedReturn,origin);
 const {response,data}=await post("/_api/redirects-api/v1/redirect-session",{auth:{authRequest:{redirectUri,clientId,codeChallenge:pkceChallenge(verifier),codeChallengeMethod:"S256",responseMode:"fragment",responseType:"code",scope:"offline_access",state,...(sessionToken?{sessionToken}:{}),...(idp?{idp}:{})}}},visitor);
 const value=data?.redirectSession?.fullUrl;
 if(!response.ok||typeof value!=="string")throw new IntakeError("Wix could not start the secure sign-in redirect.",502);
 const u=new URL(value);
 if(u.protocol!=="https:"||u.username||u.password||u.port)throw new IntakeError("Unexpected sign-in destination.",502);
 const store=await cookies();
 store.set(stateCookieName(),seal({state,verifier,redirectUri,returnTo,expiresAt:Date.now()+600000}),cookieOptions);
 return u.toString();
}
export function policies(previewCheckout=false){
 function valid(v:string|undefined){try{const u=new URL(v??"");return u.protocol==="https:"&&!u.username&&!u.password&&!u.port?u.toString():null;}catch{return null;}}
 const terms=valid(process.env.FORM_FLOW_TERMS_URL),privacy=valid(process.env.FORM_FLOW_PRIVACY_URL);
 const simulationRegistration=checkoutPreviewEnabled()&&previewCheckout;
 return {terms,privacy,simulationRegistration,ownerSimulation:process.env.VERCEL_ENV==="preview"&&process.env.FORM_FLOW_OWNER_SIMULATION_ENABLED==="true",registrationEnabled:simulationRegistration||(process.env.VERCEL_ENV!=="production"&&!!terms&&!!privacy&&process.env.FORM_FLOW_CUSTOM_REGISTRATION_ENABLED==="true")};
}
export function customEnabled(){return process.env.VERCEL_ENV!=="production"||process.env.FORM_FLOW_CUSTOM_AUTH_ENABLED==="true";}
// Never log the upstream response, email, password, tokens or identity.
// Report only documented error codes and status, with a safe user-facing explanation.
function authFailure(status:number,data:any,action:unknown):never{
 const raw=data?.details?.applicationError?.code??data?.errorCode??data?.error?.code??data?.error??data?.code??"";
 const known=["MISSING_CAPTCHA_TOKEN","RECAPTCHA_REQUIRED","RECAPTCHA_FAILED","CAPTCHA_TOKEN_REQUIRED","INVALID_CAPTCHA_TOKEN","REQUIRE_CAPTCHA","DUPLICATE_EMAIL","SIGNUP_CLOSED","PROVIDE_TENANT_ID","INVALID_AUTHENTICATOR_ID","IP_ADDRESS_FILTERED","THROTTLED_FEATURE","VALUE_DID_NOT_MATCH","VALUE_TOO_SHORT","VALUE_TOO_LONG","INVALID_PASSWORD","INVALID_CREDENTIALS","WRONG_PASSWORD","TRUSTED_CLIENTS_ONLY"];
 const code=typeof raw==="string"&&known.includes(raw)?raw:"UNCLASSIFIED";
 console.warn("Wix authentication rejection",{action:action==="register"?"register":"login",status,code});
 if(["MISSING_CAPTCHA_TOKEN","RECAPTCHA_REQUIRED","RECAPTCHA_FAILED","CAPTCHA_TOKEN_REQUIRED","INVALID_CAPTCHA_TOKEN","REQUIRE_CAPTCHA"].includes(code))throw new IntakeError("Security check required. Complete the verification below and submit again.",409);
 if(status===429||code==="THROTTLED_FEATURE")throw new IntakeError("Too many attempts. Try again later.",429);
 if(code==="DUPLICATE_EMAIL")throw new IntakeError("An account already uses this email. Sign in or reset your password to continue.",409);
 if(code==="SIGNUP_CLOSED")throw new IntakeError("Wix has disabled new account registration. Contact Form Flow support. [SIGNUP_CLOSED]",503);
 if(["VALUE_DID_NOT_MATCH","VALUE_TOO_SHORT","VALUE_TOO_LONG","INVALID_PASSWORD"].includes(code))throw new IntakeError("Wix rejected a registration field. Check your details and use a strong password with letters, numbers and symbols. ["+code+"]",400);
 if(["PROVIDE_TENANT_ID","INVALID_AUTHENTICATOR_ID","IP_ADDRESS_FILTERED","TRUSTED_CLIENTS_ONLY"].includes(code))throw new IntakeError("The authentication service needs a configuration correction. ["+code+"]",503);
 if(status===403&&code==="UNCLASSIFIED")throw new IntakeError("Security check required. Complete the verification below and submit again.",409);
 throw new IntakeError(action==="register"?"Registration was rejected by Wix. Please check your details. [AUTH-"+status+"-"+code+"]":"Sign-in was rejected. Check your email and password. [AUTH-"+status+"-"+code+"]",status>=500?502:400);
}
export async function memberAction(origin:string,body:Record<string,unknown>,scope:"staff"|"customer"="customer"){
 if(!customEnabled())throw new IntakeError("Use the secure Wix sign-in option.",503);
 const action=body.action,returnTo=safeReturnTo(body.returnTo,origin);
 const store=await cookies();
 if(action==="verify"){
  let saved:{stateToken:string;returnTo:string;expiresAt:number;scope?:"staff"|"customer"},visitor:{token:string};
  try{saved=unseal(store.get(challengeCookie)?.value??"");visitor=unseal(store.get(visitorCookie)?.value??"");if(saved.expiresAt<Date.now()||!saved.stateToken||!visitor.token||(saved.scope??"customer")!==scope)throw Error();}catch{throw new IntakeError("Verification expired. Please sign in again.",400);}
  if(typeof body.code!=="string"||!/^\d{4,10}$/.test(body.code))throw new IntakeError("Enter the code from your email.",400);
  const {response,data}=await post("/_api/iam/verification/v1/auth/verify",{code:body.code,stateToken:saved.stateToken},visitor.token);
  if(!response.ok)throw new IntakeError("The verification code could not be confirmed. Try again or use Wix sign-in.",400);
  return finish(origin,saved.returnTo,visitor.token,data,scope);
 }
 if(!["login","register","recover"].includes(String(action)))throw new IntakeError("Unknown account action.",400);
 const email=typeof body.email==="string"?body.email.trim():"";
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw new IntakeError("Enter a valid email address.",400);
 if(action==="register"&&process.env.VERCEL_ENV==="production")throw new IntakeError("Customer registration opens after a verified formation purchase.",403);
 if(action==="register"){
  const handoff=await readCheckoutHandoff();
  const simulation=checkoutPreviewEnabled()&&!!handoff;
  if(handoff&&normalizeCheckoutEmail(email)!==handoff.email)throw new IntakeError("Use your checkout email to register.",403);
  if(!policies(simulation).registrationEnabled||body.accepted!==true)throw new IntakeError("Complete checkout and accept the registration notice first.",409);
 }
 if(action==="recover"){
  const {clientId}=authConfig(),visitor=await visitorToken();
  const {response}=await post("/_api/iam/recovery/v1/send-email",{email,redirect:{url:origin+"/auth/callback",clientId}},visitor);
  if(response.status===429||response.status>=500)throw new IntakeError("Recovery temporarily unavailable. Use Wix sign-in or try again later.",503);
  return {message:"If this email is eligible for password recovery, Wix will send instructions."};
 }
 const password=typeof body.password==="string"?body.password:"";
 if(!password||password.length>256||(action==="register"&&password.length<8))throw new IntakeError("Enter a valid password.",400);
 const payload:Record<string,unknown>={loginId:{email},password};
 if(action==="register"){
  const firstName=typeof body.firstName==="string"?body.firstName.trim():"",lastName=typeof body.lastName==="string"?body.lastName.trim():"";
  if(!firstName||!lastName||firstName.length>100||lastName.length>100||body.confirmEmail!==email)throw new IntakeError("Complete your name and matching email addresses.",400);
  payload.profile={firstName,lastName};
 }
 if(body.captchaToken!==undefined){
  if(typeof body.captchaToken!=="string"||!body.captchaToken||body.captchaToken.length>5000)throw new IntakeError("Complete the security check again.",400);
  payload.captcha_tokens=[{Recaptcha:body.captchaToken}];
 }
 const visitor=await visitorToken();
 const {response,data}=await post("/_api/iam/authentication/v2/"+(action==="register"?"register":"login"),payload,visitor);
 if(!response.ok)authFailure(response.status,data,action);
 if(data?.state==="REQUIRE_CAPTCHA")authFailure(403,{errorCode:"REQUIRE_CAPTCHA"},action);
 return finish(origin,returnTo,visitor,data,scope);
}
async function finish(origin:string,returnTo:string,visitor:string,data:any,scope:"staff"|"customer"){
 const store=await cookies();
 if(data?.state==="SUCCESS"&&typeof data.sessionToken==="string"){
  store.delete(challengeCookie);store.delete(visitorCookie);
  return {redirectUrl:await authRedirect(origin,returnTo,visitor,data.sessionToken)};
 }
 if(data?.state==="REQUIRE_OWNER_APPROVAL")return {message:"Your membership is pending owner approval. Sign in after your account is approved."};
 if(data?.state==="REQUIRE_EMAIL_VERIFICATION"&&typeof data.stateToken==="string"){
  const challenge=seal({stateToken:data.stateToken,returnTo,scope,expiresAt:Date.now()+600000}),token=seal({token:visitor});
  if(challenge.length>3700||token.length>3700)throw new IntakeError("Continue through Wix to complete email verification.",409);
  store.set(challengeCookie,challenge,cookieOptions);store.set(visitorCookie,token,cookieOptions);
  return {verify:true,message:"Enter the verification code Wix sent to your email."};
 }
 throw new IntakeError("Wix requires additional security verification. Continue using Wix sign-in.",409);
}
