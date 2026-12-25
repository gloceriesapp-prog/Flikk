import type { CheckoutQuote } from '../../api/checkout';
import type { WelcomeOffer, WelcomeStep } from '../../api/welcomeOffer';
import { translateUI } from '../language/translate';

type Reward = Pick<WelcomeStep, 'type' | 'amount' | 'giftItem'>;
const rupees = (amount: number) => (Number.isInteger(amount) ? String(amount) : amount.toFixed(2));

export function rewardTitle(step: Reward): string {
  if (step.type === 'flat_off') return translateUI('welcomeOffer.reward.off', { amount: rupees(step.amount ?? 0) }, '₹{amount} off');
  if (step.type === 'free_delivery') return translateUI('welcomeOffer.reward.delivery', undefined, 'Free delivery');
  return translateUI('welcomeOffer.reward.gift', { item: step.giftItem ?? 'gift' }, 'Free {item}');
}

// Whole days left, counted from when the server last answered.
export function expiryLabel(expiresAt: string | null, now: number): string | null {
  const left = expiresAt ? Date.parse(expiresAt) - now : NaN;
  if (!Number.isFinite(left)) return null;
  const days = Math.ceil(left / 86_400_000);
  return days <= 1 ? translateUI('welcomeOffer.expires.today', undefined, 'Expires today')
    : translateUI('welcomeOffer.expires.days', { days }, 'Expires in {days} days');
}

// Floating cart bar nudge. The cart itself uses the server's own quote.
export function cartBarWelcomeMessage(offer: WelcomeOffer | undefined, subtotal: number): string | null {
  const step = offer?.status === 'active' ? offer.current : null;
  if (!step || step.reserved || !Number.isFinite(subtotal)) return null;
  const reward = rewardTitle(step);
  const short = Math.ceil(step.minCart - subtotal);
  return short > 0 ? translateUI('welcomeOffer.bar.addMore', { amount: short, reward }, 'Add ₹{amount} more · {reward}')
    : translateUI('welcomeOffer.bar.unlocked', { reward }, 'Welcome offer: {reward}');
}

// The bill's line for an open step the server has not taken off yet, so the
// offer never silently disappears. It never changes a total: the discount only
// appears once the server's quote applies it.
export function welcomeBillHint({ welcome, offer, subtotal, signedIn, needsAddress }: {
  welcome: CheckoutQuote['welcome']; offer: WelcomeOffer | undefined; subtotal: number; signedIn: boolean; needsAddress: boolean;
}): { reward: string; note: string } | null {
  if (welcome?.applied === 'welcome') return null;
  // The quote knows best; without one (guest, or no address yet) use the offer itself.
  const source = welcome ?? offer;
  const step = source?.status === 'active' ? source.current : null;
  if (!step || step.reserved || !Number.isFinite(subtotal)) return null;
  const reward = rewardTitle(step);
  const short = Math.ceil(welcome ? welcome.shortfall : step.minCart - subtotal);
  if (short > 0) return { reward, note: translateUI('welcomeOffer.bar.addMore', { amount: short, reward }, 'Add ₹{amount} more · {reward}') };
  if (welcome) return welcome.applied === 'promo' ? { reward, note: 'Your coupon saves more. This stays for your next order.' } : null;
  if (!signedIn) return { reward, note: 'Sign in to use it on this order.' };
  return needsAddress ? { reward, note: 'Add a delivery address to apply it.' } : null;
}

export type QuoteWelcome = NonNullable<CheckoutQuote['welcome']>;
export interface CartWelcomeNotice { title: string; detail?: string; tone: 'applied' | 'nudge' | 'info' }
// What the cart says about the welcome offer on this exact bill.
export function cartWelcomeNotice(welcome: CheckoutQuote['welcome'], couponCode?: string): CartWelcomeNotice | null {
  if (!welcome) return null;
  if (welcome.status === 'device_used') return { tone: 'info', title: translateUI('welcomeOffer.cart.deviceUsed', undefined, 'A welcome offer was already used on this device.') };
  const step = welcome.current;
  if (welcome.status !== 'active' || !step) return null;
  if (step.reserved) return null;
  const reward = rewardTitle(step);
  if (welcome.applied === 'welcome') return { tone: 'applied', title: translateUI('welcomeOffer.cart.applied', { reward }, 'Welcome offer applied: {reward}'),
    detail: couponCode ? translateUI('welcomeOffer.cart.beatsCoupon', { code: couponCode }, 'It saves more than {code}, so we used this instead.') : undefined };
  if (welcome.shortfall > 0) return { tone: 'nudge', title: translateUI('welcomeOffer.cart.addMore', { amount: rupees(welcome.shortfall) }, 'Add ₹{amount} more to unlock your welcome offer'), detail: reward };
  if (welcome.applied === 'promo') return { tone: 'info', title: translateUI('welcomeOffer.cart.couponBeats', undefined, 'Your coupon saves more, so we used it.'),
    detail: translateUI('welcomeOffer.cart.kept', { reward }, 'Your welcome offer ({reward}) is still there for your next order.') };
  return null;
}
