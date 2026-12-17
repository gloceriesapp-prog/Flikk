// The building under a delivery pin, from the imported footprints
// (migrations/20261218100000_building_footprints.sql). Pure geometry here;
// the route only fetches nearby candidates.
export type Ring = [number, number][]; // [lng, lat]

// Candidates are fetched within this many degrees (~25 m) of the pin.
export const BUILDING_SEARCH_DEG = 0.00025;
// A pin just off a roof edge (GPS, a wide finger) still picks that building.
export const BUILDING_SNAP_METRES = 8;

// Ray casting: is the point inside the ring?
export function pointInRing(lat: number, lng: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Metres from the point to the ring's nearest edge (flat-earth, fine at
// building scale).
export function metresToRing(lat: number, lng: number, ring: Ring) {
  const kx = 111_320 * Math.cos((lat * Math.PI) / 180);
  const ky = 110_540;
  let best = Infinity;
  for (let i = 0; i < ring.length - 1; i++) {
    const ax = (ring[i]![0] - lng) * kx, ay = (ring[i]![1] - lat) * ky;
    const bx = (ring[i + 1]![0] - lng) * kx, by = (ring[i + 1]![1] - lat) * ky;
    const dx = bx - ax, dy = by - ay;
    const t = dx || dy ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy))) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

// The building containing the pin; otherwise the nearest one within
// BUILDING_SNAP_METRES; otherwise none.
export function pickBuilding(lat: number, lng: number, rings: Ring[]): Ring | null {
  const inside = rings.find(ring => pointInRing(lat, lng, ring));
  if (inside) return inside;
  let best: Ring | null = null;
  let distance = BUILDING_SNAP_METRES;
  for (const ring of rings) {
    const d = metresToRing(lat, lng, ring);
    if (d <= distance) { best = ring; distance = d; }
  }
  return best;
}
