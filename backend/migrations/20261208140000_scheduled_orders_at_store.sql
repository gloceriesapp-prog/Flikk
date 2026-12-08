-- Scheduled orders at the store (2026-12-08). A slot-booked order (any cart
-- scheduled for tomorrow, bulk pre-orders, morning slots) may be placed while
-- the shop is closed:
--   1. Accept deadline: until the shop can act on it, never past the slot -
--      scheduled_acceptance_deadline (was: 3 hours, which cancelled orders
--      placed at night before the shop opened).
--   2. Store alerts (merchant_order_push_outbox.kind):
--        'new'           on arrival (as before). The worker sends it quietly
--                        ("Store updates" channel, no ring) when the shop is
--                        closed, ringing ('orders' channel) when open.
--        'store_open'    when the shop opens (stores.is_active false -> true)
--                        with scheduled orders still waiting: rings.
--        'slot_reminder' an accepted, not yet packed scheduled order whose
--                        slot starts within the hour: "pack it" reminder.
--   The partner app shows Accept and rings in-app only while the shop is open.
-- Live bodies of stamp_store_visible_at, claim_merchant_order_push,
-- enqueue_merchant_order_push and create_checkout_attempt_before_welcome were
-- md5-checked against the repo; only the lines named here change.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- 1. Accept deadline for slot orders: 30 min before the slot, at most 18 h
-- after the store first sees it (covers a night), at least 10 min.
CREATE OR REPLACE FUNCTION public.scheduled_acceptance_deadline(p_visible timestamptz, p_slot timestamptz)
RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT least(p_slot, greatest(p_visible + interval '10 minutes',
    least(p_slot - interval '30 minutes', p_visible + interval '18 hours')));
$$;

CREATE OR REPLACE FUNCTION public.stamp_store_visible_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE response_minutes integer; preparation_minutes integer;
BEGIN
 IF NEW.status='placed' AND (NEW.payment_method='cod' OR NEW.provider_payment_id IS NOT NULL)
    AND NOT coalesce(NEW.checkout_payment_rejected,false) THEN
  NEW.store_visible_at:=coalesce(NEW.store_visible_at,now());
  IF NEW.acceptance_deadline_at IS NULL AND NEW.deliver_from IS NOT NULL THEN
   -- A slot order can arrive while the shop is closed: it waits for the
   -- shop to open (scheduled_acceptance_deadline), never past its slot.
   NEW.acceptance_deadline_at:=public.scheduled_acceptance_deadline(NEW.store_visible_at,NEW.deliver_from);
  ELSIF NEW.acceptance_deadline_at IS NULL THEN
   -- Bulk orders give the store longer to check it can supply them.
   SELECT CASE WHEN NEW.is_bulk THEN bulk_response_timeout_minutes ELSE store_response_timeout_minutes END
     INTO response_minutes FROM public.delivery_settings LIMIT 1;
   NEW.acceptance_deadline_at:=NEW.store_visible_at+make_interval(mins=>coalesce(response_minutes,CASE WHEN NEW.is_bulk THEN 30 ELSE 10 END));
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

CREATE OR REPLACE FUNCTION public.create_checkout_attempt_before_welcome(p_customer_id uuid, p_attempt_id uuid, p_fingerprint text, p_kind text, p_args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a checkout_attempts; v_result jsonb; v_from timestamptz := (p_args->>'p_deliver_from')::timestamptz; v_tip numeric := coalesce((p_args->>'p_tip_amount')::numeric,0);
  v_all_booked boolean; v_any_preorder boolean; v_any_slot boolean; v_any_required boolean;
begin
  insert into checkout_attempts(customer_id,attempt_id,fingerprint,kind)
    values(p_customer_id,p_attempt_id,p_fingerprint,p_kind) on conflict do nothing;
  select * into a from checkout_attempts where customer_id=p_customer_id and attempt_id=p_attempt_id for update;
  if a.fingerprint<>p_fingerprint or a.kind<>p_kind then raise exception 'Attempt conflict' using errcode='P0409'; end if;
  if a.abandoned then raise exception 'Attempt closed' using errcode='P0410'; end if;
  if a.result is not null then return jsonb_build_object('result',a.result,'replayed',true); end if;
  if p_kind='order' then
    select to_jsonb(o) into v_result from create_order(p_customer_id,(p_args->>'p_store_id')::uuid,
      (p_args->>'p_address_id')::uuid,(p_args->>'p_item_total')::numeric,(p_args->>'p_delivery_fee')::numeric,
      (p_args->>'p_commission_amount')::numeric,(p_args->>'p_total')::numeric,p_args->'p_items',
      (p_args->>'p_promo_code_id')::uuid,(p_args->>'p_discount_amount')::numeric,p_args->>'p_payment_method',
      (p_args->>'p_handling_fee')::numeric) o;
    -- Without a slot: no bulk pre-order and no pre-order-only fish.
    -- With a slot: all bulk pre-order/morning-slot items, or any cart with
    -- no bulk pre-order item (scheduled delivery, tomorrow - backend).
    select coalesce(bool_and(p.preorder_enabled or p.morning_slot),false), coalesce(bool_or(p.preorder_enabled),false),
           coalesce(bool_or(p.slot_delivery<>'none'),false), coalesce(bool_or(p.slot_delivery='required'),false)
      into v_all_booked, v_any_preorder, v_any_slot, v_any_required
      from order_items i join products p on p.id=i.product_id where i.order_id=(v_result->>'id')::uuid;
    if v_from is null and v_any_preorder then
      raise exception using errcode='40001', message='Pre-order items need their own checkout';
    end if;
    if v_from is null and v_any_required then
      raise exception using errcode='40001', message='Choose a delivery time for pre-order items';
    end if;
    if v_from is not null and not (v_all_booked or not v_any_preorder) then
      raise exception using errcode='40001', message='Pre-order items need their own checkout';
    end if;
    if v_from is not null then
      -- Same pre-order window stamp_store_visible_at gives an online order once paid.
      update orders set deliver_from=v_from, deliver_until=(p_args->>'p_deliver_until')::timestamptz,
        acceptance_deadline_at=case when store_visible_at is not null then public.scheduled_acceptance_deadline(store_visible_at,v_from) end
        where id=(v_result->>'id')::uuid;
      select to_jsonb(o) into v_result from orders o where o.id=(v_result->>'id')::uuid;
    end if;
  elsif p_kind='trip' then
    if v_from is not null then raise exception using errcode='40001', message='Pre-orders come from one shop'; end if;
    select to_jsonb(t) into v_result from create_trip_orders(p_customer_id,(p_args->>'p_address_id')::uuid,
      (p_args->>'p_delivery_fee')::numeric,(p_args->>'p_item_total')::numeric,(p_args->>'p_total')::numeric,
      p_args->'p_legs',(p_args->>'p_promo_code_id')::uuid,(p_args->>'p_discount_amount')::numeric,
      p_args->>'p_payment_method',(p_args->>'p_handling_fee')::numeric) t;
    if exists(select 1 from orders o join order_items i on i.order_id=o.id join products p on p.id=i.product_id
              where o.trip_id=(v_result->>'id')::uuid and (p.preorder_enabled or p.slot_delivery='required')) then
      raise exception using errcode='40001', message='Pre-order items need their own checkout';
    end if;
  else raise exception 'Invalid checkout kind'; end if;
  -- Rider tip (whole order or trip): already inside p_total; stored here so
  -- record_atomic_rider_earning can pay it to the rider in full.
  if v_tip<>0 then
    if p_kind='order' then
      update orders set tip_amount=v_tip where id=(v_result->>'id')::uuid;
      select to_jsonb(o) into v_result from orders o where o.id=(v_result->>'id')::uuid;
    else
      update trips set tip_amount=v_tip where id=(v_result->>'id')::uuid;
      select to_jsonb(t) into v_result from trips t where t.id=(v_result->>'id')::uuid;
    end if;
  end if;
  update checkout_attempts set result=v_result where customer_id=p_customer_id and attempt_id=p_attempt_id;
  return jsonb_build_object('result',v_result,'replayed',false);
end $function$;;

-- 2. Alert kinds. One row per order, recipient and kind.
ALTER TABLE public.merchant_order_push_outbox ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'new';
ALTER TABLE public.merchant_order_push_outbox DROP CONSTRAINT IF EXISTS merchant_order_push_outbox_kind_check;
ALTER TABLE public.merchant_order_push_outbox ADD CONSTRAINT merchant_order_push_outbox_kind_check
  CHECK (kind IN ('new', 'store_open', 'slot_reminder'));
ALTER TABLE public.merchant_order_push_outbox DROP CONSTRAINT IF EXISTS merchant_order_push_outbox_order_id_user_id_key;
ALTER TABLE public.merchant_order_push_outbox DROP CONSTRAINT IF EXISTS merchant_order_push_outbox_order_user_kind_key;
ALTER TABLE public.merchant_order_push_outbox ADD CONSTRAINT merchant_order_push_outbox_order_user_kind_key UNIQUE (order_id, user_id, kind);

-- The arrival alert ('new', the column default) keys on the new unique too.
CREATE OR REPLACE FUNCTION public.enqueue_merchant_order_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF NEW.status='placed' AND NEW.accepted_at IS NULL AND NEW.store_visible_at IS NOT NULL
 AND (NEW.payment_method='cod' OR NEW.provider_payment_id IS NOT NULL)
 AND NOT coalesce(NEW.checkout_payment_rejected,false) THEN
  INSERT INTO public.merchant_order_push_outbox(order_id,store_id,user_id)
  SELECT NEW.id,NEW.store_id,u.id FROM public.users u
  WHERE u.is_approved AND u.role='store_owner' AND NOT coalesce(u.partner_suspended,false) AND (
   EXISTS(SELECT 1 FROM public.stores s WHERE s.id=NEW.store_id AND s.owner_user_id=u.id)
   OR EXISTS(SELECT 1 FROM public.store_memberships m WHERE m.store_id=NEW.store_id AND m.user_id=u.id AND m.is_active))
  ON CONFLICT(order_id,user_id,kind) DO NOTHING;
 END IF;
 RETURN NEW;
END; $function$;

-- Whether an alert of this kind is still worth sending for the order.
CREATE OR REPLACE FUNCTION public.merchant_push_actionable(p_order uuid, p_kind text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.orders o WHERE o.id = p_order AND o.status = 'placed'
    AND NOT coalesce(o.checkout_payment_rejected, false) AND CASE
      WHEN p_kind = 'slot_reminder' THEN o.accepted_at IS NOT NULL AND o.deliver_from > now() - interval '15 minutes'
      ELSE o.accepted_at IS NULL AND o.acceptance_deadline_at > now() END);
$$;

-- The store's owner and active staff (same recipients as the 'new' alert).
CREATE OR REPLACE FUNCTION public.enqueue_store_alert(p_order uuid, p_store uuid, p_kind text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.merchant_order_push_outbox(order_id, store_id, user_id, kind)
  SELECT p_order, p_store, u.id, p_kind FROM public.users u
  WHERE u.is_approved AND u.role = 'store_owner' AND NOT coalesce(u.partner_suspended, false) AND (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = p_store AND s.owner_user_id = u.id)
    OR EXISTS (SELECT 1 FROM public.store_memberships m WHERE m.store_id = p_store AND m.user_id = u.id AND m.is_active))
  ON CONFLICT (order_id, user_id, kind) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

-- The shop just opened: ring for every scheduled order still waiting.
CREATE OR REPLACE FUNCTION public.ring_waiting_scheduled_orders()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o record;
BEGIN
  FOR o IN SELECT id FROM public.orders WHERE store_id = NEW.id AND deliver_from IS NOT NULL
    AND status = 'placed' AND accepted_at IS NULL AND store_visible_at IS NOT NULL
    AND acceptance_deadline_at > now() AND NOT coalesce(checkout_payment_rejected, false)
    AND (payment_method = 'cod' OR provider_payment_id IS NOT NULL) LOOP
    PERFORM public.enqueue_store_alert(o.id, NEW.id, 'store_open');
  END LOOP;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS ring_waiting_scheduled_orders ON public.stores;
CREATE TRIGGER ring_waiting_scheduled_orders AFTER UPDATE OF is_active ON public.stores
  FOR EACH ROW WHEN (NOT OLD.is_active AND NEW.is_active) EXECUTE FUNCTION public.ring_waiting_scheduled_orders();

-- Accepted scheduled orders whose slot starts within the hour, not packed yet.
CREATE OR REPLACE FUNCTION public.enqueue_slot_reminders(p_limit integer DEFAULT 100)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o record; n integer := 0;
BEGIN
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid batch size'; END IF;
  FOR o IN SELECT ord.id, ord.store_id FROM public.orders ord
    WHERE ord.deliver_from IS NOT NULL AND ord.status = 'placed' AND ord.accepted_at IS NOT NULL
      AND ord.deliver_from > now() AND ord.deliver_from <= now() + interval '60 minutes'
      AND NOT EXISTS (SELECT 1 FROM public.merchant_order_push_outbox q WHERE q.order_id = ord.id AND q.kind = 'slot_reminder')
    ORDER BY ord.deliver_from LIMIT p_limit LOOP
    n := n + public.enqueue_store_alert(o.id, o.store_id, 'slot_reminder');
  END LOOP;
  RETURN n;
END $$;
CREATE INDEX IF NOT EXISTS orders_scheduled_waiting_idx ON public.orders (store_id, deliver_from)
  WHERE deliver_from IS NOT NULL AND status = 'placed';

-- claim: kind-aware, and returns what the sender needs to word the alert.
DROP FUNCTION IF EXISTS public.claim_merchant_order_push(boolean, integer);
CREATE FUNCTION public.claim_merchant_order_push(p_receipts boolean DEFAULT false, p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, order_id uuid, user_id uuid, lease_token uuid, attempts integer, ticket_id text, token text, amount numeric, kind text, store_open boolean, deliver_from timestamptz, deliver_until timestamptz)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 -- Never send an old new-order alert after cancellation, or to removed staff.
 UPDATE public.merchant_order_push_outbox q SET state='skipped',completed_at=now(),last_error='Order or recipient no longer actionable'
 WHERE q.id IN (SELECT due.id FROM public.merchant_order_push_outbox due WHERE due.state='pending'
 AND due.next_attempt_at<=now() AND (due.lease_until IS NULL OR due.lease_until<now()) ORDER BY due.next_attempt_at,due.id LIMIT 200) AND (
 NOT public.merchant_push_actionable(q.order_id,q.kind)
 OR NOT EXISTS(SELECT 1 FROM public.users u WHERE u.id=q.user_id AND u.is_approved AND u.role='store_owner' AND NOT coalesce(u.partner_suspended,false) AND (
 EXISTS(SELECT 1 FROM public.stores s WHERE s.id=q.store_id AND s.owner_user_id=u.id)
 OR EXISTS(SELECT 1 FROM public.store_memberships m WHERE m.store_id=q.store_id AND m.user_id=u.id AND m.is_active))));
 RETURN QUERY
 WITH candidates AS (
 SELECT q.id FROM public.merchant_order_push_outbox q
 WHERE q.state=CASE WHEN p_receipts THEN 'receipt' ELSE 'pending' END
 AND (p_receipts OR public.merchant_push_actionable(q.order_id,q.kind))
 AND q.next_attempt_at<=now() AND (q.lease_until IS NULL OR q.lease_until<now())
 ORDER BY q.next_attempt_at,q.id LIMIT greatest(1,least(p_limit,50)) FOR UPDATE SKIP LOCKED
 ), claimed AS (
 UPDATE public.merchant_order_push_outbox q SET lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes',
 attempts=q.attempts+CASE WHEN p_receipts THEN 0 ELSE 1 END,
 receipt_attempts=q.receipt_attempts+CASE WHEN p_receipts THEN 1 ELSE 0 END
 FROM candidates c WHERE q.id=c.id RETURNING q.*)
 SELECT c.id,c.order_id,c.user_id,c.lease_token,c.attempts,c.ticket_id,u.expo_push_token,
 CASE WHEN o.trip_id IS NOT NULL THEN o.item_total ELSE o.total END,
 c.kind,s.is_active,o.deliver_from,o.deliver_until
 FROM claimed c JOIN public.users u ON u.id=c.user_id JOIN public.orders o ON o.id=c.order_id JOIN public.stores s ON s.id=c.store_id;
END; $function$;

REVOKE ALL ON FUNCTION public.scheduled_acceptance_deadline(timestamptz, timestamptz), public.merchant_push_actionable(uuid, text),
  public.enqueue_store_alert(uuid, uuid, text), public.ring_waiting_scheduled_orders(), public.enqueue_slot_reminders(integer),
  public.claim_merchant_order_push(boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.scheduled_acceptance_deadline(timestamptz, timestamptz), public.merchant_push_actionable(uuid, text),
  public.enqueue_store_alert(uuid, uuid, text), public.ring_waiting_scheduled_orders(), public.enqueue_slot_reminders(integer),
  public.claim_merchant_order_push(boolean, integer) TO service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';
