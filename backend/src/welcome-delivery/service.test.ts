import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../db/supabase.js', () => ({ supabase: { rpc: mocks.rpc } }));
import { customerWelcomeOffer, markWelcomeCompletionSeen, readPublicWelcomeOffer, readWelcomeStatus, welcomeDeviceKey } from './service.js';

const install = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const gift = { step: 1, type: 'gift', amount: 12, giftItem: 'Cloth bag', minCart: 299, validDays: 14, state: 'current', unlockedAt: null, expiresAt: null, reserved: false };
const active = { status: 'active', version: 2, steps: [gift], current: gift, ladderExpiresAt: null, showCompletion: false, budgetLeft: 400 };
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('WELCOME_DELIVERY_ENABLED', 'true'); });
afterEach(() => vi.unstubAllEnvs());

it('touches no offer tables before rollout', async () => {
  vi.stubEnv('WELCOME_DELIVERY_ENABLED', 'false');
  expect(await readWelcomeStatus('customer')).toMatchObject({ status: 'inactive', steps: [], current: null });
  expect(await readPublicWelcomeOffer()).toMatchObject({ active: false, steps: [] });
  await markWelcomeCompletionSeen('customer');
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it('shows no offer, and never breaks checkout, when the database is missing or older', async () => {
  for (const answer of [{ error: { code: 'PGRST202' } }, { data: null, error: null }, { data: { status: 'eligible', remaining: 3 }, error: null }]) {
    mocks.rpc.mockResolvedValue(answer);
    expect((await readWelcomeStatus('customer')).status).toBe('inactive');
  }
  mocks.rpc.mockRejectedValue(new Error('offline'));
  expect((await readWelcomeStatus('customer')).status).toBe('inactive');
  expect((await readPublicWelcomeOffer()).active).toBe(false);
});
it('passes a well-formed device key only, and treats anything else as missing', async () => {
  mocks.rpc.mockResolvedValue({ data: active, error: null });
  expect(welcomeDeviceKey(`${install.toUpperCase()}.DD96DEC43FB81C97`)).toBe(`${install}.dd96dec43fb81c97`);
  for (const bad of [undefined, '', 'device', `${install}.xyz`, `${install}.${'a'.repeat(17)}`, `${install} `, [install]]) expect(welcomeDeviceKey(bad)).toBeUndefined();
  await readWelcomeStatus('customer', install);
  expect(mocks.rpc).toHaveBeenLastCalledWith('welcome_ladder_status', { p_customer: 'customer', p_device: install });
  await readWelcomeStatus('customer', 'forged');
  expect(mocks.rpc).toHaveBeenLastCalledWith('welcome_ladder_status', { p_customer: 'customer', p_device: null });
});
it('hides the budget and the cost of gifts from customers', () => {
  const shown = customerWelcomeOffer(active as Parameters<typeof customerWelcomeOffer>[0]);
  expect(shown).not.toHaveProperty('budgetLeft');
  expect(shown.current?.amount).toBeNull();
  expect(shown.steps[0]?.amount).toBeNull();
});
