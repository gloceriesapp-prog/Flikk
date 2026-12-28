// The order of blocks on a quick category page. Admin's Page builder saves one
// key per page (home.pageOrder.<tabId>) in app_content.copy, so there is no
// migration, and app versions that do not know it keep their own order.
// A block is one row of the page: a content section (its id), a built-in block
// (below) or a card row (sliding-banners-<rowId>).
export const PAGE_ORDER_PREFIX = 'home.pageOrder.';
export const PAGE_MAX_BLOCKS = 80;
export const cardRowBlockId = (rowId) => `sliding-banners-${rowId}`;

// Blocks the app draws by itself on these pages; admin can move and hide them.
export const BUILT_IN_BLOCKS = Object.freeze({
  meat: [
    { id: 'meat-category-tiles', label: 'Meat category cards' },
    { id: 'meat-trust-cards', label: 'Meat trust cards' },
    { id: 'meat-promo-carousel', label: 'Meat carousel' },
  ],
  grocery: [{ id: 'grocery-categories', label: 'Grocery category cards' }],
  fresh: [
    { id: 'fresh-promo-carousel', label: 'Top carousel' },
    { id: 'fresh-produce-tabs', label: 'Vegetables, Fruits and Village choices with their products' },
  ],
});

// The page header stays first and the closing space stays last.
const FIRST = new Set(['quick-category-header-banner', 'udupi-welcome', 'festival-welcome']);
const LAST = new Set(['footer-space', 'brand-footer', 'meat-brand-footer']);
const ID = /^[a-zA-Z0-9_-]{1,80}$/;
const SCREEN = /^[a-zA-Z0-9_-]{1,48}$/;

const ids = (value) => [...new Set(Array.isArray(value) ? value.filter((id) => typeof id === 'string' && ID.test(id)) : [])].slice(0, PAGE_MAX_BLOCKS);

/** The saved layout for a page, or null when admin has not saved one. */
export function readPageLayout(copy, screen) {
  const raw = copy?.[PAGE_ORDER_PREFIX + screen];
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return { order: ids(value?.order), hidden: ids(value?.hidden) };
  } catch {
    return null;
  }
}

/** Returns a copy object with one page's layout written in. */
export function writePageLayoutToCopy(baseCopy, screen, layout) {
  if (!SCREEN.test(String(screen ?? ''))) throw new Error('Choose a page.');
  for (const list of [layout?.order, layout?.hidden]) {
    if (!Array.isArray(list) || ids(list).length !== list.length) throw new Error('Invalid block list.');
  }
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([, value]) => typeof value === 'string'));
  const value = { order: ids(layout.order), hidden: ids(layout.hidden) };
  if (value.order.length || value.hidden.length) next[PAGE_ORDER_PREFIX + screen] = JSON.stringify(value);
  else delete next[PAGE_ORDER_PREFIX + screen];
  return next;
}

/**
 * Puts a page's items in admin's order. An item's block is `item.block`, else
 * its key; items sharing a block move together. A block admin has not listed
 * (added since the layout was saved) stays after the block it followed.
 */
export function applyPageOrder(items, layout) {
  if (!layout || (!layout.order.length && !layout.hidden.length)) return items;
  const hidden = new Set(layout.hidden);
  const first = [];
  const last = [];
  const blocks = new Map();
  for (const item of items) {
    const id = item.block ?? item.key;
    if (FIRST.has(id)) first.push(item);
    else if (LAST.has(id)) last.push(item);
    else blocks.set(id, [...(blocks.get(id) ?? []), item]);
  }
  const result = layout.order.filter((id) => blocks.has(id));
  const original = [...blocks.keys()];
  original.forEach((id, index) => {
    if (result.includes(id)) return;
    const before = original.slice(0, index).reverse().find((other) => result.includes(other));
    result.splice(before === undefined ? 0 : result.indexOf(before) + 1, 0, id);
  });
  return [...first, ...result.filter((id) => !hidden.has(id)).flatMap((id) => blocks.get(id)), ...last];
}
