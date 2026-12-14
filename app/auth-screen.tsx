"use client";
import {useEffect,useState,type FormEvent} from "react";
import {safeReturnTo} from "@/lib/auth-return";
import AuthCaptcha from "@/app/auth-captcha";
import FormationExample from "@/app/formation-example";
type Policies={terms:string|null;privacy:string|null;registrationEnabled:boolean;simulationRegistration?:boolean;ownerSimulation?:boolean};
export default function AuthScreen({initial,policies,checkoutEmail}:{initial:"login"|"register";policies:Policies;checkoutEmail?:string}){
 const [mode,setMode]=useState<"login"|"register"|"recover"|"verify">(initial),[returnTo,setReturnTo]=useState(checkoutEmail?"/checkout/complete":"/dashboard"),[email,setEmail]=useState(checkoutEmail??""),[confirmEmail,setConfirmEmail]=useState(checkoutEmail??""),[password,setPassword]=useState(""),[firstName,setFirstName]=useState(""),[lastName,setLastName]=useState(""),[accepted,setAccepted]=useState(false),[show,setShow]=useState(false),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [captchaRequired,setCaptchaRequired]=useState(false),[captchaToken,setCaptchaToken]=useState(""),[captchaAttempt,setCaptchaAttempt]=useState(0);
 useEffect(()=>{const u=new URL(window.location.href);setReturnTo(safeReturnTo(u.searchParams.get("returnTo")??(checkoutEmail?"/checkout/complete":"/dashboard"),u.origin));},[checkoutEmail]);
 const hosted="/api/auth/login?returnTo="+encodeURIComponent(returnTo);
 const other=(path:string)=>path+"?returnTo="+encodeURIComponent(returnTo);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy)return;setBusy(true);setError("");setMessage("");
  try{const payload=mode==="verify"?{action:mode,code,returnTo}:mode==="recover"?{action:mode,email,returnTo}:mode==="register"?{action:mode,firstName,lastName,email,confirmEmail:confirmEmail.trim(),password,accepted,returnTo}:{action:mode,email,password,returnTo};
   const r=await fetch("/api/auth/member",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...payload,...((mode==="register"||mode==="login")&&captchaToken?{captchaToken}:{})}),cache:"no-store"});const d=await r.json();
   if(!r.ok){if(typeof d.error==="string"&&d.error.startsWith("Security check required.")){setCaptchaRequired(true);setCaptchaToken("");setCaptchaAttempt(v=>v+1);}else{setCaptchaToken("");setCaptchaAttempt(v=>v+1);}throw Error(d.error||"Unable to complete sign-in.");}
   setPassword("");setCaptchaRequired(false);setCaptchaToken("");
   if(d.redirectUrl){const url=new URL(d.redirectUrl);if(url.protocol!=="https:")throw Error("Unexpected sign-in destination.");window.location.assign(url.toString());return;}
   if(d.verify)setMode("verify");setMessage(d.message||"Check your email.");
  }catch(e){setError(e instanceof Error?e.message:"Unable to complete sign-in.");}finally{setBusy(false);}
 }
 const register=mode==="register";
 const feedback=<>{message&&<p className="ff-auth-feedback" role="status">{message}</p>}{error&&<p className="ff-auth-feedback ff-auth-error" role="alert">{error}</p>}</>;
 return <main className={register?"ff-register-page":"ff-login-page"}>
 <header className="ff-auth-header"><a className="ff-auth-brand" href="https://theskinnerenterpri.wixsite.com/form-flow">Form Flow</a><a className="ff-auth-return" href="https://theskinnerenterpri.wixsite.com/form-flow">Back to website <span aria-hidden="true">↗</span></a></header>
 {register?<><section className="ff-register-section"><div className="ff-register-panel">
  <h1>Create Your Form Flow<br/>Account</h1>{checkoutEmail&&<p className="ff-auth-note">Checkout email: <strong>{checkoutEmail}</strong>. Use this same email to create your account.</p>}<p className="ff-register-intro">{checkoutEmail ? "Your checkout details are ready. Register using your checkout email to link your selections automatically." : "Register with your name, email and password to start your business formation application."}</p>
  <FormationExample registration/>
  <form onSubmit={submit}>
   <div className="ff-register-names"><label>First name *<input required autoComplete="given-name" placeholder="Enter your first name" value={firstName} onChange={e=>setFirstName(e.target.value)} maxLength={100}/></label><label>Last name *<input required autoComplete="family-name" placeholder="Enter your last name" value={lastName} onChange={e=>setLastName(e.target.value)} maxLength={100}/></label></div>
   <label>Email *<input required type="email" autoComplete="email" placeholder="Enter your email address" value={email} readOnly={!!checkoutEmail} onChange={e=>setEmail(e.target.value)}/></label>
   <label>Confirm email *<input required type="email" autoComplete="off" placeholder="Re-enter your email address" value={confirmEmail} readOnly={!!checkoutEmail} onChange={e=>setConfirmEmail(e.target.value)}/></label>
   <label>Password *<input required type="password" autoComplete="new-password" placeholder="Create your password" minLength={8} maxLength={256} value={password} onChange={e=>setPassword(e.target.value)}/></label>
   {policies.simulationRegistration?<label className="ff-consent"><input type="checkbox" required checked={accepted} onChange={e=>setAccepted(e.target.checked)}/> <span>I understand this is a test account and no actual business filing or payment will occur. Test confirmation emails may be sent. Use fictional business details.</span></label>:policies.registrationEnabled?<label className="ff-consent"><input type="checkbox" required checked={accepted} onChange={e=>setAccepted(e.target.checked)}/> <span>I agree to the <a href={policies.terms!} target="_blank" rel="noreferrer">Terms</a> and <a href={policies.privacy!} target="_blank" rel="noreferrer">Privacy Policy</a></span></label>:<p className="ff-auth-note">Complete checkout before creating your account.</p>}
   {captchaRequired&&<AuthCaptcha onToken={setCaptchaToken} attempt={captchaAttempt}/>}
   <button disabled={busy||!policies.registrationEnabled||(captchaRequired&&!captchaToken)}>{busy?"Submitting…":"Submit"}</button>
  </form><p className="ff-auth-center">Already have an account? <a href={other("/login")}>Log in</a></p>{!policies.ownerSimulation&&<a className="ff-hosted" href={hosted}>Continue to Wix sign-up</a>}
  {feedback}</div></section><section className="ff-register-next"><div><h2>Business Formation Details</h2><p>Tell us about your business, owners, management structure, and registered agent. Answer only the questions that apply to your selected entity type and formation state, then review your information carefully before submitting.</p><p className="ff-next-caption">Continue to your business application after creating your account and signing in.</p></div></section></>:<div className="ff-login-layout"><aside className="ff-login-editorial"><div className="ff-login-art" aria-hidden="true"><span/><span/><span/></div><div className="ff-editorial-copy"><p className="ff-editorial-eyebrow">YOUR BUSINESS. YOUR FUTURE.</p><h2>A strong foundation.<br/><em>A new beginning.</em></h2><p>Build with intention. Manage your formation, access your official documents, and keep your business moving forward.</p><div className="ff-editorial-rule"/><p className="ff-editorial-foot">Form Flow · Business formation services</p></div></aside><section className="ff-login-dialog" aria-labelledby="ff-login-title"><div className="ff-login-content"><p className="ff-login-kicker">YOUR FORM FLOW ACCOUNT</p>
  <h1 id="ff-login-title">{mode==="recover"?"Forgot Password":mode==="verify"?"Verify your email":"Log In"}</h1>
  {mode==="login"&&<p className="ff-login-intro">Welcome back. Sign in to manage your business.</p>}
  {mode==="login"&&<p className="ff-auth-center">Don’t have an account? <a href={other("/signup")}>Sign up</a></p>}
  <form onSubmit={submit}>
   {mode==="verify"?<label>Verification code<input autoComplete="one-time-code" inputMode="numeric" required value={code} onChange={e=>setCode(e.target.value)}/></label>:<label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>}
   {mode==="login"&&<><label>Password<div className="ff-password"><input required type={show?"text":"password"} autoComplete="current-password" maxLength={256} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" className="ff-eye" aria-label={show?"Hide password":"Show password"} onClick={()=>setShow(v=>!v)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{show&&<path d="m3 3 18 18"/>}</svg></button></div></label><button type="button" className="ff-forgot" onClick={()=>{setMode("recover");setError("");setMessage("");}}>Forgot Password</button></>}
   {mode==="login"&&captchaRequired&&<AuthCaptcha onToken={setCaptchaToken} attempt={captchaAttempt}/>}
   <button className="ff-auth-submit" disabled={busy||(mode==="login"&&captchaRequired&&!captchaToken)}>{busy?"Please wait…":mode==="recover"?"Send reset email":mode==="verify"?"Verify":"Log In"}</button>
  </form>
  {mode==="login"?<><div className="ff-auth-or"><span/>or<span/></div><a className="ff-social" href={hosted+"&provider=google"}><span className="ff-google" aria-hidden="true">G</span> Continue with Google</a><a className="ff-social" href={hosted+"&provider=facebook"}><span className="ff-facebook" aria-hidden="true">f</span> Continue with Facebook</a></>:<button className="ff-forgot" type="button" onClick={()=>{setMode("login");setMessage("");setError("");}}>Back to Log In</button>}
  {!policies.ownerSimulation&&<a className="ff-hosted" href={hosted}>Use secure Wix sign-in</a>}
  {feedback}</div></section></div>}
 <footer className="ff-auth-footer"><span>Form Flow</span><span>Secure account access</span></footer>
 </main>;
}
