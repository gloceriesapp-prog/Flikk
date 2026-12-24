// Sign-in session rules shared by the proxy, route handlers and pages.
// Tokens come from the backend's /auth/otp/verify and live only in httpOnly
// cookies: page JavaScript never sees them.

export const ACCESS_COOKIE = "gl_at";
export const REFRESH_COOKIE = "gl_rt";
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30; // 30 days, then sign in again
export const REFRESH_EARLY_SECONDS = 60;

export const cookieOptions = (secure: boolean, maxAge: number) =>
  ({ httpOnly: true, sameSite: "lax", secure, path: "/", maxAge }) as const;

// exp claim of a JWT, in seconds; null when it can't be read. Only used to
// decide *when* to refresh: the backend still verifies every token.
export function jwtExpiry(token: string | undefined): number | null {
  const part = token?.split(".")[1];
  if (!part) return null;
  try {
    const { exp } = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: unknown };
    return typeof exp === "number" ? exp : null;
  } catch {
    return null;
  }
}

// Refresh when the access token is missing, unreadable or about to expire.
export function needsRefresh(access: string | undefined, nowSeconds: number): boolean {
  const exp = jwtExpiry(access);
  return exp === null || exp - nowSeconds <= REFRESH_EARLY_SECONDS;
}

export const accessMaxAge = (access: string, nowSeconds: number) =>
  Math.max(0, (jwtExpiry(access) ?? nowSeconds) - nowSeconds);
export const refreshMaxAge = REFRESH_MAX_AGE;

// 10-digit Indian mobile (starts 6-9). Accepts spaces, dashes, +91 / 0 prefix.
export function normalizeMobile(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

// Only same-site paths are allowed as the post-login destination.
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/account";
}
