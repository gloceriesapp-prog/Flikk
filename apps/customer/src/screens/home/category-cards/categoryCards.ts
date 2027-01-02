import {
  readSpotlightCards,
  type SpotlightImageFit,
  type SpotlightTargetType,
  type SpotlightTextTheme,
} from '../../../../../../packages/home-content/spotlightCards.js';
import type { RemoteCategorySection } from '../../../components/CategorySections/useCategorySections';
import { CATEGORY_CARD_TINTS, MAX_CATEGORY_CARDS } from './categoryCardLayout';

export interface CategoryCardItem {
  id: string;
  name: string;
  /** Admin's own colour for the name; the tab's ink when absent. */
  titleColor?: string;
  imageUrl: string;
  logoUrl?: string;
  bgFrom: string;
  bgTo: string;
  textTheme: SpotlightTextTheme;
  imageFit: SpotlightImageFit;
  showOverlay: boolean;
  targetType: SpotlightTargetType;
  targetId: string;
  targetParentId?: string;
  targetLabel: string;
}

// Fallback categories shown on Home that have a photo, in admin order, once
// per name (some catalogues repeat a name across sections), capped for one row.
export function categoryCardItems(sections: RemoteCategorySection[] | undefined): CategoryCardItem[] {
  const seen = new Set<string>();
  const items: CategoryCardItem[] = [];
  for (const category of (sections ?? []).filter((section) => section.showOnHome !== false).flatMap((section) => section.categories)) {
    const key = category.name.trim().toLowerCase();
    if (!category.imageUrl || category.showOnHome === false || seen.has(key)) continue;
    seen.add(key);
    const tint = CATEGORY_CARD_TINTS[items.length % CATEGORY_CARD_TINTS.length]!;
    items.push({
      id: category.id,
      name: category.name,
      imageUrl: category.imageUrl,
      bgFrom: tint.colors[0],
      bgTo: tint.colors[1],
      textTheme: tint.textTheme,
      imageFit: 'contain',
      showOverlay: true,
      targetType: 'category',
      targetId: category.id,
      targetLabel: category.name,
    });
    if (items.length >= MAX_CATEGORY_CARDS) break;
  }
  return items;
}

/**
 * Prefers admin-curated Spotlight Cards (saved in `app_content.copy` via
 * Admin -> Spotlight cards). If explicitly disabled, returns []. If not yet
 * configured, falls back seamlessly to live Home categories.
 */
export function resolveSpotlightCardItems(
  copy: Record<string, string> | undefined,
  sections: RemoteCategorySection[] | undefined,
): CategoryCardItem[] {
  const state = readSpotlightCards(copy);
  if (state.configured) {
    if (!state.enabled) return [];
    const active = state.cards.filter((card) => card.enabled);
    if (active.length > 0) {
      return active.map((card) => ({
        id: card.id,
        name: card.title,
        imageUrl: card.imageUrl,
    logoUrl: card.logoUrl,
        bgFrom: card.bgFrom,
        bgTo: card.bgTo,
        textTheme: card.textTheme,
        imageFit: card.imageFit,
        showOverlay: card.showOverlay,
        targetType: card.targetType,
        targetId: card.targetId,
        targetParentId: card.targetParentId,
        targetLabel: card.targetLabel || card.title,
      }));
    }
  }
  return categoryCardItems(sections);
}
