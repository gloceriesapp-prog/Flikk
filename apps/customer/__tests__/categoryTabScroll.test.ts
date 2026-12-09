import { categoryTabRestoreOffset, recordCategoryTabOffset, categoryTabScrollTarget, type CategoryTabFrame } from '../src/screens/home/components/categoryTabScroll';
const tabs: CategoryTabFrame[] = Array.from({ length: 10 }, (_, i) => ({ id: String(i), x: i * 73, width: 70 }));
const base = { tabs, offset: 0, viewportWidth: 289, contentWidth: 739, revealNeighbours: true };
it('leaves middle selections still and reveals one neighbour from the penultimate visible tab', () => {
  expect(categoryTabScrollTarget({ ...base, selectedId: '1' })).toBeNull();
  expect(categoryTabScrollTarget({ ...base, selectedId: '2' })).toBe(85);
  expect(categoryTabScrollTarget({ ...base, selectedId: '3' })).toBe(85);
});
it('mirrors the reveal at the left edge after a swipe', () => {
  expect(categoryTabScrollTarget({ ...base, offset: 219, selectedId: '4' })).toBe(134);
  expect(categoryTabScrollTarget({ ...base, offset: 219, selectedId: '3' })).toBe(134);
  expect(categoryTabScrollTarget({ ...base, offset: 219, selectedId: '5' })).toBe(304);
});
it('does not scroll when all tabs fit, or keep dragging at the first or last tab', () => {
  expect(categoryTabScrollTarget({ ...base, selectedId: '0' })).toBeNull();
  expect(categoryTabScrollTarget({ ...base, offset: 450, selectedId: '9' })).toBeNull();
  expect(categoryTabScrollTarget({ ...base, viewportWidth: 800, selectedId: '5' })).toBeNull();
});
it('external changes only reveal a clipped selection, without advancing its neighbours', () => {
  expect(categoryTabScrollTarget({ ...base, selectedId: '2', revealNeighbours: false })).toBeNull();
  expect(categoryTabScrollTarget({ ...base, selectedId: '7', revealNeighbours: false })).toBe(292);
  expect(categoryTabScrollTarget({ ...base, offset: 219, selectedId: '0', revealNeighbours: false })).toBe(0);
});
it.each([360, 430])('keeps the selected tab visible and clamps offsets on a %dpx phone', viewportWidth => {
  for (const offset of [0, 90, 230, 900]) {
    for (const tab of tabs) {
      const target = categoryTabScrollTarget({ ...base, viewportWidth, offset, selectedId: tab.id });
      if (target === null) continue;
      expect(target).toBeGreaterThanOrEqual(0);
      expect(target).toBeLessThanOrEqual(base.contentWidth - viewportWidth);
      expect(tab.x).toBeGreaterThanOrEqual(target);
      expect(tab.x + tab.width).toBeLessThanOrEqual(target + viewportWidth);
    }
  }
});
it('handles variable-width labels and waits for valid measurement', () => {
  const variable = [{ id: 'a', x: 0, width: 100 }, { id: 'b', x: 103, width: 160 }, { id: 'c', x: 266, width: 110 }, { id: 'd', x: 379, width: 120 }];
  expect(categoryTabScrollTarget({ tabs: variable, offset: 0, viewportWidth: 376, contentWidth: 511, selectedId: 'b', revealNeighbours: true })).toBe(103);
  expect(categoryTabScrollTarget({ ...base, viewportWidth: 0, selectedId: '2' })).toBeNull();
  expect(categoryTabScrollTarget({ ...base, selectedId: 'unknown' })).toBeNull();
});

it('retains the final reveal when switching a feed midway through native animation', () => {
  const position = { offset: 0, target: 85 as number | null };
  recordCategoryTabOffset(position, 30);
  expect(position.target).toBe(85);
  // New list/header must open at 85, not the partial animation at 30 or zero.
  expect(categoryTabRestoreOffset(position, 289, 739)).toBe(85);
  recordCategoryTabOffset(position, 85);
  expect(position.target).toBeNull();
  expect(categoryTabRestoreOffset(position, 289, 739)).toBe(85);
  // An actual user drag is retained when returning to the row too.
  recordCategoryTabOffset(position, 147);
  expect(categoryTabRestoreOffset(position, 289, 739)).toBe(147);
});
it('fully exposes the next tab and its curved trailing edge', () => {
  const target = categoryTabScrollTarget({ ...base, selectedId: '2' })!;
  expect(tabs[4].x + tabs[4].width + 12).toBeLessThanOrEqual(target + base.viewportWidth);
  expect(categoryTabRestoreOffset({ offset: 900, target: null }, 430, 739)).toBe(309);
});
