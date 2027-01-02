-- Version new ordinary orders with a five-minute response deadline.
-- Reuse the existing owner/staff outbox for one final-minute escalation.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
ALTER TABLE public.orders ADD COLUMN store_response_policy_version smallint
  CHECK (store_response_policy_version IS NULL OR store_response_policy_version = 1);
REVOKE INSERT(store_response_policy_version), UPDATE(store_response_policy_version)
  ON public.orders FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.stamp_store_visible_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE response_minutes integer; preparation_minutes integer;
BEGIN
 -- COD checkout may add scheduling/bulk metadata after the first INSERT.
 -- Reclassify only our new ordinary snapshot, never legacy or accepted orders.
 IF NEW.store_response_policy_version=1 AND NEW.accepted_at IS NULL
    AND (NEW.deliver_from IS NOT NULL OR coalesce(NEW.is_bulk,false)) THEN
  NEW.store_response_policy_version:=NULL;
  IF NEW.deliver_from IS NOT NULL THEN
   NEW.acceptance_deadline_at:=public.scheduled_acceptance_deadline(NEW.store_visible_at,NEW.deliver_from);
  ELSE
   SELECT bulk_response_timeout_minutes INTO response_minutes FROM public.delivery_settings LIMIT 1;
   NEW.acceptance_deadline_at:=NEW.store_visible_at+make_interval(mins=>coalesce(response_minutes,30));
  END IF;
 END IF;
 IF NEW.status='placed' AND (NEW.payment_method='cod' OR NEW.provider_payment_id IS NOT NULL)
    AND NOT coalesce(NEW.checkout_payment_rejected,false) THEN
  NEW.store_visible_at:=coalesce(NEW.store_visible_at,now());
  IF NEW.acceptance_deadline_at IS NULL AND NEW.deliver_from IS NOT NULL THEN
   -- A slot order can arrive while the shop is closed: it waits for the
   -- shop to open (scheduled_acceptance_deadline), never past its slot.
   NEW.acceptance_deadline_at:=public.scheduled_acceptance_deadline(NEW.store_visible_at,NEW.deliver_from);
  ELSIF NEW.acceptance_deadline_at IS NULL THEN
   IF coalesce(NEW.is_bulk,false) THEN
    SELECT bulk_response_timeout_minutes INTO response_minutes FROM public.delivery_settings LIMIT 1;
    NEW.acceptance_deadline_at:=NEW.store_visible_at+make_interval(mins=>coalesce(response_minutes,30));
   ELSE
    -- Snapshot a five-minute hard deadline; the first three minutes are
    -- normal attention, then two minutes of escalation. Existing rows are untouched.
    NEW.store_response_policy_version:=1;
    NEW.acceptance_deadline_at:=NEW.store_visible_at+interval '5 minutes';
   END IF;
  END IF;
 END IF;
 -- Older clients can still mark packed directly. Enforce the same payment and
 -- response deadline and atomically record their acceptance before dispatch.
 IF TG_OP='UPDATE' AND OLD.status='placed' AND NEW.status='packed' AND OLD.accepted_at IS NULL THEN
  IF NEW.store_visible_at IS NULL OR coalesce(NEW.checkout_payment_rejected,false)
     OR (NEW.payment_method<>'cod' AND NEW.provider_payment_id IS NULL) THEN
   RAISE EXCEPTION USING errcode='P0409',message='PAYMENT_PENDING';
  END IF;
  IF NEW.acceptance_deadline_at<=now() THEN
   RAISE EXCEPTION USING errcode='P0409',message='ACCEPTANCE_EXPIRED';
  END IF;
  NEW.accepted_at:=now();
  SELECT avg_prep_minutes INTO preparation_minutes FROM public.stores WHERE id=NEW.store_id;
  NEW.preparation_deadline_at:=CASE WHEN preparation_minutes IS NOT NULL THEN NEW.accepted_at+make_interval(mins=>greatest(0,preparation_minutes)) END;
 END IF;
 RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS orders_store_visible_at ON public.orders;
CREATE TRIGGER orders_store_visible_at BEFORE INSERT OR UPDATE OF status,provider_payment_id,deliver_from,is_bulk
 ON public.orders FOR EACH ROW EXECUTE FUNCTION public.stamp_store_visible_at();

CREATE OR REPLACE FUNCTION public.enqueue_accept_reminders(p_limit integer DEFAULT 100)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o record; n integer := 0;
BEGIN
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid batch size'; END IF;
  FOR o IN SELECT ord.id, ord.store_id FROM public.orders ord
    JOIN public.stores s ON s.id = ord.store_id
    WHERE ord.status = 'placed' AND ord.accepted_at IS NULL
      AND ord.store_visible_at IS NOT NULL AND ord.acceptance_deadline_at > now()
      AND ((ord.store_response_policy_version = 1 AND ord.acceptance_deadline_at <= now() + interval '1 minute')
        OR (ord.store_response_policy_version IS NULL AND s.is_active
          AND ord.store_visible_at <= now() - interval '2 minutes'
          AND ord.acceptance_deadline_at <= now() + interval '5 minutes'))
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
