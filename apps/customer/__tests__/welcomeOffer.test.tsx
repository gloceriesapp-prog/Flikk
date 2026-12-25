import { act, render } from '@testing-library/react-native';
import type { WelcomeOffer, WelcomeStep } from '../src/api/welcomeOffer';
import type { CheckoutQuote } from '../src/api/checkout';
import { WelcomeGiftsSection, ladderProgress } from '../src/screens/home/welcome-gifts/WelcomeGiftsSection';
import { WelcomeOfferNotice } from '../src/screens/cart/components/WelcomeOfferNotice';
import { BillDetailsCard } from '../src/screens/cart/components/BillDetailsCard';
import { cartBarWelcomeMessage, expiryLabel } from '../src/features/welcome-offer/messages';

const NOW = Date.parse('2026-12-23T10:00:00Z');
let mockOffer: WelcomeOffer | undefined;
const mockSeen = jest.fn(() => Promise.resolve());
let mockFocused = true;
jest.mock('../src/features/welcome-offer/useWelcomeOffer', () => ({ useWelcomeOffer: () => ({ data: mockOffer, dataUpdatedAt: 1798020000000 }) }));
jest.mock('../src/screens/home/header-theme/useHeaderPanelColour', () => ({ useHeaderPanelColour: () => '#288237' }));
jest.mock('../src/api/welcomeOffer', () => ({ markWelcomeCompletionSeen: () => mockSeen() }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
let mockCopy: Record<string, string> = {};
jest.mock('../src/api/appConfig', () => ({ ...jest.requireActual('../src/api/appConfig'), useAppConfig: () => ({ copy: mockCopy }) }));

const step = (n: number, state: WelcomeStep['state'], rest: Partial<WelcomeStep> = {}): WelcomeStep =>
  ({ step: n, type: 'flat_off', amount: 40 + n, giftItem: null, minCart: 100 + n, state, expiresAt: null, reserved: false, ...rest });
const offer = (rest: Partial<WelcomeOffer> = {}): WelcomeOffer => {
  const steps = [step(1, 'done'), step(2, 'current', { expiresAt: '2026-12-28T09:00:00Z' }), step(3, 'locked', { type: 'free_delivery', amount: null }), step(4, 'locked', { type: 'gift', amount: null, giftItem: 'Cloth bag' })];
  return { status: 'active', steps, current: steps[1]!, showCompletion: false, ...rest };
};
beforeEach(() => { mockOffer = offer(); mockFocused = true; mockCopy = {}; mockSeen.mockClear(); });

describe('Home card', () => {
  it('uses the headline typed in admin, with the gift count filled in', async () => {
    mockCopy = { 'home.welcomeGifts.headline.highlight': '{total} SURPRISES' };
    const view = await render(<WelcomeGiftsSection />);
    expect(view.getByText(/4 SURPRISES/)).toBeTruthy();
  });
  it('draws every step from the server: used, open and locked', async () => {
    const view = await render(<WelcomeGiftsSection />);
    expect(view.getByText('4 GIFTS')).toBeTruthy();
    expect(view.getByTestId('welcome-step-1-done').props.accessibilityLabel).toBe('Step 1. ₹41 off. Used');
    expect(view.getByTestId('welcome-step-2-current').props.accessibilityLabel).toMatch(/^Step 2\. ₹42 off\. Min ₹102\. Expires in \d+ days$/);
    expect(view.getByTestId('welcome-step-3-locked').props.accessibilityLabel).toBe('Step 3. Surprise gift. Unlocks after step 2');
    // Locked rewards are a surprise, for screen readers too.
    expect(view.getByTestId('welcome-step-4-locked').props.accessibilityLabel).not.toContain('Cloth bag');
    expect(view.queryByText(/Expires in/)).toBeNull();
  });
  it('shows an expired step and one already on an order', async () => {
    mockOffer = offer({ steps: [step(1, 'expired'), step(2, 'current', { reserved: true })] });
    const view = await render(<WelcomeGiftsSection />);
    expect(view.getByTestId('welcome-step-1-expired').props.accessibilityLabel).toContain('Expired');
    expect(view.getByTestId('welcome-step-2-current').props.accessibilityLabel).toContain('On your current order');
  });
  it.each(['completed', 'expired', 'inactive', 'not_eligible', 'device_used'] as const)('is hidden when the server says %s', async status => {
    mockOffer = offer({ status });
    const view = await render(<WelcomeGiftsSection />);
    expect(view.queryByTestId('welcome-gifts')).toBeNull();
    expect(view.queryByTestId('welcome-offer-complete')).toBeNull();
    expect(mockSeen).not.toHaveBeenCalled();
  });
  it('is hidden until the server has answered', async () => {
    mockOffer = undefined;
    expect((await render(<WelcomeGiftsSection />)).toJSON()).toBeNull();
  });
  it('thanks the customer once, only while Home is on screen', async () => {
    mockFocused = false;
    mockOffer = offer({ status: 'completed', showCompletion: true, steps: [1, 2, 3, 4].map(n => step(n, 'done')) });
    const view = await render(<WelcomeGiftsSection />);
    expect(mockSeen).not.toHaveBeenCalled();
    mockFocused = true;
    await act(async () => { await view.rerender(<WelcomeGiftsSection />); });
    expect(view.getByText('All 4 gifts used. Thank you!')).toBeTruthy();
    expect(mockSeen).toHaveBeenCalledTimes(1);
  });
  it('fills the progress line up to the open step', () => {
    expect(ladderProgress([step(1, 'current'), step(2, 'locked')])).toBe(0);
    expect(ladderProgress(offer().steps)).toBeCloseTo(1 / 3);
    expect(ladderProgress([step(1, 'done'), step(2, 'expired')])).toBe(1);
  });
});

describe('cart', () => {
  type Welcome = NonNullable<CheckoutQuote['welcome']>;
  const welcome = (rest: Partial<Welcome> = {}): Welcome => ({ status: 'active', current: step(1, 'current'), applied: null, saving: 0, shortfall: 0, ...rest });
  it.each<[string, Welcome | undefined, string | undefined, string | null]>([
    ['below the minimum', welcome({ shortfall: 45.5 }), undefined, 'Add ₹45.50 more to unlock your welcome offer'],
    ['applied', welcome({ applied: 'welcome', saving: 41 }), undefined, 'Welcome offer applied: ₹41 off'],
    ['applied instead of a coupon', welcome({ applied: 'welcome', saving: 41 }), 'SAVE10', 'It saves more than SAVE10, so we used this instead.'],
    ['a better coupon', welcome({ applied: 'promo' }), 'SAVE90', 'Your coupon saves more, so we used it.'],
    ['a used device', welcome({ status: 'device_used', current: null }), undefined, 'A welcome offer was already used on this device.'],
    ['step already on an order', welcome({ current: step(1, 'current', { reserved: true }) }), undefined, null],
    ['finished', welcome({ status: 'completed', current: null }), undefined, null],
    ['an older server', undefined, undefined, null],
  ])('says the right thing: %s', async (_name, value, coupon, text) => {
    const view = await render(<WelcomeOfferNotice welcome={value} couponCode={coupon} />);
    if (text) expect(view.getByText(text)).toBeTruthy(); else expect(view.queryByTestId('cart-welcome-offer')).toBeNull();
  });
  const bill = { itemTotal: 300, deliveryFee: 20, baseDeliveryFee: 20, additionalShopFee: 0, handlingFee: 5, discountAmount: 41, tipAmount: 0, total: 284 } as CheckoutQuote['bill'];
  it('names the discount after the offer that was used', async () => {
    const view = await render(<BillDetailsCard itemCount={1} quote={{ bill, welcome: welcome({ applied: 'welcome', saving: 41 }) }} />);
    expect(view.getByText('Welcome offer: ₹41 off')).toBeTruthy();
    expect(view.queryByText('Coupon discount')).toBeNull();
    await view.rerender(<BillDetailsCard itemCount={1} quote={{ bill, welcome: welcome({ applied: 'promo' }) }} />);
    expect(view.getByText('Coupon discount')).toBeTruthy();
  });
  it('lists a gift as a free line', async () => {
    const gift = step(4, 'current', { type: 'gift', amount: null, giftItem: 'cloth bag' });
    const view = await render(<BillDetailsCard itemCount={1} quote={{ bill: { ...bill, discountAmount: 0, total: 325 }, welcome: welcome({ applied: 'welcome', current: gift }) }} />);
    expect(view.getByText('Welcome offer: Free cloth bag')).toBeTruthy();
    expect(view.getByText('FREE')).toBeTruthy();
  });
  it('nudges in the floating bar only for an open step', () => {
    expect(cartBarWelcomeMessage(offer(), 90)).toBe('Add ₹12 more · ₹42 off');
    expect(cartBarWelcomeMessage(offer(), 102)).toBe('Welcome offer: ₹42 off');
    expect(cartBarWelcomeMessage(offer({ status: 'device_used' }), 90)).toBeNull();
    expect(cartBarWelcomeMessage(undefined, 90)).toBeNull();
  });
});

it('counts whole days left', () => {
  const day = 86_400_000;
  expect(expiryLabel(new Date(NOW + 5 * day).toISOString(), NOW)).toBe('Expires in 5 days');
  expect(expiryLabel(new Date(NOW + day + 1).toISOString(), NOW)).toBe('Expires in 2 days');
  expect(expiryLabel(new Date(NOW + day).toISOString(), NOW)).toBe('Expires today');
  expect(expiryLabel(null, NOW)).toBeNull();
});
