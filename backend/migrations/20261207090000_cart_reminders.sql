-- Cart reminders. A signed-in customer's cart (product + quantity only; the
-- server never trusts client names or prices) is mirrored here by PUT /cart.
-- If it sits untouched for 24 hours, and again at 48 hours, with no order
-- placed, a short push goes out through the existing customer_notifications
-- outbox; tapping it opens the cart. Admin reads admin_pending_carts().
--   * placing any order deletes the mirror (trigger), so a buyer is never nudged
--   * at most 2 reminders per cart version; editing the cart starts a new one
--   * only 09:00-21:00 IST, never for carts older than 7 days, and never when
--     the customer turned promotional push off
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.customer_carts (
  customer_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  items jsonb NOT NULL CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) BETWEEN 1 AND 100),
  item_count integer NOT NULL CHECK (item_count BETWEEN 1 AND 100000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  synced_at timestamptz NOT NULL DEFAULT now(),
  reminders_sent smallint NOT NULL DEFAULT 0 CHECK (reminders_sent BETWEEN 0 AND 2),
  last_reminded_at timestamptz
);
CREATE INDEX IF NOT EXISTS customer_carts_due ON public.customer_carts (updated_at) WHERE reminders_sent < 2;

CREATE TABLE IF NOT EXISTS public.cart_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  cart_updated_at timestamptz NOT NULL,
  sequence smallint NOT NULL CHECK (sequence IN (1, 2)),
  item_count integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, cart_updated_at, sequence)
);
CREATE INDEX IF NOT EXISTS cart_reminders_recent ON public.cart_reminders (created_at DESC);

ALTER TABLE public.customer_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.customer_carts, public.cart_reminders FROM anon, authenticated;

ALTER TABLE public.customer_notifications
  ADD COLUMN IF NOT EXISTS cart_reminder_id uuid REFERENCES public.cart_reminders(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS customer_notifications_cart_reminder
  ON public.customer_notifications (cart_reminder_id) WHERE cart_reminder_id IS NOT NULL;
ALTER TABLE public.customer_notifications DROP CONSTRAINT IF EXISTS customer_notifications_source_check;
ALTER TABLE public.customer_notifications ADD CONSTRAINT customer_notifications_source_check CHECK (
  order_id IS NOT NULL OR trip_id IS NOT NULL OR admin_message_id IS NOT NULL
  OR area_upvote_id IS NOT NULL OR cart_reminder_id IS NOT NULL);

-- Replace the customer's cart. Empty clears it. Unknown products are dropped;
-- the same items again (an app relaunch) keep the original updated_at so the
-- reminder clock is not reset by re-syncing an untouched cart.
CREATE OR REPLACE FUNCTION public.save_customer_cart(p_customer_id uuid, p_items jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE clean jsonb; units integer;
BEGIN
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) > 100 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid cart';
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('productId', i.product_id, 'quantity', i.quantity) ORDER BY i.product_id), '[]'::jsonb),
         coalesce(sum(i.quantity), 0)
    INTO clean, units
    FROM (SELECT (e->>'productId')::uuid product_id, sum((e->>'quantity')::integer)::integer quantity
            FROM jsonb_array_elements(p_items) e
           WHERE (e->>'productId') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
             AND (e->>'quantity') ~ '^[0-9]{1,4}$' AND (e->>'quantity')::integer > 0
           GROUP BY 1) i
    JOIN products p ON p.id = i.product_id;
  IF jsonb_array_length(clean) = 0 THEN
    DELETE FROM customer_carts WHERE customer_id = p_customer_id;
    RETURN 0;
  END IF;
  INSERT INTO customer_carts AS c (customer_id, items, item_count)
  VALUES (p_customer_id, clean, units)
  ON CONFLICT (customer_id) DO UPDATE SET
    items = EXCLUDED.items, item_count = EXCLUDED.item_count, synced_at = now(),
    updated_at = CASE WHEN c.items = EXCLUDED.items THEN c.updated_at ELSE now() END,
    reminders_sent = CASE WHEN c.items = EXCLUDED.items THEN c.reminders_sent ELSE 0 END,
    last_reminded_at = CASE WHEN c.items = EXCLUDED.items THEN c.last_reminded_at ELSE NULL END;
  RETURN units;
END $$;

-- Any order means the customer checked out: stop reminding.
CREATE OR REPLACE FUNCTION public.clear_cart_on_order() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  DELETE FROM customer_carts WHERE customer_id = NEW.customer_id;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS orders_clear_customer_cart ON public.orders;
CREATE TRIGGER orders_clear_customer_cart AFTER INSERT ON public.orders
  FOR EACH ROW WHEN (NEW.customer_id IS NOT NULL) EXECUTE FUNCTION public.clear_cart_on_order();

-- Queue due reminders (run every 15 minutes by the worker). Returns how many.
CREATE OR REPLACE FUNCTION public.enqueue_cart_reminders(p_now timestamptz DEFAULT now(), p_limit integer DEFAULT 200)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c record; reminder_id uuid; queued integer := 0; ist_hour integer;
BEGIN
  ist_hour := extract(hour FROM p_now AT TIME ZONE 'Asia/Kolkata');
  IF ist_hour < 9 OR ist_hour >= 21 THEN RETURN 0; END IF;
  FOR c IN
    SELECT cc.* FROM customer_carts cc
      JOIN auth.users au ON au.id = cc.customer_id
     WHERE cc.reminders_sent < 2
       AND cc.updated_at > p_now - interval '7 days'
       AND ((cc.reminders_sent = 0 AND cc.updated_at <= p_now - interval '24 hours')
         OR (cc.reminders_sent = 1 AND cc.updated_at <= p_now - interval '48 hours'
             AND cc.last_reminded_at <= p_now - interval '20 hours'))
       AND (au.raw_user_meta_data #>> '{customer_promotional_preferences,push}') IS DISTINCT FROM 'false'
     ORDER BY cc.updated_at
     LIMIT p_limit
     FOR UPDATE OF cc SKIP LOCKED
  LOOP
    INSERT INTO cart_reminders (customer_id, cart_updated_at, sequence, item_count)
    VALUES (c.customer_id, c.updated_at, c.reminders_sent + 1, c.item_count)
    ON CONFLICT DO NOTHING RETURNING id INTO reminder_id;
    IF reminder_id IS NOT NULL THEN
      INSERT INTO customer_notifications (customer_id, cart_reminder_id, event, title, body)
      VALUES (c.customer_id, reminder_id, 'cart-reminder',
        CASE WHEN c.reminders_sent = 0 THEN 'Your cart is waiting' ELSE 'Still want these?' END,
        CASE WHEN c.reminders_sent = 0
          THEN format('You left %s %s in your cart. Tap to review and pay.', c.item_count, CASE WHEN c.item_count = 1 THEN 'item' ELSE 'items' END)
          ELSE format('Your %s %s %s saved. Tap to finish your order.', c.item_count, CASE WHEN c.item_count = 1 THEN 'item' ELSE 'items' END, CASE WHEN c.item_count = 1 THEN 'is' ELSE 'are' END) END);
      queued := queued + 1;
    END IF;
    UPDATE customer_carts SET reminders_sent = c.reminders_sent + 1, last_reminded_at = p_now
     WHERE customer_id = c.customer_id;
  END LOOP;
  RETURN queued;
END $$;

-- Admin: every saved cart with its estimated value at today's prices.
CREATE OR REPLACE FUNCTION public.admin_pending_carts(p_limit integer DEFAULT 200)
RETURNS TABLE (customer_id uuid, customer_name text, phone text, lines integer, item_count integer,
  estimated_paise bigint, updated_at timestamptz, reminders_sent smallint, last_reminded_at timestamptz, items jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT cc.customer_id, u.name, u.phone, jsonb_array_length(cc.items), cc.item_count,
         coalesce(sum(round(p.price * 100)::bigint * (e->>'quantity')::integer), 0)::bigint,
         cc.updated_at, cc.reminders_sent, cc.last_reminded_at,
         coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'quantity', (e->>'quantity')::integer,
           'pricePaise', round(p.price * 100)::bigint) ORDER BY p.name) FILTER (WHERE p.id IS NOT NULL), '[]'::jsonb)
    FROM customer_carts cc
    JOIN users u ON u.id = cc.customer_id
    LEFT JOIN LATERAL jsonb_array_elements(cc.items) e ON true
    LEFT JOIN products p ON p.id = (e->>'productId')::uuid
   GROUP BY cc.customer_id, u.name, u.phone
   ORDER BY cc.updated_at DESC
   LIMIT least(greatest(p_limit, 1), 500);
$$;

REVOKE ALL ON FUNCTION public.save_customer_cart(uuid, jsonb), public.clear_cart_on_order(),
  public.enqueue_cart_reminders(timestamptz, integer), public.admin_pending_carts(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_customer_cart(uuid, jsonb), public.clear_cart_on_order(), public.enqueue_cart_reminders(timestamptz, integer),
  public.admin_pending_carts(integer) TO service_role;

INSERT INTO public.scheduled_work(name, interval_seconds, catch_up, next_run_at)
VALUES ('cartReminders', 900, false, now()) ON CONFLICT (name) DO NOTHING;
COMMIT;
