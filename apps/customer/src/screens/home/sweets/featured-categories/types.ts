import type { SweetsCategoryId } from '../sweetsCategories';
export interface FeaturedSweetItem {
  id: string;
  title: string;
  artwork: SweetsCategoryId | 'namkeen';
}
