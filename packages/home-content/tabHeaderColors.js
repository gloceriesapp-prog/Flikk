// Home header colours per quick category, set in apps/admin ->
// /category-header-colors and stored in app_content.copy as
// home.tabHeader.<tabId or "all"> = "#RRGGBB" or "#RRGGBB,#RRGGBB,#RRGGBB"
// (top to bottom). A category without a value keeps the app's built-in colour.
export const TAB_HEADER_PREFIX = 'home.tabHeader.';
export const TAB_HEADER_MAX_COLOURS = 3;
export const ALL_TAB_HEADER_ID = 'all';

const HEX = /^#[0-9A-F]{6}$/;
const ID = /^[a-zA-Z0-9_-]{1,64}$/;
const parse = (value) => {
  const colours = String(value ?? '').split(',').map((part) => part.trim().toUpperCase()).filter(Boolean);
  return colours.length && colours.length <= TAB_HEADER_MAX_COLOURS && colours.every((colour) => HEX.test(colour)) ? colours : null;
};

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
    if (!colours) throw new Error(`Use up to ${TAB_HEADER_MAX_COLOURS} colours like #0E3C02.`);
    // One header has one text colour, so every stop must read with it.
    if (new Set(colours.map(needsDarkText)).size > 1) throw new Error('Mix only dark colours or only light colours, so the header text stays readable.');
    next[TAB_HEADER_PREFIX + id] = colours.join(',');
  }
  return next;
}
