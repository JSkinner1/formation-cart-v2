"use client";
import { useEffect, useState } from "react";

type Appearance = "system" | "light" | "dark";
const key = "skinner-one:appearance:v1";
const valid = (value: unknown): value is Appearance => value === "system" || value === "light" || value === "dark";

function apply(mode: Appearance) {
  if (mode === "system") delete document.documentElement.dataset.appearance;
  else document.documentElement.dataset.appearance = mode;
}

export default function AppearanceSwitch() {
  const [mode, setMode] = useState<Appearance>("dark");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (valid(saved)) { setMode(saved); apply(saved); } else { apply("dark"); }
    } catch { /* System preference remains usable without storage. */ }
    function sync(event: StorageEvent) {
      if (event.key !== key && event.key !== null) return;
      const next = valid(event.newValue) ? event.newValue : "dark";
      setMode(next); apply(next);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function change(value: string) {
    if (!valid(value)) return;
    setMode(value);
    apply(value);
    try { localStorage.setItem(key, value); } catch { /* Current page preference still applies. */ }
  }
  return <div className="so-appearance"><label htmlFor="so-appearance-select">Appearance</label><select id="so-appearance-select" value={mode} onChange={event => change(event.target.value)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></div>;
}
