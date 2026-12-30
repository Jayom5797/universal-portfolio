import "server-only";

/**
 * CSRF guard for requests that change data. The session cookie is SameSite=Lax, and this also refuses requests
 * the browser marks as cross-site or whose Origin is not this host. Requests with neither header (curl, tests)
 * pass: a forged request always comes from a browser, and browsers send at least one of them.
 */
export function isSameOrigin(headers: Headers): boolean {
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = headers.get("origin");
  if (!origin) return true;
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
