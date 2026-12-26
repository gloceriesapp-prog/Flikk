// Emails a fresh 6-digit sign-in code to ADMIN_OTP_EMAIL. This is the entry
// point of the SOLE admin login — no prior session is required (and none
// exists yet). middleware.ts keeps /api/auth/otp/* public for exactly this.
// Throttled per minute, hour and day (claim_auth_budget), and no send at all while the wrong-guess budget is spent
// (lib/otpWindow.ts). A browser that has signed in before has its own budgets.

import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { adminUserId } from '@/lib/adminIdentity';
import { issueOtp, maskEmail, otpLane, otpRecipient, OtpLockedError, OTP_TTL_MINUTES } from '@/lib/adminOtp';

// Every code is an email from one Gmail account, which has a daily sending
// limit: without the hour and day caps a stranger could use it all up.
const SEND_LIMITS = [
  { window: 'minute', limit: 3 },
  { window: 'hour', limit: 10 },
  { window: 'day', limit: 20 },
] as const;

export async function POST(request: Request) {
  let userId: string;
  let recipient: string;
  try {
    userId = adminUserId();
    recipient = otpRecipient();
  } catch {
    return NextResponse.json({ error: 'Admin sign-in is not configured.' }, { status: 503 });
  }

  const lane = await otpLane(request);
  const subject = `${userId}${lane === 'trusted' ? ':trusted' : ''}`;
  const p_buckets = SEND_LIMITS.map(({ window, limit }) => ({
    // The minute bucket keeps its original key so live counters carry over.
    key: createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').update(`admin-otp-send${window === 'minute' ? '' : `:${window}`}:${subject}`).digest('hex'),
    window, limit,
  }));
  const { data: wait, error: budgetError, status } = await supabaseAdmin.rpc('claim_auth_budget', { p_buckets });
  if (budgetError || !Number.isSafeInteger(wait) || wait < 0) {
    const transportCode = budgetError?.details?.match(/\b(?:ENOTFOUND|EAI_AGAIN|EPERM|EACCES|ECONNREFUSED|ETIMEDOUT|UND_ERR_CONNECT_TIMEOUT)\b/)?.[0];
    const code = budgetError ? budgetError.code || transportCode || 'REQUEST_FAILED' : 'INVALID_RESPONSE';
    console.error(`Admin OTP rate limiter unavailable: HTTP ${status}, ${code}`);
    return NextResponse.json({ error: status === 402 ? 'Supabase has paused this database (HTTP 402). Check the project’s plan, or which project this admin uses.' : 'Please try again shortly.' }, { status: 503 });
  }
  if (wait > 0) {
    return NextResponse.json({ error: `Too many codes requested. Wait ${wait}s.` }, { status: 429, headers: { 'Retry-After': String(wait) } });
  }

  try {
    await issueOtp(userId, recipient, lane);
  } catch (err) {
    if (err instanceof OtpLockedError) {
      console.error('Admin sign-in locked: too many wrong codes in the last hour');
      const minutes = Math.ceil(err.retryAfterSeconds / 60);
      return NextResponse.json(
        { error: `Too many wrong codes. Sign-in is locked for ${minutes} more minute${minutes === 1 ? '' : 's'}.` },
        { status: 429, headers: { 'Retry-After': String(err.retryAfterSeconds) } },
      );
    }
    // Log the real SMTP failure so it's visible in the server terminal:
    // nodemailer sets .code (EAUTH = bad user/app-password, ETIMEDOUT/ESOCKET
    // = network/port 465 blocked) and .response (Gmail's reply). The client
    // message stays generic on purpose.
    const e = err as { message?: string; code?: string; responseCode?: number; response?: string };
    console.error('Admin OTP send failed', { message: e.message, code: e.code, responseCode: e.responseCode, response: e.response });
    return NextResponse.json({ error: 'Could not send the code. Check the Gmail SMTP settings.' }, { status: 502 });
  }
  return NextResponse.json({ sentTo: maskEmail(recipient), expiresInMinutes: OTP_TTL_MINUTES });
}
