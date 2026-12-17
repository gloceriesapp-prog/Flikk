// Load building outlines for the launch zone into public.building_footprints
// (migration 20261218100000). Source: Microsoft Global ML Building Footprints,
// ODbL - https://github.com/microsoft/GlobalMLBuildingFootprints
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
// Zoom-9 tiles covering ZONE.
const QUADKEYS = ['123303210', '123303212'];
const INDEX_URL = 'https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv';
const BATCH = 1000;
const dryRun = process.argv.includes('--dry-run');

const index = await (await fetch(INDEX_URL)).text();
const urls = QUADKEYS.map(key => index.split('\n').find(line => line.startsWith(`India,${key},`))?.split(',')[2]);
if (urls.some(url => !url)) throw new Error(`Tile missing from the dataset index: ${QUADKEYS.join(', ')}`);

const rows = [];
for (const url of urls) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status}): ${url}`);
  const lines = createInterface({ input: Readable.fromWeb(res.body).pipe(createGunzip()) });
  for await (const line of lines) {
    if (!line.trim()) continue;
    const ring = JSON.parse(line).geometry?.coordinates?.[0];
    if (!Array.isArray(ring) || ring.length < 4) continue;
    const lats = ring.map(point => point[1]);
    const lngs = ring.map(point => point[0]);
    const box = { min_lat: Math.min(...lats), max_lat: Math.max(...lats), min_lng: Math.min(...lngs), max_lng: Math.max(...lngs) };
    if (box.max_lat < ZONE.minLat || box.min_lat > ZONE.maxLat || box.max_lng < ZONE.minLng || box.min_lng > ZONE.maxLng) continue;
    // ~1 m precision is plenty for an outline and keeps rows small.
    rows.push({ ...box, ring: ring.map(([lng, lat]) => [Number(lng.toFixed(6)), Number(lat.toFixed(6))]) });
  }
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
