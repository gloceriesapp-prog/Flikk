import type { ApiProduct } from '../../../api/products';
import type { FreshProduceMode } from './freshProduceSections';
import { posterCards, promoImageUrls, type PromoCard } from '../promo-carousel/promoCards';

// Our own palette per Fresh group: deep enough for white text and the white
// Order now button. A card's target is its Fresh group.
const GROUP_CARDS: { mode: FreshProduceMode; title: string; background: string }[] = [
  { mode: 'everyday', title: 'Fresh vegetables, every day', background: '#1F6B35' },
  { mode: 'fruits', title: 'Fruits, picked ripe', background: '#B4461B' },
  { mode: 'village', title: 'Straight from village farms', background: '#6B4F2A' },
];

// Admin posters (Home Categories → Fresh → Ads & posters) come first. Each
// Fresh group gets a card built from its own nearby products; a group with
// no product photo is skipped, never padded with sample images.
export function buildFreshPromoCards(posters: { id: string; imageUrl: string }[], groups: Partial<Record<FreshProduceMode, ApiProduct[]>>): PromoCard[] {
  const cards = posterCards(posters);
  for (const group of GROUP_CARDS) {
    const imageUrls = promoImageUrls(groups[group.mode] ?? []);
    if (imageUrls.length) cards.push({ kind: 'group', key: `group-${group.mode}`, target: group.mode, title: group.title, background: group.background, imageUrls });
  }
  return cards;
}
