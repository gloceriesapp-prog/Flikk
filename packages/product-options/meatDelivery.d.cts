export const MEAT_CATEGORY: 'Meat';
export const MEAT_MIN_MINUTES: 45;
export interface MeatDeliveryWindow { category: string; minMinutes: number; maxMinutes: number; note: string | null }
export const DEFAULT_MEAT_WINDOW: Readonly<MeatDeliveryWindow>;
export function isMeatProduct(product: { category?: string | null; name?: string | null }): boolean;
export function withMeatDeliveryWindow(windows?: MeatDeliveryWindow[]): MeatDeliveryWindow[];
