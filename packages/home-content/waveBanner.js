// Home's wave banner: one picture, shown at the phone's full width with its own
// height. Uploaded in apps/admin -> /wave-banner and stored in app_content.copy
// (home.waveBanner.*).
export const WAVE_BANNER_PREFIX = 'home.waveBanner.';
// Narrower pictures blur on a phone; taller ones than this fill more than the screen.
export const WAVE_MIN_WIDTH = 720;
export const WAVE_MAX_HEIGHT_RATIO = 2;
const MAX_PIXELS = 8000;

const HTTPS = /^https:\/\/\S+$/;
const pixels = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 && number <= MAX_PIXELS ? number : 0;
};

/** Why a picture of this size cannot be used, or '' when it can. */
export function waveSizeError(width, height) {
  if (!pixels(width) || !pixels(height)) return `The picture must be at most ${MAX_PIXELS} px on each side.`;
  if (width < WAVE_MIN_WIDTH) return `The picture is ${width} px wide. Use one at least ${WAVE_MIN_WIDTH} px wide.`;
  if (height > width * WAVE_MAX_HEIGHT_RATIO) return 'The picture is too tall. Its height can be at most twice its width.';
  return '';
}

function clean(input) {
  const imageUrl = String(input.imageUrl ?? '').trim();
  return {
    enabled: input.enabled === true || input.enabled === 'true',
    imageUrl: HTTPS.test(imageUrl) && imageUrl.length <= 500 ? imageUrl : '',
    width: pixels(input.width),
    height: pixels(input.height),
    placement: /^[a-zA-Z0-9_-]{1,64}$/.test(String(input.placement ?? '')) ? input.placement : 'welcome-gifts',
  };
}

const FIELDS = ['enabled', 'imageUrl', 'width', 'height', 'placement'];
const usable = (banner) => !!banner.imageUrl && !waveSizeError(banner.width, banner.height);

export function readWaveBanner(copy) {
  const banner = clean(Object.fromEntries(FIELDS.map((key) => [key, copy?.[WAVE_BANNER_PREFIX + key]])));
  return { ...banner, enabled: banner.enabled && usable(banner) };
}

/** Validates admin input and returns a copy object with the banner written in. */
export function writeWaveBannerToCopy(baseCopy, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid banner.');
  const banner = clean(input);
  if (input.imageUrl && !banner.imageUrl) throw new Error('The picture must be an https:// link.');
  if (banner.imageUrl) {
    const problem = waveSizeError(banner.width, banner.height);
    if (problem) throw new Error(problem);
  } else if (banner.enabled) throw new Error('Upload a picture first.');
  // Dropping the whole prefix also removes settings from the older text banner.
  const next = Object.fromEntries(Object.entries(baseCopy ?? {}).filter(([key, value]) => typeof value === 'string' && !key.startsWith(WAVE_BANNER_PREFIX)));
  if (banner.imageUrl) for (const key of FIELDS) next[WAVE_BANNER_PREFIX + key] = String(banner[key]);
  return { copy: next, banner };
}
