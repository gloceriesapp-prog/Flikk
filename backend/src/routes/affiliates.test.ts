import { afterEach, expect, it, vi } from 'vitest';

vi.mock('../db/supabase.js', () => ({ supabase: {} }));
import { requireIngestKey } from './affiliates.js';

// The website proves click/lead calls with x-affiliate-key. A production
// API with no secret configured must refuse them, not accept everyone.
function run(header: string | undefined) {
  const next = vi.fn();
  const req = { get: () => header } as never;
  requireIngestKey(req, {} as never, next);
  const err = next.mock.calls[0]?.[0] as { status?: number } | undefined;
  return err?.status ?? 'ok';
}

afterEach(() => vi.unstubAllEnvs());

it('accepts only the matching key when a secret is set', () => {
  vi.stubEnv('AFFILIATE_INGEST_SECRET', 'site-secret-123');
  expect(run('site-secret-123')).toBe('ok');
  expect(run('wrong')).toBe(403);
  expect(run(undefined)).toBe(403);
});

it('fails closed in production without a secret, open on a laptop', () => {
  vi.stubEnv('AFFILIATE_INGEST_SECRET', '');
  vi.stubEnv('NODE_ENV', 'production');
  expect(run(undefined)).toBe(503);
  vi.stubEnv('NODE_ENV', 'development');
  expect(run(undefined)).toBe('ok');
});
