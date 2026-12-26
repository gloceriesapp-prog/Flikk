// A file marked "do not apply" must not sit in migrations/: everything listed in
// the manifest gets applied. Keep drafts elsewhere until they are approved.

// Applied to production on 2026-12-22 with the draft header still in place.
// Their checksums are in the ledger, so the files cannot be edited or moved.
const APPLIED_WITH_HEADER = new Set([
  '20261221220000_grouped_category_browse_draft.sql',
  '20261222123000_deal_zone.sql',
]);

export function draftProblems(file, sql) {
  if (APPLIED_WITH_HEADER.has(file)) return null;
  return /^\s*--.*\bdo not apply\b/im.test(sql)
    ? `${file} is marked "do not apply". Move it out of backend/migrations until it is approved.`
    : null;
}
