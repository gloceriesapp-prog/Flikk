// Sliding banner rows: large cards that slide sideways. Each row picks a screen
// (All, or one quick category tab) and where it sits there. Edited in
// apps/admin -> /sliding-banners, stored in app_content.copy as one key per row
// (home.slidingBanners.<rowId>), so no migration is needed.
import { SPOTLIGHT_TARGET_TYPES, cleanText, targetIdFor } from './spotlightCards.js';

export const SLIDING_PREFIX = 'home.slidingBanners.';
export const SLIDING_ALL_SCREEN = 'all';
export const SLIDING_MAX_ROWS = 8;
export const SLIDING_MAX_CARDS = 8;
export const SLIDING_TITLE_MAX = 40;
export const SLIDING_SUBTITLE_MAX = 60;
export const SLIDING_BUTTON_MAX = 14;
export const SLIDING_DEFAULT_SECONDS = 3;
export const SLIDING_IMAGE_FITS = Object.freeze(['corner', 'cover']);
// Fixed spots on All; admin also offers every Home section key.
export const SLIDING_ALL_PLACEMENTS = Object.freeze([
  { id: 'top', label: 'At the top' },
  { id: 'welcome-gifts', label: 'Below the welcome gifts / festive panel' },
  { id: 'category-cards', label: 'Below the spotlight cards' },
  { id: 'today-grid', label: 'Below the sliding card grid' },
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

function cleanCard(input) {
  const targetType = SPOTLIGHT_TARGET_TYPES.includes(input?.targetType) ? input.targetType : 'search';
  const targetId = targetIdFor(targetType, input?.targetId);
  const targetParentId = targetType === 'subcategory' ? targetIdFor('category', input?.targetParentId) : '';
  const url = String(input?.imageUrl ?? '').trim();
  return {
    title: cleanText(input?.title, SLIDING_TITLE_MAX),
    subtitle: cleanText(input?.subtitle, SLIDING_SUBTITLE_MAX),
    buttonLabel: cleanText(input?.buttonLabel, SLIDING_BUTTON_MAX),
    imageUrl: url.length <= 500 && HTTPS.test(url) ? url : '',
    imageFit: SLIDING_IMAGE_FITS.includes(input?.imageFit) ? input.imageFit : 'corner',
    bgFrom: colour(input?.bgFrom, '#0E3C02'),
    bgTo: colour(input?.bgTo, '#082501'),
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

function cleanRow(input, index) {
  const cards = Array.isArray(input?.cards) ? input.cards.slice(0, SLIDING_MAX_CARDS).map(cleanCard) : [];
  return {
    id: safeId(input?.id, `row-${index + 1}`),
    enabled: input?.enabled === true,
    order: Number.isInteger(input?.order) ? input.order : index,
    screen: safeId(input?.screen, SLIDING_ALL_SCREEN),
    placement: safeId(input?.placement, 'top'),
    seconds: slideSeconds(input?.seconds),
    cards: cards.filter((card) => card.title || card.imageUrl),
  };
}

/** Every saved row, in admin order. */
export function readSlidingBanners(copy) {
  return Object.entries(copy ?? {})
    .filter(([key]) => key.startsWith(SLIDING_PREFIX))
    .flatMap(([key, value], index) => {
      try {
        return [cleanRow({ ...JSON.parse(value), id: key.slice(SLIDING_PREFIX.length) }, index)];
      } catch {
        return [];
      }
    })
    .sort((a, b) => a.order - b.order);
}

/** Validates admin input and returns a copy object with the rows written in. */
export function writeSlidingBannersToCopy(baseCopy, input) {
  if (!Array.isArray(input)) throw new Error('Invalid rows.');
  if (input.length > SLIDING_MAX_ROWS) throw new Error(`Use up to ${SLIDING_MAX_ROWS} rows.`);
  const rows = input.map((raw, index) => cleanRow({ ...raw, order: index }, index));
  rows.forEach((row, index) => {
    const raw = Array.isArray(input[index]?.cards) ? input[index].cards : [];
    const where = `Row ${index + 1}`;
    if (raw.length !== row.cards.length) throw new Error(`${where}: each card needs a title or a picture.`);
    if (row.enabled && !row.cards.length) throw new Error(`${where}: add a card, or switch the row off.`);
    if (row.cards.some((card) => card.broken)) throw new Error(`${where}: choose where each card should go.`);
    if (raw.some((card, i) => card.imageUrl && !row.cards[i].imageUrl)) throw new Error(`${where}: pictures must be https:// links.`);
  });
  if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new Error('Two rows share an id.');
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([key, value]) => typeof value === 'string' && !key.startsWith(SLIDING_PREFIX)));
  for (const { id, cards, ...row } of rows) {
    next[SLIDING_PREFIX + id] = JSON.stringify({ ...row, cards: cards.map(({ broken: _broken, ...card }) => card) });
  }
  return { copy: next, rows };
}
