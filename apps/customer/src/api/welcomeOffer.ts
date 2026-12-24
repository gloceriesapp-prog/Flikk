import { apiRequest } from './client';

export interface WelcomeStep {
  step: number;
  type: 'flat_off' | 'free_delivery' | 'gift';
  amount: number | null;
  giftItem: string | null;
  minCart: number;
  state: 'done' | 'current' | 'locked' | 'expired';
  expiresAt: string | null;
  // An order on its way is using this step.
  reserved: boolean;
}
export interface WelcomeOffer {
  status: 'active' | 'completed' | 'expired' | 'inactive' | 'not_eligible' | 'device_used';
  steps: WelcomeStep[];
  current: WelcomeStep | null;
  // True once, right after the last step is delivered.
  showCompletion: boolean;
}
type PublicStep = Pick<WelcomeStep, 'step' | 'type' | 'giftItem' | 'minCart'> & { amount?: number | null };

export function fetchWelcomeOffer(): Promise<WelcomeOffer> {
  return apiRequest('/checkout/welcome-offer');
}
export function markWelcomeCompletionSeen(): Promise<unknown> {
  return apiRequest('/checkout/welcome-offer/seen-completion', { method: 'POST' });
}
// Signed out: the public step list, first step open.
export async function fetchGuestWelcomeOffer(): Promise<WelcomeOffer> {
  const offer = await apiRequest<{ active: boolean; steps: PublicStep[] }>('/public/welcome-offer', { auth: false });
  const steps = offer.steps.map((step, index): WelcomeStep => ({ ...step, amount: step.amount ?? null,
    state: index === 0 ? 'current' : 'locked', expiresAt: null, reserved: false }));
  return { status: offer.active ? 'active' : 'inactive', steps, current: steps[0] ?? null, showCompletion: false };
}
