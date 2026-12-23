// Server-only helpers for affiliate links (www.gloceries.com/r/<CODE>).
// Talks to the backend's public /affiliate endpoints. The shared
// AFFILIATE_INGEST_SECRET (server env, never NEXT_PUBLIC) proves the call
// came from this website.
export const AFFILIATE_CODE = /^[A-HJ-NP-Z2-9]{6}$/;

export function normalizeCode(raw: string | undefined | null): string | null {
  const code = (raw ?? "").trim().toUpperCase();
  return AFFILIATE_CODE.test(code) ? code : null;
}

export function backendUrl(path: string): string {
  const fallback = process.env.NODE_ENV === "production" ? "https://api.gloceries.com" : "http://localhost:4000";
  const base = new URL(process.env.COMMERCE_API_URL?.trim() || process.env.NEXT_PUBLIC_API_URL?.trim() || fallback);
  return new URL(path, base.origin).toString();
}

export async function backendPost(path: string, body: unknown): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.AFFILIATE_INGEST_SECRET) headers["x-affiliate-key"] = process.env.AFFILIATE_INGEST_SECRET;
  return fetch(backendUrl(path), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(3000),
  });
}

// Link previews (WhatsApp, Facebook, Telegram…) and crawlers are not people.
export function isBot(userAgent: string): boolean {
  return /bot|crawler|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|twitter|linkedin|embedly|curl|wget|python-requests|headless/i.test(userAgent);
}

export function platformOf(userAgent: string): "android" | "ios" | "other" {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "ios";
  return "other";
}
