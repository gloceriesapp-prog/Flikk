import { tabKeyForName } from './homeContent';

export const FESTIVAL_SHORTCUT_SETTINGS = '__festival-shortcut-settings';
export const SWEETS_SHORTCUT_SETUP = '__sweets-shortcut-setup';

// Christmas and Sweets can exist in the app without a home_tabs row.
// Only offer the synthetic editor entry when no real tab already owns it.
export function isFestivalQuickCategoryName(name: string) {
  return tabKeyForName(name) === 'festivals' || /^(navratri|navartri|navaratri)$/i.test(name.trim());
}
export function missingQuickCategoryEntries(tabs: readonly { name: string }[]) {
  return {
    festival: !tabs.some(tab => isFestivalQuickCategoryName(tab.name)),
    sweets: !tabs.some(tab => /^sweets$/i.test(tab.name.trim())),
  };
}

// Whether a quick category is on screen in the customer app, and if not, why.
// These are the app's own rules (screens/home/data/categoryTabs.ts and
// useHomeTabs): admin shows the same answer the app gives.
export interface QuickStatusRow {
  name: string;
  isActive: boolean;
  showInQuickCategories?: boolean | null;
  quickSortOrder?: number | null;
  sortOrder: number;
  quickCategoryId?: string | null;
  quickSubcategoryId?: string | null;
}
export interface QuickStatusContext {
  /** False when the category's page is turned off in Page builder. */
  pageEnabled: boolean;
  /** Set only for the festival row. */
  festivalEnabled?: boolean;
  /** False when the row opens a category that is inactive or gone. */
  destinationActive: boolean;
}
export type QuickStatus = { live: true } | { live: false; reason: string };

export function quickCategoryStatus(row: QuickStatusRow, context: QuickStatusContext): QuickStatus {
  if (!row.isActive || row.showInQuickCategories === false) return { live: false, reason: 'Switched off' };
  if (!context.pageEnabled) return { live: false, reason: 'Its page is turned off in Page builder' };
  if (context.festivalEnabled === false) return { live: false, reason: 'The festival tab is switched off' };
  if (!context.destinationActive) return { live: false, reason: 'The category it opens is not active' };
  return { live: true };
}

/** The order the app draws them in: the quick order first, then the tab order. */
export function sortQuickRows<T extends QuickStatusRow>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => (a.quickSortOrder ?? 999) - (b.quickSortOrder ?? 999)
    || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

/** Moves one live row up or down and returns every row whose stored order must change. */
export function reorderQuickRows<T extends QuickStatusRow>(live: readonly T[], hidden: readonly T[], index: number, step: -1 | 1) {
  const target = index + step;
  if (index < 0 || target < 0 || index >= live.length || target >= live.length) return [];
  const next = [...live];
  [next[index], next[target]] = [next[target], next[index]];
  return [...next, ...hidden]
    .map((row, position) => ({ row, position }))
    .filter(({ row, position }) => row.sortOrder !== position || row.quickSortOrder !== position);
}
