import { distanceMeters } from '../../../location/locationFilter';
import type { DeliveryLocation } from '../../../store/useLocationStore';

const SAME_SPOT_METERS = 50;

export type LiveMove = 'switch' | 'offer' | 'stay';

// What to do with the live position while the chosen spot is not served.
// Asking for it always moves there. Otherwise move only to a served place, and
// never replace an address the person picked without their tap.
export function liveMove(pin: DeliveryLocation | null, live: DeliveryLocation, served: boolean, asked: boolean): LiveMove {
  if (asked) return 'switch';
  if (!served || (pin && distanceMeters(pin, live) < SAME_SPOT_METERS)) return 'stay';
  return pin?.source === 'manual' ? 'offer' : 'switch';
}

// "7QF5+WRJ, Yenna Gudde" reads as noise in a header.
export const readablePlace = (label: string) => label.replace(/^[A-Z0-9]{4,8}\+[A-Z0-9]{2,3},?\s*/, '') || label;
