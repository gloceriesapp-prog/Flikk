import {
  readSpotlightCards,
  type SpotlightImageFit,
  type SpotlightTargetType,
  type SpotlightTextTheme,
} from '../../../../../../packages/home-content/spotlightCards.js';

export interface CategoryCardItem {
  id: string;
  name: string;
  imageUrl: string;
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

/**
 * Only the cards admin saved in Admin -> Spotlight cards. Nothing saved, or the
 * row switched off, means no row: Home never makes up cards of its own.
 */
export function resolveSpotlightCardItems(copy: Record<string, string> | undefined): CategoryCardItem[] {
  const state = readSpotlightCards(copy);
  if (!state.configured || !state.enabled) return [];
  return state.cards.filter((card) => card.enabled).map((card) => ({
    id: card.id,
    name: card.title,
    imageUrl: card.imageUrl,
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
