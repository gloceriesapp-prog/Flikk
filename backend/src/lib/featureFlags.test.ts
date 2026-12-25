import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ row: {} as Record<string, unknown> | null, error: null as unknown, tables: [] as string[], rpc: vi.fn() }));
vi.mock('../config/env.js', () => ({ env: { codDisabled: false, onlinePaymentsDisabled: false }, paymentsConfigured: true }));
vi.mock('./logger.js', () => ({ logger: { warn: vi.fn() } }));
vi.mock('../db/supabase.js', () => ({
  supabase: {
    rpc: mocks.rpc,
    from: (table: string) => {
      mocks.tables.push(table);
      const query = { select: () => query, limit: () => query, eq: () => query, maybeSingle: async () => ({ data: table === 'platform_settings' ? mocks.row : { id: 'a', status: 'active' }, error: mocks.error }) };
      return query;
    },
  },
}));
import { assertNewOrderAllowed, getEffectiveFlags } from '../payments/availability.js';
import { readWelcomeStatus } from '../welcome-delivery/service.js';
import { toFestivalGreeting } from '../routes/homeFestivalGreeting.js';
import { attributeAffiliateSignup, findActiveAffiliate } from './affiliates.js';
import { getFeatureFlags } from './platformSettings.js';

const ALL_ON = { checkout: true, welcomeOffer: true, affiliates: true, festival: true, cod: true, onlinePayments: true };
beforeEach(() => { mocks.row = {}; mocks.error = null; mocks.tables = []; vi.clearAllMocks(); vi.stubEnv('WELCOME_DELIVERY_ENABLED', 'true'); });

describe('feature flags', () => {
  it('are on when unreadable, missing or from an older database', async () => {
    expect(await getFeatureFlags()).toEqual(ALL_ON);
    mocks.row = null;
    expect(await getFeatureFlags()).toEqual(ALL_ON);
    mocks.error = { code: '57014' };
    mocks.row = { checkout_enabled: false };
    expect(await getFeatureFlags()).toEqual(ALL_ON);
  });
  it('keep a payment switch from before the new columns existed', async () => {
    mocks.row = { cod_enabled: false, online_payments_enabled: true };
    expect(await getEffectiveFlags()).toEqual({ ...ALL_ON, cod: false });
  });
  it('checkout off refuses every new order, whatever the method', async () => {
    mocks.row = { checkout_enabled: false };
    await expect(assertNewOrderAllowed('cod')).rejects.toMatchObject({ status: 409, code: 'CHECKOUT_PAUSED' });
    await expect(assertNewOrderAllowed('online')).rejects.toMatchObject({ code: 'CHECKOUT_PAUSED' });
  });
  it('one payment method off refuses only that method', async () => {
    mocks.row = { online_payments_enabled: false };
    await expect(assertNewOrderAllowed('online')).rejects.toMatchObject({ code: 'ONLINE_PAYMENT_UNAVAILABLE' });
    await expect(assertNewOrderAllowed('cod')).resolves.toBeUndefined();
  });
  it('welcome offer off gives nobody the offer, without asking the database', async () => {
    mocks.row = { welcome_offer_enabled: false };
    expect(await readWelcomeStatus('customer')).toMatchObject({ status: 'inactive' });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('affiliates off finds no code and credits no sign-up', async () => {
    expect(await findActiveAffiliate('GKU234')).toMatchObject({ id: 'a' });
    mocks.row = { affiliates_enabled: false };
    expect(await findActiveAffiliate('GKU234')).toBeNull();
    mocks.tables = [];
    await attributeAffiliateSignup('user', '+910000000000', { code: 'GKU234', source: 'invite_code' });
    expect(mocks.tables).toEqual(['platform_settings']);
  });
  it('festival off hides the panel and the tab even when both are set up', () => {
    const row = { is_active: true, tab_enabled: true };
    expect(toFestivalGreeting(row)).toMatchObject({ isActive: true, tab: { enabled: true } });
    expect(toFestivalGreeting(row, false)).toMatchObject({ isActive: false, tab: { enabled: false } });
  });
});
