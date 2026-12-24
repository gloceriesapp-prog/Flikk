import { supabase } from '../db/supabase.js';
import type { WelcomeRewardType, WelcomeStepConfig } from '../../../packages/welcome-delivery/config.cjs';
import { getFeatureFlags } from '../lib/platformSettings.js';

export interface WelcomeStep extends WelcomeStepConfig {
  state: 'done' | 'current' | 'locked' | 'expired';
  unlockedAt: string | null;
  expiresAt: string | null;
  // An order that is still on its way is using this step.
  reserved: boolean;
}
const STATUSES = ['active', 'completed', 'expired', 'inactive', 'not_eligible', 'device_used'] as const;
export interface WelcomeStatus {
  status: (typeof STATUSES)[number];
  version: number;
  steps: WelcomeStep[];
  current: WelcomeStep | null;
  ladderExpiresAt: string | null;
  showCompletion: boolean;
  // null = no campaign budget set. Never sent to customers.
  budgetLeft: number | null;
}
export interface PublicWelcomeOffer {
  active: boolean;
  steps: { step: number; type: WelcomeRewardType; amount?: number | null; giftItem: string | null; minCart: number; validDays: number }[];
  ladderValidDays: number | null;
}
const NO_OFFER: WelcomeStatus = { status: 'inactive', version: 0, steps: [], current: null, ladderExpiresAt: null, showCompletion: false, budgetLeft: null };

export function welcomeRolloutEnabled() { return process.env.WELCOME_DELIVERY_ENABLED === 'true'; }

// X-Welcome-Device: "<install uuid>[.<android id>]". A fraud signal only: the
// database stores HMACs of it and never treats it as identity. Rooted devices
// can forge it; the campaign budget is the backstop. Extension point: verify a
// Play Integrity / App Attest token here before trusting the key further.
const DEVICE_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[0-9a-f]{8,16})?$/i;
export function welcomeDeviceKey(value: unknown): string | undefined {
  return typeof value === 'string' && DEVICE_KEY.test(value) ? value.toLowerCase() : undefined;
}

// A missing migration or database error must never stop normal shopping: the
// customer simply sees no offer.
export async function readWelcomeStatus(customerId: string, device?: string): Promise<WelcomeStatus> {
  if (!welcomeRolloutEnabled()) return NO_OFFER;
  try {
    // Admin's Feature flags switch.
    if (!(await getFeatureFlags()).welcomeOffer) return NO_OFFER;
    const { data, error } = await supabase.rpc('welcome_ladder_status', { p_customer: customerId, p_device: welcomeDeviceKey(device) ?? null });
    return !error && STATUSES.includes(data?.status) && Array.isArray(data.steps) ? data as WelcomeStatus : NO_OFFER;
  } catch { return NO_OFFER; }
}

// What a gift costs Gloceries and how much budget is left are not for customers.
const forCustomer = (step: WelcomeStep): WelcomeStep => (step.type === 'gift' ? { ...step, amount: null } : step);
export function customerWelcomeOffer({ budgetLeft: _budgetLeft, ...offer }: WelcomeStatus) {
  return { ...offer, steps: offer.steps.map(forCustomer), current: offer.current && forCustomer(offer.current) };
}

export async function markWelcomeCompletionSeen(customerId: string): Promise<void> {
  if (!welcomeRolloutEnabled()) return;
  const { error } = await supabase.rpc('mark_welcome_completion_seen', { p_customer: customerId });
  if (error) throw error;
}

export async function readPublicWelcomeOffer(): Promise<PublicWelcomeOffer> {
  const none: PublicWelcomeOffer = { active: false, steps: [], ladderValidDays: null };
  if (!welcomeRolloutEnabled()) return none;
  try {
    if (!(await getFeatureFlags()).welcomeOffer) return none;
    const { data, error } = await supabase.rpc('welcome_ladder_public');
    return !error && data?.active === true && Array.isArray(data.steps) ? data as PublicWelcomeOffer : none;
  } catch { return none; }
}
