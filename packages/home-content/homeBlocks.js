// The order of the blocks on the customer Home "All" tab, shared by the app
// (AllTabSections.tsx) and Admin -> What's on Home, so the two cannot drift.
import { applyPageOrder, cardRowBlockId } from './pageLayout.js';
import { RECOMMENDED_SECTION_KEY } from './recommendedSection.js';
import { STORY_PLACEMENT, STORY_ROW_ID } from './slidingBanners.js';

export const WAVE_BLOCK_KEY = 'wave-banner';

// Blocks with a fixed place, top to bottom. Admin's own sections follow them.
export const FIXED_HOME_BLOCKS = Object.freeze([
  'welcome-gifts', 'category-cards', RECOMMENDED_SECTION_KEY, 'namma-brands',
  'category-sections', 'deals-showcase', 'buy-again', 'welcome-banner',
]);

// Fixed blocks that have no home_sections row until Admin first switches one.
export const SWITCH_ONLY_BLOCKS = Object.freeze(['welcome-gifts', 'category-cards', 'deals-showcase', 'buy-again']);

// Built-in sections the app can draw in admin's order. Custom sections and
// rows with a category are drawn too; any other key is ignored by the app.
export const RENDERED_SECTION_KEYS = Object.freeze([
  'new-for-you', 'everyday-dairy', 'festival-picks', 'seasonal', 'nearby-stores', 'preorders', 'trending',
  'most-bought', 'deals-for-you', 'top-rated-stores', 'deals-section', 'todays-best-deals', 'price-drops',
  'everyday-essentials', 'new-on-gloceries', 'brand-footer',
]);

// Never a block of its own: the header tabs replace it, or it lives elsewhere.
const NOT_ON_HOME = new Set(['quick-categories', 'festival-greeting']);

// A block is hidden only when its row says so; no row means shown.
export const isHomeBlockHidden = (rows, key) => !!rows?.some((row) => row.key === key && !row.enabled);

// sectionKeys: admin's sections in saved order. wavePlacement: the block the
// wave banner follows, or null when it is off. A missing block puts the banner
// after the first one.
export function homeBlockOrder({ sectionKeys, wavePlacement = null }) {
  const order = [...FIXED_HOME_BLOCKS, ...sectionKeys.filter((key) => !FIXED_HOME_BLOCKS.includes(key) && !NOT_ON_HOME.has(key))];
  if (wavePlacement) order.splice(Math.max(0, order.indexOf(wavePlacement)) + 1, 0, WAVE_BLOCK_KEY);
  return order;
}

// Card rows the app builds from the shop categories until admin saves its own.
export const SHOP_ROW_ID = 'shop-categories';
export const SHOP_ROW_PLACEMENT = 'namma-brands';

// Any saved row, even a switched-off one, means admin is in charge. Tall cards
// on a category tab say nothing about Home, and framed cards are separate.
export const builtInRows = (rows) => ({
  story: !rows.some((row) => row.frame && row.screen === 'all'),
  shop: !rows.some((row) => !row.frame && !row.look && (row.layout !== 'tall' || row.screen === 'all')),
});

// A tab's own header art stays first; "top" means just under it.
const LEADING = new Set(['quick-category-header-banner', 'udupi-welcome', 'festival-welcome']);

/** Puts each card row where admin asked. A block that is not on screen means top. */
export function placeRows(items, rows, toItem) {
  const out = [...items];
  let top = 0;
  while (top < out.length && LEADING.has(out[top].key)) top += 1;
  // Reverse, so rows sharing a spot keep admin's order.
  for (const row of [...rows].reverse()) {
    const footer = out.findIndex((item) => item.key === 'brand-footer');
    const after = out.findIndex((item) => item.key === row.placement);
    const at = row.placement === 'bottom' ? (footer >= 0 ? footer : out.length) : after >= 0 ? after + 1 : top;
    out.splice(at, 0, toItem(row));
  }
  return out;
}

// Every block and card row on the "All" tab, in the order the app draws them.
// Rows switched off by the saved order stay listed, so Admin can show them again.
export function homeListKeys({ sectionKeys, wavePlacement, rows, order = [] }) {
  const show = builtInRows(rows);
  const placed = [
    ...(show.story ? [{ id: STORY_ROW_ID, placement: STORY_PLACEMENT }] : []),
    ...rows.filter((row) => row.enabled && row.screen === 'all' && row.cards.length),
    ...(show.shop ? [{ id: SHOP_ROW_ID, placement: SHOP_ROW_PLACEMENT }] : []),
  ];
  const items = placeRows(homeBlockOrder({ sectionKeys, wavePlacement }).map((key) => ({ key })), placed, (row) => ({ key: cardRowBlockId(row.id) }));
  return applyPageOrder(items, { order, hidden: [] }).map((item) => item.key);
}
