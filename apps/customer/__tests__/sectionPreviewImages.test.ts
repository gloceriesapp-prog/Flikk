import type { ApiProduct } from '../src/api/products';
import { createItem, createSection } from '../src/screens/home/content/contracts';
import { sectionPreviewImages } from '../src/screens/home/content/sectionPreviewImages';

const products = Array.from({ length: 12 }, (_, i) => ({
  id: String(i), name: `Product ${i}`, category: 'Grocery', store_id: 'store',
  price: 10, image_url: `https://images.example/${i}.webp`,
})) as ApiProduct[];

it('warms only selected products, in their configured order and bounded to eight covers', () => {
  const section = createSection('products', 'shelf');
  section.imageUrl = 'https://images.example/banner.webp';
  section.selection.mode = 'manual';
  section.selection.productIds = ['3', '1'];
  expect(sectionPreviewImages(section, products).filter(Boolean)).toEqual([
    section.imageUrl, products[3].image_url, products[1].image_url,
  ]);
  section.selection.productIds = products.map(product => product.id);
  section.limit = 12;
  expect(sectionPreviewImages(section, products).filter(Boolean)).toHaveLength(9);
  section.showProductImages = false;
  expect(sectionPreviewImages(section, products).filter(Boolean)).toEqual([section.imageUrl]);
});

it('matches category artwork or its selected product fallback without using unrelated stock', () => {
  const section = createSection('categories', 'categories');
  const own = createItem('own');
  own.imageUrl = 'https://images.example/category.webp';
  const fallback = createItem('fallback');
  fallback.selection.mode = 'manual';
  fallback.selection.productIds = ['4'];
  const hidden = { ...own, id: 'hidden', enabled: false, imageUrl: 'https://images.example/hidden.webp' };
  section.items = [own, fallback, hidden, createItem('empty')];
  expect(sectionPreviewImages(section, products).filter(Boolean)).toEqual([own.imageUrl, products[4].image_url]);
});
