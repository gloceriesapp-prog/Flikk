// The guard every API route calls first (proxy.ts also gates, but a route
// never relies on the matcher alone). A valid cookie is not enough: the email
// must still be an active row in catalogue_editors.
import 'server-only';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SESSION_COOKIE, readSession } from './session';
import { isActiveEditor } from './editors';

export async function requireEditor(): Promise<{ email: string; denied: null } | { email: null; denied: NextResponse }> {
  const email = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!email || !(await isActiveEditor(email).catch(() => false))) return { email: null, denied: NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 }) };
  return { email, denied: null };
}
