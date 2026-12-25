import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { compatibleCatalogue } from '@/features/commerce/server/catalogueCompatibility';
import {
  allowedRoute,
  publicRoute,
  validMutationOrigin,
  MAX_BODY_BYTES,
} from '@/features/commerce/server/policy';
export const runtime = 'nodejs';
const ACCESS = 'gloceries_web_access',
  REFRESH = 'gloceries_web_refresh';
type Session = { access_token: string; refresh_token: string };
const refreshes = new Map<string, Promise<Session | null>>();
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', Vary: 'Cookie', 'X-Content-Type-Options': 'nosniff' },
  });
function setSession(response: NextResponse, session: Session | null) {
  for (const [name, value] of [
    [ACCESS, session?.access_token],
    [REFRESH, session?.refresh_token],
  ] as const)
    response.cookies.set(name, value ?? '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/commerce',
      maxAge: value ? 60 * 60 * 24 * 30 : 0,
    });
}
function baseUrl() {
  const url = new URL(
    process.env.COMMERCE_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000',
  );
  if (url.username || url.password || url.search || url.hash) throw new Error('Invalid API origin');
  if (
    url.protocol !== 'https:' &&
    !(process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(url.hostname))
  )
    throw new Error('HTTPS API required');
  return url.origin;
}
async function handle(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const path = (await context.params).path.join('/');
  if (!allowedRoute(path, request.method))
    return json({ error: 'This operation is unavailable.' }, 404);
  if (
    request.method !== 'GET' &&
    !validMutationOrigin(request.headers.get('origin'), request.nextUrl.origin)
  )
    return json({ error: 'Refresh this page before continuing.' }, 403);
  if (path === 'session') {
    const response = json({ ok: true });
    setSession(response, null);
    return response;
  }
  let body: string | undefined;
  if (request.method !== 'GET') {
    if (!request.headers.get('content-type')?.startsWith('application/json'))
      return json({ error: 'JSON required.' }, 415);
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES)
      return json({ error: 'Request too large.' }, 413);
    const reader = request.body?.getReader();
    if (!reader) return json({ error: 'JSON required.' }, 400);
    const chunks: Uint8Array[] = [];
    let length = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        length += chunk.value.byteLength;
        if (length > MAX_BODY_BYTES) {
          await reader.cancel();
          return json({ error: 'Request too large.' }, 413);
        }
        chunks.push(chunk.value);
      }
      body = new TextDecoder().decode(Buffer.concat(chunks));
    } catch {
      return json({ error: 'Could not read this request.' }, 400);
    } finally {
      reader.releaseLock();
    }
    try {
      const parsed = JSON.parse(body);
      if (path.startsWith('auth/otp/')) body = JSON.stringify({ ...parsed, app: 'customer' });
    } catch {
      return json({ error: 'Invalid JSON.' }, 400);
    }
  }
  const access = request.cookies.get(ACCESS)?.value,
    refresh = request.cookies.get(REFRESH)?.value;
  if (!publicRoute(path) && !access && !refresh)
    return json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } }, 401);
  // Vouch for the visitor's address, so the backend limits them and not this
  // server. The hosting platform sets these headers; a browser cannot.
  const visitor =
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const vouch: Record<string, string> =
    process.env.WEB_PROXY_SECRET && visitor
      ? { 'x-web-proxy-secret': process.env.WEB_PROXY_SECRET, 'x-web-client-ip': visitor }
      : {};
  try {
    const base = baseUrl();
    const url = new URL(`${base}/${path}`);
    for (const [key, value] of request.nextUrl.searchParams) url.searchParams.append(key, value);
    const send = (token?: string) =>
      fetch(url, {
        method: request.method,
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'GloceriesWeb/1.0',
          'Accept-Language': 'en',
          ...vouch,
          ...(token && !publicRoute(path) ? { Authorization: `Bearer ${token}` } : {}),
        },
        body,
      });
    let upstream = await send(access);
    if (path === 'browse/catalog' && upstream.status === 404)
      return json(await compatibleCatalogue(base, request.nextUrl.searchParams));
    let renewed: Session | null = null;
    if (upstream.status === 401 && refresh && !publicRoute(path)) {
      const hash = createHash('sha256').update(refresh).digest('hex');
      let work = refreshes.get(hash);
      if (!work) {
        work = (async () => {
          const response = await fetch(`${base}/auth/refresh`, {
            method: 'POST',
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.timeout(15000),
            headers: { 'Content-Type': 'application/json', ...vouch },
            body: JSON.stringify({ refresh_token: refresh }),
          });
          if ([400, 401].includes(response.status)) return null;
          if (!response.ok) throw new Error('Refresh unavailable');
          const result = await response.json();
          if (!result.access_token || !result.refresh_token) throw new Error('Refresh unavailable');
          return result as Session;
        })();
        refreshes.set(hash, work);
        work.then(
          () => {
            setTimeout(() => refreshes.delete(hash), 10000).unref();
          },
          () => refreshes.delete(hash),
        );
      }
      renewed = await work;
      if (renewed) upstream = await send(renewed.access_token);
    }
    const data = await upstream
      .json()
      .catch(() => ({ error: 'The service returned an invalid response.' }));
    if (path === 'auth/otp/verify' && upstream.ok) {
      if (
        data.role !== 'customer' ||
        data.account_type !== 'customer' ||
        !data.access_token ||
        !data.refresh_token
      )
        return json({ error: 'Use a customer account to shop.' }, 403);
      const response = json({ ok: true });
      setSession(response, data);
      return response;
    }
    const response = json(data, upstream.status);
    if (renewed) setSession(response, renewed);
    else if (upstream.status === 401 && !publicRoute(path)) setSession(response, null);
    const retry = upstream.headers.get('retry-after');
    if (retry) response.headers.set('Retry-After', retry);
    return response;
  } catch {
    return json(
      {
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Could not reach Gloceries. Your checkout can be recovered; please try again.',
        },
      },
      503,
    );
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
