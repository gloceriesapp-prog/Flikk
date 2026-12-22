-- Rider pay by distance with a cap (product rule 2026-12-04): start at the
-- base pay, add the per-km pay for each FULL road km, never above the cap —
-- e.g. base 23, per km 1, cap 26: under 1 km ₹23, 1-2 km ₹24, 2-3 km ₹25,
-- 3 km and beyond ₹26. Extra-shop pay and tips are still added on top.
--
-- 1. delivery_settings.rider_max_payout (admin Settings): the cap on the
--    distance pay, 0 = no cap (the default — today's pay is unchanged).
-- 2. rider_delivery_pay counts whole road km (floor) instead of tenths. Only
--    matters when rider_per_km_payout > 0, which is 0 on every deployment
--    today, so no recorded or previewed pay changes until an admin sets it.
-- rider_pay_preview and record_atomic_rider_earning call rider_delivery_pay,
-- so the preview riders see and the earning written at delivery stay one rule.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.delivery_settings
  ADD COLUMN IF NOT EXISTS rider_max_payout numeric(10,2) NOT NULL DEFAULT 0
    CHECK (rider_max_payout >= 0 AND rider_max_payout <= 1000);

-- The one rider pay rule (tip excluded). Mirrored for tests only in
-- backend/src/lib/earningsBreakdown.ts.
CREATE OR REPLACE FUNCTION public.rider_delivery_pay(p_delivery_fee numeric, p_extra_stops integer, p_road_km numeric)
 RETURNS TABLE(amount numeric, base_amount numeric, extra_stop_amount numeric)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $$
  WITH d AS (SELECT * FROM delivery_settings LIMIT 1), s AS (
    SELECT coalesce((SELECT rider_base_payout FROM d), 0) AS base_payout,
           coalesce((SELECT rider_extra_stop_payout FROM d), 0) AS stop_payout,
           coalesce((SELECT extra_stop_fee FROM d), 15) AS stop_fee,
           coalesce((SELECT rider_per_km_payout FROM d), 0) AS per_km,
           coalesce((SELECT rider_max_payout FROM d), 0) AS max_payout,
           greatest(coalesce(p_delivery_fee, 0), 0) AS fee,
           greatest(coalesce(p_extra_stops, 0), 0) AS stops,
           floor(greatest(coalesce(p_road_km, 0), 0)) AS whole_km
  ), b AS (
    SELECT s.*, CASE WHEN per_km > 0 THEN base_payout + per_km * whole_km
                     WHEN base_payout > 0 THEN base_payout
                     ELSE fee - least(fee, stop_fee * stops) END AS raw_base
    FROM s
  ), p AS (
    SELECT round(CASE WHEN max_payout > 0 AND (per_km > 0 OR base_payout > 0) THEN least(raw_base, max_payout)
                      ELSE raw_base END, 2) AS base_part,
           round(CASE WHEN (per_km > 0 OR base_payout > 0) AND stop_payout > 0 THEN stop_payout * stops
                      ELSE least(fee, stop_fee * stops) END, 2) AS extra_part
    FROM b
  )
  SELECT base_part + extra_part, base_part, extra_part FROM p;
$$;
REVOKE ALL ON FUNCTION public.rider_delivery_pay(numeric, integer, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rider_delivery_pay(numeric, integer, numeric) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
