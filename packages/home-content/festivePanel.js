// Home's festive panel: a picture strip and a row of small cards on the header
// colour. It takes the welcome gifts' place once
// they are over. Edited in apps/admin -> /festive-panel and stored in
// app_content.copy (home.festivePanel.*), so no migration is needed.
import { SPOTLIGHT_TARGET_TYPES, cleanText, targetIdFor } from './spotlightCards.js';

export const FESTIVE_PREFIX = 'home.festivePanel.';
export const FESTIVE_MAX_CARDS = 8;
export const FESTIVE_TITLE_MAX = 32;
export const FESTIVE_CARD_TITLE_MAX = 28;
// Heights in dp: [smallest, default, largest].
export const FESTIVE_HEIGHTS = Object.freeze({ bannerHeight: [40, 64, 180], cardHeight: [84, 86, 130] });

const HEX = /^#[0-9A-Fa-f]{6}$/;
const HTTPS = /^https:\/\/\S+$/;
const colour = (value) => (HEX.test(String(value ?? '').trim()) ? String(value).trim().toUpperCase() : '');
const image = (value) => {
  const url = String(value ?? '').trim();
  return url.length <= 500 && HTTPS.test(url) ? url : '';
};
const height = (value, key) => {
  const [min, fallback, max] = FESTIVE_HEIGHTS[key];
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
const card = (item) => ({ title: cleanText(item?.title, FESTIVE_CARD_TITLE_MAX), imageUrl: image(item?.imageUrl), colour: colour(item?.colour), ...target(item) });

function clean(input) {
  return {
    enabled: input?.enabled === true || input?.enabled === 'true',
    showWhen: input?.showWhen === 'always' ? 'always' : 'after-welcome',
    // The card row: Home's shop categories, or the cards written here.
    cardSource: input?.cardSource === 'custom' ? 'custom' : 'categories',
    title: cleanText(input?.title, FESTIVE_TITLE_MAX),
    bannerUrl: image(input?.bannerUrl),
    bannerHeight: height(input?.bannerHeight, 'bannerHeight'),
    cardHeight: height(input?.cardHeight, 'cardHeight'),
    cards: list(input?.cards).slice(0, FESTIVE_MAX_CARDS).map(card).filter((c) => c.title),
  };
}
const FIELDS = ['enabled', 'showWhen', 'cardSource', 'title', 'bannerUrl', 'bannerHeight', 'cardHeight', 'cards'];

export function readFestivePanel(copy) {
  const panel = clean(Object.fromEntries(FIELDS.map((key) => [key, copy?.[FESTIVE_PREFIX + key]])));
  // Nothing to show means off, so the space never turns into an empty block.
  return { ...panel, enabled: panel.enabled && !!(panel.title || panel.bannerUrl || panel.cards.length) };
}

/** Validates admin input and returns a copy object with the panel written in. */
export function writeFestivePanelToCopy(baseCopy, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid panel.');
  const panel = clean(input);
  const items = list(input.cards);
  if (items.length !== panel.cards.length) throw new Error('Each card needs a title.');
  if (panel.cards.some((item) => item.broken)) throw new Error('Choose where each card should go.');
  if (items.some((item, i) => item.imageUrl && !panel.cards[i].imageUrl)) throw new Error('Pictures must be https:// links.');
  if (input.bannerUrl && !panel.bannerUrl) throw new Error('Pictures must be https:// links.');
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([key, value]) => typeof value === 'string' && !key.startsWith(FESTIVE_PREFIX)));
  const strip = (items) => JSON.stringify(items.map(({ broken: _broken, ...item }) => item));
  for (const key of FIELDS) {
    const value = key === 'cards' ? strip(panel.cards) : String(panel[key]);
    if (value) next[FESTIVE_PREFIX + key] = value;
  }
  return { copy: next, panel };
}
