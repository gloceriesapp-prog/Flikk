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
