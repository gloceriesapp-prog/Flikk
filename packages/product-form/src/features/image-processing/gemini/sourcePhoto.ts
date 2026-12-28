/** Only the configured public product-image host; never arbitrary remote URLs. */
export function safeProductPhotoUrl(value: string, publicBase = 'https://images.gloceries.com') {
  try {
    const url = new URL(value), base = new URL(publicBase);
    return url.protocol === 'https:' && url.origin === base.origin && !url.username && !url.password &&
      !url.search && !url.hash && url.pathname.startsWith('/products/') ? url.href : null;
  } catch { return null; }
}
