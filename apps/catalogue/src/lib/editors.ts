// Editors live in catalogue_editors (migration 20261221110000). Only active
// rows can get a sign-in code or use a session; the code goes to that email.
import 'server-only';
import { db } from './supabase';

export async function isActiveEditor(email: string): Promise<boolean> {
  const { data, error } = await db.from('catalogue_editors').select('email').eq('email', email).eq('is_active', true).maybeSingle();
  if (error) throw new Error('Could not read the editor list.');
  return !!data;
}

export function normalEmail(value: unknown): string | null {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? email : null;
}

export async function recordLogin(email: string): Promise<void> {
  await db.from('catalogue_editors').update({ last_login_at: new Date().toISOString() }).eq('email', email);
}

export function maskEmail(email: string): string {
  const [name, domain] = email.split('@');
  return `${name.slice(0, 2)}${'•'.repeat(Math.max(1, name.length - 2))}@${domain}`;
}
