import { Platform } from 'react-native';
// All platforms render the same dp canvas; a 3x file is enough for this strip.
export const QUICK_TAB_ICON_DP = 34;
export const QUICK_TAB_ICON_PX = 132;
export const QUICK_TAB_LABEL_GAP = 4;
export const QUICK_TAB_LABEL_SP = 12;
export const QUICK_TAB_ICON_SPACING = 16;

// Enable only once the zone's Image Transformations route has been verified.
// Never rewrite private/signed, third-party, SVG or already transformed URLs.
export function quickTabIconUri(uri: string, resizingEnabled = false): string {
  if (!resizingEnabled) return uri;
  try {
    const url = new URL(uri);
    if (
      url.protocol !== 'https:' ||
      url.hostname !== 'images.gloceries.com' ||
      url.port ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname.startsWith('/cdn-cgi/') ||
      !/\.(png|webp|jpe?g)$/i.test(url.pathname)
    )
      return uri;
    return `${url.origin}/cdn-cgi/image/width=132,height=132,fit=contain,quality=80,format=webp${url.pathname}`;
  } catch {
    return uri;
  }
}

// Android: a 68 x 60 dp tile with a 4 dp gap, five across a 360 dp screen,
// growing with the screen inside these limits.
export const ANDROID_QUICK_TAB = {
  gap: 4, radius: 16, minSlot: 64, maxSlot: 84,
  iconArea: 40, iconTop: 12, icon: 28, tagHeight: 12, underlineHeight: 2,
  active: 'rgba(255,255,255,0.45)', inactive: 'rgba(255,255,255,0.28)',
} as const;

// Elsewhere: five full tabs plus half of the sixth, to show the row scrolls.
export const QUICK_TAB_VISIBLE_COUNT = 5;
export function quickTabWidth(viewportWidth: number, count: number): number | undefined {
  if (viewportWidth <= 0 || count <= 0) return undefined;
  if (Platform.OS === 'android') {
    const { minSlot, maxSlot } = ANDROID_QUICK_TAB;
    return Math.min(maxSlot, Math.max(minSlot, viewportWidth / QUICK_TAB_VISIBLE_COUNT));
  }
  return viewportWidth / (count > QUICK_TAB_VISIBLE_COUNT ? QUICK_TAB_VISIBLE_COUNT + 0.5 : count);
}

// Keep slot snapping within the real content bounds. The last stop may be a
// half-slot because the viewport includes the next tab's preview.
export function quickTabScrollOffset(offset: number, viewportWidth: number, count: number): number {
  const slot = quickTabWidth(viewportWidth, count);
  if (!slot) return 0;
  const maxOffset = Math.max(0, count * slot - viewportWidth);
  return Math.max(0, Math.min(Math.round(offset / slot) * slot, maxOffset));
}
