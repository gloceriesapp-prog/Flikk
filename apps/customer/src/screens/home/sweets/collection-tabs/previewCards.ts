import { SWEETS_CATEGORIES } from '../sweetsCategories';
import type { FeaturedSweetItem } from '../featured-categories/types';
import type { SweetsCollection } from './data';

// Local design content only. Switching these choices never changes any
// shelf, inventory filter, price or cart outside this block.
const cards = (
  prefix: string,
  names: readonly string[],
  artwork: FeaturedSweetItem['artwork'],
): FeaturedSweetItem[] =>
  names.map((title, index) => ({ id: `${prefix}-${index}`, title, artwork }));
export const COLLECTION_PREVIEW_CARDS: Record<SweetsCollection, readonly FeaturedSweetItem[]> = {
  picks: SWEETS_CATEGORIES.map((item) => ({ id: item.id, title: item.title, artwork: item.id })),
  kaju: cards(
    'kaju',
    ['Kaju Katli', 'Kaju Kesar', 'Kaju Pista Roll', 'Kaju Rose', 'Chocolate Katli', 'Cashew Bites'],
    'kaju',
  ),
  bengali: cards(
    'bengali',
    ['Rasgulla', 'Rasmalai', 'Gulab Jamun', 'Sandesh', 'Cham Cham', 'Mishti Doi'],
    'bengali',
  ),
  namkeen: cards(
    'namkeen',
    ['Kodubale', 'Butter Chakli', 'Sev', 'Khara Kaddi', 'Corn Mix', 'Masala Kadle'],
    'namkeen',
  ),
};

// Display-only products for the collection design; never checkout inventory.
function previewProducts(collection: SweetsCollection) {
  return COLLECTION_PREVIEW_CARDS[collection].map((item, index) => ({
    id: item.id,
    name: collection === 'picks'
      ? ['Kaju Katli', 'Mysore Pak', 'Motichoor Laddu', 'Rasgulla', 'Jalebi', 'Milk Peda'][index]
      : item.title,
    artwork: item.artwork,
    ribbon: ['SIGNATURE', 'CLASSIC', 'HOUSE PICK', 'FAVOURITE', 'SPECIAL', 'PARIVAR PICK'][index],
    weight: '250 g',
    price: collection === 'namkeen' ? 100 : [350, 180, 160, 220, 105, 190][index],
  }));
}
export const COLLECTION_PREVIEW_PRODUCTS = {
  picks: previewProducts('picks'),
  kaju: previewProducts('kaju'),
  bengali: previewProducts('bengali'),
  namkeen: previewProducts('namkeen'),
} satisfies Record<SweetsCollection, readonly import('../sweet-favourites/data').SweetFavouritePreview[]>;
