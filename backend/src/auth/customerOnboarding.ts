import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';

export interface CustomerOnboardingState {
  required: boolean;
  step: 'name' | 'age' | 'complete';
  name: string | null;
  age: number | null;
}
interface RecordRow {
  age: number | null;
  completed_at: string | null;
  user: { name: string | null; account_type: string | null };
}
const unavailable = () => new AppError(503, 'ONBOARDING_UNAVAILABLE', 'Could not load your profile setup. Please try again.');

async function record(userId: string): Promise<RecordRow | null> {
  const { data, error } = await supabase.from('customer_onboarding')
    .select('age, completed_at, user:users!inner(name, account_type)').eq('user_id', userId).maybeSingle();
  if (error) throw unavailable();
  const row = data as unknown as RecordRow | null;
  if (row?.user.account_type && row.user.account_type !== 'customer') {
    throw new AppError(403, 'CUSTOMER_ONLY', 'This profile setup is for customer accounts.');
  }
  return row;
}
function state(row: RecordRow | null): CustomerOnboardingState {
  if (!row) return { required: false, step: 'complete', name: null, age: null };
  const name = row.user.name?.trim() || null;
  const required = !row.completed_at;
  return { required, step: required ? name ? 'age' : 'name' : 'complete', name, age: row.age };
}
export async function customerOnboarding(userId: string) {
  return state(await record(userId));
}

export async function updateCustomerOnboarding(userId: string, body: unknown): Promise<CustomerOnboardingState> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'INVALID_ONBOARDING_FIELDS', 'Send your name or age.');
  }
  const patch = body as Record<string, unknown>;
  const keys = Object.keys(patch);
  if (keys.length !== 1 || !['name', 'age'].includes(keys[0]!)) {
    throw new AppError(400, 'INVALID_ONBOARDING_FIELDS', 'Update your name and age one step at a time.');
  }
  let name: string | undefined;
  if ('name' in patch) {
    if (typeof patch.name !== 'string' || !patch.name.trim() || patch.name.trim().length > 100
      || Array.from(patch.name).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) {
      throw new AppError(400, 'INVALID_NAME', 'Enter a name of 1–100 characters.');
    }
    name = patch.name.trim();
  } else if (typeof patch.age !== 'number' || !Number.isInteger(patch.age) || patch.age < 1 || patch.age > 120) {
    throw new AppError(400, 'INVALID_AGE', 'Enter your age in years, between 1 and 120.');
  }
  const row = await record(userId);
  // Completed and pre-existing accounts never restart this onboarding flow.
  // Repeated completion requests are safe after a lost network response.
  if (!row || row.completed_at) return state(row);
  if (name !== undefined) {
    const { error } = await supabase.from('users').update({ name }).eq('id', userId);
    if (error) throw unavailable();
    return state({ ...row, user: { ...row.user, name } });
  }
  if (!row.user.name?.trim()) throw new AppError(409, 'NAME_REQUIRED', 'Add your name before continuing.');
  const { error } = await supabase.from('customer_onboarding')
    .update({ age: patch.age, completed_at: new Date().toISOString() })
    .eq('user_id', userId).is('completed_at', null);
  if (error) throw unavailable();
  return customerOnboarding(userId);
}
