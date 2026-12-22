'use strict';
const fs = require('node:fs');
const { placeholders } = require('./config.cjs');
const en = require('./locales/en.json');
let invalid = 0;
const summary = {};
for (const locale of ['kn', 'hi', 'tcy']) {
  const dict = require(`./locales/${locale}.json`);
  const missing = [];
  for (const [key, source] of Object.entries(en)) {
    if (!dict[key]) {
      missing.push({ key, source });
      continue;
    }
    if (JSON.stringify(placeholders(source)) !== JSON.stringify(placeholders(dict[key]))) {
      console.error('Placeholder mismatch', locale, key);
      invalid++;
    }
  }
  for (const key of Object.keys(dict))
    if (!Object.hasOwn(en, key)) {
      console.error('Missing English source', locale, key);
      invalid++;
    }
  summary[locale] = {
    translated: Object.keys(dict).length,
    total: Object.keys(en).length,
    missing: missing.length,
  };
  const output = process.argv.find((arg) => arg.startsWith('--missing='))?.slice(10);
  if (output === locale) fs.writeFileSync(1, JSON.stringify(missing, null, 2) + '\n');
}
if (!process.argv.some((arg) => arg.startsWith('--missing=')))
  console.log(JSON.stringify(summary, null, 2));
if (
  process.argv.includes('--require-complete') &&
  Object.values(summary).some((row) => row.missing)
)
  invalid++;
process.exitCode = invalid ? 1 : 0;
