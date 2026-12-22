-- Missed orders: stores whose phone shows one ordinary notification (no
-- ring-until-answered: iPhone, or an older Android build) let new orders lapse
-- into store_no_response. One reminder alert goes to the store's owner and
-- staff when 5 minutes of the accept window are left. It rides the existing
-- merchant_order_push_outbox ('accept_reminder' kind): one row per order and
-- recipient, skipped automatically once the order is accepted or cancelled
-- (merchant_push_actionable's ELSE branch already covers this kind).
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE public.merchant_order_push_outbox DROP CONSTRAINT IF EXISTS merchant_order_push_outbox_kind_check;
ALTER TABLE public.merchant_order_push_outbox ADD CONSTRAINT merchant_order_push_outbox_kind_check
  CHECK (kind IN ('new', 'store_open', 'slot_reminder', 'accept_reminder'));

-- Unanswered orders inside the last 5 minutes of their accept window, at an
-- open store, that reached the store at least 2 minutes ago (a short bulk or
-- scheduled window never gets a reminder on top of the arrival alert).
CREATE OR REPLACE FUNCTION public.enqueue_accept_reminders(p_limit integer DEFAULT 100)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o record; n integer := 0;
BEGIN
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid batch size'; END IF;
  FOR o IN SELECT ord.id, ord.store_id FROM public.orders ord
    JOIN public.stores s ON s.id = ord.store_id AND s.is_active
    WHERE ord.status = 'placed' AND ord.accepted_at IS NULL
      AND ord.store_visible_at IS NOT NULL AND ord.store_visible_at <= now() - interval '2 minutes'
      AND ord.acceptance_deadline_at > now() AND ord.acceptance_deadline_at <= now() + interval '5 minutes'
      AND (ord.payment_method = 'cod' OR ord.provider_payment_id IS NOT NULL)
      AND NOT coalesce(ord.checkout_payment_rejected, false)
      AND NOT EXISTS (SELECT 1 FROM public.merchant_order_push_outbox q WHERE q.order_id = ord.id AND q.kind = 'accept_reminder')
    ORDER BY ord.acceptance_deadline_at LIMIT p_limit LOOP
    n := n + public.enqueue_store_alert(o.id, o.store_id, 'accept_reminder');
  END LOOP;
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION public.enqueue_accept_reminders(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_accept_reminders(integer) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
