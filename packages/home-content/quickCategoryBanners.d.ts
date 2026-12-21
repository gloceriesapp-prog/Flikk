export interface QuickCategoryBannerTab { id: string; name: string; contentKey?: string }
export function quickCategoryBannerIdentity(tab: QuickCategoryBannerTab): string | null;
export function quickCategoryBannerKey(tab: QuickCategoryBannerTab): string | null;
export function isQuickCategoryBannerImageKey(key: string): boolean;
export function quickCategoryBannerImage(copy: Record<string, string>, tab: QuickCategoryBannerTab): string | undefined;
export function quickCategoryBannerPlaceholder(tab: QuickCategoryBannerTab): 'fresh' | 'meat' | 'festival';
