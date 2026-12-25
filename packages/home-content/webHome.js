// The website home page layout the founder edits in admin ("Website home"):
// which sections show, in what order, separately for laptops and phones.
// Shared by the backend, admin and website so all three agree on the shape.

export const WEB_BLOCK_TYPES = Object.freeze(['banner', 'categories', 'brands', 'promos', 'deals', 'categoryRails', 'category', 'values', 'app']);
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

export const MAX_PROMO_CARDS = 8;
const shelf = (id) => `/shop?category=80000000-0000-4000-8000-00000000000${id}`;
export const DEFAULT_PROMOS = Object.freeze([
  { title: 'Snack time', subtitle: 'Biscuits, namkeen and something with chai', buttonLabel: 'Shop now', link: shelf(8), imageUrl: '/images/cat_snack_time.jpg', bg: '#7A2E1D' },
  { title: 'Restock the kitchen', subtitle: 'Rice, atta, dal and the daily staples', buttonLabel: 'Shop now', link: shelf(4), imageUrl: '/images/cat_kitchen_restock.jpg', bg: '#1F4D3A' },
  { title: 'Home care', subtitle: 'The things you only notice when they run out', buttonLabel: 'Shop now', link: '/categories', imageUrl: '/images/cat_home_essentials.jpg', bg: '#16264A' },
]);

const block = (id, type, extra = {}) => ({ id, type, visible: true, ...extra });
const defaultBlocks = (device) => [
  block('banner', 'banner', { ...DEFAULT_BANNER, visible: device === 'desktop' }),
  block('categories', 'categories'),
  block('brands', 'brands', { title: 'Featured favourites' }),
  block('promos', 'promos', { title: 'Picks for today', cards: DEFAULT_PROMOS.map((card) => ({ ...card })) }),
  block('deals', 'deals', { title: 'Best deals near you' }),
  block('rails', 'categoryRails'),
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

// Links stay on this website.
function sitePath(value, name) {
  const link = text(value, name, 300, true);
  // Browsers read "\" as "/" and drop tabs and newlines, so those are refused too.
  if (!/^\/(?!\/)[^\\\s\u0000-\u001f\u007f]*$/.test(link)) throw new Error(`${name} must start with / (a page on this website).`);
  return link;
}
// Uploaded pictures are https; the built-in ones live under /images/.
function picture(value, name) {
  const url = text(value, name, 2048);
  if (url && !/^(https:\/\/\S+|\/images\/[\w.-]+)$/i.test(url)) throw new Error(`${name} must be an https address.`);
  return url;
}
function cleanCard(input) {
  return {
    title: text(input?.title, 'Card title', 60, true),
    // Named on a tag in the card's corner; blank shows no tag.
    sponsor: text(input?.sponsor, 'Powered by', 24),
    subtitle: text(input?.subtitle, 'Card line', 90),
    buttonLabel: text(input?.buttonLabel, 'Card button', 24),
    link: sitePath(input?.link, 'Card link'),
    imageUrl: picture(input?.imageUrl, 'Card picture'),
    bg: colour(input?.bg, 'Card colour'),
  };
}

function cleanBlock(input) {
  if (!input || typeof input !== 'object') throw new Error('A section is invalid.');
  const { type } = input;
  if (!WEB_BLOCK_TYPES.includes(type)) throw new Error('Unknown section type.');
  const base = { id: text(input.id, 'Section id', 40, true), type, visible: input.visible !== false };
  if (type === 'brands') return { ...base, title: text(input.title, 'Section title', 80, true) };
  if (type === 'promos') {
    const cards = Array.isArray(input.cards) ? input.cards : [];
    if (!cards.length || cards.length > MAX_PROMO_CARDS) throw new Error(`Add 1 to ${MAX_PROMO_CARDS} promo cards.`);
    return { ...base, title: text(input.title, 'Section title', 80, true), cards: cards.map(cleanCard) };
  }
  if (type === 'deals') return { ...base, title: text(input.title, 'Shelf title', 80, true) };
  if (type === 'category') {
    if (!UUID.test(input.categoryId ?? '')) throw new Error('Choose a category for the category shelf.');
    return { ...base, categoryId: input.categoryId, title: text(input.title, 'Shelf title', 80) };
  }
  if (type !== 'banner') return base;
  const link = sitePath(input.link, 'Banner link');
  const imageUrl = picture(input.imageUrl, 'Banner image');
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
