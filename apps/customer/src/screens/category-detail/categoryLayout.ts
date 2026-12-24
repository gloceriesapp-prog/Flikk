export const CATEGORY_RAIL_ITEM_HEIGHT = 108;
export function categoryRailWidth(viewportWidth: number): number {
  return Math.max(70, Math.min(86, Math.round(viewportWidth * 0.2)));
}
