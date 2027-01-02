import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, RequestHandler, Response } from 'express';
import { AppError } from '../lib/errors.js';

const m = vi.hoisted(() => ({ row: null as Record<string, unknown> | null,
  error: null as { code: string } | null, denied: false, rpc: vi.fn(), access: vi.fn() }));
vi.mock('../stores/access.js', () => ({ requireStoreAccess: (id: string) => {
  m.access(id);
  if (m.denied) throw new AppError(403, 'STORE_ACCESS_DENIED', 'No store access.');
  return { storeId: 'owned-store', role: 'owner' };
} }));
vi.mock('../db/supabase.js', () => ({ supabase: { rpc: (name: string, args: Record<string, unknown>) => {
  m.rpc(name, args);
  return Promise.resolve({ data: m.row ? [m.row] : [], error: m.error });
} } }));
import { partnerRouter } from './partner.js';

async function request(query: Record<string, unknown> = {}) {
  const layer = partnerRouter.stack.find(l => l.route?.path === '/earnings/summary');
  const handler = layer!.route!.stack.at(-1)!.handle as RequestHandler;
  const json = vi.fn(); const setHeader = vi.fn(); const next = vi.fn();
  await handler({ user: { id: 'owner-1' }, query } as unknown as Request, { json, setHeader } as unknown as Response, next);
  return { data: json.mock.calls[0]?.[0], error: next.mock.calls[0]?.[0], setHeader };
}

beforeEach(() => {
  m.rpc.mockClear(); m.access.mockClear(); m.error = null; m.denied = false;
  m.row = { balance_paise: '575', sales_paise: '450', paid_paise: '200', order_count: '1',
    period_start: '2026-12-31T18:30:00Z', period_end: '2026-12-31T18:45:00Z' };
});

it.each(['today', 'week', 'month', 'all'])('reads %s only for the authenticated store and does not cache it', async period => {
  const r = await request({ period, storeId: 'another-store' });
  expect(r.error).toBeUndefined();
  expect(m.access).toHaveBeenCalledWith('owner-1');
  expect(m.rpc).toHaveBeenCalledWith('store_money_period_summary', { p_store: 'owned-store', p_period: period });
  expect(r.data).toMatchObject({ period, balancePaise: 575, salesPaise: 450, paidPaise: 200, orderCount: 1 });
  expect(r.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
});
it.each(['', 'year', 'TODAY', ['today', 'all'], { value: 'today' }])('rejects invalid period %j before any store/database read', async period => {
  expect((await request({ period })).error).toMatchObject({ status: 400, code: 'INVALID_EARNINGS_PERIOD' });
  expect(m.access).not.toHaveBeenCalled(); expect(m.rpc).not.toHaveBeenCalled();
});
it('keeps the existing no-period response contract', async () => {
  m.row = { earned_paise: 1000, pending_paise: 575, payable_paise: 0, paid_paise: 425, balance_paise: 575 };
  const r = await request();
  expect(m.rpc).toHaveBeenCalledWith('store_money_summary', { p_store: 'owned-store' });
  expect(r.data).toMatchObject({ earnedPaise: 1000, balancePaise: 575, paidPaise: 425 });
  expect(r.data).not.toHaveProperty('period');
});
it('refuses a store access denial before reading money', async () => {
  m.denied = true;
  expect((await request({ period: 'today' })).error).toMatchObject({ code: 'STORE_ACCESS_DENIED' });
  expect(m.rpc).not.toHaveBeenCalled();
});
it('never turns RPC failure or a missing report into a zero balance', async () => {
  m.error = { code: '08006' };
  expect((await request({ period: 'today' })).error).toBe(m.error);
  m.error = null; m.row = null;
  expect((await request({ period: 'today' })).error).toMatchObject({ code: 'EARNINGS_REPORT_UNAVAILABLE' });
});
it.each(['9007199254740992', '1.25', null, '', NaN])('refuses invalid/unsafe integer paise %j', async invalid => {
  m.row!.balance_paise = invalid;
  expect((await request({ period: 'today' })).error).toMatchObject({ code: 'EARNINGS_REPORT_UNAVAILABLE' });
});
