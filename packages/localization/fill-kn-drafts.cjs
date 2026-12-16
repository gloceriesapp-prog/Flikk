'use strict';
// Fills an Admin → Translations export (entity product, locale kn) with the
// unreviewed drafts in drafts/kn-product-names.json, matched by exact English
// name. Output is an import file of drafts only: publish after review in Admin.
//   node packages/localization/fill-kn-drafts.cjs gloceries-product-kn.json > import.json
const fs = require('fs');
const path = require('path');
const { validateTranslation } = require('./config.cjs');
const { names } = require('./drafts/kn-product-names.json');

function fill(exported) {
  const rows = Array.isArray(exported) ? exported : exported.records;
  const records = [];
  const missing = [];
  for (const row of rows) {
    if (row.entity !== 'product' || row.locale !== 'kn') continue;
    const kannada = names[row.source?.name];
    if (!kannada) { missing.push(row.source?.name); continue; }
    records.push(validateTranslation({ ...row, text: { name: kannada }, status: 'draft', nativeReviewed: false }));
  }
  return { records, missing };
}

if (require.main === module) {
  const file = process.argv[2];
  if (!file) { console.error('Usage: node fill-kn-drafts.cjs <admin export.json>'); process.exit(1); }
  const { records, missing } = fill(JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')));
  process.stdout.write(JSON.stringify({ schemaVersion: 1, records }, null, 2) + '\n');
  console.error(`Filled ${records.length} drafts. No draft for ${missing.length}: ${missing.slice(0, 20).join(' | ')}`);
}
module.exports = { fill };
