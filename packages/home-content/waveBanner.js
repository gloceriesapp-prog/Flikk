// Home's wave banner: one full-width promo with wavy edges, a title, a line of
// text and a button. Edited in apps/admin -> /wave-banner and stored in
// app_content.copy (home.waveBanner.*), like the spotlight cards.
import { SPOTLIGHT_TARGET_TYPES, cleanText, targetIdFor } from './spotlightCards.js';

export const WAVE_BANNER_PREFIX = 'home.waveBanner.';
export const WAVE_TITLE_MAX = 48;
export const WAVE_SUBTITLE_MAX = 90;
export const WAVE_BUTTON_MAX = 18;
// Fixed spots on Home; admin also offers every Home section key.
export const WAVE_PLACEMENTS = Object.freeze([
  { id: 'welcome-gifts', label: 'Below the welcome gifts' },
  { id: 'category-cards', label: 'Below the spotlight cards' },
  { id: 'deals-showcase', label: "Below today's best deals" },
]);

const HEX = /^#[0-9A-Fa-f]{6}$/;
const HTTPS = /^https:\/\/\S+$/;
const colour = (value, fallback) => (HEX.test(String(value ?? '').trim()) ? String(value).trim().toUpperCase() : fallback);

function clean(input) {
  const targetType = SPOTLIGHT_TARGET_TYPES.includes(input.targetType) ? input.targetType : 'search';
  const imageUrl = String(input.imageUrl ?? '').trim();
  return {
    enabled: input.enabled === true || input.enabled === 'true',
    title: cleanText(input.title, WAVE_TITLE_MAX),
    subtitle: cleanText(input.subtitle, WAVE_SUBTITLE_MAX),
    buttonLabel: cleanText(input.buttonLabel, WAVE_BUTTON_MAX),
    imageUrl: HTTPS.test(imageUrl) && imageUrl.length <= 500 ? imageUrl : '',
    bgFrom: colour(input.bgFrom, '#4E0F1F'),
    bgTo: colour(input.bgTo, '#97301B'),
    placement: /^[a-zA-Z0-9_-]{1,64}$/.test(String(input.placement ?? '')) ? input.placement : 'welcome-gifts',
    targetType,
    targetId: targetIdFor(targetType, input.targetId),
    targetParentId: targetType === 'subcategory' ? targetIdFor('category', input.targetParentId) : '',
  };
}

const FIELDS = ['enabled', 'title', 'subtitle', 'buttonLabel', 'imageUrl', 'bgFrom', 'bgTo', 'placement', 'targetType', 'targetId', 'targetParentId'];

export function readWaveBanner(copy) {
  const input = Object.fromEntries(FIELDS.map((key) => [key, copy?.[WAVE_BANNER_PREFIX + key]]));
  const banner = clean(input);
  // A destination that is missing its id leaves the banner without a button.
  const broken = banner.targetId === null || banner.targetParentId === null;
  return {
    configured: input.enabled !== undefined,
    ...banner,
    targetId: banner.targetId ?? '',
    targetParentId: banner.targetParentId ?? '',
    buttonLabel: broken ? '' : banner.buttonLabel,
    enabled: banner.enabled && !!banner.title,
  };
}

/** Validates admin input and returns a copy object with the banner written in. */
export function writeWaveBannerToCopy(baseCopy, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid banner.');
  const banner = clean(input);
  if (banner.enabled && !banner.title) throw new Error('The banner needs a title.');
  if (banner.buttonLabel && (banner.targetId === null || banner.targetParentId === null)) throw new Error('Choose where the button should go.');
  if (input.imageUrl && !banner.imageUrl) throw new Error('The picture must be an https:// link.');
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([key, value]) => typeof value === 'string' && !key.startsWith(WAVE_BANNER_PREFIX)));
  for (const key of FIELDS) {
    const value = key === 'enabled' ? String(banner.enabled) : banner[key];
    if (value) next[WAVE_BANNER_PREFIX + key] = value;
  }
  return { copy: next, banner: { ...banner, targetId: banner.targetId ?? '', targetParentId: banner.targetParentId ?? '' } };
}
