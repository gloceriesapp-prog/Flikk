// The editor session: a signed, expiring cookie set only after the emailed
// code is verified (lib/otp.ts). proxy.ts and every API route check it.
// Value = `${base64url(email)}.${exp}.${hmac}`, HMAC-SHA256 with
// CATALOGUE_SESSION_SECRET. Web Crypto only: proxy.ts runs this too.
// The signature proves who signed in; lib/auth.ts also checks the email is
// still an active row in catalogue_editors, so deactivating it signs them out.

export const SESSION_COOKIE = 'catalogue_session';
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

const encoder = new TextEncoder();

export function sessionSecret(): string {
  const value = process.env.CATALOGUE_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error('CATALOGUE_SESSION_SECRET must be set (32+ characters).');
  return value;
}

const b64 = (bytes: Uint8Array) => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (value: string) => new TextDecoder().decode(Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

async function sign(payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(sessionSecret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`session:${payload}`))));
}

function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSession(email: string, now = Date.now()): Promise<string> {
  const payload = `${b64(encoder.encode(email.toLowerCase()))}.${Math.floor(now / 1000) + SESSION_TTL_SECONDS}`;
  return `${payload}.${await sign(payload)}`;
}

// The signed-in editor's email, or null.
export async function readSession(value: string | undefined, now = Date.now()): Promise<string | null> {
  const [email64, exp, signature, extra] = value?.split('.') ?? [];
  if (!email64 || !/^\d+$/.test(exp ?? '') || !signature || extra !== undefined) return null;
  if (Number(exp) * 1000 <= now) return null;
  try {
    if (!same(signature, await sign(`${email64}.${exp}`))) return null;
    return unb64(email64);
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: SESSION_TTL_SECONDS,
};
