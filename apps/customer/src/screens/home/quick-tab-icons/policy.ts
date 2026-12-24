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

// Four full tabs plus half of the fifth, to show the row scrolls.
export const QUICK_TAB_VISIBLE_COUNT = 5;
export function quickTabWidth(viewportWidth: number, count: number): number | undefined {
  if (viewportWidth <= 0 || count <= 0) return undefined;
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
