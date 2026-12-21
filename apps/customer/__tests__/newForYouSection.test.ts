import { withNewForYouSection } from '../../../packages/home-content/newForYouSection.js';
import { resolveAllTabSections } from '../src/screens/home/sections/allTabLayout';
const row = (key: string, sortIndex = 0, title: string | null = null) => ({
  key, title, sortIndex, enabled: true, subtitle: null, bgColor: null, displayLayout: null,
});
const create = () => row('new-for-you');
it('inserts after Everything you need, falling back to grouped categories', () => {
  expect(withNewForYouSection([row('a'), row('custom-title', 1, 'Everything you need'), row('b')], create)
    .map(s => s.key)).toEqual(['a', 'custom-title', 'new-for-you', 'b']);
  expect(resolveAllTabSections([row('category-sections'), row('trending', 1)]).map(s => s.key))
    .toEqual(['custom-recommended', 'category-sections', 'new-for-you', 'trending']);
});
it('honours saved position and disabled or expired rows without recreating the card', () => {
  const saved = [row('new-for-you'), row('category-sections', 10)];
  expect(withNewForYouSection(saved, create)).toBe(saved);
  expect(resolveAllTabSections(saved).map(s => s.key)).toEqual(['custom-recommended', 'new-for-you', 'category-sections']);
  expect(resolveAllTabSections([{ ...saved[0], enabled: false }, saved[1]]).map(s => s.key))
    .toEqual(['custom-recommended', 'category-sections']);
});
it('handles empty layouts and inserts before the footer when there are no categories', () => {
  expect(withNewForYouSection([], create)).toEqual([create()]);
  expect(withNewForYouSection([row('trending'), row('brand-footer')], create).map(s => s.key))
    .toEqual(['trending', 'new-for-you', 'brand-footer']);
});
