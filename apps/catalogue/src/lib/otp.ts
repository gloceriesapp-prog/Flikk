// Emailed 6-digit sign-in code. Only an HMAC of the code is stored
// (catalogue_otp_challenges, migration 20261221100000); attempts are spent
// atomically before comparing, codes are single use and expire.
import 'server-only';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { db } from './supabase';
import { sessionSecret } from './session';
import { nextChallenge, OTP_MAX_ATTEMPTS } from '../../../../packages/otp-window/otpWindow.js';

export const OTP_TTL_MINUTES = 10;

export class OtpLockedError extends Error {
  constructor(public retryAfterSeconds: number) { super('Too many wrong codes.'); }
}

const hashCode = (email: string, code: string) => createHmac('sha256', sessionSecret()).update(`catalogue-otp:${email}:${code}`).digest('hex');

export async function sendOtp(email: string): Promise<void> {
  const user = process.env.GMAIL_SMTP_USER;
  const pass = process.env.GMAIL_SMTP_APP_PASSWORD?.replace(/\s+/g, '');
  if (!user || !pass) throw new Error('Gmail SMTP is not configured.');
  // Wrong guesses carry over from the earlier code: created_at holds the start
  // of the guess window and `attempts` the wrong guesses in it.
  const { data: prior, error: readError } = await db.from('catalogue_otp_challenges').select('attempts, created_at').eq('email', email).maybeSingle();
  if (readError) throw new Error('Could not create a sign-in code.');
  const next = nextChallenge(prior as { attempts: number; created_at: string } | null);
  if (next.locked) throw new OtpLockedError(next.retryAfterSeconds);
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const challenge = { code_hash: hashCode(email, code), expires_at: new Date(Date.now() + OTP_TTL_MINUTES * 60_000).toISOString() };
  // Inside a window the guess count is left alone: writing back the number read
  // above would erase guesses made in the meantime.
  const { error } = prior && next.windowStart === prior.created_at
    ? await db.from('catalogue_otp_challenges').update(challenge).eq('email', email)
    : await db.from('catalogue_otp_challenges').upsert({ email, ...challenge, attempts: next.attempts, created_at: next.windowStart });
  if (error) throw new Error('Could not create a sign-in code.');
  await nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } }).sendMail({
    from: `Gloceries Catalogue <${user}>`,
    to: email,
    subject: `${code} is your Gloceries Catalogue sign-in code`,
    text: `Your Gloceries Catalogue sign-in code is ${code}.\n\nIt expires in ${OTP_TTL_MINUTES} minutes. If you didn't try to sign in, ignore this email.`,
  });
}

export type OtpResult = 'ok' | 'invalid' | 'expired' | 'locked' | 'missing';

export async function checkOtp(email: string, code: string): Promise<OtpResult> {
  if (!/^\d{6}$/.test(code)) return 'invalid';
  const { data, error } = await db.rpc('claim_catalogue_otp_attempt', { p_email: email, p_max: OTP_MAX_ATTEMPTS });
  if (error) throw new Error('Could not check the code.');
  const challenge = (data as { code_hash: string; expires_at: string }[] | null)?.[0];
  if (!challenge) {
    const { data: row } = await db.from('catalogue_otp_challenges').select('email').eq('email', email).maybeSingle();
    return row ? 'locked' : 'missing';
  }
  if (new Date(challenge.expires_at).getTime() <= Date.now()) return 'expired';
  const expected = Buffer.from(challenge.code_hash, 'hex');
  const given = Buffer.from(hashCode(email, code), 'hex');
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return 'invalid';
  await db.from('catalogue_otp_challenges').delete().eq('email', email);
  return 'ok';
}
