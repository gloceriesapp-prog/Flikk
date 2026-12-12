// True only for a photo in our own public image store's products folder, so a
// route that fetches or saves an image URL can't be pointed anywhere else.
export function isOwnProductImage(url: string, base = process.env.R2_PUBLIC_BASE_URL): boolean {
  if (!base || typeof url !== 'string' || url.length > 2048) return false;
  const prefix = `${base.replace(/\/+$/, '')}/products/`;
  return url.startsWith(prefix) && /^[A-Za-z0-9/_.-]+\.webp$/.test(url.slice(prefix.length)) && !url.includes('..');
}
