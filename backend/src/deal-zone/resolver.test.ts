import { describe, expect, it } from 'vitest';
import {
  buildDealZonePayload,
  defaultDealZoneConfig,
  discountPercent,
  resolveSectionItems,
  type DealProductMeta,
} from './resolver.js';

const PRODUCTS: DealProductMeta[] = [
  { id: 'p-1', price: 49, original_price: 99, available_quantity: 5, is_available: true },
  { id: 'p-2', price: 89, original_price: 120, available_quantity: 3, is_available: true },
  { id: 'p-3', price: 180, original_price: 300, available_quantity: 4, is_available: true },
  { id: 'p-4', price: 250, original_price: 250, available_quantity: 4, is_available: true },
  { id: 'p-out', price: 39, original_price: 99, available_quantity: 0, is_available: true },
];

const BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));

describe('deal-zone resolver', () => {
  it('computes discount percent safely', () => {
    expect(discountPercent(PRODUCTS[0])).toBe(51);
    expect(discountPercent(PRODUCTS[3])).toBe(0);
    expect(discountPercent({ id: 'bad', price: 50, original_price: null })).toBe(0);
  });

  it('orders manual pins first, skips out-of-stock, and fills with max_price rule', () => {
    const items = resolveSectionItems(
      {
        id: 'sec-1',
        slug: 'under-99',
        title: 'Under ₹99 deals',
        subtitle: null,
        kind: 'rail',
        ruleType: 'max_price',
        ruleValue: 99,
        highlightPrice: false,
        badgeLabel: null,
        enabled: true,
        sortIndex: 0,
        startsAt: null,
        endsAt: null,
        productIds: [],
      },
      [
        { productId: 'p-out', sortIndex: 0, priceHighlight: true, promoTag: 'Sold out' },
        { productId: 'p-2', sortIndex: 1, priceHighlight: true, promoTag: 'Featured' },
      ],
      BY_ID,
      PRODUCTS,
    );

    expect(items.map((item) => item.product.id)).toEqual(['p-2', 'p-1']);
    expect(items[0].priceHighlight).toBe(true);
    expect(items[0].promoTag).toBe('Featured');
  });

  it('hides scheduled sections outside their window and separates rails from grid tabs', () => {
    const { sections, coins } = defaultDealZoneConfig();
    const now = Date.parse('2026-12-22T12:00:00Z');
    const customSections = [
      ...sections,
      {
        id: 'future',
        slug: 'future',
        title: 'Future Flash',
        subtitle: null,
        kind: 'rail' as const,
        ruleType: 'manual' as const,
        ruleValue: null,
        highlightPrice: true,
        badgeLabel: null,
        enabled: true,
        sortIndex: 99,
        startsAt: '2026-12-23T00:00:00Z',
        endsAt: null,
        productIds: [],
      },
    ];

    const payload = buildDealZonePayload({
      sections: customSections,
      pinsBySection: new Map(),
      coins,
      allProductsById: BY_ID,
      dealPool: PRODUCTS,
      now,
    });

    expect(payload.rails.some((r) => r.slug === 'future')).toBe(false);
    expect(payload.rails.map((r) => r.slug)).toEqual(['under-99', 'pantry-staples', 'this-hours-picks']);
    expect(payload.gridTabs.map((t) => t.slug)).toEqual(['for-you', 'combo-deals', 'exclusive']);
    expect(payload.coins).toHaveLength(4);
  });
});
