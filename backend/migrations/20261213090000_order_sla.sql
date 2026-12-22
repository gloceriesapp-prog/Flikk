-- Delivery SLA: orders that can't be delivered in time are cancelled and
-- refunded automatically, but ONLY while the goods are still at the store.
-- Once a rider has picked up (picked_up_at / out_for_delivery / delivered)
-- nothing here cancels; admin is alerted instead.
--
-- Stages (minutes from delivery_settings, never hardcoded):
--   1  store hasn't accepted        -> unchanged: cancel_unanswered_store_orders
--   2  accepted, no rider ever      -> prompt customer at no_rider_prompt_minutes,
--                                      cancel 'no_rider' at no_rider_cancel_minutes
--   3  rider assigned, not picked   -> re-offer at rider_no_pickup_reassign_minutes,
--                                      cancel 'rider_no_pickup' at
--                                      rider_no_pickup_cancel_minutes after the FIRST assignment
--   4  picked up                    -> never cancelled; admin alert at promised
--                                      time + delivery_overdue_alert_minutes. Admin may
--                                      then end it by hand (admin_fail_overdue_order):
--                                      out_for_delivery -> failed, the same move a rider's
--                                      failed delivery makes, so the existing refund
--                                      trigger refunds an online payment.
--   5  not picked up at the cutoff  -> cancel 'delivery_timeout' (or
--                                      'store_not_packed') at final_pickup_cutoff_minutes
-- The clock starts when the order reached the store (store_visible_at: COD at
-- checkout, online once paid); for a scheduled order, at its slot start.
--
-- sla_mode 'alert_only' (default) records what WOULD be cancelled in
-- order_sla_events and changes nothing; 'enforce' cancels.
--
-- A cancel is the same guarded status write as cancel_unanswered_store_orders:
-- the existing triggers on orders release stock, queue the refund (full total,
-- delivery fee included; COD has no payment, so none) and write the customer
-- notification row. Store payout: an order cancelled for a reason that is not
-- the store's fault AFTER the store packed it is still paid, as a ledger
-- ADJUSTMENT (a refund reverses ORDER_EARNING rows, never this).

ALTER TABLE public.delivery_settings
  ADD COLUMN IF NOT EXISTS no_rider_prompt_minutes integer NOT NULL DEFAULT 15 CHECK (no_rider_prompt_minutes BETWEEN 1 AND 1440),
  ADD COLUMN IF NOT EXISTS no_rider_cancel_minutes integer NOT NULL DEFAULT 30 CHECK (no_rider_cancel_minutes BETWEEN 1 AND 1440),
  ADD COLUMN IF NOT EXISTS rider_no_pickup_reassign_minutes integer NOT NULL DEFAULT 20 CHECK (rider_no_pickup_reassign_minutes BETWEEN 1 AND 1440),
  ADD COLUMN IF NOT EXISTS rider_no_pickup_cancel_minutes integer NOT NULL DEFAULT 45 CHECK (rider_no_pickup_cancel_minutes BETWEEN 1 AND 1440),
  ADD COLUMN IF NOT EXISTS delivery_overdue_alert_minutes integer NOT NULL DEFAULT 30 CHECK (delivery_overdue_alert_minutes BETWEEN 1 AND 1440),
  ADD COLUMN IF NOT EXISTS final_pickup_cutoff_minutes integer NOT NULL DEFAULT 90 CHECK (final_pickup_cutoff_minutes BETWEEN 1 AND 1440),
  ADD COLUMN IF NOT EXISTS sla_mode text NOT NULL DEFAULT 'alert_only' CHECK (sla_mode IN ('alert_only', 'enforce')),
  -- Shown in the cancellation message ("within N days"). Unset = the message
  -- names no timeline. Fill it from your payment provider's refund time.
  ADD COLUMN IF NOT EXISTS sla_refund_days integer NULL CHECK (sla_refund_days IS NULL OR sla_refund_days BETWEEN 1 AND 60);
-- Razorpay's normal refund reaches the customer in 5-7 working days.
UPDATE public.delivery_settings SET sla_refund_days = 7 WHERE sla_refund_days IS NULL;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS rider_assigned_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS first_rider_assigned_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS sla_prompted_at timestamptz NULL;

-- Every way a rider gets an order (rider accept, admin assign, trip assign)
-- writes rider_id, so the assignment clock is stamped here, once.
CREATE OR REPLACE FUNCTION public.stamp_rider_assignment()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.rider_id IS DISTINCT FROM OLD.rider_id THEN
    IF NEW.rider_id IS NULL THEN
      NEW.rider_assigned_at := NULL;
    ELSE
      NEW.rider_assigned_at := now();
      NEW.first_rider_assigned_at := coalesce(OLD.first_rider_assigned_at, now());
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS orders_stamp_rider_assignment ON public.orders;
CREATE TRIGGER orders_stamp_rider_assignment BEFORE UPDATE OF rider_id ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.stamp_rider_assignment();

-- What the SLA did or would have done, once per order/action/reason: the
-- alert-only record, the idempotency key for prompts and alerts, the audit.
CREATE TABLE IF NOT EXISTS public.order_sla_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  trip_id uuid NULL,
  stage smallint NOT NULL CHECK (stage BETWEEN 2 AND 5),
  action text NOT NULL CHECK (action IN ('prompted', 'would_reassign', 'reassigned', 'would_cancel', 'cancelled', 'overdue_alert')),
  reason text NOT NULL DEFAULT '',
  minutes_late integer NOT NULL DEFAULT 0,
  sla_mode text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, action, reason)
);
CREATE INDEX IF NOT EXISTS order_sla_events_recent_idx ON public.order_sla_events (created_at DESC, action);
ALTER TABLE public.order_sla_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_sla_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sla_clock_start(o public.orders)
RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $$
  SELECT coalesce(o.deliver_from, o.store_visible_at, o.placed_at)
$$;

-- Status before pickup: the only ones an SLA cancel may ever touch.
-- out_for_delivery / delivered are never in this set.
CREATE OR REPLACE FUNCTION public.sla_cancellable(o public.orders)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT o.status IN ('placed', 'packed') AND o.picked_up_at IS NULL
$$;

-- One guarded cancel for an order (single, or its whole trip), shared by the
-- job and the customer's "Cancel & refund". Returns the cancelled orders, or
-- an empty array when the order had moved on (picked up meanwhile, already
-- cancelled): the caller does nothing more.
CREATE OR REPLACE FUNCTION public.sla_cancel_order(p_order uuid, p_reason text, p_actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  o orders; r jsonb; cancelled jsonb := '[]'; x record; days integer; refund_line text;
  store_paid boolean; net bigint;
BEGIN
  IF p_reason NOT IN ('no_rider', 'rider_no_pickup', 'store_not_packed', 'delivery_timeout', 'customer_cancel_delay') THEN
    RAISE EXCEPTION USING errcode = 'P0422', message = 'Unknown SLA cancel reason'; END IF;
  IF p_actor NOT IN ('system', 'customer', 'admin') THEN
    RAISE EXCEPTION USING errcode = 'P0422', message = 'Unknown cancelling role'; END IF;
  SELECT * INTO o FROM orders WHERE id = p_order;
  IF NOT FOUND THEN RETURN cancelled; END IF;
  SELECT sla_refund_days INTO days FROM delivery_settings LIMIT 1;

  IF o.trip_id IS NULL THEN
    SELECT * INTO o FROM orders WHERE id = p_order FOR UPDATE;
    IF NOT sla_cancellable(o) THEN RETURN cancelled; END IF;
    PERFORM 1 FROM products WHERE id IN (SELECT product_id FROM inventory_reservations
      WHERE order_id = o.id AND state IN ('held', 'committed')) ORDER BY id FOR UPDATE;
    -- Guarded write: a pickup that lands first leaves this a no-op.
    UPDATE orders SET status = 'cancelled', cancel_reason = p_reason, cancelled_by = p_actor
      WHERE id = o.id AND status IN ('placed', 'packed') AND picked_up_at IS NULL;
    IF NOT FOUND THEN RETURN cancelled; END IF;
  ELSE
    PERFORM pg_advisory_xact_lock(hashtextextended(o.trip_id::text, 790));
    -- No leg may have left a store: a trip is delivered as one run.
    IF EXISTS (SELECT 1 FROM orders WHERE trip_id = o.trip_id AND NOT sla_cancellable(orders) AND status <> 'cancelled') THEN
      RETURN cancelled; END IF;
    r := cancel_trip_from_leg(o.id, p_reason, p_actor);
    IF r->>'outcome' <> 'cancelled' THEN RETURN cancelled; END IF;
  END IF;

  FOR x IN SELECT * FROM orders WHERE coalesce(trip_id, id) = coalesce(o.trip_id, o.id) AND status = 'cancelled' AND cancel_reason = p_reason LOOP
    -- Store payout: not the store's fault and already packed -> still paid.
    store_paid := p_reason <> 'store_not_packed' AND x.packed_at IS NOT NULL;
    IF store_paid THEN
      net := snapshot_order_money(x.id);
      IF coalesce(net, 0) > 0 THEN
        INSERT INTO store_ledger_entries(store_id, order_id, type, amount_paise, payable_at, created_by, reference, idempotency_key, notes)
        VALUES (x.store_id, x.id, 'ADJUSTMENT', net, store_close_after(x.store_id, now()), 'system', x.order_number,
                'sla-paid:' || x.id, 'Cancelled after packing (' || p_reason || '): store still paid')
        ON CONFLICT (idempotency_key) DO NOTHING;
      ELSE
        store_paid := false;
      END IF;
    END IF;

    -- The customer's cancellation message (the row the status trigger just
    -- wrote, still unsent in this transaction). Single online orders name the
    -- refund amount; a trip's one refund covers several legs, so no amount.
    refund_line := CASE
      WHEN x.payment_method = 'cod' THEN ''
      WHEN x.trip_id IS NULL THEN ' ₹' || trim(to_char(x.total, 'FM999999990.00')) || ' will be refunded to your original payment method'
      ELSE ' Your payment will be refunded to your original payment method'
    END || CASE WHEN x.payment_method <> 'cod' AND days IS NOT NULL THEN ' within ' || days || ' days.' WHEN x.payment_method <> 'cod' THEN '.' ELSE '' END;
    UPDATE customer_notifications
      SET title = 'Order cancelled',
          body = CASE WHEN p_reason = 'customer_cancel_delay' THEN 'Your order is cancelled.' ELSE 'Sorry, we couldn''t deliver your order in time. It''s cancelled.' END || refund_line
      WHERE order_id = x.id AND event = 'cancelled' AND push_sent_at IS NULL;

    INSERT INTO order_sla_events(order_id, trip_id, stage, action, reason, minutes_late, sla_mode)
    VALUES (x.id, x.trip_id, CASE p_reason WHEN 'no_rider' THEN 2 WHEN 'customer_cancel_delay' THEN 2 WHEN 'rider_no_pickup' THEN 3 ELSE 5 END,
            'cancelled', p_reason, 0, (SELECT sla_mode FROM delivery_settings LIMIT 1))
    ON CONFLICT (order_id, action, reason) DO NOTHING;

    cancelled := cancelled || jsonb_build_array(jsonb_build_object(
      'order_id', x.id, 'order_number', x.order_number, 'trip_id', x.trip_id, 'store_id', x.store_id,
      'rider_id', x.rider_id, 'customer_id', x.customer_id, 'reason', p_reason, 'store_paid', store_paid,
      'payment_method', x.payment_method, 'total', x.total));
  END LOOP;
  RETURN cancelled;
END $$;

-- The SLA pass: prompts, re-offers, overdue alerts and (in enforce mode)
-- cancels, in small batches. Rows are claimed FOR UPDATE SKIP LOCKED so
-- worker replicas never work the same order twice.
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
        (first_rider_assigned_at IS NULL AND rider_id IS NULL AND greatest(accepted_at, sla_clock_start(orders)) + make_interval(mins => s.no_rider_cancel_minutes) <= now())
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
      v_reason := 'no_rider'; v_stage := 2; due := greatest(o.accepted_at, sla_clock_start(o)) + make_interval(mins => s.no_rider_cancel_minutes);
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
      AND greatest(accepted_at, sla_clock_start(orders)) + make_interval(mins => s.no_rider_prompt_minutes) <= now()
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

-- Customer "Cancel & refund" after the delay prompt: the same guarded cancel,
-- only for their own order, only once prompted, only before pickup.
CREATE OR REPLACE FUNCTION public.customer_cancel_delayed_order(p_order uuid, p_customer uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE o orders;
BEGIN
  SELECT * INTO o FROM orders WHERE id = p_order AND customer_id = p_customer;
  IF NOT FOUND THEN RAISE EXCEPTION USING errcode = 'P0404', message = 'Order not found'; END IF;
  IF o.sla_prompted_at IS NULL THEN RAISE EXCEPTION USING errcode = 'P0409', message = 'This order can''t be cancelled this way'; END IF;
  IF NOT sla_cancellable(o) THEN RAISE EXCEPTION USING errcode = 'P0409', message = 'Your order is already on its way'; END IF;
  RETURN jsonb_build_object('cancelled', sla_cancel_order(o.id, 'customer_cancel_delay', 'customer'));
END $$;

-- Stage 4 manual action: a picked-up order is late and the rider can't
-- finish it. Admin ends it: out_for_delivery -> failed (the state machine's
-- only exit besides delivered), reason delivery_timeout, by admin. The
-- existing triggers refund an online payment (full total) and tell the
-- customer. The store packed and handed over, so it is still paid. Single
-- orders only: a trip's legs are delivered as one run and its shared payment
-- is refunded through the trip failure flow.
CREATE OR REPLACE FUNCTION public.admin_fail_overdue_order(p_order uuid, p_reason text, p_admin_email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE o orders; why text := admin_assert_reason(p_reason); net bigint; paid boolean := false;
BEGIN
  SELECT * INTO o FROM orders WHERE id = p_order FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING errcode = 'P0404', message = 'Order not found'; END IF;
  IF o.trip_id IS NOT NULL THEN
    RAISE EXCEPTION USING errcode = 'P0409', message = 'Multi-shop trips can''t be ended here; use the trip failure refund'; END IF;
  IF o.status <> 'out_for_delivery' THEN
    RAISE EXCEPTION USING errcode = 'P0409', message = 'Only an order out for delivery can be ended here'; END IF;
  UPDATE orders SET status = 'failed', cancel_reason = 'delivery_timeout', cancelled_by = 'admin'
    WHERE id = o.id AND status = 'out_for_delivery';
  net := snapshot_order_money(o.id);
  IF coalesce(net, 0) > 0 THEN
    INSERT INTO store_ledger_entries(store_id, order_id, type, amount_paise, payable_at, created_by, reference, idempotency_key, notes)
    VALUES (o.store_id, o.id, 'ADJUSTMENT', net, store_close_after(o.store_id, now()), 'system', o.order_number,
            'sla-paid:' || o.id, 'Ended by admin after pickup (late): store still paid')
    ON CONFLICT (idempotency_key) DO NOTHING;
    paid := true;
  END IF;
  PERFORM record_admin_order_action(o.id, NULL, 'cancel', 'out_for_delivery', 'failed', why, p_admin_email);
  RETURN jsonb_build_object('outcome', 'failed', 'order_id', o.id, 'order_number', o.order_number,
    'store_id', o.store_id, 'rider_id', o.rider_id, 'store_paid', paid);
END $$;

REVOKE ALL ON FUNCTION public.sla_cancel_order(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.run_order_sla(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.customer_cancel_delayed_order(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sla_cancel_order(uuid, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.admin_fail_overdue_order(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_fail_overdue_order(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.run_order_sla(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.customer_cancel_delayed_order(uuid, uuid) TO service_role;
