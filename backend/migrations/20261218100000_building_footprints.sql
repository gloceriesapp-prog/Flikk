-- Building outlines for the delivery-pin highlight: when the customer's map
-- pin rests on a house, the app draws that building's outline.
-- Source: Microsoft Global ML Building Footprints (ODbL), launch zone only,
-- loaded by scripts/import-building-footprints.mjs. Read by the backend
-- (service role) through GET /location/building; no client access.
CREATE TABLE IF NOT EXISTS public.building_footprints (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  min_lat double precision NOT NULL,
  max_lat double precision NOT NULL,
  min_lng double precision NOT NULL,
  max_lng double precision NOT NULL,
  -- Outer ring as [[lng, lat], ...], first point repeated last.
  ring jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS building_footprints_bbox_idx
  ON public.building_footprints (min_lat, max_lat, min_lng, max_lng);
ALTER TABLE public.building_footprints ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.building_footprints FROM anon, authenticated;
