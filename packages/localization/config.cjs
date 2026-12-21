'use strict';
const LOCALES = Object.freeze([
  { code: 'en', name: 'English', nativeName: 'English', script: 'Latin' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', script: 'Kannada' },
  { code: 'tcy', name: 'Tulu', nativeName: 'ತುಳು', script: 'Kannada' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', script: 'Devanagari' },
]);
const codes = new Set(LOCALES.map((row) => row.code));
function isLocale(value) {
  return typeof value === 'string' && codes.has(value);
}
function localeFromHeader(value) {
  if (typeof value !== 'string' || value.length > 200) return 'en';
  for (const part of value.split(',')) {
    const code = part.trim().split(';')[0].split('-')[0].toLowerCase();
    if (isLocale(code)) return code;
  }
  return 'en';
}
const FIELDS = Object.freeze({
  product: ['name', 'description'],
  category: ['name'],
  section: ['title', 'subtitle', 'buttonText'],
  home_content: ['title', 'subtitle', 'buttonText', 'description', 'origin'],
  product_option: ['name'],
  ui: ['message'],
  notification: ['title', 'body'],
  store: ['name'],
  home_tab: ['name'],
});
function fieldsFor(entity) {
  return Object.hasOwn(FIELDS, entity) ? FIELDS[entity] : undefined;
}
function placeholders(value) {
  return [
    ...new Set([...value.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)].map((match) => match[1])),
  ].sort();
}
function validateTranslation(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Enter a translation record.');
  if (
    Object.keys(input).some(
      (key) =>
        ![
          'entity',
          'entityId',
          'locale',
          'source',
          'text',
          'status',
          'nativeReviewed',
          'expectedRevision',
          'synonyms',
        ].includes(key),
    )
  )
    throw new Error('Unexpected translation field.');
  const { entity, entityId, locale, source, text } = input;
  const fields = fieldsFor(entity);
  if (
    !fields ||
    typeof entityId !== 'string' ||
    !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$/.test(entityId) ||
    !isLocale(locale) ||
    locale === 'en'
  )
    throw new Error('Choose a valid entity, identifier and translation language.');
  if (
    !source ||
    !text ||
    typeof source !== 'object' ||
    typeof text !== 'object' ||
    Array.isArray(source) ||
    Array.isArray(text)
  )
    throw new Error('Enter source and translated text.');
  for (const group of [source, text])
    for (const [key, value] of Object.entries(group)) {
      if (
        !fields.includes(key) ||
        typeof value !== 'string' ||
        value.length > 10000 ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
      )
        throw new Error('Only the supported text fields can be translated.');
    }
  const keys = Object.keys(text);
  if (
    !keys.length ||
    keys.some(
      (key) =>
        !Object.hasOwn(source, key) ||
        !text[key].trim() ||
        JSON.stringify(placeholders(source[key])) !== JSON.stringify(placeholders(text[key])),
    )
  )
    throw new Error('Keep the original placeholders and provide source text for each translation.');
  const status = input.status ?? 'draft';
  if (!['draft', 'published'].includes(status)) throw new Error('Choose draft or published.');
  if (input.nativeReviewed != null && typeof input.nativeReviewed !== 'boolean')
    throw new Error('Invalid native review flag.');
  if (locale === 'tcy' && status === 'published' && input.nativeReviewed !== true)
    throw new Error('Native Tulu review must be confirmed before publishing.');
  const synonyms = input.synonyms ?? [];
  if (
    !Array.isArray(synonyms) ||
    synonyms.length > 30 ||
    synonyms.some((s) => typeof s !== 'string' || s.trim().length < 2 || s.length > 100)
  )
    throw new Error('Enter at most 30 search terms of 2–100 characters.');
  if (
    input.expectedRevision != null &&
    (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0)
  )
    throw new Error('Invalid translation revision.');
  return {
    entity,
    entityId,
    locale,
    source,
    text,
    status,
    nativeReviewed: input.nativeReviewed === true,
    expectedRevision: input.expectedRevision ?? 0,
    synonyms: [...new Set(synonyms.map((s) => s.normalize('NFC').trim()))],
  };
}
module.exports = {
  LOCALES,
  isLocale,
  localeFromHeader,
  FIELDS,
  fieldsFor,
  placeholders,
  validateTranslation,
};
