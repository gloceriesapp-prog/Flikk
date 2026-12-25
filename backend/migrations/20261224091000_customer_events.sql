-- Customer funnel events (packages/shared/analytics): app opened -> location ->
-- product -> cart -> checkout -> paid -> delivered. Same idea as rider_events
-- (migration 20261101120000), but with no person in it at all: no customer id,
-- phone, address or order id. session_id is a random id the app makes on each
-- launch and never stores, so rows can't be tied back to anyone.
--
-- Written by POST /events (backend/src/routes/customerEvents.ts), which keeps
-- only the names and props listed in packages/shared/analytics.
BEGIN;

CREATE TABLE IF NOT EXISTS public.customer_events (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        text NOT NULL CHECK (name IN ('app_open', 'location_set', 'product_view', 'add_to_cart',
    'checkout_start', 'payment_success', 'payment_failed', 'order_delivered', 'reorder')),
  session_id  uuid,
  props       jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  app_version text CHECK (char_length(app_version) <= 32),
  platform    text CHECK (platform IN ('ios', 'android'))
);
CREATE INDEX IF NOT EXISTS customer_events_name_time_idx ON public.customer_events (name, occurred_at DESC);
CREATE INDEX IF NOT EXISTS customer_events_received_idx ON public.customer_events (received_at);

ALTER TABLE public.customer_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.customer_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.customer_events TO service_role;

-- order_delivered is recorded here, not in the app: a phone may be off when the
-- rider delivers, and every way an order can become delivered passes this row.
-- A failure to record it must never stop a delivery.
CREATE OR REPLACE FUNCTION public.record_order_delivered_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  BEGIN
    INSERT INTO customer_events (name, occurred_at, props) VALUES ('order_delivered', now(),
      jsonb_build_object('method', CASE WHEN NEW.payment_method = 'cod' THEN 'cod' ELSE 'online' END));
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'order_delivered event not recorded: %', SQLERRM;
  END;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.record_order_delivered_event() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS orders_record_delivered_event ON public.orders;
CREATE TRIGGER orders_record_delivered_event AFTER UPDATE OF status ON public.orders
  FOR EACH ROW WHEN (NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.record_order_delivered_event();

NOTIFY pgrst, 'reload schema';
COMMIT;
