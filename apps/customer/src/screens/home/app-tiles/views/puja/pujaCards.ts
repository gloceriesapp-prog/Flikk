import type { Product } from '../../../products/types';
import { APP_TILE_PALETTES } from '../../appTilePalettes';

// Mallige & Puja's sliding cards. Each card has its own colours: `header`
// is the pale tint the Home header takes while that card is centred, `card`
// its face, `band` its footer strip and `ink` its title.
export interface PujaPalette { header: string; card: readonly [string, string]; band: string; ink: string }
export type PujaCard =
  | { kind: 'list'; key: string; title: string; tag: string; palette: PujaPalette; products: Product[] }
  | { kind: 'poster'; key: string; kicker: string; title: string; body: string; palette: PujaPalette };

export const PUJA_PALETTES = {
  jasmine: { header: APP_TILE_PALETTES.puja.header, card: [APP_TILE_PALETTES.puja.card, '#DDEFD6'], band: '#C7E3BC', ink: '#2F6B1F' },
  marigold: { header: '#FFF0DC', card: ['#FFF6EA', '#FFDDB0'], band: '#FFC982', ink: '#8A4300' },
  kumkum: { header: '#FBE8EF', card: ['#FDF1F5', '#F6D0DE'], band: '#EDB2C8', ink: '#8E2452' },
  sandal: { header: '#FBEEDB', card: ['#F7DDB5', '#E8B874'], band: '#D9A25B', ink: '#5E3410' },
} as const satisfies Record<string, PujaPalette>;

const FLOWERS = /mallige|jasmine|flower|garland|hoo\b|rose|marigold/i;
const ROWS_PER_CARD = 4;

// Flowers & mallige in one card, the other puja items in another; a group
// with nothing nearby has no card. A poster closes the row.
export function pujaCards(products: Product[]): PujaCard[] {
  const flowers = products.filter(product => FLOWERS.test(product.name));
  const essentials = products.filter(product => !FLOWERS.test(product.name));
  const cards: PujaCard[] = [];
  if (flowers.length) cards.push({ kind: 'list', key: 'flowers', title: 'Mallige & Flowers', tag: 'Picked fresh', palette: PUJA_PALETTES.jasmine, products: flowers.slice(0, ROWS_PER_CARD) });
  if (essentials.length) cards.push({ kind: 'list', key: 'essentials', title: 'Puja Essentials', tag: 'Agarbatti · camphor · kumkum', palette: PUJA_PALETTES.marigold, products: essentials.slice(0, ROWS_PER_CARD) });
  cards.push({ kind: 'poster', key: 'poster', kicker: 'FOR YOUR POOJA ROOM', title: 'Everything for your daily pooja', body: 'From temple-town shops near you.', palette: PUJA_PALETTES.sandal });
  return cards;
}
