import { NextResponse, type NextRequest } from "next/server";
import { authErrorResponse, backend, isRevokedSession, refreshSession, shopperIp, type Session } from "@/lib/backend";
import { isAllowedAccountCall } from "@/lib/checkout";
import { ACCESS_COOKIE, REFRESH_COOKIE, accessMaxAge, cookieOptions, needsRefresh, refreshMaxAge } from "@/lib/session";

// Forwards the signed-in customer's calls to the backend with the session
// token from the httpOnly cookie (the browser never holds it). Only the
// allowlisted customer endpoints in lib/checkout.ts get through.
// Pages refresh tokens in proxy.ts, but that skips /api; a tracking page left
// open past the token's life would start failing, so refresh here too.
async function forward(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  if (!isAllowedAccountCall(request.method, path)) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Not found." } }, { status: 404 });
  }
  const loggedOut = () => NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Please log in again." } }, { status: 401 });
  let token = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  const clientIp = shopperIp(request);
  const now = Math.floor(Date.now() / 1000);

  let renewed: Session | null = null;
  if (refresh && needsRefresh(token, now)) {
    try {
      renewed = await refreshSession(refresh, clientIp);
      token = renewed.access_token;
    } catch (e) {
      // Revoked refresh token: sign out. Rate limit or hiccup: try the old token.
      if (isRevokedSession(e)) {
        const res = loggedOut();
        res.cookies.delete(ACCESS_COOKIE);
        res.cookies.delete(REFRESH_COOKIE);
        return res;
      }
    }
  }
  if (!token) return loggedOut();

  const body = request.method === "GET" || request.method === "DELETE" ? undefined : await request.json().catch(() => ({}));
  try {
    const data = await backend<unknown>(`/${path}`, {
      method: request.method,
      body,
      token,
      // Razorpay's UPI request carries the shopper's browser, not this server's.
      userAgent: request.headers.get("user-agent") ?? undefined,
      clientIp,
    });
    const res = NextResponse.json(data, { headers: { "cache-control": "no-store" } });
    if (renewed) {
      const secure = request.nextUrl.protocol === "https:";
      res.cookies.set(ACCESS_COOKIE, renewed.access_token, cookieOptions(secure, accessMaxAge(renewed.access_token, now)));
      res.cookies.set(REFRESH_COOKIE, renewed.refresh_token, cookieOptions(secure, refreshMaxAge));
    }
    return res;
  } catch (e) {
    return authErrorResponse(e);
  }
}

export { forward as GET, forward as POST, forward as PATCH, forward as DELETE };
