// Emailed 6-digit code — the SOLE admin sign-in factor (no Google/password
// step). Server-only (route handlers under app/api/auth/otp). Storage:
// admin_otp_challenges (backend/migrations/20261010110000_admin_otp_challenges.sql),
// service role only, holding just an HMAC of the code. Delivery: Gmail SMTP
// with an App Password (GMAIL_SMTP_USER / GMAIL_SMTP_APP_PASSWORD).
// Recipient: ADMIN_OTP_EMAIL. The challenge is keyed by the one admin user
// id (lib/adminIdentity.ts), passed in as `userId` below.

import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { adminEmail } from '@/lib/adminIdentity';
export { maskEmail } from './emailMask';

import { nextChallenge, OTP_LOCKOUT_MINUTES, OTP_MAX_ATTEMPTS } from './otpWindow';
export { OTP_LOCKOUT_MINUTES, OTP_MAX_ATTEMPTS };

export const OTP_TTL_MINUTES = 10;

// Thrown instead of sending a code while the wrong-guess budget is spent.
export class OtpLockedError extends Error {
  constructor(readonly retryAfterSeconds: number) { super('Admin sign-in is locked after too many wrong codes.'); }
}

function hashCode(userId: string, code: string): string {
  const secret = process.env.ADMIN_2FA_SECRET;
  if (!secret || secret.length < 32) throw new Error('ADMIN_2FA_SECRET must be set (32+ characters).');
  return createHmac('sha256', secret).update(`admin-otp:${userId}:${code}`).digest('hex');
}

function mailer() {
  const user = process.env.GMAIL_SMTP_USER;
  // Gmail shows App Passwords grouped as "abcd efgh ijkl mnop" — people paste
  // them with the spaces, but SMTP auth needs the raw 16 chars. Strip any
  // whitespace so a copy-pasted-with-spaces password still authenticates.
  const pass = process.env.GMAIL_SMTP_APP_PASSWORD?.replace(/\s+/g, '');
  if (!user || !pass) throw new Error('Gmail SMTP is not configured.');
  return {
    from: user,
    transport: nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } }),
  };
}

// Always ADMIN_OTP_EMAIL — the one inbox the sign-in code goes to.
export function otpRecipient(): string {
  return adminEmail();
}

// Replaces any earlier open code for this user, then emails the new one.
// Wrong guesses carry over from the earlier code (otpWindow.ts): created_at
// holds the start of the guess window and `attempts` the wrong guesses in it.
export async function issueOtp(userId: string, recipient: string): Promise<void> {
  const { data: prior, error: readError } = await supabaseAdmin
    .from('admin_otp_challenges').select('attempts, created_at').eq('user_id', userId).maybeSingle();
  if (readError) throw new Error('Could not create a sign-in code.');
  const next = nextChallenge(prior as { attempts: number; created_at: string } | null);
  if (next.locked) throw new OtpLockedError(next.retryAfterSeconds);

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60_000);
  const { error } = await supabaseAdmin.from('admin_otp_challenges').upsert({
    user_id: userId, code_hash: hashCode(userId, code), expires_at: expiresAt.toISOString(), attempts: next.attempts, created_at: next.windowStart,
  });
  if (error) throw new Error('Could not create a sign-in code.');

  const { from, transport } = mailer();
  await transport.sendMail({
    from: `Gloceries Admin <${from}>`,
    to: recipient,
    subject: `${code} is your Gloceries Admin sign-in code`,
    text: `Your Gloceries Admin sign-in code is ${code}.\n\nIt expires in ${OTP_TTL_MINUTES} minutes. If you didn't just try to sign in, someone is trying to reach the admin dashboard: rotate the admin credentials now.`,
  });
}

export type OtpResult = 'ok' | 'invalid' | 'expired' | 'locked' | 'missing';

export async function checkOtp(userId: string, code: string): Promise<OtpResult> {
  if (!/^\d{6}$/.test(code)) return 'invalid';
  const { data, error } = await supabaseAdmin.rpc('claim_admin_otp_attempt', { p_user: userId, p_max: OTP_MAX_ATTEMPTS });
  if (error) throw new Error('Could not check the code.');
  const challenge = (data as { code_hash: string; expires_at: string }[] | null)?.[0];
  if (!challenge) {
    // No attempt left to spend: either no code was sent, or it's used up.
    const { data: row } = await supabaseAdmin.from('admin_otp_challenges').select('user_id').eq('user_id', userId).maybeSingle();
    return row ? 'locked' : 'missing';
  }
  if (new Date(challenge.expires_at).getTime() <= Date.now()) return 'expired';

  const expected = Buffer.from(challenge.code_hash, 'hex');
  const given = Buffer.from(hashCode(userId, code), 'hex');
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return 'invalid';
  // Single use: a correct code can never be replayed.
  await supabaseAdmin.from('admin_otp_challenges').delete().eq('user_id', userId);
  return 'ok';
}
