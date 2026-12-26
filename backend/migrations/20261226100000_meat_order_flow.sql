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
        and coalesce(preparation_deadline_at, p_now) <= p_now)
      or (status = 'packed' and coalesce(packed_at, placed_at) < p_now - make_interval(mins => greatest(p_stuck_minutes, 1))))),
    'lateToPack', (select count(*) from orders o where o.status = 'placed' and o.accepted_at is not null
      and o.deliver_from is null and o.preparation_deadline_at < p_now and public.order_has_meat(o.id)),
    'noRiderFound', (select count(*) from admin_dispatch_board(true, 200, 0))
  );
$$;

-- Removing only the meat shop ---------------------------------------------------
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS leg_declined_at timestamptz;
ALTER TABLE public.trip_refunds
 ADD COLUMN IF NOT EXISTS decline_paise bigint NOT NULL DEFAULT 0 CHECK (decline_paise >= 0),
 ADD COLUMN IF NOT EXISTS round integer NOT NULL DEFAULT 0 CHECK (round >= 0);

-- Returns outcome 'declined' when only this shop was removed, 'not_applicable'
-- when the caller must cancel the whole trip as before. Safe to repeat.
CREATE OR REPLACE FUNCTION public.decline_meat_trip_leg(p_order uuid, p_reason text, p_actor_role text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE o public.orders; t public.trips; declined bigint;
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
    OR NOT EXISTS(SELECT 1 FROM orders WHERE trip_id = t.id AND id <> o.id AND status IN ('placed', 'packed'))
    OR (o.payment_method = 'online' AND t.provider_payment_id IS NULL) THEN
  RETURN jsonb_build_object('outcome', 'not_applicable');
 END IF;
 PERFORM 1 FROM products WHERE id IN (SELECT product_id FROM inventory_reservations
  WHERE order_id = o.id AND state IN ('held', 'committed')) ORDER BY id FOR UPDATE;
 UPDATE orders SET status = 'cancelled', cancel_reason = p_reason, cancelled_by = p_actor_role, leg_declined_at = now()
  WHERE id = o.id;
 IF o.payment_method = 'online' THEN
  -- Cumulative: the refund worker counts what was already sent.
  SELECT least(round(sum(total) * 100), round(t.total * 100))::bigint INTO declined
   FROM orders WHERE trip_id = t.id AND leg_declined_at IS NOT NULL;
  IF declined > 0 THEN
   INSERT INTO trip_refunds AS r (trip_id, payment_id, target_paise, decline_paise, status)
   VALUES (t.id, t.provider_payment_id, declined, declined,
    CASE WHEN t.payment_provider <> 'razorpay' THEN 'manual_required' ELSE 'queued' END)
   ON CONFLICT (trip_id) DO UPDATE SET decline_paise = excluded.decline_paise,
    target_paise = greatest(r.target_paise, excluded.target_paise),
    status = CASE WHEN r.status = 'completed' AND excluded.target_paise > r.target_paise
      THEN CASE WHEN r.provider_refund_id LIKE 'manual:%' THEN 'manual_required' ELSE 'queued' END ELSE r.status END,
    next_attempt_at = now(), updated_at = now();
   UPDATE orders SET refund_status = CASE WHEN t.payment_provider <> 'razorpay' THEN 'manual_required' ELSE 'processing' END
    WHERE id = o.id AND refund_status = 'none';
  END IF;
 END IF;
 RETURN jsonb_build_object('outcome', 'declined', 'replayed', false, 'trip_id', t.id);
END $$;
REVOKE ALL ON FUNCTION public.decline_meat_trip_leg(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decline_meat_trip_leg(uuid, text, text) TO service_role;

-- A whole-trip refund after a removed shop raises the same row's target.
CREATE OR REPLACE FUNCTION public.enqueue_trip_refund(p_trip_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare t public.trips;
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
  -- sync); mark_order_refund_manual completes manual_required legs.
  perform 1 from orders where trip_id=t.id order by id for update;
  if t.payment_provider<>'razorpay' or exists(select 1 from trip_refunds where trip_id=t.id and status='manual_required') then
   update orders set refund_status='manual_required' where trip_id=t.id and refund_status in ('none','processing','failed');
  else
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
 UPDATE orders SET refund_status=CASE WHEN t.payment_provider<>'razorpay' THEN 'manual_required' ELSE 'processing' END
  WHERE trip_id=p_trip AND refund_status='none';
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
 status=coalesce(p_patch->>'status',status),
 last_error=CASE WHEN p_patch ? 'last_error' THEN p_patch->>'last_error' ELSE last_error END,
 next_attempt_at=coalesce((p_patch->>'next_attempt_at')::timestamptz,next_attempt_at),
 lease_token=CASE WHEN (p_patch->>'release')::boolean THEN null ELSE lease_token END,
 lease_until=CASE WHEN (p_patch->>'release')::boolean THEN null ELSE lease_until END,updated_at=now()
 WHERE id=j.id RETURNING * INTO j;
 IF j.status IN('processing','completed','failed','manual_required') THEN
  UPDATE orders SET refund_status=j.status,provider_refund_id=coalesce(j.provider_refund_id,provider_refund_id),
    refunded_at=CASE WHEN j.status='completed' THEN coalesce(refunded_at,now()) ELSE refunded_at END
  WHERE trip_id=j.trip_id AND refund_status NOT IN ('completed','none')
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

COMMIT;
NOTIFY pgrst, 'reload schema';
