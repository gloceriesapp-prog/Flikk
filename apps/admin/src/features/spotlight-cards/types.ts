import type { SpotlightCard } from '../../../../../packages/home-content/spotlightCards.js';

export interface SpotlightCategoryOption {
  id: string;
  name: string;
  imageUrl: string | null;
}

export interface SpotlightCardsAdminResponse {
  configured: boolean;
  enabled: boolean;
  heading: string;
  cards: SpotlightCard[];
  updatedAt: string | null;
  categories: SpotlightCategoryOption[];
  subcategories: { id: string; categoryId: string; label: string }[];
  tabs: { id: string; name: string }[];
  sections: { key: string; title: string; products: number }[];
}
