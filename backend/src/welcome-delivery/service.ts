import { supabase } from '../db/supabase.js';
import { DEFAULT_WELCOME_OFFER, validateWelcomeOffer } from '../../../packages/welcome-delivery/config.cjs';
import type { WelcomeStatus } from './policy.js';
export { DEFAULT_WELCOME_OFFER, validateWelcomeOffer };
export function readStoredWelcomeOffer(input: unknown) {
  try { return validateWelcomeOffer(input); } catch { return { ...DEFAULT_WELCOME_OFFER }; }
}
export function welcomeRolloutEnabled() { return process.env.WELCOME_DELIVERY_ENABLED === 'true'; }
export function welcomeSession(value: unknown): string | undefined {
  return typeof value==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : undefined;
}
export async function readWelcomeStatus(customerId: string, session?: string): Promise<WelcomeStatus> {
  if (!welcomeRolloutEnabled()) return { status: 'inactive', remaining: 0 };
  try {
  const { data, error } = await supabase.rpc('welcome_delivery_status', { p_customer: customerId, p_session: welcomeSession(session) ?? null });
  // Missing migrations/provider state must never make normal paid shopping fail.
  if (error || !data || !['inactive','verification_required','eligible','exhausted','expired'].includes(data.status)) return { status: 'unavailable', remaining: 0 };
  if (data.status === 'eligible' && (data.identityMode !== 'phone' || data.feeScope !== 'delivery_only')) return { status: 'unavailable', remaining: 0 };
  return data as WelcomeStatus;
  } catch { return { status: 'unavailable', remaining: 0 }; }
}
