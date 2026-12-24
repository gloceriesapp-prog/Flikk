import type { SpotlightCard } from '../../../../../packages/home-content/spotlightCards.js';

export interface SpotlightCategoryOption {
  id: string;
  name: string;
  imageUrl: string | null;
}

export interface SpotlightCardsAdminResponse {
  configured: boolean;
  enabled: boolean;
  cards: SpotlightCard[];
  updatedAt: string | null;
  categories: SpotlightCategoryOption[];
}
