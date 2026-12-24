import { NextResponse, type NextRequest } from "next/server";

// Uncached calls to the backend for auth and account data (never cached:
// responses are per user).
export const API_URL = (process.env.GLOCERIES_API_URL ?? "https://api.gloceries.com").replace(/\/$/, "");

export interface ApiError {
  status: number;
  code: string;
  message: string;
  retryAfter?: number; // seconds, from Retry-After on 429
}

// Shopper's IP as seen by our host's proxy. Forwarded to the backend (with
// the shared WEB_CLIENT_IP_SECRET) so its sign-in limits apply per shopper,
// not to this server's single IP.
export const shopperIp = (request: NextRequest) =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || undefined;

export async function backend<T>(path: string, init: { method?: string; body?: unknown; token?: string; clientIp?: string; userAgent?: string } = {}): Promise<T> {
  const webKey = process.env.WEB_CLIENT_IP_SECRET;
  const res = await fetch(API_URL + path, {
    method: init.method ?? "GET",
    headers: {
      ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
      ...(init.userAgent ? { "user-agent": init.userAgent.slice(0, 1024) } : {}),
      ...(init.clientIp && webKey ? { "x-gloceries-client-ip": init.clientIp, "x-gloceries-web-key": webKey } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
  if (!res.ok) {
    const retry = Number(res.headers.get("retry-after"));
    const error: ApiError = {
      ...(Number.isFinite(retry) && retry > 0 ? { retryAfter: Math.ceil(retry) } : {}),
      status: res.status,
      code: data?.error?.code ?? "UPSTREAM",
      message: data?.error?.message ?? "Something went wrong. Please try again.",
    };
    throw error;
  }
  return data as T;
}

export interface Session {
  access_token: string;
  refresh_token: string;
}

// Swap a refresh token for a new access/refresh pair (shared by the page
// proxy and the signed-in API route).
export const refreshSession = (refreshToken: string, clientIp?: string) =>
  backend<Session>("/auth/refresh", { method: "POST", body: { refresh_token: refreshToken }, clientIp });

export const isApiError =(e: unknown): e is ApiError => typeof e === "object" && e !== null && "status" in e && "code" in e;

// The refresh token itself was refused (revoked, expired, account blocked):
// sign out. 429/5xx are temporary, so the session is kept.
export const isRevokedSession = (e: unknown) => isApiError(e) && (e.status === 400 || e.status === 401 || e.status === 403);

// Backend error → JSON the login screen can show as-is.
export function authErrorResponse(e: unknown) {
  if (isApiError(e)) {
    const retryAfter = e.status === 429 ? (e.retryAfter ?? 60) : undefined;
    // Short waits get a countdown; hour/day limits keep the backend's wording.
    const message = e.status === 429 && retryAfter! <= 60 ? `Too many attempts. Try again in ${retryAfter}s.` : e.message;
    return NextResponse.json({ error: { code: e.code, message, retryAfter } }, { status: e.status });
  }
  return NextResponse.json({ error: { code: "NETWORK", message: "Couldn't reach Gloceries. Check your connection." } }, { status: 502 });
}
