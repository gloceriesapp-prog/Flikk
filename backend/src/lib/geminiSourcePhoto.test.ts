import { expect, it } from 'vitest';
import { safeProductPhotoUrl } from '../../../apps/admin/src/features/image-processing/gemini/sourcePhoto';
it('accepts only public product photos on the configured origin', () => {
  expect(safeProductPhotoUrl('https://images.gloceries.com/products/a/test.webp')).toBe('https://images.gloceries.com/products/a/test.webp');
  expect(safeProductPhotoUrl('https://cdn.example.com/products/a.webp', 'https://cdn.example.com')).toBeTruthy();
  for (const url of ['http://images.gloceries.com/products/a.webp', 'https://evil.test/products/a.webp', 'https://images.gloceries.com@evil.test/products/a.webp', 'https://images.gloceries.com/banners/a.webp', 'https://images.gloceries.com/products/../a.webp', 'https://images.gloceries.com/products/a.webp?secret=x', 'https://images.gloceries.com/products/a.webp#x', 'file:///products/a.webp', 'bad']) expect(safeProductPhotoUrl(url)).toBeNull();
});
