import { NextResponse } from 'next/server';
import { checkOtp } from '@/lib/otp';
import { isActiveEditor, normalEmail, recordLogin } from '@/lib/editors';
import { SESSION_COOKIE, createSession, sessionCookieOptions } from '@/lib/session';

const MESSAGES = {
  invalid: 'That code is incorrect.',
  expired: 'That code has expired. Send a new one.',
  locked: 'Too many wrong attempts. Try again in an hour.',
  missing: 'No code is active. Send a new one.',
} as const;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown; code?: unknown } | null;
  const email = normalEmail(body?.email);
  const code = typeof body?.code === 'string' ? body.code.trim() : '';
  let result;
  try {
    if (!email || !(await isActiveEditor(email))) return NextResponse.json({ error: MESSAGES.missing }, { status: 400 });
    result = await checkOtp(email, code);
  } catch {
    return NextResponse.json({ error: 'Could not check the code. Try again.' }, { status: 503 });
  }
  if (result !== 'ok') return NextResponse.json({ error: MESSAGES[result] }, { status: 400 });
  await recordLogin(email);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, await createSession(email), sessionCookieOptions);
  return response;
}
