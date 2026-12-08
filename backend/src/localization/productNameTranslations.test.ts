import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  products: [] as { id: string; name: string }[],
  saved: [] as { entity_id: string; source: { name: string }; revision: number }[],
  rpc: vi.fn(),
}));
const claude = vi.hoisted(() => ({ configured: false, translate: vi.fn() }));

vi.mock('../db/supabase.js', () => ({
  supabase: {
    from: (table: string) => {
      const chain = {
        select: () => chain, eq: () => chain, order: () => chain,
        range: (from: number) => Promise.resolve({ data: from ? [] : table === 'products' ? db.products : db.saved, error: null }),
      };
      return chain;
    },
    rpc: db.rpc,
  },
}));
vi.mock('./productNameTranslator.js', () => ({
  translatorConfigured: () => claude.configured,
  translateProductNames: claude.translate,
}));

import { productsNeedingKannada, validKannadaName } from './productNameRules.js';
import { kannadaNamesFor, resetProductNameTranslations, runProductNameTranslations } from './productNameTranslations.js';

beforeEach(() => {
  resetProductNameTranslations();
  db.products = []; db.saved = [];
  db.rpc.mockReset().mockResolvedValue({ data: 1, error: null });
  claude.configured = false;
  claude.translate.mockReset();
});

describe('Kannada product-name rules', () => {
  it('keeps every pack number and needs Kannada script', () => {
    expect(validKannadaName('Nandini Vanilla Ice Cream, 500 ml', 'ನಂದಿನಿ ವೆನಿಲ್ಲಾ ಐಸ್ ಕ್ರೀಮ್, 500 ml')).toBe(true);
    expect(validKannadaName('Nandini Vanilla Ice Cream, 500 ml', 'ನಂದಿನಿ ವೆನಿಲ್ಲಾ ಐಸ್ ಕ್ರೀಮ್, 50 ml')).toBe(false);
    expect(validKannadaName('Nandini Vanilla Ice Cream, 500 ml', 'ನಂದಿನಿ ವೆನಿಲ್ಲಾ ಐಸ್ ಕ್ರೀಮ್')).toBe(false);
    expect(validKannadaName('Maggi 2 x 70 g', 'ಮ್ಯಾಗಿ 2 x 70 g')).toBe(true);
    expect(validKannadaName('Maggi', 'Maggi')).toBe(false);
    expect(validKannadaName('Maggi', ' ಮ್ಯಾಗಿ')).toBe(false);
    expect(validKannadaName('Maggi', 'ಮ್ಯಾಗಿ\nನೂಡಲ್ಸ್')).toBe(false);
    expect(validKannadaName('Maggi', undefined)).toBe(false);
  });

  it('translates missing and renamed products, never a current one', () => {
    const products = [{ id: 'a', name: 'Milk' }, { id: 'b', name: 'Bread' }, { id: 'c', name: 'Eggs 6' }];
    const saved = [{ entityId: 'b', sourceName: 'Bread', revision: 4 }, { entityId: 'c', sourceName: 'Eggs', revision: 2 }];
    expect(productsNeedingKannada(products, saved)).toEqual([
      { id: 'a', name: 'Milk', expectedRevision: 0 },
      { id: 'c', name: 'Eggs 6', expectedRevision: 2 },
    ]);
  });
});

describe('Kannada product-name job', () => {
  it('fills from the drafts dictionary without Claude and publishes', async () => {
    db.products = [{ id: 'p1', name: 'MTR Jeera Powder' }, { id: 'p2', name: 'Brand New Thing' }];
    await runProductNameTranslations();
    expect(claude.translate).not.toHaveBeenCalled();
    expect(db.rpc).toHaveBeenCalledTimes(1);
    expect(db.rpc.mock.calls[0]![1]).toEqual({ p_actor: 'auto-translate', p_records: [{
      entity: 'product', entityId: 'p1', locale: 'kn', source: { name: 'MTR Jeera Powder' }, text: { name: 'MTR ಜೀರಿಗೆ ಪುಡಿ' },
      status: 'published', nativeReviewed: false, expectedRevision: 0,
    }] });
  });

  it('asks Claude for the rest and drops answers that change the size', async () => {
    claude.configured = true;
    claude.translate.mockResolvedValue(new Map([['Brand New Milk 1 L', 'ಬ್ರಾಂಡ್ ನ್ಯೂ ಹಾಲು 1 L'], ['Odd 250 g', 'ಆಡ್ 25 g']]));
    const out = await kannadaNamesFor([
      { id: 'x', name: 'Brand New Milk 1 L', expectedRevision: 0 },
      { id: 'y', name: 'Odd 250 g', expectedRevision: 0 },
    ], claude.translate, 0);
    expect(out).toEqual(new Map([['Brand New Milk 1 L', 'ಬ್ರಾಂಡ್ ನ್ಯೂ ಹಾಲು 1 L']]));
    // The rejected title is not re-sent (and re-billed) on the next run.
    claude.translate.mockClear();
    await kannadaNamesFor([{ id: 'y', name: 'Odd 250 g', expectedRevision: 0 }], claude.translate, 1000);
    expect(claude.translate).not.toHaveBeenCalled();
  });

  it('keeps English when Claude fails, and skips a translation changed meanwhile', async () => {
    claude.configured = true;
    claude.translate.mockRejectedValue(new Error('down'));
    db.products = [{ id: 'p1', name: 'MTR Jeera Powder' }, { id: 'p2', name: 'Brand New Thing' }];
    db.rpc.mockResolvedValue({ data: null, error: { code: 'P0431' } });
    await expect(runProductNameTranslations()).resolves.toEqual({ more: false });
    expect(db.rpc).toHaveBeenCalledTimes(1);
  });

  it('waits between runs', async () => {
    db.products = [{ id: 'p1', name: 'MTR Jeera Powder' }];
    await runProductNameTranslations(() => false, 1_000);
    await runProductNameTranslations(() => false, 2_000);
    expect(db.rpc).toHaveBeenCalledTimes(1);
  });
});
