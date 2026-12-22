export interface CategoryTabScrollPosition { offset: number; target: number | null }
// Home's one category row keeps its place here, outside React, so replacing a
// category feed (which remounts the row) cannot reset it.
export const homeCategoryTabPosition: CategoryTabScrollPosition = { offset: 0, target: null };
export function aimHomeCategoryTabs(target: number) { homeCategoryTabPosition.target = target; }
export function categoryTabRestoreOffset(position: CategoryTabScrollPosition, viewportWidth: number, contentWidth: number): number {
  return Math.max(0, Math.min(position.target ?? position.offset, Math.max(0, contentWidth - viewportWidth)));
}
export function recordCategoryTabOffset(position: CategoryTabScrollPosition, offset: number) {
  position.offset = Math.max(0, offset);
  if (position.target !== null && Math.abs(position.offset - position.target) <= 1) position.target = null;
}

export interface CategoryTabFrame { id: string; x: number; width: number }
interface ScrollInput {
  tabs: CategoryTabFrame[]; selectedId: string; offset: number;
  viewportWidth: number; contentWidth: number; revealNeighbours?: boolean;
}

// Selecting a middle tab leaves the viewport still. At either visible edge,
// reveal one more neighbour instead of snapping the selection to the left.
// Programmatic selection only reveals a clipped tab, without advancing a row.
export function categoryTabScrollTarget({ tabs, selectedId, offset, viewportWidth, contentWidth, revealNeighbours = false }: ScrollInput): number | null {
  if (viewportWidth <= 0 || !tabs.length || tabs.some(tab => tab.width <= 0)) return null;
  const maxOffset = Math.max(0, contentWidth - viewportWidth);
  const current = Math.max(0, Math.min(offset, maxOffset));
  const index = tabs.findIndex(tab => tab.id === selectedId);
  if (index < 0 || maxOffset <= 1) return null;
  const selected = tabs[index];
  const right = current + viewportWidth;
  let target = current;
  if (revealNeighbours) {
    const visible = tabs.map((tab, i) => ({ tab, i }))
      .filter(({ tab }) => tab.x >= current - 1 && tab.x + tab.width <= right + 1);
    if (visible.length) {
      const first = visible[0].i;
      const last = visible[visible.length - 1].i;
      const nearLeft = index <= first + 1 && first > 0;
      const nearRight = index >= last - 1 && last < tabs.length - 1;
      const center = selected.x + selected.width / 2;
      // On narrow screens the edge zones can overlap; a middle tap must stay still.
      if (nearLeft && (!nearRight || center < current + viewportWidth / 2 - 1)) {
        target = tabs[Math.max(0, Math.min(first, index) - 1)].x - 12;
      } else if (nearRight && (!nearLeft || center > current + viewportWidth / 2 + 1)) {
        const next = tabs[Math.min(tabs.length - 1, Math.max(last, index) + 1)];
        target = next.x + next.width + 12 - viewportWidth;
      }
    }
  }
  // Covers external selection, partially visible taps and very wide labels.
  if (selected.x < target) target = selected.x;
  else if (selected.x + selected.width > target + viewportWidth) target = selected.x + selected.width - viewportWidth;
  target = Math.max(0, Math.min(target, maxOffset));
  return Math.abs(target - current) > 1 ? target : null;
}
