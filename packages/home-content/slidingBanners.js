// Sliding banner rows: large cards that slide sideways. Each row picks a screen
// (All, or one quick category tab) and where it sits there. Edited in
// apps/admin -> /sliding-banners, stored in app_content.copy as one key per row
// (home.slidingBanners.<rowId>), so no migration is needed.
// A row is 'wide' (one large card at a time) or 'tall' (small upright cards).
// Tall rows use their own key, home.cardRows.<rowId>, so app versions that
// cannot draw them ignore them instead of showing them as wide cards.
import { SPOTLIGHT_TARGET_TYPES, cleanText, targetIdFor } from './spotlightCards.js';

export const SLIDING_PREFIX = 'home.slidingBanners.';
export const TALL_PREFIX = 'home.cardRows.';
export const SLIDING_ALL_SCREEN = 'all';
export const SLIDING_MAX_ROWS = 8;
export const SLIDING_MAX_CARDS = 8;
// Tall card rows have their own limits; a page can hold several.
export const TALL_MAX_ROWS = 40;
export const TALL_MAX_CARDS = 12;
// The Meat tab's own pages, which only cards can open.
export const MEAT_PAGES = Object.freeze([
  { id: 'fish', label: 'Fish & Seafood' }, { id: 'chicken', label: 'Chicken & Eggs' }, { id: 'masalas', label: 'Masalas' },
]);
// The Fresh tab's own pages, likewise.
export const FRESH_PAGES = Object.freeze([
  { id: 'everyday', label: 'Vegetables' }, { id: 'fruits', label: 'Fruits' }, { id: 'village', label: 'Village Fresh' },
]);
export const SLIDING_TITLE_MAX = 40;
export const SLIDING_SUBTITLE_MAX = 60;
export const SLIDING_BUTTON_MAX = 14;
export const SLIDING_DEFAULT_SECONDS = 3;
// A tall row can be framed: every card gets a two-colour ring. Admin's framed
// row on All sits under the welcome banner.
export const FRAME_FROM = '#A8D93A';
export const FRAME_TO = '#1F7A3A';
export const STORY_ROW_ID = 'story-cards';
export const STORY_PLACEMENT = 'welcome-gifts';
export const SLIDING_IMAGE_FITS = Object.freeze(['corner', 'cover']);
// Fixed spots on All; admin also offers every Home section key.
export const SLIDING_ALL_PLACEMENTS = Object.freeze([
  { id: 'top', label: 'At the top' },
  { id: 'welcome-gifts', label: 'Below the welcome banner' },
  { id: 'category-cards', label: 'Below the spotlight cards' },
  { id: 'namma-brands', label: 'Below Namma Brands' },
  { id: 'deals-showcase', label: "Below today's best deals" },
  { id: 'bottom', label: 'At the bottom' },
]);
export const SLIDING_TAB_PLACEMENTS = Object.freeze([
  { id: 'top', label: 'At the top' },
  { id: 'bottom', label: 'At the bottom' },
]);

const HEX = /^#[0-9A-Fa-f]{6}$/;
const HTTPS = /^https:\/\/\S+$/;
const ID = /^[a-zA-Z0-9_-]{1,48}$/;
const colour = (value, fallback) => (HEX.test(String(value ?? '').trim()) ? String(value).trim().toUpperCase() : fallback);
const safeId = (value, fallback) => (ID.test(String(value ?? '')) ? String(value) : fallback);
const httpsUrl = (value) => {
  const url = String(value ?? '').trim();
  return url.length <= 500 && HTTPS.test(url) ? url : '';
};

function cleanCard(input) {
  const pages = input?.targetType === 'meat_group' ? MEAT_PAGES : input?.targetType === 'fresh_group' ? FRESH_PAGES : null;
  const targetType = pages || SPOTLIGHT_TARGET_TYPES.includes(input?.targetType) ? input.targetType : 'search';
  const targetId = pages ? (pages.find((page) => page.id === input?.targetId)?.id ?? null) : targetIdFor(targetType, input?.targetId);
  const targetParentId = targetType === 'subcategory' ? targetIdFor('category', input?.targetParentId) : '';
  return {
    title: cleanText(input?.title, SLIDING_TITLE_MAX),
    subtitle: cleanText(input?.subtitle, SLIDING_SUBTITLE_MAX),
    buttonLabel: cleanText(input?.buttonLabel, SLIDING_BUTTON_MAX),
    imageUrl: httpsUrl(input?.imageUrl),
    bgImageUrl: httpsUrl(input?.bgImageUrl),
    imageFit: SLIDING_IMAGE_FITS.includes(input?.imageFit) ? input.imageFit : 'corner',
    bgFrom: colour(input?.bgFrom, '#0E3C02'),
    bgTo: colour(input?.bgTo, '#082501'),
    // The title's colour; absent means the design's own (white on upright cards).
    ...(colour(input?.titleColor, '') ? { titleColor: colour(input.titleColor, '') } : {}),
    targetType,
    targetId: targetId ?? '',
    targetParentId: targetParentId ?? '',
    broken: targetId === null || targetParentId === null,
  };
}

// How long each card stays; 0 means the row only moves when swiped.
function slideSeconds(value) {
  if (value === 0) return 0;
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(10, Math.max(2, n)) : SLIDING_DEFAULT_SECONDS;
}

// A tall row draws as upright cards, or in the spotlight card design.
export const SPOTLIGHT_LOOK = 'spotlight';

function cleanRow(input, index) {
  const max = input?.layout === 'tall' ? TALL_MAX_CARDS : SLIDING_MAX_CARDS;
  const cards = Array.isArray(input?.cards) ? input.cards.slice(0, max).map(cleanCard) : [];
  return {
    id: safeId(input?.id, `row-${index + 1}`),
    enabled: input?.enabled === true,
    order: Number.isInteger(input?.order) ? input.order : index,
    layout: input?.layout === 'tall' ? 'tall' : 'wide',
    screen: safeId(input?.screen, SLIDING_ALL_SCREEN),
    placement: safeId(input?.placement, 'top'),
    seconds: slideSeconds(input?.seconds),
    ...(input?.layout === 'tall' && input?.look === SPOTLIGHT_LOOK ? { look: SPOTLIGHT_LOOK } : {}),
    ...(input?.layout === 'tall' && input?.frame === true && input?.look !== SPOTLIGHT_LOOK
      ? { frame: true, frameFrom: colour(input?.frameFrom, FRAME_FROM), frameTo: colour(input?.frameTo, FRAME_TO) } : {}),
    cards: cards.filter((card) => card.title || card.imageUrl || card.bgImageUrl),
  };
}

const rowPrefix = (key) => [SLIDING_PREFIX, TALL_PREFIX].find((prefix) => key.startsWith(prefix));

/** Every saved row, in admin order. */
export function readSlidingBanners(copy) {
  return Object.entries(copy ?? {})
    .filter(([key]) => rowPrefix(key))
    .flatMap(([key, value], index) => {
      try {
        const prefix = rowPrefix(key);
        const layout = prefix === TALL_PREFIX ? 'tall' : 'wide';
        return [cleanRow({ ...JSON.parse(value), id: key.slice(prefix.length), layout }, index)];
      } catch {
        return [];
      }
    })
    .sort((a, b) => a.order - b.order);
}

/** Validates admin input and returns a copy object with the rows written in. */
export function writeSlidingBannersToCopy(baseCopy, input) {
  if (!Array.isArray(input)) throw new Error('Invalid rows.');
  const tall = input.filter((row) => row?.layout === 'tall').length;
  if (input.length - tall > SLIDING_MAX_ROWS) throw new Error(`Use up to ${SLIDING_MAX_ROWS} rows.`);
  if (tall > TALL_MAX_ROWS) throw new Error(`Use up to ${TALL_MAX_ROWS} card rows.`);
  const rows = input.map((raw, index) => cleanRow({ ...raw, order: index }, index));
  rows.forEach((row, index) => {
    const raw = Array.isArray(input[index]?.cards) ? input[index].cards : [];
    const where = row.layout === 'tall' ? 'Cards' : `Row ${index + 1}`;
    const max = row.layout === 'tall' ? TALL_MAX_CARDS : SLIDING_MAX_CARDS;
    if (raw.length > max) throw new Error(`${where}: use up to ${max} cards.`);
    if (raw.length !== row.cards.length) throw new Error(`${where}: each card needs a title or a picture.`);
    if (row.enabled && !row.cards.length) throw new Error(`${where}: add a card, or switch the row off.`);
    if (raw.some((card, i) => String(card.titleColor ?? '').trim() && !row.cards[i].titleColor)) throw new Error(`${where}: write the text colour as a code like #101C10, or leave it empty.`);
    if (row.cards.some((card) => card.broken)) throw new Error(`${where}: choose where each card should go.`);
    if (raw.some((card, i) => (card.imageUrl && !row.cards[i].imageUrl) || (card.bgImageUrl && !row.cards[i].bgImageUrl))) throw new Error(`${where}: pictures must be https:// links.`);
  });
  if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new Error('Two rows share an id.');
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([key, value]) => typeof value === 'string' && !rowPrefix(key)));
  for (const { id, cards, layout, ...row } of rows) {
    next[(layout === 'tall' ? TALL_PREFIX : SLIDING_PREFIX) + id] = JSON.stringify({ ...row, cards: cards.map(({ broken: _broken, ...card }) => card) });
  }
  return { copy: next, rows };
}
