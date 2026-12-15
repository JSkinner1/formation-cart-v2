"use client";

import { useEffect, useState, type FormEvent } from "react";
import AuthCaptcha from "@/app/auth-captcha";

const hostedSignIn = "/api/auth/login?returnTo=%2Fadmin%2Flogin";
const switchAccount = "/api/auth/logout?returnTo=%2Fadmin%2Flogin";
type Account = { email: string | null; memberId: string; filingStaff: boolean; staffConfigured: boolean };
type Mode = "login" | "recover" | "verify";

export default function StaffSignIn() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showHosted, setShowHosted] = useState(false);
  const [captchaRequired,setCaptchaRequired]=useState(false),[captchaToken,setCaptchaToken]=useState(""),[captchaAttempt,setCaptchaAttempt]=useState(0);
  const [account, setAccount] = useState<Account | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const status = new URLSearchParams(location.search).get("status");
    if (status === "denied") setError("This Wix account does not have staff access.");
    if (status === "unavailable") setError("Staff access could not be confirmed. Please try again.");
    void fetch("/api/auth/account", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const profile: Account = await response.json();
        if (controller.signal.aborted) return;
        if (profile.filingStaff) window.location.replace("/admin/filings");
        else setAccount(profile);
      }).catch(() => {});
    return () => controller.abort();
  }, []);

  function changeMode(next: Mode) {
    setMode(next);setCaptchaRequired(false);setCaptchaToken("");
    setShowPassword(false);
    setMessage("");
    setError("");
    setShowHosted(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const payload = mode === "verify" ? { action: mode, code: values.get("code") }
      : mode === "recover" ? { action: mode, email }
      : { action: mode, email, password: values.get("password") };

    setBusy(true);
    setMessage("");
    setError("");
    setShowHosted(false);
    try {
      const response = await fetch("/api/auth/staff", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({...payload,...(mode==="login"&&captchaToken?{captchaToken}:{})}),
      });
      const result = await response.json().catch(() => { throw new Error("Staff authentication returned an unexpected response. Use secure Wix sign-in."); });
      if (!response.ok) {
        if(typeof result.error==="string"&&result.error.startsWith("Security check required.")){setCaptchaRequired(true);setCaptchaToken("");setCaptchaAttempt(v=>v+1);throw new Error(result.error);}
        if(captchaRequired){setCaptchaToken("");setCaptchaAttempt(v=>v+1);}
        setShowHosted(mode !== "recover" && (response.status === 400 || response.status === 409 || response.status === 503));
        throw new Error(result.error || "Could not complete staff sign-in. Try again.");
      }
      if (typeof result.redirectUrl === "string") {
        const url = new URL(result.redirectUrl);
        if (url.protocol !== "https:" || url.username || url.password || url.port) throw new Error("Unexpected sign-in destination.");
        window.location.assign(url);
        return;
      }
      if (result.verify) changeMode("verify");
      setMessage(result.message || "Check your email for instructions from Wix.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not complete staff sign-in.");
    } finally {
      const password = form.elements.namedItem("password");
      if (password instanceof HTMLInputElement) password.value = "";
      setShowPassword(false);
      setBusy(false);
    }
  }

  return <div className="ff-staff-content">
    <header>
      <p className="ff-staff-kicker"><span aria-hidden="true"/>Authorized personnel only</p>
      <h1 id="staff-title">{mode === "recover" ? "Reset password" : mode === "verify" ? "Verify your sign-in" : "Staff Portal"}</h1>
      <p>{mode === "recover" ? "Enter your staff email to receive password reset instructions."
        : mode === "verify" ? "Enter the verification code Wix sent to your email."
        : "Welcome back. Sign in to your internal workspace."}</p>
    </header>
    {account ? <div className="ff-staff-feedback">
      <p><strong>Staff access required.</strong> {account.staffConfigured ? "This Wix account does not have administrator access." : "Staff authorization is unavailable on this deployment."}</p>
      <details><summary>Account diagnostics</summary><p>Signed in as {account.email || "Email unavailable"}</p><p>Wix member ID <code>{account.memberId}</code></p></details>
      <a className="ff-staff-action" href={switchAccount}>Switch accounts</a>
    </div> : <>
      <form method="post" action="/api/auth/staff" onSubmit={submit} key={mode}>
        {mode === "verify" ? <label>Verification code<input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{4,10}" maxLength={10} required disabled={busy}/></label>
          : <label>Staff email<input name="email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} placeholder="you@example.com" required disabled={busy}/></label>}
        {mode === "login" && <>
          <div className="ff-staff-password-label"><label htmlFor="staff-password">Password</label>
            <button className="ff-staff-text-button" type="button" onClick={() => changeMode("recover")} disabled={busy}>Forgot password</button></div>
          <div className="ff-staff-password">
            <input id="staff-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" maxLength={256} required disabled={busy}/>
            <button className="ff-staff-text-button" type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(current => !current)} disabled={busy}>{showPassword ? "Hide" : "Show"}</button>
          </div>
        </>}
        {mode==="login"&&captchaRequired&&<AuthCaptcha onToken={setCaptchaToken} attempt={captchaAttempt}/>}
        <button className="ff-staff-action" disabled={busy||(mode==="login"&&captchaRequired&&!captchaToken)}>{busy ? "Please wait…" : mode === "recover" ? "Send reset instructions" : mode === "verify" ? "Verify and continue" : "Access Staff Portal"}</button>
      </form>
      {mode !== "login" && <button type="button" className="ff-staff-text-button ff-staff-back" onClick={() => changeMode("login")} disabled={busy}>Back to staff sign-in</button>}
      {error && <p className="ff-staff-feedback" role="alert">{error}</p>}
      {message && <p className="ff-staff-feedback" role="status">{message}</p>}
      {(mode === "login" || showHosted || mode === "verify") && <p><a href={hostedSignIn}>Continue to secure Wix sign-in</a></p>}
    </>}
    <footer>
      <p>Access is restricted to authorized Form Flow staff.</p>
      <a href="/login"><span aria-hidden="true">←</span> Return to customer login</a>
    </footer>
  </div>;
}
