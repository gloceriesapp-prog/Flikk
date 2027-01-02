// Home header colours per quick category, set in apps/admin ->
// /category-header-colors and stored in app_content.copy as
// home.tabHeader.<tabId or "all"> = "#RRGGBB" (solid) or "#RRGGBB,#RRGGBB,#RRGGBB"
// (top, middle, bottom of one blend). A category without a value keeps the app's built-in colour.
export const TAB_HEADER_PREFIX = 'home.tabHeader.';
export const TAB_HEADER_MAX_COLOURS = 3;
export const ALL_TAB_HEADER_ID = 'all';

// Text and icons over that header: home.tabHeaderText.<id> = "white" or "auto".
// Nothing saved means black.
export const TAB_HEADER_TEXT_PREFIX = 'home.tabHeaderText.';
export const TAB_HEADER_TEXTS = Object.freeze(['black', 'white', 'auto']);
export const readTabHeaderText = (copy, tabId) => {
  const value = copy?.[TAB_HEADER_TEXT_PREFIX + tabId];
  return TAB_HEADER_TEXTS.includes(value) ? value : 'black';
};

// An animated sky behind the header: home.tabHeaderSky.<id> = "day" or "night".
export const TAB_HEADER_SKY_PREFIX = 'home.tabHeaderSky.';
export const TAB_HEADER_SKIES = Object.freeze(['day', 'night']);
export const readTabHeaderSky = (copy, tabId) => {
  const value = copy?.[TAB_HEADER_SKY_PREFIX + tabId];
  return TAB_HEADER_SKIES.includes(value) ? value : null;
};

const HEX = /^#[0-9A-F]{6}$/;
const ID = /^[a-zA-Z0-9_-]{1,64}$/;
const parse = (value) => {
  const colours = String(value ?? '').split(',').map((part) => part.trim().toUpperCase()).filter(Boolean);
  return colours.length && colours.length <= TAB_HEADER_MAX_COLOURS && colours.every((colour) => HEX.test(colour)) ? colours : null;
};

/** A typed code ("#E22", "e82626") as "#RRGGBB", or '' when it is not one. */
export function toHex(value) {
  const code = String(value ?? '').trim().replace(/^#/, '').toUpperCase();
  const full = code.length === 3 ? [...code].map((digit) => digit + digit).join('') : code;
  return HEX.test(`#${full}`) ? `#${full}` : '';
}

// Same threshold the app uses to choose dark or white header text.
export function needsDarkText(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179;
}

export function readTabHeaderColours(copy, tabId) {
  return parse(copy?.[TAB_HEADER_PREFIX + tabId]);
}

/** Validates admin input ({ [tabId]: string[] }) and returns a new copy object. */
export function writeTabHeaderColoursToCopy(baseCopy, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid colours.');
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([key, value]) => typeof value === 'string' && !key.startsWith(TAB_HEADER_PREFIX)));
  for (const [id, list] of Object.entries(input)) {
    if (!ID.test(id) || !Array.isArray(list)) throw new Error('Invalid colours.');
    if (!list.length) continue;
    const colours = parse(list.join(','));
    if (!colours || colours.length === 2) throw new Error('Use one colour or three, like #0E3C02.');
    // One header has one text colour, so every stop must read with it.
    if (new Set(colours.map(needsDarkText)).size > 1) throw new Error('Mix only dark colours or only light colours, so the header text stays readable.');
    next[TAB_HEADER_PREFIX + id] = colours.join(',');
  }
  return next;
}

/** Adds admin's text choices ({ [tabId]: 'black' | 'white' | 'auto' }); black is not stored. */
export function writeTabHeaderTextToCopy(baseCopy, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid text colours.');
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([key]) => !key.startsWith(TAB_HEADER_TEXT_PREFIX)));
  for (const [id, value] of Object.entries(input)) {
    if (!ID.test(id) || !TAB_HEADER_TEXTS.includes(value)) throw new Error('Invalid text colours.');
    if (value !== 'black') next[TAB_HEADER_TEXT_PREFIX + id] = value;
  }
  return next;
}

/** Adds admin's effect choices ({ [tabId]: 'day' | 'night' | 'none' }); none is not stored. */
export function writeTabHeaderSkyToCopy(baseCopy, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid header effects.');
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([key]) => !key.startsWith(TAB_HEADER_SKY_PREFIX)));
  for (const [id, value] of Object.entries(input)) {
    if (!ID.test(id) || (value !== 'none' && !TAB_HEADER_SKIES.includes(value))) throw new Error('Invalid header effects.');
    if (value !== 'none') next[TAB_HEADER_SKY_PREFIX + id] = value;
  }
  return next;
}
