// Affiliate link: https://www.gloceries.com/r/<CODE>  (QR codes add ?src=qr)
// Counts the visit (once per browser per 30 min, bots ignored), then sends the
// visitor to /join/<CODE> where they can leave their number and get the app.
// Always 302 so the destination can change without reprinting QR stickers.
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { backendPost, isBot, normalizeCode, platformOf } from "@/lib/affiliate";

const VISITOR_COOKIE = "gl_aff_v";

export async function GET(req: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const code = normalizeCode((await ctx.params).code);
  if (!code) return NextResponse.redirect(new URL("/app?src=affiliate", req.url), 302);

  const ua = req.headers.get("user-agent") ?? "";
  const visitor = req.cookies.get(VISITOR_COOKIE)?.value ?? randomUUID();
  const source = req.nextUrl.searchParams.get("src") === "qr" ? "qr" : "link";

  if (!isBot(ua)) {
    try {
      await backendPost("/affiliate/click", { code, visitor, source, platform: platformOf(ua) });
    } catch {
      // Counting must never block the visitor.
    }
  }

  const res = NextResponse.redirect(new URL(`/join/${code}`, req.url), 302);
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(VISITOR_COOKIE, visitor, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
