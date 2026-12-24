// The website home page layout the founder edits in admin ("Website home"):
// which sections show, in what order, separately for laptops and phones.
// Shared by the backend, admin and website so all three agree on the shape.

export const WEB_BLOCK_TYPES = Object.freeze(['banner', 'categories', 'deals', 'categoryRails', 'category', 'values', 'app']);
export const WEB_DEVICES = Object.freeze(['desktop', 'mobile']);
export const MAX_WEB_BLOCKS = 20;
export const DEFAULT_CATEGORY_BG = '#F4F6FA';

export const DEFAULT_BANNER = Object.freeze({
  eyebrow: 'Before your chai',
  title: 'Your morning, sorted',
  subtitle: 'Milk, curd, bread & eggs at your door',
  buttonLabel: 'Shop now',
  link: '/shop?category=80000000-0000-4000-8000-000000000003',
  imageUrl: '',
  bg: '#F2E2B4',
});

const block = (id, type, extra = {}) => ({ id, type, visible: true, ...extra });
const defaultBlocks = (device) => [
  block('banner', 'banner', { ...DEFAULT_BANNER, visible: device === 'desktop' }),
  block('categories', 'categories'),
  block('deals', 'deals', { title: 'Best deals near you' }),
  block('rails', 'categoryRails'),
  block('values', 'values'),
  ...(device === 'desktop' ? [block('app', 'app')] : []),
];

export function defaultWebHome() {
  return {
    version: 1,
    categoryBg: DEFAULT_CATEGORY_BG,
    mobileAppStrip: true,
    desktop: defaultBlocks('desktop'),
    mobile: defaultBlocks('mobile'),
  };
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(value, name, max, required = false) {
  const result = typeof value === 'string' ? value.trim() : '';
  if (required && !result) throw new Error(`${name} is required.`);
  if (result.length > max) throw new Error(`${name} must be ${max} characters or fewer.`);
  return result;
}
function colour(value, name) {
  if (typeof value !== 'string' || !HEX.test(value)) throw new Error(`${name} must be a colour like #F4F6FA.`);
  return value.toUpperCase();
}

function cleanBlock(input) {
  if (!input || typeof input !== 'object') throw new Error('A section is invalid.');
  const { type } = input;
  if (!WEB_BLOCK_TYPES.includes(type)) throw new Error('Unknown section type.');
  const base = { id: text(input.id, 'Section id', 40, true), type, visible: input.visible !== false };
  if (type === 'deals') return { ...base, title: text(input.title, 'Shelf title', 80, true) };
  if (type === 'category') {
    if (!UUID.test(input.categoryId ?? '')) throw new Error('Choose a category for the category shelf.');
    return { ...base, categoryId: input.categoryId, title: text(input.title, 'Shelf title', 80) };
  }
  if (type !== 'banner') return base;
  // Links stay on this website; images must be https.
  const link = text(input.link, 'Banner link', 300, true);
  // Browsers read "\" as "/" and drop tabs and newlines, so those are refused too.
  if (!/^\/(?!\/)[^\\\s\u0000-\u001f\u007f]*$/.test(link)) throw new Error('Banner link must start with / (a page on this website).');
  const imageUrl = text(input.imageUrl, 'Banner image', 2048);
  if (imageUrl && !/^https:\/\/\S+$/i.test(imageUrl)) throw new Error('Banner image must be an https address.');
  return {
    ...base,
    eyebrow: text(input.eyebrow, 'Banner small heading', 60),
    title: text(input.title, 'Banner title', 80, true),
    subtitle: text(input.subtitle, 'Banner line', 140),
    buttonLabel: text(input.buttonLabel, 'Banner button', 24),
    link,
    imageUrl,
    bg: colour(input.bg, 'Banner background'),
  };
}

/** For saving: throws a readable message on the first problem. */
export function validateWebHome(input) {
  if (!input || typeof input !== 'object') throw new Error('The layout is missing.');
  const result = {
    version: 1,
    categoryBg: colour(input.categoryBg, 'Category background'),
    mobileAppStrip: input.mobileAppStrip !== false,
  };
  for (const device of WEB_DEVICES) {
    const blocks = input[device];
    if (!Array.isArray(blocks)) throw new Error(`The ${device} layout is missing.`);
    if (blocks.length > MAX_WEB_BLOCKS) throw new Error(`Use at most ${MAX_WEB_BLOCKS} sections per screen.`);
    result[device] = blocks.map(cleanBlock);
    if (new Set(result[device].map((b) => b.id)).size !== blocks.length) throw new Error('Section ids must be unique.');
  }
  return result;
}

/** For reading: never throws. Bad sections are dropped; no layout means the default one. */
export function readWebHome(input) {
  const fallback = defaultWebHome();
  if (!input || typeof input !== 'object') return fallback;
  const result = {
    version: 1,
    categoryBg: HEX.test(input.categoryBg ?? '') ? input.categoryBg : fallback.categoryBg,
    mobileAppStrip: input.mobileAppStrip !== false,
  };
  for (const device of WEB_DEVICES) {
    result[device] = Array.isArray(input[device])
      ? input[device].slice(0, MAX_WEB_BLOCKS).flatMap((b) => {
          try {
            return [cleanBlock(b)];
          } catch {
            return [];
          }
        })
      : fallback[device];
  }
  return result;
}
