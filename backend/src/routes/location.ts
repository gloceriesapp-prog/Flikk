// Public location utilities: validate input, admit across replicas, coalesce
// identical reads, then apply provider-budget and deadline safeguards.
import { Router } from 'express';
import { env } from '../config/env.js';
import { reverseGeocode } from '../lib/reverseGeocode.js';
import { mapsBudget } from '../customer-experience/mapsBudget.js';
import { shortCache } from '../middleware/shortCache.js';
import { AppError } from '../lib/errors.js';
import { validPin } from '../lib/checkoutEligibility.js';
import { supabase } from '../db/supabase.js';
import { BUILDING_SEARCH_DEG, pickBuilding, type Ring } from '../lib/buildingFootprint.js';

export const locationRouter = Router();
locationRouter.use((req, _res, next) => {
  if (req.method !== 'GET') return next(new AppError(405, 'METHOD_NOT_ALLOWED', 'Use a location lookup request.'));
  if (req.path === '/search') {
    if (typeof req.query.q !== 'string' || req.query.q.trim().length < 3 || req.query.q.length > 120)
      return next(new AppError(400, 'INVALID_LOCATION_QUERY', 'Enter between 3 and 120 characters.'));
  } else if (req.path === '/reverse-geocode' || req.path === '/nearby' || req.path === '/building') {
    if (typeof req.query.lat !== 'string' || typeof req.query.lng !== 'string' || !req.query.lat.trim() || !req.query.lng.trim()
      || !validPin(Number(req.query.lat), Number(req.query.lng))) return next(new AppError(400, 'INVALID_COORDINATES', 'Choose a valid map location.'));
  } else return next(new AppError(404, 'LOCATION_ROUTE_NOT_FOUND', 'Location endpoint not found.'));
  return next();
});
// The building outline under a delivery pin, from our own imported
// footprints: no paid provider, so it sits before the Maps budget. Returns
// { ring: [[lng, lat], ...] } or { ring: null } (open land, or outside the
// imported zone). Outlines never change, so clients may cache for a day.
locationRouter.get('/building', async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const { data, error } = await supabase.from('building_footprints').select('ring')
      .lte('min_lat', lat + BUILDING_SEARCH_DEG).gte('max_lat', lat - BUILDING_SEARCH_DEG)
      .lte('min_lng', lng + BUILDING_SEARCH_DEG).gte('max_lng', lng - BUILDING_SEARCH_DEG)
      .limit(40);
    if (error) throw new AppError(503, 'BUILDING_LOOKUP_UNAVAILABLE', 'Building outline is unavailable right now.');
    res.set('Cache-Control', 'public, max-age=86400');
    res.json({ ring: pickBuilding(lat, lng, (data ?? []).map(row => row.ring as Ring)) });
  } catch (err) {
    next(err);
  }
});

locationRouter.use(mapsBudget('client'), shortCache(60_000), mapsBudget('provider'));

// A provider reply as JSON. Mappls answers "no matches" with an empty body
// (HTTP 204), which res.json() can't parse ("Unexpected end of JSON input",
// Sentry BACKEND-5): that is an empty result, not a failure. Anything else
// that isn't JSON is the provider being unavailable.
export async function providerJson<T>(res: Response): Promise<T | null> {
  const text = await res.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AppError(503, 'LOCATION_PROVIDER_UNAVAILABLE', 'Place search is temporarily unavailable. Try the map instead.');
  }
}

interface MapplsAutosuggestLocation {
  placeName?: string;
  placeAddress?: string;
}

interface MapplsAutosuggestResponse {
  suggestedLocations?: MapplsAutosuggestLocation[];
}

locationRouter.get('/search', async (req, res, next) => {
  try {
    const query = (req.query.q as string | undefined)?.trim();
    if (!query) return res.json({ labels: [] });
    if (!env.mapplsAccessToken) throw new AppError(503, 'LOCATION_PROVIDER_UNAVAILABLE', 'Place search is temporarily unavailable. Try the map instead.');

    const url = new URL('https://search.mappls.com/search/places/autosuggest/json');
    url.searchParams.set('query', query);
    url.searchParams.set('region', 'IND');
    url.searchParams.set('access_token', env.mapplsAccessToken);

    const mapplsRes = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!mapplsRes.ok) throw new AppError(503, 'LOCATION_PROVIDER_UNAVAILABLE', 'Place search is temporarily unavailable. Try the map instead.');

    const data = await providerJson<MapplsAutosuggestResponse>(mapplsRes);
    if (!data) return res.json({ labels: [] });
    if (data.suggestedLocations != null && !Array.isArray(data.suggestedLocations)) throw new AppError(503, 'LOCATION_PROVIDER_UNAVAILABLE', 'Place search is temporarily unavailable.');
    const labels = (data.suggestedLocations ?? [])
      .map((loc) => {
        if (!loc || typeof loc.placeName !== 'string') return null;
        if (typeof loc.placeAddress === 'string' && loc.placeAddress && loc.placeAddress !== loc.placeName) return `${loc.placeName}, ${loc.placeAddress}`;
        return loc.placeName;
      })
      .filter((label): label is string => label !== null)
      .slice(0, 6);

    res.json({ labels });
  } catch (err) {
    next(err);
  }
});

// Only successful provider responses are cached. A missing key, denial or
// timeout must remain retryable immediately rather than caching a null label.
locationRouter.get('/reverse-geocode', async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return res.json({ addressLabel: null });

    const result = await reverseGeocode(lat, lng);
    if (result.status === 'unavailable') throw new AppError(503, 'LOCATION_PROVIDER_UNAVAILABLE', 'Address lookup is temporarily unavailable. Adjust the pin or try again.');
    res.json(result);
  } catch (err) {
    next(err);
  }
});

interface GooglePlaceResult {
  name?: string;
  vicinity?: string;
  types?: string[];
  geometry?: { location?: { lat: number; lng: number } };
}

interface GoogleNearbyResponse {
  status: string;
  results?: GooglePlaceResult[];
}

// Real nearby landmarks — GOOGLE_PLACES_API_KEY (or the existing server
// geocoding key for compatibility), never an Android SDK key. This hits
// Places Nearby Search, a different Google API than Geocoding. If this
// starts returning REQUEST_DENIED, the fix is enabling "Places API" for
// this key in Google Cloud Console, not touching this code — Geocoding
// API being enabled doesn't imply Places API is.
//
// Shown as tappable chips under LocationSearchScreen.tsx's confirm card
// once the pin settles — "is this near XYZ Mall?" is a more confident
// confirmation than a bare address for a customer who knows their area by
// landmarks, not street names (common in this app's own semi-rural launch
// zone, CLAUDE.md). Never blocks confirming the plain reverse-geocoded
// address — this is a suggestion layer on top, not a requirement.
locationRouter.get('/nearby', async (req, res, next) => {
  try {
    if (!env.googlePlacesApiKey) return res.json({ places: [] });

    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return res.json({ places: [] });

    const url = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json');
    url.searchParams.set('location', `${lat},${lng}`);
    url.searchParams.set('rankby', 'distance');
    url.searchParams.set('key', env.googlePlacesApiKey);

    const googleRes = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!googleRes.ok) return res.json({ places: [] });

    const data = await providerJson<GoogleNearbyResponse>(googleRes).catch(() => null);
    if (data?.status !== 'OK') return res.json({ places: [] });

    // route/street_address/locality entries aren't landmarks a customer
    // would recognize their pin by — filtered out in favor of real named
    // establishments/points of interest, closest-first (rankby=distance
    // above already orders these), capped at 5 so the chip row stays a
    // single scannable line.
    const EXCLUDED_TYPES = new Set(['route', 'street_address', 'locality', 'political', 'plus_code']);
    const places = (data.results ?? [])
      .filter((place) => place.name && !(place.types ?? []).every((type) => EXCLUDED_TYPES.has(type)))
      .slice(0, 5)
      .map((place) => ({
        name: place.name,
        latitude: place.geometry?.location?.lat ?? null,
        longitude: place.geometry?.location?.lng ?? null,
      }));

    res.json({ places });
  } catch (err) {
    next(err);
  }
});
