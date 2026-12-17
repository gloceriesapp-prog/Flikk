import type { ApiProduct } from '../../../../api/products';
import type { FreshProduceMode } from '../freshProduceSections';

export type FreshPromoCard =
  | { kind: 'poster'; key: string; imageUrl: string }
  | { kind: 'group'; key: string; mode: FreshProduceMode; title: string; background: string; imageUrls: string[] };

// Our own palette per Fresh group: deep enough for white text and the white
// Order now button.
const GROUP_CARDS: { mode: FreshProduceMode; title: string; background: string }[] = [
  { mode: 'everyday', title: 'Fresh vegetables, every day', background: '#1F6B35' },
  { mode: 'fruits', title: 'Fruits, picked ripe', background: '#B4461B' },
  { mode: 'village', title: 'Straight from village farms', background: '#6B4F2A' },
];
const IMAGES_PER_CARD = 3;

// Admin posters (Home Categories → Fresh → Ads & posters) come first. Each
// Fresh group gets a card built from its own nearby products; a group with
// no product photo is skipped, never padded with sample images.
export function buildFreshPromoCards(posters: { id: string; imageUrl: string }[], groups: Partial<Record<FreshProduceMode, ApiProduct[]>>): FreshPromoCard[] {
  const cards: FreshPromoCard[] = posters.filter(poster => poster.imageUrl).map(poster => ({ kind: 'poster', key: `poster-${poster.id}`, imageUrl: poster.imageUrl }));
  for (const group of GROUP_CARDS) {
    const products = groups[group.mode] ?? [];
    // Cut-out photos first: they sit on the card colour without a white box.
    const withPhoto = products.filter(product => product.image_url);
    const imageUrls = [...withPhoto.filter(product => product.image_has_alpha), ...withPhoto.filter(product => !product.image_has_alpha)]
      .map(product => product.image_url!).filter((url, index, all) => all.indexOf(url) === index).slice(0, IMAGES_PER_CARD);
    if (imageUrls.length) cards.push({ kind: 'group', key: `group-${group.mode}`, mode: group.mode, title: group.title, background: group.background, imageUrls });
  }
  return cards;
}
