import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { sessionSecret } from '@/lib/session';
import { isActiveEditor, maskEmail, normalEmail } from '@/lib/editors';
import { OTP_TTL_MINUTES, sendOtp } from '@/lib/otp';

// Public (no session yet). Emails a code only to an active row in
// catalogue_editors. Unknown emails get the same reply, so the form can't be
// used to find out who the editors are. Throttled to 3 codes a minute per email.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = normalEmail(body?.email);
  if (!email) return NextResponse.json({ error: 'Enter a valid email.' }, { status: 400 });
  const reply = NextResponse.json({ sentTo: maskEmail(email), expiresInMinutes: OTP_TTL_MINUTES });
  try {
    if (!(await isActiveEditor(email))) return reply;
  } catch {
    return NextResponse.json({ error: 'Please try again shortly.' }, { status: 503 });
  }

  const key = createHmac('sha256', sessionSecret()).update(`catalogue-otp-send:${email}`).digest('hex');
  const { data: wait, error } = await db.rpc('claim_auth_budget', { p_buckets: [{ key, limit: 3 }] });
  if (error || !Number.isSafeInteger(wait)) return NextResponse.json({ error: 'Please try again shortly.' }, { status: 503 });
  if (wait > 0) return NextResponse.json({ error: `Too many codes requested. Wait ${wait}s.` }, { status: 429 });
  try {
    await sendOtp(email);
  } catch (err) {
    console.error('Catalogue OTP send failed', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Could not send the code. Try again.' }, { status: 502 });
  }
  return reply;
}
