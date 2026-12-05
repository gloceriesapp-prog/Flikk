-- Money lockdown (payments audit 2026-12-05, F1 / F7 / F10).
--
-- 1. Clients hold a real Supabase session (routes/auth.ts returns it) and the
--    anon key ships in every app, so table grants are reachable from outside
--    the API. Nothing in the apps reads these tables directly: every order,
--    trip, payout and earning goes through the backend, which uses the
--    service role. Revoking the grants closes the direct path that showed
--    unpaid orders, the platform markup (item_total vs store_item_total) and
--    commission to whoever owned the row.
-- 2. One provider payment can settle only one single order or one trip.
-- 3. Cash on delivery limits, admin-editable in platform_settings:
--    cod_max_order_paise (0 = no cap) and cod_max_open_orders (0 = no limit),
--    counted per order or per multi-shop trip. Enforced on insert so every
--    checkout path (single order, trip, retries) obeys the same rule.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE t text; cols text;
BEGIN
  FOREACH t IN ARRAY ARRAY['orders','order_items','trips','payouts','rider_earnings'] LOOP
    EXECUTE format('REVOKE SELECT, INSERT, UPDATE, DELETE ON public.%I FROM anon, authenticated', t);
    SELECT string_agg(quote_ident(column_name), ',') INTO cols FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = t;
    -- Column grants survive a table-level REVOKE; remove them too.
    EXECUTE format('REVOKE SELECT (%s), INSERT (%s), UPDATE (%s) ON public.%I FROM anon, authenticated', cols, cols, cols, t);
  END LOOP;
END $$;

-- A trip's settlement copies its one payment id onto every leg, so legs
-- share it by design; the trips index covers them. Single orders: unique.
CREATE UNIQUE INDEX IF NOT EXISTS orders_provider_payment_unique
  ON public.orders (provider_payment_id) WHERE provider_payment_id IS NOT NULL AND trip_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS trips_provider_payment_unique
  ON public.trips (provider_payment_id) WHERE provider_payment_id IS NOT NULL;

ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS cod_max_order_paise bigint NOT NULL DEFAULT 200000
    CHECK (cod_max_order_paise >= 0 AND cod_max_order_paise <= 100000000),
  ADD COLUMN IF NOT EXISTS cod_max_open_orders integer NOT NULL DEFAULT 2
    CHECK (cod_max_open_orders >= 0 AND cod_max_open_orders <= 20);

CREATE OR REPLACE FUNCTION public.enforce_cod_limits() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE cap bigint; max_open integer; scope_total numeric; open_count integer;
BEGIN
  IF NEW.payment_method IS DISTINCT FROM 'cod' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.payment_method = 'cod' THEN RETURN NEW; END IF;
  SELECT coalesce(cod_max_order_paise, 0), coalesce(cod_max_open_orders, 0) INTO cap, max_open
    FROM platform_settings LIMIT 1;
  scope_total := coalesce((SELECT total FROM trips WHERE id = NEW.trip_id), NEW.total);
  IF coalesce(cap, 0) > 0 AND round(scope_total * 100)::bigint > cap THEN
    RAISE EXCEPTION USING ERRCODE = 'P0423', MESSAGE = 'COD_ORDER_LIMIT', DETAIL = cap::text;
  END IF;
  IF coalesce(max_open, 0) > 0 THEN
    -- Serialise one customer's COD checkouts so two at once can't both pass.
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.customer_id::text, 423));
    SELECT count(DISTINCT coalesce(trip_id, id)) INTO open_count FROM orders
     WHERE customer_id = NEW.customer_id AND payment_method = 'cod'
       AND status IN ('placed', 'packed', 'out_for_delivery')
       AND coalesce(trip_id, id) <> coalesce(NEW.trip_id, NEW.id);
    IF open_count >= max_open THEN
      RAISE EXCEPTION USING ERRCODE = 'P0423', MESSAGE = 'COD_OPEN_LIMIT', DETAIL = max_open::text;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_cod_limits() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS orders_enforce_cod_limits ON public.orders;
CREATE TRIGGER orders_enforce_cod_limits
  BEFORE INSERT OR UPDATE OF payment_method ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_cod_limits();

-- Admin Checkout settings edits the two limits; audited like the switches.
CREATE OR REPLACE FUNCTION public.admin_update_cod_limits(p_max_order_paise bigint, p_max_open integer, p_admin_email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE s platform_settings;
BEGIN
  IF p_max_order_paise IS NULL OR p_max_open IS NULL OR p_max_order_paise < 0 OR p_max_order_paise > 100000000
     OR p_max_open < 0 OR p_max_open > 20 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'COD cap must be 0 to 1000000 rupees and open orders 0 to 20';
  END IF;
  SELECT * INTO s FROM platform_settings ORDER BY id LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'P0404', MESSAGE = 'Platform settings row missing'; END IF;
  UPDATE platform_settings SET cod_max_order_paise = p_max_order_paise, cod_max_open_orders = p_max_open, updated_at = now() WHERE id = s.id;
  PERFORM record_admin_control('checkout_settings_update', s.id::text, jsonb_build_object(
    'from', jsonb_build_object('cod_max_order_paise', s.cod_max_order_paise, 'cod_max_open_orders', s.cod_max_open_orders),
    'to', jsonb_build_object('cod_max_order_paise', p_max_order_paise, 'cod_max_open_orders', p_max_open)), p_admin_email);
  RETURN jsonb_build_object('cod_max_order_paise', p_max_order_paise, 'cod_max_open_orders', p_max_open);
END $$;
REVOKE ALL ON FUNCTION public.admin_update_cod_limits(bigint, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_cod_limits(bigint, integer, text) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
