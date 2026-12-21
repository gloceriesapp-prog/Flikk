import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('../db/supabase.js', () => ({ supabase: { from: mocks.from } }));

import { hydrateBrowse, hydrateBrowseInChunks } from './browse.js';
import { applyCustomerPrices } from '../lib/customerPrice.js';
import { invalidateInventoryCache, onInventoryCacheInvalidate } from '../middleware/shortCache.js';

function mockProductsQuery(rowsByChunk: Record<string, unknown>[][]) {
  let call = 0;
  mocks.from.mockImplementation(() => {
    const chunkRows = rowsByChunk[call++] ?? [];
    const q = {
      select: () => q,
      in: () => q,
      eq: () => q,
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: chunkRows, error: null }).then(resolve),
    };
    return q;
  });
}

describe('Wave 2 backend optimizations', () => {
  beforeEach(() => mocks.from.mockReset());

  it('hydrateBrowse preserves input ordering and duplicates via O(N) Map lookup', async () => {
    mockProductsQuery([[{ id: 'c', name: 'C' }, { id: 'a', name: 'A' }, { id: 'b', name: 'B' }]]);
    const rows = await hydrateBrowse([{ id: 'b' }, { id: 'missing' }, { id: 'a' }, { id: 'b' }], ['s1'], '*');
    expect(rows.map((r) => r.id)).toEqual(['b', 'a', 'b']);
  });

  it('hydrateBrowseInChunks dispatches bounded chunks in parallel and preserves global order', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    mocks.from.mockImplementation(() => {
      let requestedIds: string[] = [];
      const q = {
        select: () => q,
        in: (_col: string, values: string[]) => {
          if (_col === 'id') requestedIds = values;
          return q;
        },
        eq: () => q,
        then: async (resolve: (value: unknown) => unknown) => {
          inFlight++;
          maxInFlight = Math.max(maxInFlight, inFlight);
          await new Promise((r) => setTimeout(r, 15));
          inFlight--;
          return resolve({ data: requestedIds.map((id) => ({ id })), error: null });
        },
      };
      return q;
    });
    const ids = [{ id: 'p-1' }, { id: 'p-2' }, { id: 'p-3' }];
    const rows = await hydrateBrowseInChunks(ids, ['s1'], '*', false, 2);
    expect(maxInFlight).toBeGreaterThanOrEqual(2);
    expect(rows.map((r) => r.id)).toEqual(['p-1', 'p-2', 'p-3']);
  });

  it('applyCustomerPrices strips internal admin/review fields while preserving store details', () => {
    const output = applyCustomerPrices({
      id: 'p1',
      name: 'Milk',
      price: 50,
      original_price: 60,
      waive_commission: true,
      pending_changes: { price: 99 },
      pending_changes_at: '2026-12-20T00:00:00Z',
      rejection_reason: 'bad photo',
      submitted_by: 'user-1',
      stores: { name: 'Shop', fssai_number: '12345678901234', address_line: 'Main Rd', city: 'Kaup' },
      product_variants: [{ id: 'v1', price: 50, platform_markup: 5, original_price: 60, is_default: true }],
    }) as Record<string, unknown>;

    expect(output.waive_commission).toBeUndefined();
    expect(output.pending_changes).toBeUndefined();
    expect(output.pending_changes_at).toBeUndefined();
    expect(output.rejection_reason).toBeUndefined();
    expect(output.submitted_by).toBeUndefined();
    expect(output.price).toBe(55);
    expect((output.stores as Record<string, unknown>).fssai_number).toBe('12345678901234');
  });

  it('invalidateInventoryCache triggers registered cache invalidators cleanly', () => {
    const spy = vi.fn();
    const unsubscribe = onInventoryCacheInvalidate(spy);
    invalidateInventoryCache('store-1', false);
    expect(spy).toHaveBeenCalledTimes(1);
    unsubscribe();
    invalidateInventoryCache('store-1', false);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
