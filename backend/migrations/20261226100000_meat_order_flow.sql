-- Meat and fish orders. Fish counts as cut to order; the shop gives a ready
-- time; the rider is called shortly before it; and a shop that cannot take the
-- meat part of a multi-shop order is removed alone, refunding its items only.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- SQL twin of packages/product-options/meatDelivery.cjs. Change both together.
CREATE OR REPLACE FUNCTION public.is_meat_delivery_product(category text, name text) RETURNS boolean
 LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT coalesce(CASE
  WHEN btrim(category) ~* '(masala|spice)' THEN false
  WHEN category ~* '(^|[^a-z])(eggs?|dry|dried|masalas?|pickles?|powder)([^a-z]|$)' THEN false
  WHEN coalesce(name, '') ~* '(^|[^a-z])(eggs?|dry|dried|masalas?|pickles?|powder)([^a-z]|$)' THEN false
  ELSE btrim(category) ~* '^(meat|fish|seafood|poultry|non[[:space:]_-]*veg(etarian)?|(meat|fish)[[:space:]]*(&|and)[[:space:]]*(fish|seafood|meat)|meat,[[:space:]]*poultry[[:space:]]*&[[:space:]]*seafood)$'
    OR category ~* '(^|[^a-z])(chicken|mutton|goat|lamb|beef|pork|duck|turkey|poultry)([^a-z]|$)'
 END, false);
$$;

CREATE OR REPLACE FUNCTION public.order_has_meat(p_order uuid) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM public.order_items i JOIN public.products p ON p.id = i.product_id
  WHERE i.order_id = p_order AND public.is_meat_delivery_product(p.category, p.name));
$$;
REVOKE ALL ON FUNCTION public.order_has_meat(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.order_has_meat(uuid) TO service_role;

-- Ready time ------------------------------------------------------------------
ALTER TABLE public.delivery_settings ADD COLUMN IF NOT EXISTS dispatch_lead_minutes integer NOT NULL DEFAULT 10
 CHECK (dispatch_lead_minutes BETWEEN 0 AND 60);

-- The ready minutes are optional, so a backend that sends three arguments and
-- a partner app that sends nothing keep working.
DROP FUNCTION IF EXISTS public.partner_accept_order(uuid, uuid, uuid);
CREATE FUNCTION public.partner_accept_order(p_order uuid, p_store uuid, p_user uuid, p_ready_minutes integer DEFAULT NULL)
 RETURNS public.orders LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE o public.orders; preparation_minutes integer;
BEGIN
 IF p_ready_minutes IS NOT NULL AND p_ready_minutes NOT IN (15, 25, 35) THEN
  RAISE EXCEPTION USING errcode = 'P0422', message = 'INVALID_READY_MINUTES'; END IF;
 SELECT * INTO o FROM public.orders WHERE id = p_order AND store_id = p_store;
 IF NOT FOUND THEN RAISE EXCEPTION USING errcode = 'P0404', message = 'ORDER_NOT_FOUND'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.users u JOIN public.stores s ON s.id = p_store
   WHERE u.id = p_user AND u.role = 'store_owner' AND u.is_approved AND NOT coalesce(u.partner_suspended, false)
     AND EXISTS(SELECT 1 FROM public.users owner_account WHERE owner_account.id = s.owner_user_id AND NOT coalesce(owner_account.partner_suspended, false))
     AND NOT coalesce(s.admin_suspended, false) AND
     (s.owner_user_id = p_user OR EXISTS(SELECT 1 FROM public.store_memberships m WHERE m.store_id = s.id AND m.user_id = p_user AND m.is_active))) THEN
  RAISE EXCEPTION USING errcode = 'P0403', message = 'STORE_ACCESS_DENIED';
 END IF;
 -- Shared cancellation/acceptance coordination: advisory scope before row locks.
 PERFORM pg_advisory_xact_lock(hashtextextended(coalesce(o.trip_id, o.id)::text, 790));
 SELECT * INTO o FROM public.orders WHERE id = p_order AND store_id = p_store FOR UPDATE;
 IF o.status NOT IN ('placed', 'packed') THEN RAISE EXCEPTION USING errcode = 'P0409', message = 'ORDER_CHANGED'; END IF;
 IF coalesce(o.checkout_payment_rejected, false) OR o.store_visible_at IS NULL
    OR (o.payment_method <> 'cod' AND o.provider_payment_id IS NULL) THEN
  RAISE EXCEPTION USING errcode = 'P0409', message = 'PAYMENT_PENDING';
 END IF;
 IF o.accepted_at IS NOT NULL THEN RETURN o; END IF;
 IF o.acceptance_deadline_at IS NULL OR o.acceptance_deadline_at <= now() THEN
  RAISE EXCEPTION USING errcode = 'P0409', message = 'ACCEPTANCE_EXPIRED';
 END IF;
 IF public.order_has_meat(o.id) THEN preparation_minutes := coalesce(p_ready_minutes, 25);
 ELSE SELECT avg_prep_minutes INTO preparation_minutes FROM public.stores WHERE id = p_store;
 END IF;
 -- A pre-order is ready for its slot, not minutes from now.
 UPDATE public.orders SET accepted_at = now(), preparation_deadline_at = CASE WHEN o.deliver_from IS NOT NULL THEN o.deliver_from
   WHEN preparation_minutes IS NOT NULL THEN now() + make_interval(mins => greatest(0, preparation_minutes)) END
  WHERE id = o.id RETURNING * INTO o;
 RETURN o;
END $$;
REVOKE ALL ON FUNCTION public.partner_accept_order(uuid, uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.partner_accept_order(uuid, uuid, uuid, integer) TO service_role;

-- When a rider may be called. Orders without meat: always. With meat: every
-- shop has accepted, and the meat is packed or nearly ready.
CREATE OR REPLACE FUNCTION public.meat_dispatch_due(p_order uuid, p_lead_minutes integer) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
 WITH legs AS (
  SELECT l.id, l.status, l.accepted_at, l.preparation_deadline_at, public.order_has_meat(l.id) AS meat
  FROM public.orders o JOIN public.orders l ON coalesce(l.trip_id, l.id) = coalesce(o.trip_id, o.id)
  WHERE o.id = p_order AND o.deliver_from IS NULL AND l.status <> 'cancelled'
 )
 SELECT CASE
  WHEN NOT coalesce(bool_or(meat), false) THEN true
  WHEN bool_or(status = 'placed' AND accepted_at IS NULL) THEN false
  ELSE coalesce(max(preparation_deadline_at) FILTER (WHERE meat AND status = 'placed')
    <= now() + make_interval(mins => p_lead_minutes), true)
 END FROM legs;
$$;
REVOKE ALL ON FUNCTION public.meat_dispatch_due(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.meat_dispatch_due(uuid, integer) TO service_role;

-- 20261106090000 plus the meat rule.
CREATE OR REPLACE FUNCTION public.advance_dispatch_offers(p_limit integer DEFAULT 100, p_order uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, store_id uuid, store_name text, lat double precision, lng double precision, radius_m integer)
 LANGUAGE sql SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $$
 WITH cfg AS (SELECT c.*,c.steps[cardinality(c.steps)] AS widest,
   coalesce((SELECT d.dispatch_after_accept_seconds FROM delivery_settings d LIMIT 1),15) AS accept_delay,
   coalesce((SELECT d.dispatch_lead_minutes FROM delivery_settings d LIMIT 1),10) AS lead_minutes
  FROM public.dispatch_config() c
 ), due AS (
  SELECT o.id FROM public.orders o JOIN public.stores s ON s.id=o.store_id CROSS JOIN cfg
  WHERE o.rider_id IS NULL AND public.order_awaits_rider(o.status,o.accepted_at)
   AND (o.status='packed' OR o.accepted_at<=now()-make_interval(secs=>cfg.accept_delay))
   -- Pre-orders reach riders only shortly before their slot.
   AND (o.deliver_from IS NULL OR o.deliver_from<=now()+interval '45 minutes')
   AND public.meat_dispatch_due(o.id,cfg.lead_minutes)
   AND s.lat BETWEEN -90 AND 90 AND s.lng BETWEEN -180 AND 180
   AND (p_order IS NULL OR o.id=p_order)
   AND (o.dispatch_broadcast_at IS NULL OR (p_order IS NULL AND (
    (coalesce(o.dispatch_radius_m,cfg.steps[1])<cfg.widest AND o.dispatch_broadcast_at<now()-make_interval(secs=>cfg.step_seconds))
    OR (coalesce(o.dispatch_radius_m,cfg.steps[1])>=cfg.widest AND o.dispatch_broadcast_at<now()-make_interval(secs=>greatest(cfg.step_seconds,60))))))
  ORDER BY o.dispatch_broadcast_at NULLS FIRST,o.id LIMIT least(greatest(p_limit,1),100) FOR UPDATE OF o SKIP LOCKED
 ), advanced AS (
 UPDATE public.orders o SET dispatch_radius_m=CASE WHEN o.dispatch_broadcast_at IS NULL THEN cfg.steps[1]
   ELSE coalesce((SELECT min(x) FROM unnest(cfg.steps) x WHERE x>coalesce(o.dispatch_radius_m,0)),cfg.widest) END,
  dispatch_broadcast_at=now(),dispatch_attempts=o.dispatch_attempts+1
 FROM due,cfg WHERE o.id=due.id RETURNING o.id,o.store_id,o.dispatch_radius_m
 ) SELECT a.id,a.store_id,s.name,s.lat,s.lng,a.dispatch_radius_m FROM advanced a JOIN public.stores s ON s.id=a.store_id;
$$;

-- 20261106090000 plus lateToPack; meat still inside its ready time is not stuck.
CREATE OR REPLACE FUNCTION public.admin_attention_counts(p_now timestamp with time zone DEFAULT now(), p_stuck_minutes integer DEFAULT 20)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $$
  select jsonb_build_object(
    'pendingStoreApplications', (select count(*) from store_onboarding_drafts d join users u on u.id = d.user_id
      where d.submitted_at is not null and not coalesce(u.is_rejected, false)),
    'pendingRiderApplications', (select count(*) from rider_onboarding_drafts d join users u on u.id = d.user_id
      where d.submitted_at is not null and not coalesce(u.is_rejected, false)),
    'pendingProducts', (select count(*) from products where approval_status = 'pending' or pending_image_url is not null),
    'refundsNeedingAction', (select count(distinct coalesce(trip_id,id)) from orders where refund_status in ('failed','manual_required')),
    'openSupportTickets', (select count(*) from support_tickets where status = 'open'),
    -- A pre-order waiting for its day is not stuck (accepted ones wait until the slot).
    'stuckOrders', (select count(*) from orders where rider_id is null
      and (deliver_from is null or (accepted_at is null and status = 'placed') or deliver_from <= p_now) and (
      (status = 'placed' and placed_at < p_now - make_interval(mins => greatest(p_stuck_minutes, 1))
        and (coalesce(preparation_deadline_at, p_now) <= p_now or not public.order_has_meat(orders.id)))
      or (status = 'packed' and coalesce(packed_at, placed_at) < p_now - make_interval(mins => greatest(p_stuck_minutes, 1))))),
    'lateToPack', (select count(*) from orders o where o.status = 'placed' and o.accepted_at is not null
      and o.deliver_from is null and o.preparation_deadline_at < p_now and public.order_has_meat(o.id)),
    'noRiderFound', (select count(*) from admin_dispatch_board(true, 200, 0))
  );
$$;

-- Removing only the meat shop ---------------------------------------------------
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS leg_declined_at timestamptz;
-- Rupees taken off a trip's bill by removed shops: refunded online, not
-- collected in cash. trips.total stays what was charged.
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS removed_amount numeric(10,2) NOT NULL DEFAULT 0 CHECK (removed_amount >= 0);
ALTER TABLE public.trip_refunds
 ADD COLUMN IF NOT EXISTS decline_paise bigint NOT NULL DEFAULT 0 CHECK (decline_paise >= 0),
 ADD COLUMN IF NOT EXISTS round integer NOT NULL DEFAULT 0 CHECK (round >= 0);

-- Returns outcome 'declined' when only this shop was removed, 'not_applicable'
-- when the caller must cancel the whole trip as before. Safe to repeat.
CREATE OR REPLACE FUNCTION public.decline_meat_trip_leg(p_order uuid, p_reason text, p_actor_role text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE o public.orders; t public.trips; declined bigint; job_status text;
BEGIN
 IF p_actor_role IS NULL OR p_actor_role NOT IN ('store_owner', 'system') THEN
  RAISE EXCEPTION USING errcode = 'P0422', message = 'Unknown cancelling role'; END IF;
 SELECT * INTO o FROM orders WHERE id = p_order;
 IF NOT FOUND OR o.trip_id IS NULL THEN RETURN jsonb_build_object('outcome', 'not_applicable'); END IF;
 -- Same lock order as cancel_customer_trip.
 PERFORM pg_advisory_xact_lock(hashtextextended(o.trip_id::text, 790));
 SELECT * INTO t FROM trips WHERE id = o.trip_id FOR UPDATE;
 PERFORM 1 FROM orders WHERE trip_id = t.id ORDER BY id FOR UPDATE;
 SELECT * INTO o FROM orders WHERE id = p_order;
 IF o.status = 'cancelled' AND o.leg_declined_at IS NOT NULL THEN
  RETURN jsonb_build_object('outcome', 'declined', 'replayed', true, 'trip_id', t.id); END IF;
 IF o.status NOT IN ('placed', 'packed') OR NOT public.order_has_meat(o.id)
    OR EXISTS(SELECT 1 FROM orders WHERE trip_id = t.id AND status NOT IN ('placed', 'packed', 'cancelled'))
    OR NOT EXISTS(SELECT 1 FROM orders WHERE trip_id = t.id AND id <> o.id AND status IN ('placed', 'packed')
      AND NOT (status = 'placed' AND accepted_at IS NULL AND coalesce(acceptance_deadline_at <= now(), false)))
    OR (o.payment_method = 'online' AND t.provider_payment_id IS NULL) THEN
  RETURN jsonb_build_object('outcome', 'not_applicable');
 END IF;
 PERFORM 1 FROM products WHERE id IN (SELECT product_id FROM inventory_reservations
  WHERE order_id = o.id AND state IN ('held', 'committed')) ORDER BY id FOR UPDATE;
 UPDATE orders SET status = 'cancelled', cancel_reason = p_reason, cancelled_by = p_actor_role, leg_declined_at = now()
  WHERE id = o.id;
 -- Cumulative, and never more than was paid for items: delivery, handling
 -- and tip stay.
 UPDATE trips SET removed_amount = least(
   (SELECT sum(total) FROM orders WHERE trip_id = t.id AND leg_declined_at IS NOT NULL),
   greatest(t.total - t.delivery_fee - t.handling_fee - t.tip_amount, 0))
  WHERE id = t.id RETURNING round(removed_amount * 100)::bigint INTO declined;
 IF o.payment_method = 'online' AND declined > 0 THEN
  INSERT INTO trip_refunds AS r (trip_id, payment_id, target_paise, decline_paise, status)
  VALUES (t.id, t.provider_payment_id, declined, declined,
   CASE WHEN t.payment_provider <> 'razorpay' THEN 'manual_required' ELSE 'queued' END)
  ON CONFLICT (trip_id) DO UPDATE SET decline_paise = excluded.decline_paise,
   target_paise = greatest(r.target_paise, excluded.target_paise),
   status = CASE WHEN r.status = 'completed' AND excluded.target_paise > r.target_paise
     THEN CASE WHEN r.provider_refund_id LIKE 'manual:%' THEN 'manual_required' ELSE 'queued' END ELSE r.status END,
   next_attempt_at = now(), updated_at = now()
  RETURNING r.status INTO job_status;
  -- A finished job that did not grow owes nothing more for this shop.
  UPDATE orders SET refund_status = CASE WHEN job_status = 'manual_required' THEN 'manual_required' ELSE 'processing' END
   WHERE id = o.id AND refund_status = 'none' AND job_status <> 'completed';
 END IF;
 RETURN jsonb_build_object('outcome', 'declined', 'replayed', false, 'trip_id', t.id);
END $$;
REVOKE ALL ON FUNCTION public.decline_meat_trip_leg(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decline_meat_trip_leg(uuid, text, text) TO service_role;

-- A whole-trip refund after a removed shop raises the same row's target.
CREATE OR REPLACE FUNCTION public.enqueue_trip_refund(p_trip_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare t public.trips; job_status text;
begin
 select * into t from trips where id=p_trip_id for update;
 if t.status='cancelled' and t.provider_payment_id is not null and t.total>0 then
  -- Historical unsupported providers require a manual refund.
  insert into trip_refunds as r (trip_id,payment_id,target_paise,status)
  values(t.id,t.provider_payment_id,round(t.total*100)::bigint,
   case when t.payment_provider<>'razorpay' then 'manual_required' else 'queued' end)
  on conflict(trip_id) do update set target_paise=excluded.target_paise,
   status=case when r.status<>'completed' then r.status
     when r.provider_refund_id like 'manual:%' then 'manual_required' else 'queued' end,
   next_attempt_at=now(), updated_at=now()
  where r.target_paise<excluded.target_paise;
  -- Legs carry the admin/customer-visible status (save_trip_refund keeps it in
  -- sync); mark_order_refund_manual completes manual_required legs. A finished
  -- job that did not grow leaves the legs alone.
  perform 1 from orders where trip_id=t.id order by id for update;
  select status into job_status from trip_refunds where trip_id=t.id;
  if t.payment_provider<>'razorpay' or job_status='manual_required' then
   update orders set refund_status='manual_required' where trip_id=t.id and refund_status in ('none','processing','failed');
  elsif job_status<>'completed' then
   update orders set refund_status='processing' where trip_id=t.id and refund_status='none';
  end if;
 end if;
end $$;

-- After a removed shop, the admin's amount for a failed trip is on top of it.
CREATE OR REPLACE FUNCTION public.approve_failed_trip_refund(p_trip uuid, p_amount_paise bigint)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $$
DECLARE t trips; j trip_refunds; wanted bigint;
BEGIN
 SELECT * INTO t FROM trips WHERE id=p_trip FOR UPDATE;
 IF NOT FOUND OR t.status<>'failed' OR t.provider_payment_id IS NULL OR p_amount_paise NOT BETWEEN 1 AND round(t.total*100)::bigint THEN RAISE EXCEPTION 'Invalid failed-trip refund'; END IF;
 SELECT * INTO j FROM trip_refunds WHERE trip_id=p_trip FOR UPDATE;
 IF NOT FOUND THEN
  INSERT INTO trip_refunds(trip_id,payment_id,target_paise,status) VALUES(t.id,t.provider_payment_id,p_amount_paise,
   CASE WHEN t.payment_provider<>'razorpay' THEN 'manual_required' ELSE 'queued' END);
 ELSE
  wanted:=least(j.decline_paise+p_amount_paise, round(t.total*100)::bigint);
  IF j.target_paise<>wanted THEN
   IF j.decline_paise=0 OR j.target_paise<>j.decline_paise THEN RAISE EXCEPTION 'Refund amount already frozen'; END IF;
   UPDATE trip_refunds SET target_paise=wanted, status=CASE WHEN status<>'completed' THEN status
     WHEN provider_refund_id LIKE 'manual:%' THEN 'manual_required' ELSE 'queued' END,
    next_attempt_at=now(), updated_at=now() WHERE id=j.id;
  END IF;
 END IF;
 UPDATE orders SET refund_status=CASE WHEN t.payment_provider<>'razorpay'
   OR (SELECT status FROM trip_refunds WHERE trip_id=p_trip)='manual_required' THEN 'manual_required' ELSE 'processing' END
  WHERE trip_id=p_trip AND refund_status='none' AND (SELECT status FROM trip_refunds WHERE trip_id=p_trip)<>'completed';
END $$;

-- 106 plus: a later round may freeze a new amount, and a refund for a removed
-- shop marks only that shop, not the ones still being delivered.
CREATE OR REPLACE FUNCTION public.save_trip_refund(p_id uuid, p_lease uuid, p_patch jsonb)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $$
DECLARE j trip_refunds; trip uuid; next_round boolean;
BEGIN
 SELECT trip_id INTO trip FROM trip_refunds WHERE id=p_id;
 IF NOT FOUND THEN RETURN false; END IF;
 PERFORM 1 FROM trips WHERE id=trip FOR UPDATE;
 PERFORM 1 FROM orders WHERE trip_id=trip ORDER BY id FOR UPDATE;
 SELECT * INTO j FROM trip_refunds WHERE id=p_id AND lease_token=p_lease FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 next_round := coalesce((p_patch->>'round')::integer = j.round + 1, false);
 IF NOT next_round AND j.request_paise IS NOT NULL AND p_patch ? 'request_paise' AND (p_patch->>'request_paise')::bigint IS DISTINCT FROM j.request_paise THEN
  RAISE EXCEPTION 'Frozen refund amount cannot change'; END IF;
 UPDATE trip_refunds SET
 round=CASE WHEN next_round THEN j.round+1 ELSE round END,
 request_paise=coalesce((p_patch->>'request_paise')::bigint,request_paise),
 provider_refund_id=coalesce(p_patch->>'provider_refund_id',provider_refund_id),
 refunded_paise=coalesce((p_patch->>'refunded_paise')::bigint,refunded_paise),
 status=CASE WHEN p_patch->>'status'='completed' AND coalesce((p_patch->>'refunded_paise')::bigint,refunded_paise)<target_paise
   THEN 'processing' ELSE coalesce(p_patch->>'status',status) END,
 last_error=CASE WHEN p_patch ? 'last_error' THEN p_patch->>'last_error' ELSE last_error END,
 next_attempt_at=coalesce((p_patch->>'next_attempt_at')::timestamptz,next_attempt_at),
 lease_token=CASE WHEN (p_patch->>'release')::boolean THEN null ELSE lease_token END,
 lease_until=CASE WHEN (p_patch->>'release')::boolean THEN null ELSE lease_until END,updated_at=now()
 WHERE id=j.id RETURNING * INTO j;
 IF j.status IN('processing','completed','failed','manual_required') THEN
  UPDATE orders SET refund_status=j.status,provider_refund_id=coalesce(j.provider_refund_id,provider_refund_id),
    refunded_at=CASE WHEN j.status='completed' THEN coalesce(refunded_at,now()) ELSE refunded_at END
  WHERE trip_id=j.trip_id AND refund_status<>'completed'
   AND NOT (refund_status='none' AND j.decline_paise>0 AND j.target_paise=j.decline_paise)
   AND (refund_status<>j.status OR provider_refund_id IS DISTINCT FROM coalesce(j.provider_refund_id,provider_refund_id));
 END IF;
 RETURN true;
END $$;

-- 117 plus its own wording for a removed shop.
CREATE OR REPLACE FUNCTION public.record_customer_order_notification()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
declare heading text; copy text; tpl customer_notification_templates;
begin
 if TG_OP='UPDATE' then
  if new.status=old.status and not (new.status='placed' and old.provider_payment_id is null and new.provider_payment_id is not null) then return new; end if;
 end if;
 if new.status='placed' and new.payment_method='online' and new.provider_payment_id is null then return new; end if;
 case new.status
 when 'placed' then heading:='Order received'; copy:='Your shop is preparing your order.';
 when 'packed' then heading:='Your order is packed'; copy:='We are getting your delivery ready.';
 when 'out_for_delivery' then heading:='Your order is on the way'; copy:='Open your order to follow its arrival.';
 when 'delivered' then heading:='Order delivered'; copy:='Your delivery is complete. View your order details.';
 when 'cancelled' then heading:='Order cancelled'; copy:='View your order for cancellation and payment updates.';
 when 'failed' then heading:='Delivery update'; copy:='Open your order for the latest delivery information.';
 else return new;
 end case;
 if new.status='cancelled' and new.leg_declined_at is not null then
  heading:='Part of your order was removed';
  copy:='A shop could not take your meat or fish items. The rest of your order is still coming, and you are not charged for those items.';
 else
  select * into tpl from customer_notification_templates where event=new.status;
  if found then
   heading:=replace(tpl.title,'{order_number}',coalesce(new.order_number,''));
   copy:=replace(tpl.body,'{order_number}',coalesce(new.order_number,''));
  end if;
 end if;
 insert into customer_notifications(customer_id,order_id,trip_id,event,title,body)
 values(new.customer_id,new.id,new.trip_id,new.status,heading,copy) on conflict(order_id,event) do nothing;
 return new;
end $$;

-- 109 plus the meat rule.
CREATE OR REPLACE FUNCTION public.cancel_unanswered_store_orders(p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE mins integer; cutoff timestamptz; o orders; r jsonb; affected jsonb:='[]'; singles integer:=0; trip_count integer:=0;
BEGIN
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Batch limit must be 1–100'; END IF;
 PERFORM set_config('lock_timeout','1000ms',true);
 SELECT store_response_timeout_minutes INTO mins FROM delivery_settings LIMIT 1;
 cutoff:=now()-make_interval(mins=>coalesce(mins,10));
 FOR o IN SELECT * FROM orders WHERE trip_id IS NULL AND status='placed' AND accepted_at IS NULL AND acceptance_deadline_at<=now()
  AND (payment_method='cod' OR provider_payment_id IS NOT NULL) AND NOT coalesce(checkout_payment_rejected,false)
  ORDER BY store_visible_at,id LIMIT p_limit FOR UPDATE SKIP LOCKED LOOP
  PERFORM 1 FROM products WHERE id IN(SELECT product_id FROM inventory_reservations
   WHERE order_id=o.id AND state IN('held','committed')) ORDER BY id FOR UPDATE;
  UPDATE orders SET status='cancelled',cancel_reason='store_no_response',cancelled_by='system' WHERE id=o.id;
  singles:=singles+1;
  affected:=affected||jsonb_build_array(jsonb_build_object('order_id',o.id,'customer_id',o.customer_id,'store_id',o.store_id,'trip_id',NULL));
 END LOOP;
 FOR o IN SELECT DISTINCT ON(trip_id) * FROM orders WHERE trip_id IS NOT NULL AND status='placed' AND accepted_at IS NULL AND acceptance_deadline_at<=now()
  AND (payment_method='cod' OR provider_payment_id IS NOT NULL) AND NOT coalesce(checkout_payment_rejected,false)
  ORDER BY trip_id,public.order_has_meat(id),store_visible_at,id LIMIT p_limit LOOP
  -- A trip another transaction is working on is left for the next pass.
  CONTINUE WHEN NOT pg_try_advisory_xact_lock(hashtextextended(o.trip_id::text,790));
  CONTINUE WHEN NOT EXISTS(SELECT 1 FROM orders WHERE id=o.id AND status='placed' AND accepted_at IS NULL AND acceptance_deadline_at<=now());
  -- A silent meat shop is removed alone while another shop is still live.
  IF decline_meat_trip_leg(o.id,'store_no_response','system')->>'outcome'='declined' THEN
   trip_count:=trip_count+1;
   affected:=affected||jsonb_build_array(jsonb_build_object('order_id',o.id,'customer_id',o.customer_id,'store_id',o.store_id,'trip_id',o.trip_id));
   CONTINUE;
  END IF;
  r:=cancel_trip_from_leg(o.id,'store_no_response','system');
  CONTINUE WHEN r->>'outcome'<>'cancelled';
  trip_count:=trip_count+1;
  affected:=affected||(SELECT coalesce(jsonb_agg(jsonb_build_object('order_id',x.id,'customer_id',x.customer_id,'store_id',x.store_id,'trip_id',x.trip_id) ORDER BY x.id),'[]')
   FROM orders x WHERE x.trip_id=o.trip_id AND x.status='cancelled');
 END LOOP;
 RETURN jsonb_build_object('cancelled_orders',jsonb_array_length(affected),'single_targets',singles,'trip_targets',trip_count,
  'timeout_minutes',coalesce(mins,10),'cancelled',affected);
END $function$;

-- 108, with removed shops taken off as the amount recorded on the trip.
CREATE OR REPLACE FUNCTION public.cod_cash_due(p_order uuid)
 RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $$
  SELECT CASE
    WHEN o.payment_method IS DISTINCT FROM 'cod' THEN 0
    WHEN o.trip_id IS NULL THEN greatest(o.total, 0)
    ELSE greatest(t.total - t.removed_amount - coalesce((SELECT sum(c.total) FROM orders c
      WHERE c.trip_id = o.trip_id AND c.status = 'cancelled' AND c.leg_declined_at IS NULL), 0), 0)
  END
  FROM orders o LEFT JOIN trips t ON t.id = o.trip_id
  WHERE o.id = p_order;
$$;

-- When a rider could first be called for this order. Meat orders wait for every
-- shop and the ready time, so the no-rider prompt and cancel must not run
-- before. Packing early or removing the meat shop must not move it back.
CREATE OR REPLACE FUNCTION public.rider_search_start(p_order uuid) RETURNS timestamptz
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
 WITH me AS (SELECT id, trip_id, accepted_at, deliver_from FROM public.orders WHERE id = p_order), cfg AS (
  SELECT make_interval(mins => coalesce((SELECT dispatch_lead_minutes FROM public.delivery_settings LIMIT 1), 10)) AS lead
 ), legs AS (
  SELECT l.status, l.accepted_at, l.preparation_deadline_at, l.packed_at, l.leg_declined_at, public.order_has_meat(l.id) AS meat
  FROM me JOIN public.orders l ON coalesce(l.trip_id, l.id) = coalesce(me.trip_id, me.id)
  WHERE l.status <> 'cancelled' OR l.leg_declined_at IS NOT NULL
 )
 SELECT CASE
  WHEN me.deliver_from IS NOT NULL OR NOT coalesce((SELECT bool_or(meat) FROM legs), false) THEN me.accepted_at
  WHEN EXISTS(SELECT 1 FROM legs WHERE status = 'placed' AND accepted_at IS NULL) THEN 'infinity'::timestamptz
  -- least/greatest skip NULLs: a removed shop that never accepted counts from its removal.
  ELSE greatest(me.accepted_at, (SELECT max(accepted_at) FROM legs WHERE leg_declined_at IS NULL),
    (SELECT max(CASE WHEN leg_declined_at IS NULL THEN least(preparation_deadline_at - cfg.lead, packed_at)
       ELSE least(preparation_deadline_at - cfg.lead, leg_declined_at) END) FROM legs, cfg WHERE meat))
 END FROM me;
$$;
REVOKE ALL ON FUNCTION public.rider_search_start(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rider_search_start(uuid) TO service_role;

-- 20261213090000 with the no-rider clock above.
CREATE OR REPLACE FUNCTION public.run_order_sla(p_limit integer DEFAULT 50)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  s delivery_settings; o orders; v_reason text; v_stage smallint; v_late integer; due timestamptz;
  prompted jsonb := '[]'; reassigned jsonb := '[]'; would jsonb := '[]'; cancelled jsonb := '[]'; overdue jsonb := '[]';
  done uuid[] := '{}';
BEGIN
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Batch limit must be 1–100'; END IF;
  PERFORM set_config('lock_timeout', '1000ms', true);
  SELECT * INTO s FROM delivery_settings LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'no delivery settings'); END IF;

  -- Cancels (stages 2, 3, 5): accepted, not picked up, a deadline passed.
  FOR o IN SELECT * FROM orders
    WHERE status IN ('placed', 'packed') AND picked_up_at IS NULL AND accepted_at IS NOT NULL
      AND (payment_method = 'cod' OR provider_payment_id IS NOT NULL)
      AND sla_clock_start(orders) <= now()
      AND (
        (first_rider_assigned_at IS NULL AND rider_id IS NULL AND greatest(rider_search_start(id), sla_clock_start(orders)) + make_interval(mins => s.no_rider_cancel_minutes) <= now())
        OR (first_rider_assigned_at IS NOT NULL AND greatest(first_rider_assigned_at, sla_clock_start(orders)) + make_interval(mins => s.rider_no_pickup_cancel_minutes) <= now())
        OR sla_clock_start(orders) + make_interval(mins => s.final_pickup_cutoff_minutes) <= now())
      -- Alert-only changes nothing, so recorded orders would come back every
      -- pass and crowd out the rest of the batch.
      -- ponytail: a recorded order isn't re-recorded if its reason later
      -- escalates (no_rider -> delivery_timeout); enforce mode cancels at the first.
      AND NOT (s.sla_mode = 'alert_only' AND EXISTS (SELECT 1 FROM order_sla_events e WHERE e.order_id = orders.id AND e.action = 'would_cancel'))
    ORDER BY sla_clock_start(orders), id LIMIT p_limit FOR UPDATE SKIP LOCKED
  LOOP
    CONTINUE WHEN o.id = ANY(done);
    IF sla_clock_start(o) + make_interval(mins => s.final_pickup_cutoff_minutes) <= now() THEN
      v_reason := CASE WHEN o.packed_at IS NULL THEN 'store_not_packed' ELSE 'delivery_timeout' END; v_stage := 5;
      due := sla_clock_start(o) + make_interval(mins => s.final_pickup_cutoff_minutes);
    ELSIF o.first_rider_assigned_at IS NULL THEN
      v_reason := 'no_rider'; v_stage := 2; due := greatest(rider_search_start(o.id), sla_clock_start(o)) + make_interval(mins => s.no_rider_cancel_minutes);
    ELSE
      v_reason := 'rider_no_pickup'; v_stage := 3; due := greatest(o.first_rider_assigned_at, sla_clock_start(o)) + make_interval(mins => s.rider_no_pickup_cancel_minutes);
    END IF;
    v_late := greatest(0, floor(extract(epoch FROM now() - due) / 60))::integer;
    IF s.sla_mode = 'enforce' THEN
      cancelled := cancelled || sla_cancel_order(o.id, v_reason, 'system');
      done := done || ARRAY(SELECT (c->>'order_id')::uuid FROM jsonb_array_elements(cancelled) c);
    ELSE
      INSERT INTO order_sla_events(order_id, trip_id, stage, action, reason, minutes_late, sla_mode)
      VALUES (o.id, o.trip_id, v_stage, 'would_cancel', v_reason, v_late, s.sla_mode)
      ON CONFLICT (order_id, action, reason) DO NOTHING;
      IF FOUND THEN would := would || jsonb_build_array(jsonb_build_object('order_id', o.id, 'order_number', o.order_number,
        'stage', v_stage, 'reason', v_reason, 'minutes_late', v_late)); END IF;
    END IF;
  END LOOP;

  -- Stage 2 prompt: once per order, both modes (a message, not a cancel).
  FOR o IN SELECT * FROM orders
    WHERE status IN ('placed', 'packed') AND picked_up_at IS NULL AND accepted_at IS NOT NULL
      AND rider_id IS NULL AND first_rider_assigned_at IS NULL AND sla_prompted_at IS NULL
      AND greatest(rider_search_start(id), sla_clock_start(orders)) + make_interval(mins => s.no_rider_prompt_minutes) <= now()
    ORDER BY accepted_at, id LIMIT p_limit FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE orders SET sla_prompted_at = now() WHERE id = o.id AND sla_prompted_at IS NULL;
    INSERT INTO customer_notifications(customer_id, order_id, trip_id, event, title, body)
    VALUES (o.customer_id, o.id, o.trip_id, 'sla_delay', 'Your order is taking longer than usual',
            'Open your order to keep waiting, or cancel for a full refund.')
    ON CONFLICT (order_id, event) DO NOTHING;
    INSERT INTO order_sla_events(order_id, trip_id, stage, action, reason, minutes_late, sla_mode)
    VALUES (o.id, o.trip_id, 2, 'prompted', '', 0, s.sla_mode) ON CONFLICT (order_id, action, reason) DO NOTHING;
    prompted := prompted || jsonb_build_array(jsonb_build_object('order_id', o.id, 'order_number', o.order_number, 'store_id', o.store_id));
  END LOOP;

  -- Stage 3 re-offer: a rider holding an order too long without pickup.
  -- Trips move as one: every unpicked leg this rider holds is released.
  FOR o IN SELECT * FROM orders
    WHERE status IN ('placed', 'packed') AND picked_up_at IS NULL AND rider_id IS NOT NULL
      AND rider_assigned_at + make_interval(mins => s.rider_no_pickup_reassign_minutes) <= now()
      AND NOT (s.sla_mode = 'alert_only' AND EXISTS (SELECT 1 FROM order_sla_events e
        WHERE e.order_id = orders.id AND e.action = 'would_reassign' AND e.reason = orders.rider_id::text))
    ORDER BY rider_assigned_at, id LIMIT p_limit FOR UPDATE SKIP LOCKED
  LOOP
    IF s.sla_mode = 'enforce' THEN
      UPDATE orders SET rider_id = NULL, dispatch_broadcast_at = NULL
        WHERE coalesce(trip_id, id) = coalesce(o.trip_id, o.id) AND rider_id = o.rider_id
          AND status IN ('placed', 'packed') AND picked_up_at IS NULL;
      CONTINUE WHEN NOT FOUND;
      INSERT INTO order_sla_events(order_id, trip_id, stage, action, reason, minutes_late, sla_mode)
      VALUES (o.id, o.trip_id, 3, 'reassigned', o.rider_id::text, 0, s.sla_mode) ON CONFLICT (order_id, action, reason) DO NOTHING;
      reassigned := reassigned || jsonb_build_array(jsonb_build_object('order_id', o.id, 'order_number', o.order_number,
        'store_id', o.store_id, 'trip_id', o.trip_id, 'previous_rider_id', o.rider_id));
    ELSE
      INSERT INTO order_sla_events(order_id, trip_id, stage, action, reason, minutes_late, sla_mode)
      VALUES (o.id, o.trip_id, 3, 'would_reassign', o.rider_id::text, 0, s.sla_mode) ON CONFLICT (order_id, action, reason) DO NOTHING;
    END IF;
  END LOOP;

  -- Stage 4: picked up but late. Never cancelled here; one admin alert.
  FOR o IN SELECT * FROM orders
    WHERE status = 'out_for_delivery' AND delivered_at IS NULL
      AND coalesce(deliver_until, estimated_delivery_at) IS NOT NULL
      AND coalesce(deliver_until, estimated_delivery_at) + make_interval(mins => s.delivery_overdue_alert_minutes) <= now()
      AND NOT EXISTS (SELECT 1 FROM order_sla_events e WHERE e.order_id = orders.id AND e.action = 'overdue_alert')
    ORDER BY estimated_delivery_at, id LIMIT p_limit
  LOOP
    v_late := greatest(0, floor(extract(epoch FROM now() - coalesce(o.deliver_until, o.estimated_delivery_at)) / 60))::integer;
    INSERT INTO order_sla_events(order_id, trip_id, stage, action, reason, minutes_late, sla_mode)
    VALUES (o.id, o.trip_id, 4, 'overdue_alert', '', v_late, s.sla_mode) ON CONFLICT (order_id, action, reason) DO NOTHING;
    IF FOUND THEN overdue := overdue || jsonb_build_array(jsonb_build_object('order_id', o.id, 'order_number', o.order_number,
      'store_id', o.store_id, 'rider_id', o.rider_id, 'minutes_late', v_late)); END IF;
  END LOOP;

  RETURN jsonb_build_object('mode', s.sla_mode, 'prompted', prompted, 'reassigned', reassigned,
    'would_cancel', would, 'cancelled', cancelled, 'overdue', overdue);
END $$;

-- Reports: a removed shop does not keep its trip out of earnings.
CREATE OR REPLACE FUNCTION public.admin_money_summary(p_from timestamptz DEFAULT NULL, p_to timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  with units as (
    select o.id as scope_id, o.delivered_at as done_at,
           o.item_total, coalesce(o.store_item_total, o.item_total) as store_items, coalesce(o.commission_amount, 0) as commission,
           coalesce(o.delivery_fee, 0) as delivery_fee, coalesce(o.handling_fee, 0) as platform_fee,
           coalesce(o.discount_amount, 0) as discount, coalesce(o.total, 0) as total
    from orders o
    where o.trip_id is null and o.status = 'delivered' and o.delivered_at is not null
    union all
    select t.id, l.done_at, l.item_total, l.store_items, l.commission,
           coalesce(t.delivery_fee, 0), coalesce(t.handling_fee, 0),
           -- A discount larger than what was still sent is not all given.
           coalesce(t.discount_amount, 0) - greatest(coalesce((select sum(d.total) from orders d
             where d.trip_id = t.id and d.leg_declined_at is not null), 0) - coalesce(t.removed_amount, 0), 0),
           coalesce(t.total, 0) - coalesce(t.removed_amount, 0)
    from (
      select o.trip_id, max(o.delivered_at) as done_at, sum(o.item_total) as item_total,
             sum(coalesce(o.store_item_total, o.item_total)) as store_items,
             sum(coalesce(o.commission_amount, 0)) as commission,
             bool_and(o.status = 'delivered' and o.delivered_at is not null) as all_delivered
      from orders o where o.trip_id is not null and o.leg_declined_at is null group by o.trip_id
    ) l join trips t on t.id = l.trip_id
    where l.all_delivered
  ), rider_pay as (
    select coalesce(e.trip_id, e.order_id) as scope_id, sum(e.amount - e.tip_amount) as amount, sum(e.tip_amount) as tips
    from rider_earnings e group by 1
  ), period as (
    select u.*, coalesce(r.amount, 0) as rider_pay, coalesce(r.tips, 0) as tips
    from units u left join rider_pay r on r.scope_id = u.scope_id
    where (p_from is null or u.done_at >= p_from) and (p_to is null or u.done_at < p_to)
  ), earned as (
    select count(*) as deliveries,
           coalesce(sum(total), 0) as customer_paid,
           coalesce(sum(item_total), 0) as item_sales,
           coalesce(sum(store_items), 0) as store_items,
           coalesce(sum(commission), 0) as commission,
           coalesce(sum(platform_fee), 0) as platform_fee,
           coalesce(sum(delivery_fee), 0) as delivery_fees,
           coalesce(sum(rider_pay), 0) as rider_pay,
           coalesce(sum(tips), 0) as tips,
           coalesce(sum(discount), 0) as discounts
    from period
  ), store_owed as (
    select o.store_id, sum(coalesce(o.store_item_total, o.item_total) - coalesce(o.commission_amount, 0)) as owed,
           sum(coalesce(o.store_item_total, o.item_total) - coalesce(o.commission_amount, 0)) filter (
             where (p_from is null or o.delivered_at >= p_from) and (p_to is null or o.delivered_at < p_to)) as period_share,
           sum(coalesce(o.store_item_total, o.item_total)) filter (
             where (p_from is null or o.delivered_at >= p_from) and (p_to is null or o.delivered_at < p_to)) as period_sales,
           sum(coalesce(o.commission_amount, 0)) filter (
             where (p_from is null or o.delivered_at >= p_from) and (p_to is null or o.delivered_at < p_to)) as period_commission
    from orders o where o.status = 'delivered' and o.delivered_at is not null
    group by o.store_id
  ), store_paid as (
    select p.store_id,
           sum(p.net_payout) filter (where p.status = 'paid') as paid,
           sum(p.net_payout) filter (where p.status <> 'paid') as in_payouts,
           sum(p.net_payout) as batched
    from payouts p group by p.store_id
  ), store_rows as (
    select s.id as store_id, s.name,
           round(coalesce(o.period_sales, 0), 2) as period_sales,
           round(coalesce(o.period_commission, 0), 2) as period_commission,
           round(coalesce(o.period_share, 0), 2) as period_share,
           round(coalesce(o.owed, 0), 2) as owed_total,
           round(coalesce(p.paid, 0), 2) as paid,
           round(coalesce(p.in_payouts, 0), 2) as in_payouts,
           round(greatest(coalesce(o.owed, 0) - coalesce(p.batched, 0), 0), 2) as not_batched,
           round(coalesce(o.owed, 0) - coalesce(p.paid, 0), 2) as outstanding
    from stores s
    left join store_owed o on o.store_id = s.id
    left join store_paid p on p.store_id = s.id
    where o.store_id is not null or p.store_id is not null
  ), riders as (
    select coalesce(sum(amount), 0) as owed_total,
           coalesce(sum(amount) filter (where paid_at is not null), 0) as paid,
           coalesce(sum(amount) filter (where paid_at is null), 0) as outstanding
    from rider_earnings
  ), cash as (
    select coalesce(sum(amount) filter (where settled_at is null), 0) as with_riders,
           count(*) filter (where settled_at is null) as collections
    from rider_cash_collections
  )
  select jsonb_build_object(
    'earned', (select jsonb_build_object(
      'deliveries', e.deliveries,
      'customerPaid', round(e.customer_paid, 2),
      'itemSales', round(e.item_sales, 2),
      'commission', round(e.commission, 2),
      'platformFee', round(e.platform_fee, 2),
      'deliveryFees', round(e.delivery_fees, 2),
      'riderPay', round(e.rider_pay, 2),
      'riderTips', round(e.tips, 2),
      'deliveryMargin', round(e.delivery_fees - e.rider_pay, 2),
      'discounts', round(e.discounts, 2),
      'markup', round(e.item_sales - e.store_items, 2),
      'storeShare', round(e.store_items - e.commission, 2),
      'net', round(e.item_sales - e.store_items + e.commission + e.platform_fee + e.delivery_fees - e.rider_pay - e.discounts, 2)
    ) from earned e),
    'stores', jsonb_build_object(
      'owedTotal', (select coalesce(sum(owed_total), 0) from store_rows),
      'paid', (select coalesce(sum(paid), 0) from store_rows),
      'inPayouts', (select coalesce(sum(in_payouts), 0) from store_rows),
      'notBatched', (select coalesce(sum(not_batched), 0) from store_rows),
      'outstanding', (select coalesce(sum(outstanding), 0) from store_rows),
      'rows', (select coalesce(jsonb_agg(jsonb_build_object(
          'storeId', store_id, 'name', name, 'periodSales', period_sales,
          'periodCommission', period_commission, 'periodShare', period_share,
          'owedTotal', owed_total, 'paid', paid, 'inPayouts', in_payouts,
          'notBatched', not_batched, 'outstanding', outstanding)
        order by outstanding desc, period_sales desc, name), '[]'::jsonb) from store_rows)
    ),
    'riders', (select jsonb_build_object('owedTotal', round(owed_total, 2), 'paid', round(paid, 2),
      'outstanding', round(outstanding, 2)) from riders),
    'cash', (select jsonb_build_object('withRiders', round(with_riders, 2), 'collections', collections) from cash)
  );
$$;

CREATE OR REPLACE FUNCTION public.admin_revenue_trend()
returns table(week_start date, commission numeric, platform_fee numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  with single_store as (
    select date_trunc('week', o.delivered_at at time zone 'Asia/Kolkata')::date as week,
           coalesce(o.commission_amount, 0) as commission, coalesce(o.handling_fee, 0) as fee
    from orders o
    where o.status = 'delivered' and o.trip_id is null and o.delivered_at is not null
  ), trip_legs as (
    select o.trip_id, bool_and(o.status = 'delivered' and o.delivered_at is not null) as all_delivered,
           max(o.delivered_at) as last_delivered_at, sum(coalesce(o.commission_amount, 0)) as commission
    from orders o where o.trip_id is not null and o.leg_declined_at is null group by o.trip_id
  ), trip_rows as (
    select date_trunc('week', l.last_delivered_at at time zone 'Asia/Kolkata')::date as week,
           l.commission, coalesce(t.handling_fee, 0) as fee
    from trip_legs l join trips t on t.id = l.trip_id
    where l.all_delivered
  )
  select week, sum(commission)::numeric, sum(fee)::numeric
  from (select * from single_store union all select * from trip_rows) rows
  group by week order by week;
$$;

-- 20261113210000 plus the removed shop.
CREATE OR REPLACE FUNCTION public.record_customer_refund_notification() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE event_name text; heading text; copy text;
BEGIN
 IF NEW.refund_status IS NOT DISTINCT FROM OLD.refund_status
    AND NEW.provider_refund_id IS NOT DISTINCT FROM OLD.provider_refund_id THEN RETURN NEW; END IF;
 -- A combined trip refund updates every leg. Notify once, on its first leg.
 -- A removed shop's refund is its own leg's news.
 IF NEW.trip_id IS NOT NULL AND NEW.leg_declined_at IS NULL AND EXISTS(SELECT 1 FROM trip_refunds WHERE trip_id=NEW.trip_id)
    AND NEW.id IS DISTINCT FROM (SELECT id FROM orders WHERE trip_id=NEW.trip_id AND leg_declined_at IS NULL ORDER BY id LIMIT 1) THEN RETURN NEW; END IF;
 IF NEW.refund_status='completed' THEN
  event_name:='refund_completed'; heading:='Refund completed';
  copy:='Your refund has been processed to the original payment method. Check My refunds for details and bank processing times.';
 ELSIF NEW.refund_status='processing' AND NEW.provider_refund_id IS NOT NULL THEN
  event_name:='refund_initiated:'||NEW.provider_refund_id; heading:='Refund initiated';
  copy:='Your refund has been initiated to the original payment method. Check My refunds for the latest status.';
 ELSIF NEW.refund_status IN ('failed','manual_required') THEN
  event_name:='refund_attention'; heading:='Refund update';
  copy:='Your refund needs attention from our team. Open My refunds for details and support.';
 ELSIF NEW.refund_status='processing' THEN
  event_name:='refund_requested'; heading:='Refund requested';
  copy:='Your refund is queued. We will update you when it is initiated. You do not need to request it again.';
 ELSE RETURN NEW; END IF;
 INSERT INTO customer_notifications(customer_id,order_id,trip_id,event,title,body)
 VALUES(NEW.customer_id,NEW.id,NEW.trip_id,event_name,heading,copy)
 ON CONFLICT(order_id,event) DO NOTHING;
 RETURN NEW;
END $$;

-- 103 plus the amount check.
DROP FUNCTION IF EXISTS public.mark_order_refund_manual(uuid, text);
CREATE FUNCTION public.mark_order_refund_manual(p_order uuid, p_reference text, p_expected_paise bigint DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders; ref text:='manual:'||btrim(p_reference);
BEGIN
 IF coalesce(length(btrim(p_reference)),0) NOT BETWEEN 4 AND 64 THEN RAISE EXCEPTION 'Refund reference must be 4-64 characters'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=p_order;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
 IF o.trip_id IS NOT NULL THEN
  PERFORM 1 FROM public.trips WHERE id=o.trip_id FOR UPDATE;
  PERFORM 1 FROM public.orders WHERE trip_id=o.trip_id ORDER BY id FOR UPDATE;
  SELECT * INTO o FROM public.orders WHERE id=p_order;
  IF o.refund_status<>'manual_required' THEN RAISE EXCEPTION 'Refund is not awaiting a manual refund'; END IF;
  -- The amount can grow while the admin is paying; never close more than they saw.
  IF p_expected_paise IS NOT NULL AND EXISTS(SELECT 1 FROM public.trip_refunds WHERE trip_id=o.trip_id
     AND status='manual_required' AND target_paise-refunded_paise<>p_expected_paise) THEN
   RAISE EXCEPTION 'The refund amount changed. Reload and check it before saving.'; END IF;
  UPDATE public.trip_refunds SET status='completed',provider_refund_id=ref,refunded_paise=target_paise,
   lease_token=null,lease_until=null,last_error=null,updated_at=now()
  WHERE trip_id=o.trip_id AND status='manual_required';
  UPDATE public.orders SET refund_status='completed',provider_refund_id=ref,refunded_at=now()
  WHERE trip_id=o.trip_id AND refund_status='manual_required';
 ELSE
  SELECT * INTO o FROM public.orders WHERE id=p_order FOR UPDATE;
  IF o.refund_status<>'manual_required' THEN RAISE EXCEPTION 'Refund is not awaiting a manual refund'; END IF;
  UPDATE public.orders SET refund_status='completed',provider_refund_id=ref,refunded_at=now() WHERE id=p_order;
  UPDATE public.order_refund_jobs SET status='completed',provider_refund_id=ref,lease_token=null,lease_until=null,
   last_error=null,updated_at=now() WHERE order_id=p_order;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.mark_order_refund_manual(uuid, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_order_refund_manual(uuid, text, bigint) TO service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';
