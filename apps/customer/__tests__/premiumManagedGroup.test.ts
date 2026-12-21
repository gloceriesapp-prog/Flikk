import { resolveManagedGroup } from '../src/screens/home/content/resolveManagedGroup';
import { createSection } from '../src/screens/home/content/contracts';
import type { ApiProduct } from '../src/api/products';
const product = (id: string, stock_status = 'in_stock') => ({ id, name: id, category: 'Vegetables', store_id: 'store', price: 10, original_price: null, stock_status } as ApiProduct);
const shelf = (id: string, ids: string[]) => ({ ...createSection('products', id, id), style: 'band' as const, bandTheme: 'leafy' as const, buttonEnabled: true, selection: { ...createSection('products', id).selection, mode: 'manual' as const, productIds: ids } });
it('merges a small choice into one deduplicated two-column grid without mutating saved selections', () => {
  const sections = [shelf('first', ['a', 'b']), shelf('second', ['b', 'c'])];
  const result = resolveManagedGroup(sections, ['a','b','c'].map(id => product(id)), true);
  expect(result).toHaveLength(1); expect(result[0].section.columns).toBe(2); expect(result[0].section.title).toBe('first');
  expect(result[0].section.selection.productIds).toEqual(['a','b','c']); expect(sections[0].style).toBe('band');
});
it('does not turn loading inventory into an empty or thin group', () => {
  const result = resolveManagedGroup([shelf('first', [])], [], false);
  expect(result[0].style).toBe('band'); expect(result[0].gridGroup).toBeUndefined();
});
it('excludes sold-out products before deciding whether a section is visible', () => {
  expect(resolveManagedGroup([{...shelf('first',['a']),hideWhenEmpty:true}], [product('a','out_of_stock')], true)).toEqual([]);
});
