import type { WelcomeOfferConfig, WelcomeStepConfig } from '../../../../../packages/welcome-delivery/config.cjs';

// While typing, a number box may be empty; validateWelcomeOffer rejects that on save.
export type DraftStep = Omit<WelcomeStepConfig, 'minCart' | 'validDays'> & { minCart: number | null; validDays: number | null };
export type Draft = Omit<WelcomeOfferConfig, 'slots' | 'ladderValidDays'> & { slots: DraftStep[]; ladderValidDays: number | null };

export interface Report {
  steps: { step: number; unlocked: number; used: number; expired: number; reserved: number }[];
  spent: number;
  budget: number | null;
  newCustomers: number;
  costPerNewCustomer: number | null;
  deviceBlocked: number;
  unverifiedOrders: number;
  sharedDevices: { device: string; kind: string; phones: number; rewards: number; lastSeenAt: string }[];
}
export interface OfferData {
  config: WelcomeOfferConfig;
  report: Report;
  audit: { id: number; actor: string; action: string; reason: string; created_at: string }[];
  activationReady: boolean;
  // Orders from this amount already get free delivery; null when that is off.
  freeDeliveryFrom: number | null;
}

export const field = 'w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-ink';
export const rupees = (value: number | null | undefined) => `₹${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const when = (value: string | null | undefined) => (value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '–');

export async function send<T>(method: 'GET' | 'PATCH' | 'POST', body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/welcome-delivery', { method, cache: 'no-store', signal,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  const answer = await response.json();
  if (!response.ok) throw new Error(answer.error);
  return answer;
}
