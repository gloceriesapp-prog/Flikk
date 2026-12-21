const aliases = { grocery: 'grocery', groceries: 'grocery', fresh: 'fresh', regional: 'regional', udupi: 'regional', meat: 'meat', 'non veg': 'meat', 'non-veg': 'meat', 'meat & fish': 'meat', sweets: 'sweets', dairy: 'dairy', christmas: 'festivals', festivals: 'festivals', festival: 'festivals', navratri: 'festivals' };
const encode = value => Array.from(value).map(char => char.codePointAt(0).toString(16).padStart(6, '0')).join('');
export function quickCategoryBannerIdentity(tab) {
  const name = tab.name.trim().toLowerCase();
  if (tab.id === 'all' || name === 'all' || /^pre[ -]?orders?$/.test(name)) return null;
  if (tab.contentKey && !tab.contentKey.startsWith('custom-')) return tab.contentKey === 'all' ? null : tab.contentKey;
  return aliases[name] || `tab${encode(tab.id)}`;
}
export function quickCategoryBannerKey(tab) {
  const identity = quickCategoryBannerIdentity(tab);
  return identity ? `home.quickCategoryBanner.${identity}.imageUrl` : null;
}
export function isQuickCategoryBannerImageKey(key) {
  return /^home\.quickCategoryBanner\.[a-zA-Z0-9]+\.imageUrl$/.test(key);
}
export function quickCategoryBannerImage(copy, tab) {
  const key = quickCategoryBannerKey(tab);
  const value = key ? copy[key]?.trim() : '';
  return value && /^https:\/\/\S+$/.test(value) ? value : undefined;
}
export function quickCategoryBannerPlaceholder(tab) {
  const identity = quickCategoryBannerIdentity(tab);
  return identity === 'meat' ? 'meat' : ['grocery', 'fresh', 'regional'].includes(identity) ? 'fresh' : 'festival';
}
