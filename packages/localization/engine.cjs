'use strict';
const { isLocale } = require('./config.cjs');
const en = require('./locales/en.json');
const dictionaries = {
  en,
  kn: require('./locales/kn.json'),
  tcy: require('./locales/tcy.json'),
  hi: require('./locales/hi.json'),
};
const sourceKeys = new Map(Object.entries(en).map(([key, value]) => [value, key]));
function renderMessage(locale, key, values = {}, fallback = '', overrides) {
  const selected = isLocale(locale) ? locale : 'en';
  const english = Object.hasOwn(en, key) ? en[key] : undefined;
  const source = fallback || english || '';
  const override = overrides && Object.hasOwn(overrides, key) ? overrides[key] : undefined;
  const dict = dictionaries[selected];
  const bundled = Object.hasOwn(dict, key) ? dict[key] : undefined;
  const value =
    (override?.source === source && override.text) ||
    (source === english ? bundled : undefined) ||
    source;
  return String(value).replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (token, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : token,
  );
}
function sourceKey(source) {
  return sourceKeys.get(source);
}
module.exports = { renderMessage, sourceKey, ENGLISH_MESSAGES: en, BUNDLED_MESSAGES: dictionaries };
