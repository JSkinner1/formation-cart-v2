export function safeReturnTo(value: unknown, origin: string): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.includes(String.fromCharCode(92)) || /[\x00-\x20]/.test(value)) return "/dashboard";
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || url.hash) return "/dashboard";
    if(url.pathname==="/website-studio"){
      const entries=Array.from(url.searchParams.entries());
      if(entries.length===0)return "/website-studio";
      if(entries.length===1&&entries[0][0]==="project"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entries[0][1]))return "/website-studio?project="+entries[0][1];
      return "/dashboard";
    }
    if (!["/", "/dashboard", "/documents", "/admin/login", "/admin/documents", "/admin/filings", "/checkout", "/checkout/complete", "/admin/demo-checkout", "/notifications", "/resources"].includes(url.pathname)) return "/dashboard";
    return url.pathname + url.search;
  } catch { return "/dashboard"; }
}
