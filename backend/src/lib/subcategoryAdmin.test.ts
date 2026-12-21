import { expect, it } from 'vitest';
import { toSubCategoryPatch, toSubCategoryRow, validateSubCategoryInput } from '../../../apps/admin/src/lib/subcategoryValidation';

it('renames without clearing the existing sidebar image', () => {
  expect(toSubCategoryPatch({ name: '  Leafy Greens  ' })).toEqual({ name: 'Leafy Greens' });
});
it('allows image-only updates and explicit image removal', () => {
  expect(toSubCategoryPatch({ imageUrl: 'https://cdn.example.com/greens.webp' })).toEqual({ image_url: 'https://cdn.example.com/greens.webp' });
  expect(toSubCategoryPatch({ imageUrl: null })).toEqual({ image_url: null });
  expect(toSubCategoryPatch({ imageUrl: '' })).toEqual({ image_url: null });
});
it('creates a subcategory with its parent, name and image in one write', () => {
  const input = { categoryId: 'vegetables', name: '  Leafy Greens ', imageUrl: 'https://cdn.example.com/greens.webp', sortOrder: 7 };
  validateSubCategoryInput(input);
  expect(toSubCategoryRow(input)).toEqual({ category_id: 'vegetables', name: 'Leafy Greens', image_url: input.imageUrl, sort_order: 7 });
});
it.each([null, [], {}, { name: ' ' }, { name: 12 }, { imageUrl: 12 }, { imageUrl: 'javascript:alert(1)' }])('rejects malformed changes: %j', (input) => {
  expect(() => toSubCategoryPatch(input)).toThrow();
});
it('rejects malformed creation fields before writing', () => {
  expect(() => validateSubCategoryInput({ categoryId: 'c', name: 'n', sortOrder: -1 })).toThrow(/Sort order/);
  expect(() => validateSubCategoryInput({ categoryId: 'c', name: 'n', imageUrl: 'file:///tmp/photo' })).toThrow(/HTTP/);
});
