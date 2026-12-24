import { NextResponse, type NextRequest } from "next/server";
import { authErrorResponse, backend, shopperIp } from "@/lib/backend";
import { ACCESS_COOKIE, REFRESH_COOKIE, accessMaxAge, cookieOptions, normalizeMobile, refreshMaxAge } from "@/lib/session";

// POST { phone, code } → verifies with the backend, stores the session in
// httpOnly cookies. Only customer accounts may sign in to the shop.
export async function POST(request: NextRequest) {
  const { phone, code } = ((await request.json().catch(() => ({}))) ?? {}) as { phone?: unknown; code?: unknown };
  const mobile = typeof phone === "string" ? normalizeMobile(phone) : null;
  if (!mobile || typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: { code: "INVALID_OTP", message: "Enter the 6-digit code." } }, { status: 400 });
  }

  try {
    const session = await backend<{ access_token: string; refresh_token: string; role: string }>("/auth/otp/verify", {
      method: "POST",
      body: { phone: mobile, code, app: "customer" },
      clientIp: shopperIp(request),
    });
    if (session.role !== "customer") {
      return NextResponse.json(
        { error: { code: "NOT_CUSTOMER", message: "This number belongs to a partner or rider account. Use a customer number to shop." } },
        { status: 403 },
      );
    }
    const secure = request.nextUrl.protocol === "https:";
    const now = Math.floor(Date.now() / 1000);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(ACCESS_COOKIE, session.access_token, cookieOptions(secure, accessMaxAge(session.access_token, now)));
    res.cookies.set(REFRESH_COOKIE, session.refresh_token, cookieOptions(secure, refreshMaxAge));
    return res;
  } catch (e) {
    return authErrorResponse(e);
  }
}
