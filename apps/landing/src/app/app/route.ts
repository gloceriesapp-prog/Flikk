// One link for every printed QR code (bags, posters, flyers):
//   https://gloceries.com/app?src=bag
// Android -> Play Store, iPhone/iPad -> App Store (once NEXT_PUBLIC_IOS_URL is
// set; until then the home page), anything else -> home page.
// A 302 (not 301) so the targets can change later without reprinting codes.
// `src` is passed to Play as an install referrer, so Play Console shows which
// printed item brought the install.
import { NextResponse, type NextRequest } from "next/server";
import { SITE } from "@/lib/seo/config";

export function GET(req: NextRequest) {
  const ua = req.headers.get("user-agent") ?? "";
  const src = (req.nextUrl.searchParams.get("src") ?? "qr").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "qr";
  const home = new URL(`/?utm_source=${src}&utm_medium=qr`, req.url).toString();

  let target = home;
  if (/android/i.test(ua)) {
    const referrer = encodeURIComponent(`utm_source=${src}&utm_medium=qr`);
    target = `${SITE.androidUrl}&referrer=${referrer}`;
  } else if (/iphone|ipad|ipod/i.test(ua) && SITE.iosUrl) {
    target = SITE.iosUrl;
  }

  const res = NextResponse.redirect(target, 302);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
