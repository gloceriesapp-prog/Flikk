import { describe, expect, it } from 'vitest';
import { quickCategoryStatus, reorderQuickRows, sortQuickRows } from '../../../apps/admin/src/lib/homeQuickCategoryEntries';

const row = (name: string, sortOrder: number, quickSortOrder: number | null = null, extra = {}) =>
  ({ name, sortOrder, quickSortOrder, isActive: true, showInQuickCategories: null, ...extra });
const on = { pageEnabled: true, destinationActive: true };

describe('quick category status', () => {
  it('is live when nothing turns it off, including older rows with no setting', () => {
    expect(quickCategoryStatus(row('Fresh', 0), on)).toEqual({ live: true });
  });
  it.each([
    [row('A', 0, 0, { showInQuickCategories: false }), on, 'Switched off'],
    [row('A', 0, 0, { isActive: false }), on, 'Switched off'],
    [row('A', 0), { ...on, pageEnabled: false }, 'Its page is turned off in Page builder'],
    [row('A', 0), { ...on, festivalEnabled: false }, 'The festival tab is switched off'],
    [row('A', 0), { ...on, destinationActive: false }, 'The category it opens is not active'],
  ])('says why it is hidden', (tab, context, reason) => {
    expect(quickCategoryStatus(tab, context)).toEqual({ live: false, reason });
  });
});

describe('quick category order', () => {
  it('follows the quick order the app uses, not only the tab order', () => {
    expect(sortQuickRows([row('Meat', 0, 3), row('Grocery', 5, 0)]).map(item => item.name)).toEqual(['Grocery', 'Meat']);
  });
  it('saves both orders when a live row moves', () => {
    const changed = reorderQuickRows([row('Grocery', 0, 0), row('Fresh', 1, 1)], [row('Udupi', 2)], 1, -1);
    expect(changed.map(item => [item.row.name, item.position])).toEqual([['Fresh', 0], ['Grocery', 1], ['Udupi', 2]]);
  });
  it('does nothing past either end', () => {
    expect(reorderQuickRows([row('Grocery', 0, 0)], [], 0, -1)).toEqual([]);
  });
});
