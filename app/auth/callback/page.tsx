"use client";

import { useEffect, useState } from "react";

export default function AuthCallbackPage() {
  const [message, setMessage] = useState("Completing your secure sign-in…");

  useEffect(() => {
    let active = true;
    async function finish() {
      const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const code = params.get("code");
      const state = params.get("state");
      const error = params.get("error");
      window.history.replaceState({}, document.title, window.location.pathname);
      if (error || !code || !state) {
        if (active) setMessage("Sign-in was not completed. Please return and try again.");
        return;
      }
      try {
        const response = await fetch("/api/auth/callback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, state }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Sign-in could not be completed.");
        window.location.replace(typeof result.returnTo === "string" && result.returnTo.startsWith("/") && !result.returnTo.startsWith("//") ? result.returnTo : "/");
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "Sign-in could not be completed.");
      }
    }
    void finish();
    return () => { active = false; };
  }, []);

  return <main className="auth-callback"><h1>Form Flow</h1><p>{message}</p><a href="/login">Return to Log In</a></main>;
}
