import type { ApiAddress } from '../../api/addresses';

// Before payment the delivery address must be one the rider can deliver to:
// an exact map pin, the house/street details typed in, and who to ask for.
// (Same rule as the server's checkout check, ADDRESS_INCOMPLETE.)
export type AddressIssue = 'missing' | 'incomplete' | null;

const validPin = (lat: number | null, lng: number | null) =>
  lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

export function deliveryAddressIssue(address: ApiAddress | null | undefined): AddressIssue {
  if (!address) return 'missing';
  const ready = validPin(address.latitude, address.longitude) && address.line1.trim().length > 0 && address.recipient_name.trim().length > 0;
  return ready ? null : 'incomplete';
}
