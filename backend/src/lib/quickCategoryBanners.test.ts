import { expect, it, vi } from 'vitest';
import { quickCategoryBannerKey, quickCategoryBannerImage, quickCategoryBannerPlaceholder } from '../../../packages/home-content/quickCategoryBanners.js';
import { validateAppContentInput } from '../../../apps/admin/src/lib/appContentValidation';
import { saveHeadingChanges } from '../../../apps/admin/src/features/section-headings/saveHeadingChanges';
const fresh = { id: 'uuid-fresh', name: 'Fresh', contentKey: 'fresh' };
const url = 'https://images.gloceries.com/banners/fresh.webp';
it('does not allow a banner on All or the separate preorder destination', () => {
  expect(quickCategoryBannerKey({ id: 'all', name: 'All' })).toBeNull();
  expect(quickCategoryBannerKey({ id: 'preorder', name: 'Pre-order' })).toBeNull();
});
it('shares stable identities across managed, synthetic and renamed tabs', () => {
  expect(quickCategoryBannerKey(fresh)).toBe(quickCategoryBannerKey({ ...fresh, name: 'Fresh picks' }));
  expect(quickCategoryBannerKey({ id: 'builtin-udupi', name: 'Udupi', contentKey: 'regional' })).toBe(quickCategoryBannerKey({ id: 'real-id', name: 'Regional' }));
  const custom = { id: 'stable-id', name: 'Household' };
  expect(quickCategoryBannerKey(custom)).toBe(quickCategoryBannerKey({ ...custom, name: 'Home needs', contentKey: 'custom-stable-id' }));
});
it('keeps each tab image separate and ignores unsafe or absent overrides', () => {
  const key = quickCategoryBannerKey(fresh)!;
  expect(quickCategoryBannerImage({ [key]: url }, fresh)).toBe(url);
  expect(quickCategoryBannerImage({ [key]: url }, { id: 'meat', name: 'Non Veg' })).toBeUndefined();
  expect(quickCategoryBannerImage({ [key]: 'javascript:alert(1)' }, fresh)).toBeUndefined();
  expect(quickCategoryBannerImage({}, fresh)).toBeUndefined();
  expect(quickCategoryBannerPlaceholder(fresh)).toBe('fresh');
});
it('validates image settings before an Admin save', () => {
  const key = quickCategoryBannerKey(fresh)!;
  const input = { aboutTitle: 'About', aboutBody: '', copy: { [key]: url } };
  expect(validateAppContentInput(input).copy[key]).toBe(url);
  expect(() => validateAppContentInput({ ...input, copy: { [key]: 'javascript:bad' } })).toThrow(/https/);
});
it('saves only the banner override with a revision fence, preserving every other setting', async () => {
  const key = quickCategoryBannerKey(fresh)!;
  const snapshot = { updatedAt: '2026-12-13T10:00:00Z', aboutTitle: 'About', copy: { 'keep.other': 'unchanged' } };
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify(snapshot))).mockResolvedValueOnce(new Response('{}'));
  await saveHeadingChanges({ [key]: url }, request);
  const options = request.mock.calls[1]![1]!;
  expect(options.headers).toMatchObject({ 'X-Content-Revision': snapshot.updatedAt });
  expect(JSON.parse(options.body as string)).toEqual({ ...snapshot, copy: { ...snapshot.copy, [key]: url } });
});
