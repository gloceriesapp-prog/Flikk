// Shared contract + validation for Home's small spotlight card row
// (104×133pt cards under the header / welcome row in apps/customer, edited in
// apps/admin -> /spotlight-cards).
//
// Stored inside app_content.copy as dotted keys (home.spotlightCards.*) so it
// works immediately over existing GET /app-config with zero DB migration or
// backend deploy, while staying well within app_content's key/length limits.

export const SPOTLIGHT_KEY_PREFIX = 'home.spotlightCards.';
export const MAX_SPOTLIGHT_CARDS = 12;
export const SPOTLIGHT_TITLE_MAX = 40;
export const SPOTLIGHT_TARGET_TYPES = Object.freeze(['category', 'subcategory', 'home_tab', 'home_section', 'deal_zone', 'search', 'store_tab']);
export const SPOTLIGHT_IMAGE_FITS = Object.freeze(['contain', 'cover']);
export const SPOTLIGHT_TEXT_THEMES = Object.freeze(['dark', 'light']);

export const DEFAULT_SPOTLIGHT_PRESETS = Object.freeze([
  { id: 'gold', label: 'Sunny Gold', bgFrom: '#FFD131', bgTo: '#FFB400', textTheme: 'dark' },
  { id: 'blue', label: 'Deep Blue', bgFrom: '#002F6C', bgTo: '#0A5EB0', textTheme: 'light' },
  { id: 'orange', label: 'Warm Orange', bgFrom: '#B84A00', bgTo: '#EE6C12', textTheme: 'light' },
  { id: 'aqua', label: 'Fresh Aqua', bgFrom: '#B2E2E8', bgTo: '#D8F0F2', textTheme: 'dark' },
  { id: 'lavender', label: 'Soft Lavender', bgFrom: '#F1E4F7', bgTo: '#E3CDEE', textTheme: 'dark' },
  { id: 'mint', label: 'Fresh Mint', bgFrom: '#DDF2DC', bgTo: '#BFE4BC', textTheme: 'dark' },
  { id: 'berry', label: 'Berry Rose', bgFrom: '#9E143B', bgTo: '#D42E5C', textTheme: 'light' },
]);

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const HTTPS_RE = /^https:\/\/\S+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_RE = /^[a-zA-Z0-9_-]{1,48}$/;

// What each destination needs: a category, subcategory or quick-tab id, or a
// Home section key. The other destinations need nothing.
export function targetIdFor(type, value) {
  const id = typeof value === 'string' ? value.trim() : '';
  if (type === 'category' || type === 'subcategory') return UUID_RE.test(id) ? id : null;
  if (type === 'home_tab' || type === 'home_section') return ID_RE.test(id) ? id : null;
  return '';
}

/** A card title over two lines, split where the longer line is shortest. */
export function twoLineTitle(title) {
  const words = String(title ?? '').trim().split(/\s+/);
  let best = words.join(' ');
  let longest = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const first = words.slice(0, i).join(' ');
    const second = words.slice(i).join(' ');
    // On a tie the later split wins, so the first line is the longer one.
    if (Math.max(first.length, second.length) <= longest) {
      longest = Math.max(first.length, second.length);
      best = `${first}\n${second}`;
    }
  }
  return best;
}

export function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, max);
}

function cleanHex(value, fallback) {
  return typeof value === 'string' && HEX_RE.test(value.trim()) ? value.trim().toUpperCase() : fallback;
}

function cleanHttps(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length <= 500 && HTTPS_RE.test(trimmed) ? trimmed : '';
}

export function isSpotlightCardKey(key) {
  return typeof key === 'string' && key.startsWith(SPOTLIGHT_KEY_PREFIX);
}

/**
 * Safely reads spotlight card settings from `app_content.copy`.
 * `configured` is true once the admin has explicitly saved cards (or toggled
 * the row off), letting the customer app fall back to live categories until then.
 */
export function readSpotlightCards(copy = {}) {
  const safeCopy = copy && typeof copy === 'object' && !Array.isArray(copy) ? copy : {};
  const rawEnabled = safeCopy[`${SPOTLIGHT_KEY_PREFIX}enabled`];
  const rawCount = safeCopy[`${SPOTLIGHT_KEY_PREFIX}count`];
  const hasExplicitConfig = rawEnabled === 'true' || rawEnabled === 'false' || rawCount !== undefined;
  const parsedCount = Number.parseInt(String(rawCount ?? '0'), 10);
  const count = Number.isFinite(parsedCount) && parsedCount > 0 ? Math.min(parsedCount, MAX_SPOTLIGHT_CARDS) : 0;

  const cards = [];
  for (let i = 0; i < count; i += 1) {
    const p = `${SPOTLIGHT_KEY_PREFIX}${i}.`;
    const title = cleanText(safeCopy[`${p}title`], SPOTLIGHT_TITLE_MAX);
    const imageUrl = cleanHttps(safeCopy[`${p}imageUrl`]);
    if (!title || !imageUrl) continue;

    const rawId = typeof safeCopy[`${p}id`] === 'string' ? safeCopy[`${p}id`].trim() : '';
    const preset = DEFAULT_SPOTLIGHT_PRESETS[i % DEFAULT_SPOTLIGHT_PRESETS.length];
    const targetType = SPOTLIGHT_TARGET_TYPES.includes(safeCopy[`${p}targetType`]) ? safeCopy[`${p}targetType`] : 'category';
    const targetId = targetIdFor(targetType, safeCopy[`${p}targetId`]);
    // A subcategory page also needs its parent category.
    const parent = targetType === 'subcategory' ? targetIdFor('category', safeCopy[`${p}targetParentId`]) : '';
    if (targetId === null || parent === null) continue;

    cards.push({
      id: ID_RE.test(rawId) ? rawId : `card-${i}`,
      title,
      imageUrl,
      logoUrl: cleanHttps(safeCopy[`${p}logoUrl`]),
      bgFrom: cleanHex(safeCopy[`${p}bgFrom`], preset.bgFrom),
      bgTo: cleanHex(safeCopy[`${p}bgTo`], preset.bgTo),
      textTheme: SPOTLIGHT_TEXT_THEMES.includes(safeCopy[`${p}textTheme`]) ? safeCopy[`${p}textTheme`] : preset.textTheme,
      imageFit: SPOTLIGHT_IMAGE_FITS.includes(safeCopy[`${p}imageFit`]) ? safeCopy[`${p}imageFit`] : 'contain',
      showOverlay: safeCopy[`${p}showOverlay`] !== 'false',
      targetType,
      targetId,
      targetParentId: parent,
      targetLabel: cleanText(safeCopy[`${p}targetLabel`], SPOTLIGHT_TITLE_MAX) || title,
      enabled: safeCopy[`${p}enabled`] !== 'false',
    });
  }

  return {
    configured: hasExplicitConfig,
    enabled: rawEnabled !== 'false',
    heading: cleanText(safeCopy[`${SPOTLIGHT_KEY_PREFIX}heading`], SPOTLIGHT_TITLE_MAX),
    cards,
  };
}

/**
 * Validates and normalizes admin input for saving spotlight cards.
 * Throws a plain Error with a founder-readable message on invalid input.
 */
export function validateSpotlightCardsConfig(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Invalid spotlight cards payload.');
  }
  const enabled = input.enabled !== false;
  if (!Array.isArray(input.cards)) throw new Error('Cards must be a list.');
  if (input.cards.length > MAX_SPOTLIGHT_CARDS) {
    throw new Error(`Add at most ${MAX_SPOTLIGHT_CARDS} spotlight cards.`);
  }

  const seenIds = new Set();
  const cards = input.cards.map((raw, index) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error(`Card #${index + 1} is invalid.`);
    }
    const label = `Card #${index + 1}`;
    const title = cleanText(raw.title, SPOTLIGHT_TITLE_MAX);
    if (!title) throw new Error(`${label} needs a title.`);

    const imageUrl = cleanHttps(raw.imageUrl);
    if (!imageUrl) throw new Error(`${label} needs an https:// image URL.`);

    const logoUrl = cleanHttps(raw.logoUrl);
    if (raw.logoUrl && !logoUrl) throw new Error(`${label} needs an https:// logo URL.`);

    const preset = DEFAULT_SPOTLIGHT_PRESETS[index % DEFAULT_SPOTLIGHT_PRESETS.length];
    const bgFrom = typeof raw.bgFrom === 'string' && raw.bgFrom.trim() ? raw.bgFrom.trim().toUpperCase() : preset.bgFrom;
    const bgTo = typeof raw.bgTo === 'string' && raw.bgTo.trim() ? raw.bgTo.trim().toUpperCase() : preset.bgTo;
    if (!HEX_RE.test(bgFrom) || !HEX_RE.test(bgTo)) {
      throw new Error(`${label} background colours must be 6-digit hex values like #FFD131.`);
    }

    const textTheme = raw.textTheme ?? preset.textTheme;
    if (!SPOTLIGHT_TEXT_THEMES.includes(textTheme)) throw new Error(`${label} has an invalid text colour mode.`);

    const imageFit = raw.imageFit ?? 'contain';
    if (!SPOTLIGHT_IMAGE_FITS.includes(imageFit)) throw new Error(`${label} has an invalid image fit mode.`);

    const targetType = raw.targetType ?? 'category';
    if (!SPOTLIGHT_TARGET_TYPES.includes(targetType)) throw new Error(`${label} has an invalid tap destination.`);

    const targetId = targetIdFor(targetType, raw.targetId);
    if (targetId === null) throw new Error(`${label} needs a ${targetType.replace('home_', '').replace('_', ' ')} destination.`);
    const targetParentId = targetType === 'subcategory' ? targetIdFor('category', raw.targetParentId) : '';
    if (targetParentId === null) throw new Error(`${label} needs a subcategory destination.`);

    let id = typeof raw.id === 'string' && ID_RE.test(raw.id.trim()) ? raw.id.trim() : `card-${index + 1}`;
    if (seenIds.has(id)) id = `${id.slice(0, 42)}-${index}`;
    seenIds.add(id);

    return {
      id,
      title,
      imageUrl,
      logoUrl,
      bgFrom,
      bgTo,
      textTheme,
      imageFit,
      showOverlay: raw.showOverlay !== false,
      targetType,
      targetId,
      targetParentId,
      targetLabel: cleanText(raw.targetLabel, SPOTLIGHT_TITLE_MAX) || title,
      enabled: raw.enabled !== false,
    };
  });

  return { enabled, heading: cleanText(input.heading, SPOTLIGHT_TITLE_MAX), cards };
}

/**
 * Writes validated spotlight card settings into a cloned `app_content.copy`
 * object, clearing stale card keys and preserving all unrelated copy keys.
 */
export function writeSpotlightCardsToCopy(baseCopy, input) {
  const normalized = validateSpotlightCardsConfig(input);
  const next = {};
  if (baseCopy && typeof baseCopy === 'object' && !Array.isArray(baseCopy)) {
    for (const [key, value] of Object.entries(baseCopy)) {
      if (typeof value === 'string' && !isSpotlightCardKey(key)) next[key] = value;
    }
  }
  next[`${SPOTLIGHT_KEY_PREFIX}enabled`] = normalized.enabled ? 'true' : 'false';
  next[`${SPOTLIGHT_KEY_PREFIX}count`] = String(normalized.cards.length);
  if (normalized.heading) next[`${SPOTLIGHT_KEY_PREFIX}heading`] = normalized.heading;
  normalized.cards.forEach((card, index) => {
    const p = `${SPOTLIGHT_KEY_PREFIX}${index}.`;
    next[`${p}id`] = card.id;
    next[`${p}title`] = card.title;
    next[`${p}imageUrl`] = card.imageUrl;
    if (card.logoUrl) next[`${p}logoUrl`] = card.logoUrl;
    next[`${p}bgFrom`] = card.bgFrom;
    next[`${p}bgTo`] = card.bgTo;
    next[`${p}textTheme`] = card.textTheme;
    next[`${p}imageFit`] = card.imageFit;
    next[`${p}showOverlay`] = card.showOverlay ? 'true' : 'false';
    next[`${p}targetType`] = card.targetType;
    if (card.targetId) next[`${p}targetId`] = card.targetId;
    if (card.targetParentId) next[`${p}targetParentId`] = card.targetParentId;
    next[`${p}targetLabel`] = card.targetLabel;
    next[`${p}enabled`] = card.enabled ? 'true' : 'false';
  });
  return { copy: next, config: normalized };
}
