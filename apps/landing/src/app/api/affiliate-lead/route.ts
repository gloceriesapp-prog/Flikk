// The phone number a visitor leaves on /join/<CODE>. Forwarded to the backend,
// which links it to the affiliate only if this phone later signs up as a NEW
// customer. Always answers { ok: true } for a well-formed request.
import { NextResponse, type NextRequest } from "next/server";
import { backendPost, normalizeCode } from "@/lib/affiliate";

export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== req.nextUrl.origin) {
    return NextResponse.json({ error: "Refresh this page and try again." }, { status: 403 });
  }
  let body: { code?: string; phone?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const code = normalizeCode(body.code);
  const digits = String(body.phone ?? "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  if (!code || !/^[6-9]\d{9}$/.test(digits)) {
    return NextResponse.json({ error: "Enter a valid 10-digit mobile number." }, { status: 400 });
  }
  try {
    const res = await backendPost("/affiliate/lead", { code, phone: digits });
    if (!res.ok && res.status !== 429) throw new Error(String(res.status));
  } catch {
    return NextResponse.json({ error: "Couldn’t save right now. You can still get the app." }, { status: 502 });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
