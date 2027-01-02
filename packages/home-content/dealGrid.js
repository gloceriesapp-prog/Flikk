// Home's "deal grid": one tall card whose product keeps changing beside four
// small cards, and the switch that says what sits under the category tabs.
// Edited in apps/admin -> /festive-panel ("Welcome block") and stored in
// app_content.copy (home.welcomeBlock.style, home.dealGrid.*): no migration.
import { isLightColour } from './campaignCards.js';
import { SPOTLIGHT_TARGET_TYPES, cleanText, targetIdFor } from './spotlightCards.js';

export const WELCOME_STYLE_KEY = 'home.welcomeBlock.style';
export const WELCOME_STYLES = Object.freeze(['default', 'campaigns', 'grid', 'none']);
export const DEAL_PREFIX = 'home.dealGrid.';
export const DEAL_TILES = 4;
export const DEAL_MAX_PRODUCTS = 8;
export const DEAL_MAX_BANNERS = 3;
export const DEAL_TITLE_MAX = 30;
export const DEAL_TILE_TITLE_MAX = 28;
export const DEAL_BADGE_MAX = 10;
export const DEAL_COLOURS = Object.freeze({ headerColor: '#FADD39', backgroundColor: '#FADD39', cardColor: '#A50F33', textColor: '#FFF6DA' });

export const readWelcomeStyle = (copy) => (WELCOME_STYLES.includes(copy?.[WELCOME_STYLE_KEY]) ? copy[WELCOME_STYLE_KEY] : 'default');

const HEX = /^#[0-9A-Fa-f]{6}$/;
const HTTPS = /^https:\/\/\S+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const colour = (value, fallback) => (HEX.test(String(value ?? '').trim()) ? String(value).trim().toUpperCase() : fallback);
/** Mixes a #RRGGBB colour toward white (amount > 0) or black (amount < 0). */
export function shade(hex, amount) {
  const to = amount > 0 ? 255 : 0;
  const part = (at) => Math.round(parseInt(hex.slice(at, at + 2), 16) * (1 - Math.abs(amount)) + to * Math.abs(amount)).toString(16).padStart(2, '0');
  return `#${part(1)}${part(3)}${part(5)}`.toUpperCase();
}
/** The colour the very top of the app fades from: admin's, or one made from the top colour. */
export const dealFade = (grid) => grid.fadeColor || shade(grid.headerColor, isLightColour(grid.headerColor) ? 0.4 : -0.2);

const image = (value) => {
  const url = String(value ?? '').trim();
  return url.length <= 500 && HTTPS.test(url) ? url : '';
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
const tile = (item) => {
  const targetType = SPOTLIGHT_TARGET_TYPES.includes(item?.targetType) ? item.targetType : 'search';
  const targetId = targetIdFor(targetType, item?.targetId);
  const targetParentId = targetType === 'subcategory' ? targetIdFor('category', item?.targetParentId) : '';
  return {
    badgeLead: cleanText(item?.badgeLead, DEAL_BADGE_MAX),
    badge: cleanText(item?.badge, DEAL_BADGE_MAX),
    title: cleanText(item?.title, DEAL_TILE_TITLE_MAX),
    imageUrl: image(item?.imageUrl),
    targetType, targetId: targetId ?? '', targetParentId: targetParentId ?? '',
    broken: targetId === null || targetParentId === null,
  };
};
// The name is only for admin's list; the app takes everything from the server.
const products = (value) => {
  const seen = new Set();
  return list(value).flatMap((item) => {
    const id = String(item?.id ?? '');
    if (!UUID.test(id) || seen.has(id)) return [];
    seen.add(id);
    return [{ id, name: cleanText(item?.name, 60) }];
  }).slice(0, DEAL_MAX_PRODUCTS);
};
const FIELDS = ['showWhen', 'fadeColor', 'headerColor', 'backgroundColor', 'cardColor', 'textColor', 'bannerImages', 'tallTitle', 'products', 'tiles'];
const LISTS = ['bannerImages', 'products', 'tiles'];

function clean(input) {
  const tiles = list(input?.tiles);
  return {
    showWhen: input?.showWhen === 'after-welcome' ? 'after-welcome' : 'always',
    fadeColor: colour(input?.fadeColor, ''),
    headerColor: colour(input?.headerColor, DEAL_COLOURS.headerColor),
    backgroundColor: colour(input?.backgroundColor, DEAL_COLOURS.backgroundColor),
    cardColor: colour(input?.cardColor, DEAL_COLOURS.cardColor),
    textColor: colour(input?.textColor, DEAL_COLOURS.textColor),
    bannerImages: list(input?.bannerImages).map(image).filter(Boolean).slice(0, DEAL_MAX_BANNERS),
    tallTitle: cleanText(input?.tallTitle, DEAL_TITLE_MAX),
    products: products(input?.products),
    tiles: Array.from({ length: DEAL_TILES }, (_, i) => tile(tiles[i])),
  };
}

/** What is still missing before the grid can be shown, or ''. */
function problem(grid) {
  if (!grid.tallTitle) return 'Give the tall card a title.';
  for (const [i, item] of grid.tiles.entries()) {
    if (!item.title) return `Small card ${i + 1} needs a title.`;
    if (!item.imageUrl) return `Small card ${i + 1} needs a picture.`;
    if (item.broken) return `Small card ${i + 1}: choose where it should go.`;
  }
  return '';
}

export function readDealGrid(copy) {
  const grid = clean(Object.fromEntries(FIELDS.map((key) => [key, copy?.[DEAL_PREFIX + key]])));
  return { ...grid, ready: !problem(grid) };
}

/**
 * Writes the style and the grid into a copy object. The grid must be complete
 * only when it is the chosen style, so a half-made one can be kept as a draft.
 */
export function writeDealGridToCopy(baseCopy, input, style) {
  if (!WELCOME_STYLES.includes(style)) throw new Error('Choose what to show under the categories.');
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid deal grid.');
  const grid = clean(input);
  if (list(input.bannerImages).filter(Boolean).length !== grid.bannerImages.length) throw new Error('Banner pictures must be https:// links, three at most.');
  if (style === 'grid') {
    const missing = problem(grid);
    if (missing) throw new Error(missing);
  }
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([key, value]) => typeof value === 'string' && !key.startsWith(DEAL_PREFIX) && key !== WELCOME_STYLE_KEY));
  next[WELCOME_STYLE_KEY] = style;
  const saved = { ...grid, tiles: grid.tiles.map(({ broken: _broken, ...item }) => item) };
  for (const key of FIELDS) next[DEAL_PREFIX + key] = LISTS.includes(key) ? JSON.stringify(saved[key]) : saved[key];
  return { copy: next, grid: { ...grid, ready: !problem(grid) } };
}
