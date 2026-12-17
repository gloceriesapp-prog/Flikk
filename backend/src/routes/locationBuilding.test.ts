import { expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';

const house = [[74.75, 13.22], [74.7501, 13.22], [74.7501, 13.2201], [74.75, 13.2201], [74.75, 13.22]];
const result = vi.hoisted(() => ({ value: { data: [] as { ring: unknown }[], error: null as unknown } }));
vi.mock('../db/supabase.js', () => {
  const chain: Record<string, unknown> = {};
  for (const name of ['select', 'lte', 'gte']) chain[name] = () => chain;
  chain.limit = () => Promise.resolve(result.value);
  return { supabase: { from: () => chain } };
});
vi.mock('../lib/reverseGeocode.js', () => ({ reverseGeocode: vi.fn() }));
import { locationRouter } from './location.js';

const handle = locationRouter.stack.find(layer => layer.route?.path === '/building')!.route!.stack[0]!.handle;
async function lookup(lat: string, lng: string) {
  const json = vi.fn(); const set = vi.fn(); const next = vi.fn();
  await handle({ query: { lat, lng } } as unknown as Request, { json, set } as unknown as Response, next);
  return { json, set, next };
}

it('returns the outline of the building under the pin, cacheable for a day', async () => {
  result.value = { data: [{ ring: house }], error: null };
  const { json, set } = await lookup('13.22005', '74.75005');
  expect(json).toHaveBeenCalledWith({ ring: house });
  expect(set).toHaveBeenCalledWith('Cache-Control', 'public, max-age=86400');
});

it('returns no outline on open land and a retryable error when the lookup fails', async () => {
  result.value = { data: [{ ring: house }], error: null };
  expect((await lookup('13.2210', '74.7510')).json).toHaveBeenCalledWith({ ring: null });
  result.value = { data: [], error: new Error('down') };
  expect((await lookup('13.22005', '74.75005')).next).toHaveBeenCalledWith(expect.objectContaining({ status: 503 }));
});
