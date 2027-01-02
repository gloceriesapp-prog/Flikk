import type { Nutrition } from './nutrition';

// What "Copy from a similar product" brings over. Name, photos, sizes, price and
// stock are never copied.
export interface CopySource {
  id: string;
  name: string;
  storeName: string | null;
  category: string;
  subCategoryId: string | null;
  brandId: string | null;
  nutrition: Nutrition | null;
  ingredients: string | null;
}
