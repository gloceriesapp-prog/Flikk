import type { Product } from '../../products/types';
export const CURATED_BENTO_ENABLED = false;
export const CURATED_CARDS = [
  { id: 'seafood', title: 'Seafood & Fish', subtitle: 'Fresh picks from the coast', background: '#B8E9EC', ink: '#075568', mode: 'list', symbol: '🐟', button: 'View more products' },
  { id: 'produce', title: 'Vegetables & Fruits', subtitle: 'Colour your everyday', background: '#DDEECF', ink: '#285A37', mode: 'list', symbol: '🥬', button: 'Shop fresh' },
  { id: 'snacks', title: 'Snack time', subtitle: 'Little bites. Big smiles.', background: '#FBE7B2', ink: '#7A4513', mode: 'list', symbol: '🍿', button: 'View more products' },
  { id: 'games', title: 'Cards & Games', subtitle: 'UNO, game nights & more', background: '#173F33', ink: '#FFFFFF', mode: 'poster', symbol: '🃏', button: 'Let’s play' },
] as const;
export type CuratedCard = typeof CURATED_CARDS[number];
export function curatedProducts(id: CuratedCard['id'], products: Product[]): Product[] {
  return products.filter(p => p.isAvailable !== false && (
    id === 'seafood' ? ((!/^meat,\s*poultry\s*&\s*seafood$/i.test(p.categoryLabel ?? '') && /fish|seafood|sea food|prawn|crab/i.test(p.categoryLabel ?? '')) || /\b(fish|bangude|pomfret|surmai|anjal|mackerel|prawns?|crabs?|sardines?|salmon|tuna|squid|sea bass|bulleye|disco)\b/i.test(p.name)) && !/oil|pickle|snack|masala|sauce/i.test(`${p.categoryLabel ?? ''} ${p.name}`)
      : id === 'produce' ? /vegetable|fruit|leafy|produce/i.test(p.categoryLabel ?? '')
      : id === 'snacks' ? /snack|biscuit|chips|popcorn|namkeen|namkin/i.test(p.categoryLabel ?? '')
      : /card games?|playing cards?|board games?|toys.*games/i.test(p.categoryLabel ?? '') || /\buno\b|playing cards|card game/i.test(p.name)
  ));
}
