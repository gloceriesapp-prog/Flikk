// Load building outlines for the launch zone into public.building_footprints
// (migration 20261218100000). Source: Google Open Buildings v3 (CC BY 4.0 /
// ODbL) - https://sites.research.google/open-buildings/ . Traced from the
// same imagery as Google Maps, so outlines line up with the map's buildings
// and neighbouring houses stay separate.
//
//   node --env-file=.env.local scripts/import-building-footprints.mjs [--dry-run]
//
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Replaces every row: the
// table holds only this import. Production runs only on an explicit go-ahead.
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';
import { createClient } from '@supabase/supabase-js';

// Kaup to Udupi stores plus ~8 km delivery reach.
const ZONE = { minLat: 13.2, maxLat: 13.42, minLng: 74.66, maxLng: 74.83 };
// S2 level-6 cell covering ZONE (columns: lat, lng, area, confidence, WKT, plus code).
const TILE_URL = 'https://storage.googleapis.com/open-buildings-data/v3/polygons_s2_level_6_gzip_no_header/3bbd_buildings.csv.gz';
// Google's guidance: below ~0.7 too many outlines are not buildings.
const MIN_CONFIDENCE = 0.7;
const BATCH = 1000;
const dryRun = process.argv.includes('--dry-run');

const rows = [];
const res = await fetch(TILE_URL);
if (!res.ok || !res.body) throw new Error(`Download failed (${res.status}): ${TILE_URL}`);
const lines = createInterface({ input: Readable.fromWeb(res.body).pipe(createGunzip()) });
for await (const line of lines) {
  const [lat, lng, , confidence] = line.split(',', 4).map(Number);
  if (!(confidence >= MIN_CONFIDENCE) || lat < ZONE.minLat || lat > ZONE.maxLat || lng < ZONE.minLng || lng > ZONE.maxLng) continue;
  // Outer ring of "POLYGON((lng lat, ...), (hole...))".
  const outer = line.slice(line.indexOf('((') + 2).split(')')[0];
  const ring = outer.split(',').map(point => point.trim().split(/\s+/).map(Number));
  if (ring.length < 4 || ring.some(point => point.length !== 2 || point.some(Number.isNaN))) continue;
  const lats = ring.map(point => point[1]);
  const lngs = ring.map(point => point[0]);
  // ~1 m precision is plenty for an outline and keeps rows small.
  rows.push({ min_lat: Math.min(...lats), max_lat: Math.max(...lats), min_lng: Math.min(...lngs), max_lng: Math.max(...lngs),
    ring: ring.map(([x, y]) => [Number(x.toFixed(6)), Number(y.toFixed(6))]) });
}
console.log(`${rows.length} buildings in the zone`);
if (dryRun) process.exit(0);

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { error: clearError } = await db.from('building_footprints').delete().gte('id', 0);
if (clearError) throw clearError;
for (let i = 0; i < rows.length; i += BATCH) {
  const { error } = await db.from('building_footprints').insert(rows.slice(i, i + BATCH));
  if (error) throw error;
  process.stdout.write(`\r${Math.min(i + BATCH, rows.length)} / ${rows.length}`);
}
console.log('\ndone');
