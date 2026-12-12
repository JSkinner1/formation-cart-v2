export function safeReturnTo(value: unknown, origin: string): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.includes(String.fromCharCode(92)) || /[\x00-\x20]/.test(value)) return "/dashboard";
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || !["/", "/dashboard", "/documents", "/admin/login", "/admin/documents", "/admin/filings", "/checkout", "/checkout/complete", "/admin/demo-checkout", "/notifications", "/resources"].includes(url.pathname) || url.hash) return "/dashboard";
    return url.pathname + url.search;
  } catch { return "/dashboard"; }
}
