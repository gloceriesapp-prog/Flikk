import { NextResponse, type NextRequest } from "next/server";
import { isRevokedSession, refreshSession, shopperIp } from "@/lib/backend";
import { ACCESS_COOKIE, REFRESH_COOKIE, accessMaxAge, cookieOptions, needsRefresh, refreshMaxAge } from "@/lib/session";

// Keeps a signed-in session alive: before a page renders, swap a missing or
// nearly expired access token for a fresh one using the refresh token, so
// server components always see a valid token. A revoked refresh token signs
// the visitor out; a temporary backend failure leaves the cookies alone.
// (/api/account does the same for browser calls: app/api/account route.)
export async function proxy(request: NextRequest) {
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  const now = Math.floor(Date.now() / 1000);
  if (!refresh || !needsRefresh(request.cookies.get(ACCESS_COOKIE)?.value, now)) return NextResponse.next();

  try {
    const session = await refreshSession(refresh, shopperIp(request));
    request.cookies.set(ACCESS_COOKIE, session.access_token);
    request.cookies.set(REFRESH_COOKIE, session.refresh_token);
    const res = NextResponse.next({ request });
    const secure = request.nextUrl.protocol === "https:";
    res.cookies.set(ACCESS_COOKIE, session.access_token, cookieOptions(secure, accessMaxAge(session.access_token, now)));
    res.cookies.set(REFRESH_COOKIE, session.refresh_token, cookieOptions(secure, refreshMaxAge));
    return res;
  } catch (e) {
    if (!isRevokedSession(e)) return NextResponse.next();
    request.cookies.delete(ACCESS_COOKIE);
    request.cookies.delete(REFRESH_COOKIE);
    const res = NextResponse.next({ request });
    res.cookies.delete(ACCESS_COOKIE);
    res.cookies.delete(REFRESH_COOKIE);
    return res;
  }
}

export const config = {
  // Pages only: skip API routes, Next assets, images and files with extensions.
  matcher: ["/((?!api|_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)"],
};
