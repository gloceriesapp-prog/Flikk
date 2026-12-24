// Cards the shared carousel shows. A tab builds its own list (Fresh:
// fresh/freshPromoCards.ts, Meat: meat/meatPromoCards.ts) and decides what
// Order now opens from the card's target.
export type PromoCard =
  | { kind: 'poster'; key: string; imageUrl: string }
  | { kind: 'group'; key: string; target: string; title: string; background: string; imageUrls: string[] };

const IMAGES_PER_CARD = 3;

// Up to three distinct product photos, cut-outs first: they sit on the card
// colour without a white box. Products without a photo are skipped.
export function promoImageUrls(products: { image_url: string | null; image_has_alpha?: boolean }[]) {
  const withPhoto = products.filter(product => product.image_url);
  return [...withPhoto.filter(product => product.image_has_alpha), ...withPhoto.filter(product => !product.image_has_alpha)]
    .map(product => product.image_url!).filter((url, index, all) => all.indexOf(url) === index).slice(0, IMAGES_PER_CARD);
}

export function posterCards(posters: { id: string; imageUrl: string }[]): PromoCard[] {
  return posters.filter(poster => poster.imageUrl).map(poster => ({ kind: 'poster', key: `poster-${poster.id}`, imageUrl: poster.imageUrl }));
}
