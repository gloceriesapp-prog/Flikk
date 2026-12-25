// What each website home section is, and how to add or move one.
import { DEFAULT_BANNER, DEFAULT_PROMOS, type WebBlock, type WebBlockType } from '../../../../../packages/home-content/webHome.js';

export const SECTION_INFO: Record<WebBlockType, { label: string; help: string }> = {
  banner: { label: 'Banner', help: 'A full-width picture with a heading and button.' },
  categories: { label: 'Categories', help: 'Category pictures, grouped as on the Categories screen.' },
  brands: { label: 'Featured brands', help: 'Brand tiles. The brands come from your Popular brands list.' },
  promos: { label: 'Promo cards', help: 'A sideways row of picture cards, each opening a page.' },
  deals: { label: 'Best deals shelf', help: 'Products with the biggest discounts near the shopper.' },
  categoryRails: { label: 'All category shelves', help: 'One product row for each category that nearby shops stock.' },
  category: { label: 'One category shelf', help: 'A product row for a category you choose.' },
  values: { label: 'Why Gloceries strip', help: 'The short promises row.' },
  app: { label: 'Get the app band', help: 'Play Store button, and iPhone “Coming soon”.' },
};

export function newSection(type: WebBlockType): WebBlock {
  const base = { id: `${type}-${crypto.randomUUID().slice(0, 8)}`, type, visible: true };
  if (type === 'banner') return { ...base, ...DEFAULT_BANNER };
  if (type === 'brands') return { ...base, title: 'Featured favourites' };
  if (type === 'promos') return { ...base, title: 'Picks for today', cards: DEFAULT_PROMOS.map((card) => ({ ...card })) };
  if (type === 'deals') return { ...base, title: 'Best deals near you' };
  if (type === 'category') return { ...base, categoryId: '', title: '' };
  return base;
}

export function moveSection(list: WebBlock[], index: number, step: -1 | 1): WebBlock[] {
  const target = index + step;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}
