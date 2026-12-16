// Kept in app_content.copy, so existing strict section documents and database
// constraints stay compatible. Keys use stable IDs, never translated titles.
const encode = (value) =>
  Array.from(value)
    .map((char) => char.codePointAt(0).toString(16).padStart(6, '0'))
    .join('');
export function sectionHeadingKey(scope, id, field) {
  return `home.sectionHeading.${encode(scope)}.${encode(id)}.${field}`;
}
export function isSectionHeadingImageKey(key) {
  return /^home\.sectionHeading\.[0-9a-f]+\.[0-9a-f]+\.imageUrl$/.test(key);
}
export function sectionHeading(copy, scope, id) {
  const value = (field) => (copy[sectionHeadingKey(scope, id, field)] ?? '').trim();
  const image = value('imageUrl');
  return {
    title: value('title').slice(0, 120),
    subtitle: value('subtitle').slice(0, 300),
    imageUrl: /^https:\/\/\S+$/.test(image) ? image : '',
    showSeeAll: value('showSeeAll') !== 'false',
  };
}
