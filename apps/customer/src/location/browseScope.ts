type Coordinates = { latitude: number; longitude: number } | null;
// Metadata edits are not a new delivery scope. Never round different pins
// together: a small coordinate change can cross a delivery-radius boundary.
export function sameDeliveryCoordinates(first: Coordinates, second: Coordinates): boolean {
  return first === second || (first !== null && second !== null &&
    first.latitude === second.latitude && first.longitude === second.longitude);
}
const GLOBAL_HOME = new Set(['sections', 'festival-greeting', 'festival-section', 'seasonal-section', 'store-types', 'collection-sidebar-v2', 'namma-brands']);
export function isDeliveryBrowseQuery(key: readonly unknown[]): boolean {
  if (key[0] === 'home') return !GLOBAL_HOME.has(String(key[1]));
  return ['category-detail', 'search', 'store-list'].includes(String(key[0]));
}
