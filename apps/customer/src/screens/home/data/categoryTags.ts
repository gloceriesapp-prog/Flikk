// The small tag on top of a header category tab. Admin → App content lists, per
// tag, the tab names that carry it ("Fresh, Meat"). Nothing listed, no tag.
export const CATEGORY_TAGS = [
  { key: 'home.categoryTabs.tag.sale', label: 'Sale', background: '#E5243B', color: '#FFFFFF' },
  { key: 'home.categoryTabs.tag.trending', label: 'Trending now', background: '#F3E008', color: '#000000' },
  { key: 'home.categoryTabs.tag.new', label: 'New', background: '#3BAB23', color: '#FFFFFF' },
] as const;
export type CategoryTag = (typeof CATEGORY_TAGS)[number];

/** `lists` follows CATEGORY_TAGS. A tab named under two tags takes the first. */
export function categoryTag(tabName: string, lists: readonly string[]): CategoryTag | undefined {
  const name = tabName.trim().toLowerCase();
  return CATEGORY_TAGS.find((_, index) => (lists[index] ?? '').split(',').some(entry => entry.trim().toLowerCase() === name));
}
