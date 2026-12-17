import { selectContentProducts, type HomeContentSection } from '../content/contracts';
import { promoImageUrls, type PromoCard } from '../promo-carousel/promoCards';

// Meat's card carousel sits under this section (by title), else after the third.
export const MEAT_CAROUSEL_AFTER = /prawns?\s*(&|and)\s*crabs?/i;
const MAX_CARDS = 6;
// Deep sea, spice and curry tones, cycled; all carry white text.
const BACKGROUNDS = ['#8B2332', '#0E5A7A', '#9A3B12', '#5B3A29', '#1F5E4B', '#6A2C5B'];

// One card per Meat product section that has nearby photos, titled as the
// section. Its target is the section id; Order now opens its full list.
export function buildMeatPromoCards<T extends Parameters<typeof selectContentProducts>[0][number] & { image_url: string | null; image_has_alpha?: boolean }>(
  sections: HomeContentSection[], products: T[]): PromoCard[] {
  const cards: PromoCard[] = [];
  for (const section of sections) {
    if (section.kind !== 'products' || !section.title || cards.length >= MAX_CARDS) continue;
    const imageUrls = promoImageUrls(selectContentProducts(products, section.selection));
    if (imageUrls.length) cards.push({ kind: 'group', key: `section-${section.id}`, target: section.id, title: section.title,
      background: BACKGROUNDS[cards.length % BACKGROUNDS.length], imageUrls });
  }
  return cards;
}

// Index in the Meat rows after which the carousel goes.
export function meatCarouselPosition(titles: (string | undefined)[]) {
  const at = titles.findIndex(title => title && MEAT_CAROUSEL_AFTER.test(title));
  return at >= 0 ? at + 1 : Math.min(3, titles.length);
}
