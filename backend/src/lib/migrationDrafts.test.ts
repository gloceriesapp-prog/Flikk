import { expect, it } from 'vitest';
import { draftProblems } from '../../scripts/migrationDrafts.mjs';

const draft = '-- DRAFT MIGRATION — DO NOT APPLY TO PRODUCTION WITHOUT OWNER APPROVAL.\nSELECT 1;';

it('refuses a new migration marked as a draft', () => {
  expect(draftProblems('20270101000000_x.sql', draft)).toMatch(/20270101000000_x\.sql/);
  expect(draftProblems('20270101000000_x.sql', '-- do not apply yet\nSELECT 1;')).toBeTruthy();
});

it('allows ordinary files and the two that were already applied with that header', () => {
  expect(draftProblems('20270101000000_x.sql', '-- Saves a draft version; publish applies it.\nSELECT 1;')).toBeNull();
  expect(draftProblems('20261221220000_grouped_category_browse_draft.sql', draft)).toBeNull();
  expect(draftProblems('20261222123000_deal_zone.sql', draft)).toBeNull();
});
