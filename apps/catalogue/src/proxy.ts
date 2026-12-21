// Gate: every page and API needs a valid editor session, except sign-in itself.
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, readSession } from '@/lib/session';

const PUBLIC_PATHS = ['/login', '/api/auth/send', '/api/auth/verify', '/api/auth/logout'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  if (await readSession(request.cookies.get(SESSION_COOKIE)?.value)) {
    const response = NextResponse.next();
    if (pathname.startsWith('/api')) response.headers.set('Cache-Control', 'no-store');
    return response;
  }
  if (pathname.startsWith('/api')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
