export const ROOT_PROMOTION_PREFIX = 'app.rootPromotion.';
export function readRootPromotion(copy) {
  const get = key => typeof copy?.[ROOT_PROMOTION_PREFIX + key] === 'string' ? copy[ROOT_PROMOTION_PREFIX + key].trim() : '';
  if (get('enabled') !== 'true') return null;
  const id = get('campaignId'), imageUrl = get('imageUrl'), buttonUrl = get('buttonUrl');
  const secure = value => { try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; } };
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id) || !secure(imageUrl) || (buttonUrl && !secure(buttonUrl))) return null;
  return { id, imageUrl, buttonUrl, title: get('title') || 'Gloceries special', buttonLabel: get('buttonLabel') || 'Explore now' };
}
