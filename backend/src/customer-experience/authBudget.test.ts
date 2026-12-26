import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../db/supabase.js', () => ({ supabase: { rpc: (...a: unknown[]) => mocks.rpc(...a) } }));
vi.mock('../lib/logger.js', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { authBudget } from './authBudget.js';
import { AppError } from '../lib/errors.js';

type Action = 'send' | 'verify' | 'refresh';
function run(action: Action, ip: string, phone = '7975247012') {
  const req = { ip, socket: { remoteAddress: ip }, body: { phone } } as never;
  const res = { set: vi.fn() } as never;
  return new Promise<unknown>((resolve) => {
    authBudget(action)(req, res, ((err?: unknown) => resolve(err)) as never);
  });
}

beforeEach(() => vi.clearAllMocks());

it('allows the request when the budget RPC returns 0', async () => {
  mocks.rpc.mockResolvedValue({ data: 0, error: null });
  expect(await run('verify', '1.0.0.1', '9000000001')).toBeUndefined();
});

it('rate-limits with 429 when the RPC returns a positive wait', async () => {
  mocks.rpc.mockResolvedValue({ data: 9, error: null });
  const err = await run('verify', '1.0.0.2', '9000000002');
  expect(err).toBeInstanceOf(AppError);
  expect((err as AppError).status).toBe(429);
});

it('does NOT 503 when the budget RPC errors — degrades to the in-process limiter', async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { message: 'function claim_auth_budget does not exist' } });
  // Fresh IP+phone: first hit must be allowed by the fallback, never a 503.
  expect(await run('verify', '1.0.0.3', '9000000003')).toBeUndefined();
});

it('the fallback still bounds abuse: sustained hits during an RPC outage eventually 429', async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { message: 'down' } });
  let last: unknown;
  for (let i = 0; i < 130; i++) last = await run('verify', '1.0.0.4', '9000000004');
  expect(last).toBeInstanceOf(AppError);
  expect((last as AppError).status).toBe(429);
});

it('send claims per-number minute/hour/day and per-IP minute/day buckets', async () => {
  mocks.rpc.mockResolvedValue({ data: 0, error: null });
  await run('send', '1.0.0.5', '9000000005');
  const buckets = mocks.rpc.mock.calls[0][1].p_buckets as { limit: number; window: string }[];
  expect(buckets.map((b) => `${b.window}:${b.limit}`).sort()).toEqual(['day:10', 'day:200', 'hour:5', 'minute:1', 'minute:30']);
});

it('a day-window denial tells the customer to come back tomorrow', async () => {
  mocks.rpc.mockResolvedValue({ data: 40000, error: null });
  const err = await run('send', '1.0.0.6', '9000000006');
  expect((err as AppError).message).toMatch(/tomorrow/);
});

it('trusts the website-forwarded client IP only with the shared secret', async () => {
  const { clientIp } = await import('./authBudget.js');
  const req = (headers: Record<string, string>) =>
    ({ ip: '10.0.0.1', socket: {}, get: (n: string) => headers[n] }) as never;
  process.env.WEB_CLIENT_IP_SECRET = 's3cret-value';
  expect(clientIp(req({ 'x-gloceries-client-ip': '49.37.1.2', 'x-gloceries-web-key': 's3cret-value' }))).toBe('49.37.1.2');
  expect(clientIp(req({ 'x-gloceries-client-ip': '49.37.1.2', 'x-gloceries-web-key': 'wrong-value!' }))).toBe('10.0.0.1');
  expect(clientIp(req({ 'x-gloceries-client-ip': 'not-an-ip', 'x-gloceries-web-key': 's3cret-value' }))).toBe('10.0.0.1');
  delete process.env.WEB_CLIENT_IP_SECRET;
  expect(clientIp(req({ 'x-gloceries-client-ip': '49.37.1.2', 'x-gloceries-web-key': 's3cret-value' }))).toBe('10.0.0.1');
});

// Five guesses a minute is 7,200 a day. Guessing also needs an hour and a day cap.
it('verify claims per-number minute, hour and day buckets', async () => {
  mocks.rpc.mockResolvedValue({ data: 0, error: null });
  await run('verify', '1.0.0.7', '9000000007');
  const buckets = mocks.rpc.mock.calls[0][1].p_buckets as { limit: number; window: string }[];
  expect(buckets.map((b) => `${b.window}:${b.limit}`).sort()).toEqual(['day:20', 'day:400', 'hour:10', 'minute:120', 'minute:5']);
});

it('a long wait on verify talks about attempts, not about sending codes', async () => {
  mocks.rpc.mockResolvedValue({ data: 40000, error: null });
  expect(((await run('verify', '1.0.0.8', '9000000008')) as AppError).message).toBe('Too many wrong codes for this number. Please try again tomorrow.');
  mocks.rpc.mockResolvedValue({ data: 900, error: null });
  expect(((await run('verify', '1.0.0.9', '9000000009')) as AppError).message).toBe('Too many wrong codes for this number. Please try again later.');
});
