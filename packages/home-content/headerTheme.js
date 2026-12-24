// Shared schema & copy-map helpers for the admin-controlled Home header theme
// (background image, resize mode, overlay tint/opacity, text contrast, and
// optional gradient/status-strip colors). Stored in app_content.copy under
// `home.headerTheme.*` — zero DB migration required, matching spotlightCards.js.

export const HEADER_THEME_KEYS = {
  enabled: 'home.headerTheme.enabled',
  imageUrl: 'home.headerTheme.imageUrl',
  resizeMode: 'home.headerTheme.resizeMode',
  overlayColor: 'home.headerTheme.overlayColor',
  overlayOpacity: 'home.headerTheme.overlayOpacity',
  textMode: 'home.headerTheme.textMode',
  topColor: 'home.headerTheme.topColor',
  bottomColor: 'home.headerTheme.bottomColor',
  statusStripColor: 'home.headerTheme.statusStripColor',
};

export const HEADER_THEME_KEY_SET = new Set(Object.values(HEADER_THEME_KEYS));
export const ALL_TAB_IMAGE_KEY = 'home.categoryTabs.allImageUrl';
export const QUICK_CATEGORIES_ENABLED_KEY = 'home.quickCategories.enabled';

export const HEADER_RESIZE_MODES = ['cover', 'contain'];
export const HEADER_TEXT_MODES = ['auto', 'white', 'dark'];

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const HTTPS_URL = /^https:\/\/[^\s]+$/;

export const DEFAULT_HEADER_THEME = {
  enabled: false,
  imageUrl: null,
  resizeMode: 'cover',
  overlayColor: '#083F3A',
  overlayOpacity: 25,
  textMode: 'auto',
  topColor: null,
  bottomColor: null,
  statusStripColor: null,
};

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function cleanColor(value, { required = false, fallback = null, label = 'Color' } = {}) {
  if (value === null || value === undefined || value === '') {
    if (required) return fallback;
    return null;
  }
  if (typeof value !== 'string') throw new Error(`${label} must be a hex string.`);
  const trimmed = value.trim();
  if (!trimmed) return required ? fallback : null;
  if (!HEX_COLOR.test(trimmed)) {
    throw new Error(`${label} must be a valid #RRGGBB hex color.`);
  }
  return trimmed.toUpperCase();
}

function cleanHttpsUrl(value, label = 'Image URL') {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') throw new Error(`${label} must be a string.`);
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!HTTPS_URL.test(trimmed) || trimmed.length > 1000) {
    throw new Error(`${label} must be a valid https:// URL.`);
  }
  return trimmed;
}

function safeColor(raw, fallback) {
  return typeof raw === 'string' && HEX_COLOR.test(raw.trim()) ? raw.trim().toUpperCase() : fallback;
}

function safeUrl(raw) {
  return typeof raw === 'string' && HTTPS_URL.test(raw.trim()) && raw.trim().length <= 1000
    ? raw.trim()
    : null;
}

function safeOpacity(raw, fallback = DEFAULT_HEADER_THEME.overlayOpacity) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(85, Math.round(num)));
}

export function readHeaderTheme(copyInput) {
  const copy = asObject(copyInput);
  const enabled = String(copy[HEADER_THEME_KEYS.enabled] ?? '').trim().toLowerCase() === 'true';
  const rawResize = String(copy[HEADER_THEME_KEYS.resizeMode] ?? '').trim().toLowerCase();
  const rawTextMode = String(copy[HEADER_THEME_KEYS.textMode] ?? '').trim().toLowerCase();

  return {
    enabled,
    imageUrl: safeUrl(copy[HEADER_THEME_KEYS.imageUrl]),
    resizeMode: HEADER_RESIZE_MODES.includes(rawResize) ? rawResize : DEFAULT_HEADER_THEME.resizeMode,
    overlayColor: safeColor(copy[HEADER_THEME_KEYS.overlayColor], DEFAULT_HEADER_THEME.overlayColor),
    overlayOpacity: safeOpacity(copy[HEADER_THEME_KEYS.overlayOpacity]),
    textMode: HEADER_TEXT_MODES.includes(rawTextMode) ? rawTextMode : DEFAULT_HEADER_THEME.textMode,
    topColor: safeColor(copy[HEADER_THEME_KEYS.topColor], null),
    bottomColor: safeColor(copy[HEADER_THEME_KEYS.bottomColor], null),
    statusStripColor: safeColor(copy[HEADER_THEME_KEYS.statusStripColor], null),
  };
}

export function validateHeaderThemeInput(input) {
  const raw = asObject(input);
  const enabled = Boolean(raw.enabled);
  const resizeMode = typeof raw.resizeMode === 'string' ? raw.resizeMode.trim().toLowerCase() : 'cover';
  if (!HEADER_RESIZE_MODES.includes(resizeMode)) {
    throw new Error('Resize mode must be cover or contain.');
  }

  const textMode = typeof raw.textMode === 'string' ? raw.textMode.trim().toLowerCase() : 'auto';
  if (!HEADER_TEXT_MODES.includes(textMode)) {
    throw new Error('Text mode must be auto, white, or dark.');
  }

  const rawOpacity = raw.overlayOpacity ?? DEFAULT_HEADER_THEME.overlayOpacity;
  const opacity = Number(rawOpacity);
  if (!Number.isFinite(opacity) || opacity < 0 || opacity > 85) {
    throw new Error('Overlay opacity must be between 0 and 85.');
  }

  return {
    enabled,
    imageUrl: cleanHttpsUrl(raw.imageUrl, 'Header image URL'),
    resizeMode,
    overlayColor: cleanColor(raw.overlayColor, {
      required: true,
      fallback: DEFAULT_HEADER_THEME.overlayColor,
      label: 'Overlay color',
    }),
    overlayOpacity: Math.round(opacity),
    textMode,
    topColor: cleanColor(raw.topColor, { label: 'Top color' }),
    bottomColor: cleanColor(raw.bottomColor, { label: 'Bottom color' }),
    statusStripColor: cleanColor(raw.statusStripColor, { label: 'Status bar color' }),
  };
}

export function writeHeaderThemeToCopy(currentCopy, input) {
  const base = asObject(currentCopy);
  const next = {};
  for (const [key, value] of Object.entries(base)) {
    if (!HEADER_THEME_KEY_SET.has(key) && typeof value === 'string') {
      next[key] = value;
    }
  }

  const theme = validateHeaderThemeInput(input);
  next[HEADER_THEME_KEYS.enabled] = theme.enabled ? 'true' : 'false';
  if (theme.imageUrl) next[HEADER_THEME_KEYS.imageUrl] = theme.imageUrl;
  next[HEADER_THEME_KEYS.resizeMode] = theme.resizeMode;
  next[HEADER_THEME_KEYS.overlayColor] = theme.overlayColor;
  next[HEADER_THEME_KEYS.overlayOpacity] = String(theme.overlayOpacity);
  next[HEADER_THEME_KEYS.textMode] = theme.textMode;
  if (theme.topColor) next[HEADER_THEME_KEYS.topColor] = theme.topColor;
  if (theme.bottomColor) next[HEADER_THEME_KEYS.bottomColor] = theme.bottomColor;
  if (theme.statusStripColor) next[HEADER_THEME_KEYS.statusStripColor] = theme.statusStripColor;

  return { copy: next, theme };
}

export function headerHexWithOpacity(hex, opacityPercent) {
  const safeHex = safeColor(hex, '#000000');
  const clamped = Math.max(0, Math.min(100, Number(opacityPercent) || 0));
  const alpha = Math.round((clamped / 100) * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  return `${safeHex}${alpha}`;
}
