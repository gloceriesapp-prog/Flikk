import type { SendLocation } from './store';
export type ItemType = 'Keys' | 'Gifts' | 'Fragile' | 'Documents' | 'Electronics' | 'Clothes' | 'Food' | 'Other';
export interface SendContact { name: string; phone: string }
export interface SendDetails {
  pickupContact: SendContact; dropContact: SendContact;
  itemType?: ItemType; description: string; buyForMe: boolean; shoppingList: string; budget: string;
  pickupNote: string; dropNote: string; tip: string;
}
export const emptySendDetails = (): SendDetails => ({ pickupContact: { name: '', phone: '' }, dropContact: { name: '', phone: '' }, description: '', buyForMe: false, shoppingList: '', budget: '', pickupNote: '', dropNote: '', tip: '' });
export function detailsError(details: SendDetails): string | null {
  for (const [label, contact] of [['Pickup', details.pickupContact], ['Drop-off', details.dropContact]] as const) {
    if (!contact.name.trim()) return `${label} contact name is required.`;
    if (!/^[6-9]\d{9}$/.test(contact.phone)) return `Enter a valid 10-digit ${label.toLowerCase()} phone number.`;
  }
  if (details.buyForMe && !details.shoppingList.trim()) return 'Add the items you want the rider to buy.';
  if (details.buyForMe && (!Number.isFinite(Number(details.budget)) || Number(details.budget) < 1 || Number(details.budget) > 100000)) return 'Enter a shopping budget between ₹1 and ₹1,00,000.';
  if (details.tip && (!Number.isFinite(Number(details.tip)) || Number(details.tip) < 0 || Number(details.tip) > 10000)) return 'Enter a tip between ₹0 and ₹10,000.';
  return null;
}
// Geographic estimate only. Never present this as a driving route or a fare.
export function approximateDistance(pickup: SendLocation, drop: SendLocation): string {
  const radians = (n: number) => n * Math.PI / 180;
  const a = Math.sin(radians(drop.latitude - pickup.latitude) / 2) ** 2 + Math.cos(radians(pickup.latitude)) * Math.cos(radians(drop.latitude)) * Math.sin(radians(drop.longitude - pickup.longitude) / 2) ** 2;
  const km = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

export function normalizeIndianMobile(value: string): string {
  let digits = value.replace(/\D/g, '');
  if (digits.length === 14 && digits.startsWith('0091')) digits = digits.slice(4);
  else if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  return digits.slice(0, 10);
}
