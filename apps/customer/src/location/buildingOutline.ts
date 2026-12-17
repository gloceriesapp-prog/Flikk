import { apiRequest } from '../api/client';
import type { Coordinates } from './geocoding';

// The outline of the building under a delivery pin, from the backend's
// imported footprints (GET /location/building). [] on open land, outside the
// imported zone, or when the lookup fails: the outline is a hint, never a gate.
export async function fetchBuildingOutline(coords: Coordinates): Promise<Coordinates[]> {
  try {
    const { ring } = await apiRequest<{ ring: [number, number][] | null }>(
      `/location/building?lat=${coords.latitude.toFixed(6)}&lng=${coords.longitude.toFixed(6)}`, { auth: false, timeoutMs: 4000 });
    return (ring ?? []).map(([longitude, latitude]) => ({ latitude, longitude }));
  } catch {
    return [];
  }
}

// ~1 m cache key, so a nudge on the same roof reuses the outline.
export const buildingOutlineKey = (coords: Coordinates) => ['location', 'building', coords.latitude.toFixed(5), coords.longitude.toFixed(5)] as const;
