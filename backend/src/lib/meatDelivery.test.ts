import { describe, expect, it } from 'vitest';
import { isMeatProduct, withMeatDeliveryWindow } from '../../../packages/product-options/meatDelivery.cjs';
import { deliveryWindowFor, productDeliveryCategories } from '../../../apps/customer/src/utils/deliveryWindow';
import { validateDeliveryWindows } from '../../../apps/admin/src/lib/deliveryWindows';
import MEAT_CASES from './__fixtures__/meatCases.json' with { type: 'json' };

describe('meat-only delivery estimate', () => {
  it.each(['Broiler Skinless Chicken', 'Mutton Curry Cut', 'Goat Meat', 'Lamb', 'Beef', 'Pork'])('gives raw Non Veg %s at least 45 minutes', name => {
    const product = { name, category: 'Non Veg' };
    expect(isMeatProduct(product)).toBe(true);
    expect(deliveryWindowFor(productDeliveryCategories(product), 12)).toMatchObject({ min: 45, max: 45, category: 'Meat' });
  });
  it.each(MEAT_CASES.filter(c => c.meat))('counts $name in $category as cut to order', ({ name, category }) => {
    expect(isMeatProduct({ name, category })).toBe(true);
  });
  it.each(MEAT_CASES.filter(c => !c.meat))('keeps $name in $category on the normal time', ({ name, category }) => {
    expect(isMeatProduct({ name, category })).toBe(false);
    expect(deliveryWindowFor(productDeliveryCategories({ name, category }), 12)).toMatchObject({ min: 12, max: 12 });
  });
  it('takes the slowest applicable window in mixed carts and preserves configured longer estimates', () => {
    const windows = [{ category: 'Meat', minMinutes: 50, maxMinutes: 60, note: 'Prepared fresh' }];
    expect(deliveryWindowFor(['Dairy', 'Meat'], 12, windows)).toMatchObject({ min: 50, max: 60 });
    expect(deliveryWindowFor(['Dairy', 'Meat'], 80, windows)).toMatchObject({ min: 80, max: 80 });
    expect(deliveryWindowFor(['Meat', 'Bakery'], 12, [...windows, { category: 'Bakery', minMinutes: 55, maxMinutes: 55, note: null }])).toMatchObject({ min: 55, max: 60 });
  });
  it('provides the shared fallback for older delivery-settings responses', () => {
    expect(withMeatDeliveryWindow([])).toEqual([{ category: 'Meat', minMinutes: 45, maxMinutes: 45, note: null }]);
    expect(withMeatDeliveryWindow([{ category: 'meat', minMinutes: 12, maxMinutes: 20, note: null }])[0]).toMatchObject({ minMinutes: 45, maxMinutes: 45 });
  });
  it('keeps Meat editable in Admin, rejects estimates below 45 and preserves other categories', () => {
    expect(validateDeliveryWindows({ windows: [{ category: 'Meat', minMinutes: 50, maxMinutes: 60 }] })).toEqual([{ category: 'Meat', minMinutes: 50, maxMinutes: 60, note: null }]);
    expect(() => validateDeliveryWindows({ windows: [{ category: 'Meat', minMinutes: 30, maxMinutes: 45 }] })).toThrow('at least 45');
    expect(validateDeliveryWindows({ windows: [{ category: 'Bakery', minMinutes: 20, maxMinutes: 25 }] })).toEqual([
      { category: 'Bakery', minMinutes: 20, maxMinutes: 25, note: null }, { category: 'Meat', minMinutes: 45, maxMinutes: 45, note: null }]);
  });
});
