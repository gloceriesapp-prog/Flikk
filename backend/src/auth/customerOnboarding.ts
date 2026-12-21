import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';

export interface CustomerOnboardingState {
  required: boolean;
  step: 'name' | 'age' | 'complete';
  name: string | null;
  age: number | null;
  email: string | null;
}
interface RecordRow {
  age: number | null;
  completed_at: string | null;
  user: { name: string | null; email: string | null; account_type: string | null };
}
const unavailable = () => new AppError(503, 'ONBOARDING_UNAVAILABLE', 'Could not load your profile setup. Please try again.');

async function record(userId: string): Promise<RecordRow | null> {
  const { data, error } = await supabase.from('customer_onboarding')
    .select('age, completed_at, user:users!inner(name, email, account_type)').eq('user_id', userId).maybeSingle();
  if (error) throw unavailable();
  const row = data as unknown as RecordRow | null;
  if (row?.user.account_type && row.user.account_type !== 'customer') {
    throw new AppError(403, 'CUSTOMER_ONLY', 'This profile setup is for customer accounts.');
  }
  return row;
}
function state(row: RecordRow | null): CustomerOnboardingState {
  if (!row) return { required: false, step: 'complete', name: null, age: null, email: null };
  const name = row.user.name?.trim() || null;
  const required = !row.completed_at;
  return { required, step: required ? 'name' : 'complete', name, age: row.age, email: row.user.email ?? null };
}
export async function customerOnboarding(userId: string) {
  return state(await record(userId));
}

export async function updateCustomerOnboarding(userId: string, body: unknown): Promise<CustomerOnboardingState> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'INVALID_ONBOARDING_FIELDS', 'Send your name and optional email.');
  }
  const patch = body as Record<string, unknown>;
  const keys = Object.keys(patch);
  const legacyAge = keys.length === 1 && keys[0] === 'age';
  if (!legacyAge && (!keys.includes('name') || keys.some(key => !['name', 'email'].includes(key)))) {
    throw new AppError(400, 'INVALID_ONBOARDING_FIELDS', 'Send your name and optional email.');
  }
  if (legacyAge && (typeof patch.age !== 'number' || !Number.isInteger(patch.age) || patch.age < 1 || patch.age > 120)) {
    throw new AppError(400, 'INVALID_AGE', 'Enter a valid age.');
  }
  if (!legacyAge && (typeof patch.name !== 'string' || !patch.name.trim() || patch.name.trim().length > 100
    || Array.from(patch.name).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127))) {
    throw new AppError(400, 'INVALID_NAME', 'Enter a name of 1–100 characters.');
  }
  if (patch.email !== undefined && patch.email !== null && (typeof patch.email !== 'string'
    || patch.email.trim().length > 254 || (patch.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(patch.email.trim())))) {
    throw new AppError(400, 'INVALID_EMAIL', 'Enter a valid email address, or leave it blank.');
  }
  const row = await record(userId);
  // Completed and pre-existing accounts never restart this onboarding flow.
  // Repeated completion requests are safe after a lost network response.
  if (!row || row.completed_at) return state(row);
  // Older installed clients may already be on the retired age page. Allow
  // their completion request without collecting or storing an age.
  const name = legacyAge ? row.user.name?.trim() : (patch.name as string).trim();
  if (!name) throw new AppError(409, 'NAME_REQUIRED', 'Add your name before continuing.');
  const { error } = await supabase.rpc('complete_customer_profile_onboarding', {
    p_customer: userId, p_name: name,
    p_email: typeof patch.email === 'string' ? patch.email.trim() || null : null,
    p_set_email: 'email' in patch,
  });
  if (error) throw unavailable();
  return customerOnboarding(userId);
}
