// Emailed 6-digit sign-in code. Only an HMAC of the code is stored
// (catalogue_otp_challenges, migration 20261221100000); attempts are spent
// atomically before comparing, codes are single use and expire.
import 'server-only';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { db } from './supabase';
import { sessionSecret } from './session';

export const OTP_TTL_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;

const hashCode = (email: string, code: string) => createHmac('sha256', sessionSecret()).update(`catalogue-otp:${email}:${code}`).digest('hex');

export async function sendOtp(email: string): Promise<void> {
  const user = process.env.GMAIL_SMTP_USER;
  const pass = process.env.GMAIL_SMTP_APP_PASSWORD?.replace(/\s+/g, '');
  if (!user || !pass) throw new Error('Gmail SMTP is not configured.');
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const { error } = await db.from('catalogue_otp_challenges').upsert({
    email, code_hash: hashCode(email, code), attempts: 0,
    expires_at: new Date(Date.now() + OTP_TTL_MINUTES * 60_000).toISOString(), created_at: new Date().toISOString(),
  });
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
