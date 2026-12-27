// Settings kept inside app_content.copy that have their own admin page. The
// generic App copy page hides them and keeps them as saved: they are JSON or
// ids that its plain text rules (500 characters, no hyphens) would refuse.
export const MANAGED_COPY_PREFIXES = Object.freeze([
  'home.slidingBanners.', 'home.cardRows.', 'home.festivePanel.', 'home.waveBanner.', 'home.tabHeader.', 'home.spotlightCards.', 'home.pageOrder.',
]);

export const isManagedCopyKey = (key) => MANAGED_COPY_PREFIXES.some((prefix) => key.startsWith(prefix));

export function pickCopy(copy, managed) {
  return Object.fromEntries(Object.entries(copy ?? {}).filter(([key]) => isManagedCopyKey(key) === managed));
}
