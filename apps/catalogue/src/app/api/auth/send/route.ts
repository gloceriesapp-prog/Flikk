import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { sessionSecret } from '@/lib/session';
import { isActiveEditor, maskEmail, normalEmail } from '@/lib/editors';
import { OTP_TTL_MINUTES, OtpLockedError, sendOtp } from '@/lib/otp';
import { SEND_LIMITS } from '@/lib/signInLimits';

const waitText = (seconds: number) => (seconds < 90 ? `${seconds}s` : seconds < 5400 ? `${Math.ceil(seconds / 60)} minutes` : `${Math.ceil(seconds / 3600)} hours`);

// Public (no session yet). Emails a code only to an active row in
// catalogue_editors. Unknown emails get the same replies, limits included, so
// the form can't be used to find out who the editors are. Codes are capped per
// minute, hour and day, and none is sent once the guess budget is spent
// (lib/otp.ts).
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = normalEmail(body?.email);
  if (!email) return NextResponse.json({ error: 'Enter a valid email.' }, { status: 400 });
  const reply = NextResponse.json({ sentTo: maskEmail(email), expiresInMinutes: OTP_TTL_MINUTES });
  const p_buckets = SEND_LIMITS.map(({ window, limit }) => ({
    // The minute bucket keeps its original key so live counters carry over.
    key: createHmac('sha256', sessionSecret()).update(`catalogue-otp-send${window === 'minute' ? '' : `:${window}`}:${email}`).digest('hex'),
    window, limit,
  }));
  const { data: wait, error } = await db.rpc('claim_auth_budget', { p_buckets });
  if (error || !Number.isSafeInteger(wait)) return NextResponse.json({ error: 'Please try again shortly.' }, { status: 503 });
  if (wait > 0) return NextResponse.json({ error: `Too many codes requested. Try again in ${waitText(wait)}.` }, { status: 429 });
  try {
    if (!(await isActiveEditor(email))) return reply;
  } catch {
    return NextResponse.json({ error: 'Please try again shortly.' }, { status: 503 });
  }

  try {
    await sendOtp(email);
  } catch (err) {
    if (err instanceof OtpLockedError) {
      // Same reply as for anyone: a lockout message would name the editors.
      console.error('Catalogue sign-in locked: too many wrong codes');
      return reply;
    }
    console.error('Catalogue OTP send failed', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Could not send the code. Try again.' }, { status: 502 });
  }
  return reply;
}
