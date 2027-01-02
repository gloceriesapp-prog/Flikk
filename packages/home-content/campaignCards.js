// Home's campaign cards: big cards under the category tabs that slide on their
// own, with the header colour following the card in front. Edited in
// apps/admin -> /festive-panel ("Welcome block") and stored in app_content.copy
// (home.campaigns.*), so no migration is needed.
import { SPOTLIGHT_TARGET_TYPES, cleanText, targetIdFor } from './spotlightCards.js';

export const CAMPAIGN_PREFIX = 'home.campaigns.';
export const CAMPAIGN_MAX_CARDS = 6;
export const CAMPAIGN_TILE_COUNTS = Object.freeze([3, 6]);
export const CAMPAIGN_TILE_TITLE_MAX = 24;
export const CAMPAIGN_FOOTER_MAX = 28;
// Seconds a card stays in front: [shortest, default, longest].
export const CAMPAIGN_SECONDS = Object.freeze([3, 5, 10]);
export const CAMPAIGN_COLOURS = Object.freeze({ headerColor: '#FFF1D6', cardColor: '#FFEDC2', textColor: '#101C10' });

const HEX = /^#[0-9A-Fa-f]{6}$/;
const HTTPS = /^https:\/\/\S+$/;
const colour = (value, fallback) => (HEX.test(String(value ?? '').trim()) ? String(value).trim().toUpperCase() : fallback);
const image = (value) => {
  const url = String(value ?? '').trim();
  return url.length <= 500 && HTTPS.test(url) ? url : '';
};
const seconds = (value) => {
  const [min, fallback, max] = CAMPAIGN_SECONDS;
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fallback;
};
const list = (value) => {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const target = (item) => {
  const targetType = SPOTLIGHT_TARGET_TYPES.includes(item?.targetType) ? item.targetType : 'search';
  const targetId = targetIdFor(targetType, item?.targetId);
  const targetParentId = targetType === 'subcategory' ? targetIdFor('category', item?.targetParentId) : '';
  return { targetType, targetId: targetId ?? '', targetParentId: targetParentId ?? '', broken: targetId === null || targetParentId === null };
};
const tile = (item) => ({ title: cleanText(item?.title, CAMPAIGN_TILE_TITLE_MAX), imageUrl: image(item?.imageUrl), ...target(item) });
const card = (item) => ({
  headerImageUrl: image(item?.headerImageUrl),
  headerColor: colour(item?.headerColor, CAMPAIGN_COLOURS.headerColor),
  cardColor: colour(item?.cardColor, CAMPAIGN_COLOURS.cardColor),
  textColor: colour(item?.textColor, CAMPAIGN_COLOURS.textColor),
  footer: cleanText(item?.footer, CAMPAIGN_FOOTER_MAX),
  ...target(item),
  tiles: list(item?.tiles).slice(0, CAMPAIGN_TILE_COUNTS[CAMPAIGN_TILE_COUNTS.length - 1]).map(tile),
});

/** Whether the app would draw dark text on this colour (WCAG luminance). */
export function isLightColour(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179;
}

/** What is still missing from a card, or '' when it can be shown. */
function problem(item, number) {
  const where = `Card ${number}`;
  if (!item.headerImageUrl) return `${where} needs a header picture (an https:// link).`;
  if (item.broken) return `${where}: choose where the footer should go.`;
  if (!CAMPAIGN_TILE_COUNTS.includes(item.tiles.length)) return `${where} needs 3 or 6 tiles.`;
  for (const [index, entry] of item.tiles.entries()) {
    if (!entry.title) return `${where}, tile ${index + 1} needs a title.`;
    if (!entry.imageUrl) return `${where}, tile ${index + 1} needs a picture.`;
    if (entry.broken) return `${where}, tile ${index + 1}: choose where it should go.`;
  }
  return '';
}

function clean(input) {
  return {
    enabled: input?.enabled === true || input?.enabled === 'true',
    showWhen: input?.showWhen === 'after-welcome' ? 'after-welcome' : 'always',
    seconds: seconds(input?.seconds),
    cards: list(input?.cards).slice(0, CAMPAIGN_MAX_CARDS).map(card),
  };
}
const FIELDS = ['enabled', 'showWhen', 'seconds', 'cards'];

export function readCampaigns(copy) {
  const saved = clean(Object.fromEntries(FIELDS.map((key) => [key, copy?.[CAMPAIGN_PREFIX + key]])));
  const cards = saved.cards.filter((item, i) => !problem(item, i + 1));
  // No complete card means off, so the space never turns into an empty block.
  return { ...saved, cards, enabled: saved.enabled && cards.length > 0 };
}

/** Validates admin input and returns a copy object with the campaign cards written in. */
export function writeCampaignsToCopy(baseCopy, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid campaign cards.');
  const saved = clean(input);
  if (list(input.cards).length > CAMPAIGN_MAX_CARDS) throw new Error(`No more than ${CAMPAIGN_MAX_CARDS} campaign cards.`);
  // Half-made cards can be kept as drafts while they are off.
  const missing = saved.enabled && saved.cards.map((item, i) => problem(item, i + 1)).find(Boolean);
  if (missing) throw new Error(missing);
  if (saved.enabled && !saved.cards.length) throw new Error('Add a campaign card before switching them on.');
  // The header text is one colour, so the header colours must all suit it.
  if (saved.enabled && new Set(saved.cards.map((item) => isLightColour(item.headerColor))).size > 1) {
    throw new Error('Use all light or all dark header colours, so the header text stays readable.');
  }
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([key, value]) => typeof value === 'string' && !key.startsWith(CAMPAIGN_PREFIX)));
  const strip = (cards) => JSON.stringify(cards.map(({ broken: _broken, tiles, ...item }) => ({ ...item, tiles: tiles.map(({ broken: _b, ...entry }) => entry) })));
  for (const key of FIELDS) next[CAMPAIGN_PREFIX + key] = key === 'cards' ? strip(saved.cards) : String(saved[key]);
  return { copy: next, campaigns: saved };
}
