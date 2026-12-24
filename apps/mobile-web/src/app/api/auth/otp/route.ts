import { NextResponse, type NextRequest } from "next/server";
import { authErrorResponse, backend, shopperIp } from "@/lib/backend";
import { normalizeMobile } from "@/lib/session";

// POST { phone } → backend sends a 6-digit SMS code (customer account).
export async function POST(request: NextRequest) {
  const { phone } = ((await request.json().catch(() => ({}))) ?? {}) as { phone?: unknown };
  const mobile = typeof phone === "string" ? normalizeMobile(phone) : null;
  if (!mobile) return NextResponse.json({ error: { code: "INVALID_PHONE", message: "Enter a valid 10-digit mobile number." } }, { status: 400 });

  try {
    const result = await backend<{ ok: true; expires_in_minutes?: number }>("/auth/otp/request", {
      method: "POST",
      body: { phone: mobile, app: "customer" },
      clientIp: shopperIp(request),
    });
    return NextResponse.json({ ok: true, expiresInMinutes: result.expires_in_minutes ?? 10 });
  } catch (e) {
    // Visible in the server log: why a code didn't go out (never the number).
    console.warn("[otp] send failed", { to: `******${mobile.slice(-4)}`, error: e });
    return authErrorResponse(e);
  }
}
