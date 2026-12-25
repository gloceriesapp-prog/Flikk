import { welcomeBillHint } from '../src/features/welcome-offer/messages';

const step = { step: 1, type: 'flat_off' as const, amount: 50, giftItem: null, minCart: 199, reserved: false };
const offer = { status: 'active', current: step } as never;
const base = { welcome: undefined, offer, subtotal: 250, signedIn: true, needsAddress: true };
const quoted = (applied: 'welcome' | 'promo' | null, shortfall = 0) => ({ status: 'active', current: step, applied, saving: 0, shortfall }) as never;

describe('welcome offer line in the bill', () => {
  it('says what is missing before the server can apply it', () => {
    expect(welcomeBillHint(base)?.note).toContain('address');
    expect(welcomeBillHint({ ...base, signedIn: false })?.note).toContain('Sign in');
    expect(welcomeBillHint({ ...base, subtotal: 100 })?.note).toContain('99');
    expect(welcomeBillHint({ ...base, welcome: quoted(null, 40) })?.note).toContain('40');
    expect(welcomeBillHint({ ...base, welcome: quoted('promo') })?.note).toContain('coupon');
  });
  it('stays out of the way once applied, reserved or over', () => {
    expect(welcomeBillHint({ ...base, welcome: quoted('welcome') })).toBeNull();
    expect(welcomeBillHint({ ...base, offer: { status: 'active', current: { ...step, reserved: true } } as never })).toBeNull();
    expect(welcomeBillHint({ ...base, offer: { status: 'completed', current: null } as never })).toBeNull();
    expect(welcomeBillHint({ ...base, needsAddress: false })).toBeNull();
  });
});
