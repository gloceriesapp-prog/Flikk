import { useAppConfig } from '../../../api/appConfig';

export const QUICK_CATEGORIES_ENABLED_KEY = 'home.quickCategories.enabled';

// Read the raw setting, never translated copy. Existing installs remain on
// until Admin explicitly disables the section.
export function quickCategoriesEnabled(copy: Record<string, string>): boolean {
  return copy[QUICK_CATEGORIES_ENABLED_KEY]?.trim().toLowerCase() !== 'false';
}

export function useQuickCategoriesEnabled(): boolean {
  return quickCategoriesEnabled(useAppConfig().copy);
}
