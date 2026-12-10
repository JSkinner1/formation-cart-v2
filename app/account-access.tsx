"use client";

import { useEffect, useState } from "react";

export default function AccountAccess() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then(response => response.json())
      .then(data => setAuthenticated(Boolean(data.authenticated)))
      .catch(() => setAuthenticated(false));
  }, []);

  return (
    <nav className="account-access" aria-label="Account access">
      {authenticated === null ? <span>Checking account…</span> : authenticated
        ? <><a href="/dashboard">My dashboard</a><a href="/api/auth/logout">Sign out</a></>
        : <><span>Save your formation selections to your account.</span><a className="account-access-link" href="/api/auth/login" onClick={event => { event.preventDefault(); const formationLink = document.getElementById("formation-sign-in"); if (formationLink instanceof HTMLAnchorElement) { formationLink.click(); return; } const returnTo = window.location.pathname + window.location.search; window.location.href = "/api/auth/login?returnTo=" + encodeURIComponent(returnTo); }}>Sign in / Create account</a></>}
    </nav>
  );
}
