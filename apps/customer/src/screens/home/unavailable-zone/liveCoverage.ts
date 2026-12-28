import { distanceMeters } from '../../../location/locationFilter';
import type { DeliveryLocation } from '../../../store/useLocationStore';

const SAME_SPOT_METERS = 50;

export type LiveMove = 'switch' | 'stay';

// What to do with the live position while the chosen spot is not served.
// Asking for it always moves there. Otherwise the app follows the person as
// soon as they are somewhere a shop delivers; nothing can be ordered to the
// unserved spot anyway.
export function liveMove(pin: DeliveryLocation | null, live: DeliveryLocation, served: boolean, asked: boolean): LiveMove {
  if (asked) return 'switch';
  if (!served || (pin && distanceMeters(pin, live) < SAME_SPOT_METERS)) return 'stay';
  return 'switch';
}

// "7QF5+WRJ, Yenna Gudde" reads as noise in a header.
export const readablePlace = (label: string) => label.replace(/^[A-Z0-9]{4,8}\+[A-Z0-9]{2,3},?\s*/, '') || label;
