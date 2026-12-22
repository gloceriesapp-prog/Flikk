import { describe, expect, it } from 'vitest';
import { areaShelfPayload } from './productBrowse.js';

const tab = (id: string, pins: [string, number][]) => ({ id, name: id, image_url: null, area_shelf_products: pins.map(([product_id, sort_order]) => ({ product_id, sort_order })) });
describe('area bestsellers payload', () => {
  it('keeps admin order, only deliverable products, at most 7, and drops empty tabs', () => {
    const products = new Map<string, unknown>(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(id => [id, { id }]));
    const payload = areaShelfPayload('Bestsellers', [
      tab('top', [['c', 2], ['a', 1], ['x', 3]]),
      tab('many', [['a', 1], ['b', 2], ['c', 3], ['d', 4], ['e', 5], ['f', 6], ['g', 7], ['h', 8]]),
      tab('empty', [['x', 1]]),
    ], products);
    expect(payload.tabs.map(t => t.id)).toEqual(['top', 'many']);
    expect(payload.tabs[0]!.products).toEqual([{ id: 'a' }, { id: 'c' }]);
    expect(payload.tabs[1]!.products).toHaveLength(7);
  });
});
