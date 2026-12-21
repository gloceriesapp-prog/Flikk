\set ON_ERROR_STOP on
-- Migration 20261213090000: delivery SLA. Orders are cancelled (enforce) or
-- recorded (alert_only) at exactly the configured minute and not one minute
-- before; nothing that has left the store is ever cancelled; cancels are
-- idempotent; refunds only for paid online orders; store payout by reason.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-0000000a1aa0','SLA zone','sla-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES
 ('00000000-0000-4000-8000-0000000a1ac1','+919999711001','customer',true),
 ('00000000-0000-4000-8000-0000000a1ad1','+919999711002','store_owner',true),
 ('00000000-0000-4000-8000-0000000a1ae1','+919999711003','rider',true),
 ('00000000-0000-4000-8000-0000000a1ae2','+919999711004','rider',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng,is_active) VALUES
 ('00000000-0000-4000-8000-0000000a1af1','00000000-0000-4000-8000-0000000a1ad1','00000000-0000-4000-8000-0000000a1aa0','SLA shop','grocery','Test',12.97,77.59,true);
INSERT INTO addresses(id,user_id,line1,zone_id,latitude,longitude) VALUES('00000000-0000-4000-8000-0000000a1ab1','00000000-0000-4000-8000-0000000a1ac1','1 SLA Road','00000000-0000-4000-8000-0000000a1aa0',12.97,77.59);
INSERT INTO products(id,store_id,name,unit,price,category,approval_status,is_in_stock,stock_status,stock_tracking_enabled,stock_quantity) VALUES
 ('00000000-0000-4000-8000-0000000a1a11','00000000-0000-4000-8000-0000000a1af1','Rice','1 kg',100,'Grocery','approved',true,'in_stock',true,500);
SET LOCAL session_replication_role=origin;
CREATE OR REPLACE FUNCTION checkout_assert_store(customer uuid, address_id uuid, store_id uuid) RETURNS void LANGUAGE sql AS $$ SELECT $$;
UPDATE platform_settings SET cod_max_open_orders=20;
UPDATE delivery_settings SET no_rider_prompt_minutes=15, no_rider_cancel_minutes=30, rider_no_pickup_reassign_minutes=20,
  rider_no_pickup_cancel_minutes=45, delivery_overdue_alert_minutes=30, final_pickup_cutoff_minutes=90, sla_refund_days=7;

-- A fresh accepted order. paid=true makes it a captured online payment.
CREATE FUNCTION pg_temp.mk(paid boolean, accepted_ago interval) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE r jsonb; v uuid;
BEGIN
 r := create_checkout_attempt('00000000-0000-4000-8000-0000000a1ac1', gen_random_uuid(),'fp','order',
  jsonb_build_object('p_store_id','00000000-0000-4000-8000-0000000a1af1','p_address_id','00000000-0000-4000-8000-0000000a1ab1',
   'p_item_total',100,'p_delivery_fee',25,'p_commission_amount',5,'p_total',125,'p_discount_amount',0,'p_handling_fee',0,
   'p_payment_method','cod','p_items',jsonb_build_array(jsonb_build_object('product_id','00000000-0000-4000-8000-0000000a1a11','quantity',1,'unit_price_at_order',100)))) -> 'result';
 v := (r->>'id')::uuid;
 SET LOCAL session_replication_role=replica;
 UPDATE orders SET accepted_at=now()-accepted_ago, store_visible_at=now()-accepted_ago-interval '1 minute',
   placed_at=now()-accepted_ago-interval '1 minute' WHERE orders.id=v;
 IF paid THEN UPDATE orders SET payment_method='online', payment_provider='razorpay', provider_payment_id='pay_test_'||left(v::text,8) WHERE orders.id=v; END IF;
 SET LOCAL session_replication_role=origin;
 RETURN v;
END $$;
CREATE FUNCTION pg_temp.shift(o uuid, cols text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN SET LOCAL session_replication_role=replica; EXECUTE format('UPDATE orders SET %s WHERE id=%L', cols, o); SET LOCAL session_replication_role=origin; END $$;

DO $$
DECLARE a uuid; b uuid; c uuid; d uuid; e uuid; f uuid; g uuid; h uuid; r jsonb; n integer;
BEGIN
 UPDATE delivery_settings SET sla_mode='enforce';

 -- Stage 2: no rider. 29 min after acceptance: nothing; 30: cancelled 'no_rider'.
 a := pg_temp.mk(true, interval '29 minutes 30 seconds');
 b := pg_temp.mk(true, interval '30 minutes 30 seconds');
 c := pg_temp.mk(false, interval '30 minutes 30 seconds');                       -- COD
 PERFORM run_order_sla(50);
 IF (SELECT status FROM orders WHERE id=a) <> 'placed' THEN RAISE EXCEPTION 'Cancelled a minute early'; END IF;
 IF (SELECT status||'/'||cancel_reason||'/'||cancelled_by FROM orders WHERE id=b) <> 'cancelled/no_rider/system' THEN RAISE EXCEPTION 'No-rider cancel missing: %', (SELECT status||'/'||coalesce(cancel_reason,'') FROM orders WHERE id=b); END IF;
 -- Online: full refund including the delivery fee (total 125).
 IF (SELECT target_paise FROM order_refund_jobs WHERE order_id=b) <> 12500 THEN RAISE EXCEPTION 'Refund not the full total'; END IF;
 -- COD: cancelled, nothing to refund.
 IF (SELECT status FROM orders WHERE id=c) <> 'cancelled' OR EXISTS(SELECT 1 FROM order_refund_jobs WHERE order_id=c) THEN RAISE EXCEPTION 'COD refund queued'; END IF;
 IF (SELECT body FROM customer_notifications WHERE order_id=b AND event='cancelled') NOT LIKE '%₹125.00 will be refunded%within 7 days.' THEN
   RAISE EXCEPTION 'Customer message: %', (SELECT body FROM customer_notifications WHERE order_id=b AND event='cancelled'); END IF;
 IF (SELECT body FROM customer_notifications WHERE order_id=c AND event='cancelled') LIKE '%refund%' THEN RAISE EXCEPTION 'COD message mentions a refund'; END IF;

 -- Idempotent: a second pass refunds, notifies and pays nothing more.
 PERFORM run_order_sla(50);
 PERFORM sla_cancel_order(b, 'no_rider', 'system');
 IF (SELECT count(*) FROM order_refund_jobs WHERE order_id=b) <> 1 OR (SELECT count(*) FROM customer_notifications WHERE order_id=b AND event='cancelled') <> 1
   OR (SELECT count(*) FROM order_sla_events WHERE order_id=b AND action='cancelled') <> 1 THEN RAISE EXCEPTION 'Second pass not idempotent'; END IF;

 -- Picked up, out for delivery or delivered: never cancelled, however late.
 d := pg_temp.mk(true, interval '5 hours');
 PERFORM pg_temp.shift(d, 'status=''out_for_delivery'', packed_at=now()-interval ''4 hours'', picked_up_at=now()-interval ''3 hours''');
 e := pg_temp.mk(true, interval '5 hours');
 PERFORM pg_temp.shift(e, 'status=''delivered'', packed_at=now()-interval ''4 hours'', picked_up_at=now()-interval ''3 hours'', delivered_at=now()-interval ''2 hours''');
 f := pg_temp.mk(true, interval '5 hours');                                    -- packed, but picked up: still packed status? no: picked_up_at set
 PERFORM pg_temp.shift(f, 'status=''packed'', packed_at=now()-interval ''4 hours'', picked_up_at=now()-interval ''1 minute''');
 PERFORM run_order_sla(50);
 IF (SELECT array_agg(status ORDER BY status) FROM orders WHERE id IN (d,e,f)) <> ARRAY['delivered','out_for_delivery','packed'] THEN RAISE EXCEPTION 'A picked-up order was cancelled'; END IF;
 IF jsonb_array_length(sla_cancel_order(d,'delivery_timeout','system')) <> 0 OR jsonb_array_length(sla_cancel_order(f,'delivery_timeout','system')) <> 0 THEN
   RAISE EXCEPTION 'Direct cancel of a picked-up order went through'; END IF;
 IF EXISTS(SELECT 1 FROM order_refund_jobs WHERE order_id IN (d,e,f)) THEN RAISE EXCEPTION 'Picked-up order refunded'; END IF;

 -- Race: the rider marks pickup just before the cancel writes: no cancel, no refund.
 g := pg_temp.mk(true, interval '40 minutes');
 PERFORM pg_temp.shift(g, 'status=''out_for_delivery'', picked_up_at=now(), packed_at=now()-interval ''5 minutes''');
 IF jsonb_array_length(sla_cancel_order(g,'no_rider','system')) <> 0 OR (SELECT status FROM orders WHERE id=g) <> 'out_for_delivery'
   OR EXISTS(SELECT 1 FROM order_refund_jobs WHERE order_id=g) THEN RAISE EXCEPTION 'Race: picked-up order cancelled'; END IF;

 -- Store payout by reason: packed then cancelled for a non-store reason -> paid (ADJUSTMENT).
 h := pg_temp.mk(true, interval '31 minutes');
 PERFORM pg_temp.shift(h, 'status=''packed'', packed_at=now()-interval ''20 minutes''');
 PERFORM run_order_sla(50);
 IF (SELECT cancel_reason FROM orders WHERE id=h) <> 'no_rider' THEN RAISE EXCEPTION 'Packed no-rider not cancelled'; END IF;
 IF (SELECT count(*) FROM store_ledger_entries WHERE order_id=h AND type='ADJUSTMENT' AND amount_paise>0) <> 1 THEN RAISE EXCEPTION 'Packed order not paid'; END IF;
 -- A refund completing later never takes that payment back.
 UPDATE orders SET refund_status='completed' WHERE id=h;
 IF EXISTS(SELECT 1 FROM store_ledger_entries WHERE order_id=h AND type='REFUND_REVERSAL') THEN RAISE EXCEPTION 'Refund reversed the SLA payment'; END IF;
 -- Never packed (no_rider while the store was still packing): existing rule, not paid.
 IF EXISTS(SELECT 1 FROM store_ledger_entries WHERE order_id=b) THEN RAISE EXCEPTION 'Unpacked no-rider order paid'; END IF;
END $$;

DO $$
DECLARE a uuid; b uuid; c uuid; d uuid; e uuid; f uuid; r jsonb;
BEGIN
 UPDATE delivery_settings SET sla_mode='enforce';
 -- Stage 3: rider holding it. Reassign at 20 min (not 19), cancel at 45 after the FIRST assignment.
 a := pg_temp.mk(true, interval '25 minutes');
 PERFORM pg_temp.shift(a, 'status=''packed'', packed_at=now()-interval ''22 minutes'', rider_id=''00000000-0000-4000-8000-0000000a1ae1'', rider_assigned_at=now()-interval ''19 minutes 30 seconds'', first_rider_assigned_at=now()-interval ''19 minutes 30 seconds''');
 b := pg_temp.mk(true, interval '25 minutes');
 PERFORM pg_temp.shift(b, 'status=''packed'', packed_at=now()-interval ''22 minutes'', rider_id=''00000000-0000-4000-8000-0000000a1ae1'', rider_assigned_at=now()-interval ''20 minutes 30 seconds'', first_rider_assigned_at=now()-interval ''20 minutes 30 seconds''');
 r := run_order_sla(50);
 IF (SELECT rider_id FROM orders WHERE id=a) IS NULL THEN RAISE EXCEPTION 'Reassigned a minute early'; END IF;
 IF (SELECT rider_id FROM orders WHERE id=b) IS NOT NULL OR (SELECT status FROM orders WHERE id=b) <> 'packed' THEN RAISE EXCEPTION 'Not re-offered at 20 min'; END IF;
 IF jsonb_array_length(r->'reassigned') <> 1 THEN RAISE EXCEPTION 'Reassign not reported'; END IF;
 -- Re-offered and taken by another rider: the clock for the cancel is still the first assignment.
 c := pg_temp.mk(true, interval '50 minutes');
 PERFORM pg_temp.shift(c, 'status=''packed'', packed_at=now()-interval ''48 minutes'', rider_id=''00000000-0000-4000-8000-0000000a1ae2'', rider_assigned_at=now()-interval ''2 minutes'', first_rider_assigned_at=now()-interval ''45 minutes 30 seconds''');
 PERFORM run_order_sla(50);
 IF (SELECT status||'/'||cancel_reason FROM orders WHERE id=c) <> 'cancelled/rider_no_pickup' THEN RAISE EXCEPTION 'rider_no_pickup not at 45 min after first assignment'; END IF;
 IF (SELECT count(*) FROM store_ledger_entries WHERE order_id=c AND type='ADJUSTMENT') <> 1 THEN RAISE EXCEPTION 'rider_no_pickup packed order not paid'; END IF;

 -- Stage 5: final cutoff 90 min from the clock start. Never packed -> store_not_packed, not paid.
 d := pg_temp.mk(true, interval '89 minutes');
 PERFORM pg_temp.shift(d, 'store_visible_at=now()-interval ''89 minutes 30 seconds'', rider_id=''00000000-0000-4000-8000-0000000a1ae2'', rider_assigned_at=now()-interval ''5 minutes'', first_rider_assigned_at=now()-interval ''5 minutes''');
 e := pg_temp.mk(true, interval '91 minutes');
 PERFORM pg_temp.shift(e, 'store_visible_at=now()-interval ''90 minutes 30 seconds'', rider_id=''00000000-0000-4000-8000-0000000a1ae2'', rider_assigned_at=now()-interval ''5 minutes'', first_rider_assigned_at=now()-interval ''5 minutes''');
 PERFORM run_order_sla(50);
 IF (SELECT status FROM orders WHERE id=d) = 'cancelled' THEN RAISE EXCEPTION 'Final cutoff a minute early'; END IF;
 IF (SELECT cancel_reason FROM orders WHERE id=e) <> 'store_not_packed' THEN RAISE EXCEPTION 'Final cutoff reason: %', (SELECT coalesce(cancel_reason,status) FROM orders WHERE id=e); END IF;
 IF EXISTS(SELECT 1 FROM store_ledger_entries WHERE order_id=e) THEN RAISE EXCEPTION 'store_not_packed order paid'; END IF;
 -- Packed but never picked up at the cutoff -> delivery_timeout, paid.
 f := pg_temp.mk(true, interval '91 minutes');
 PERFORM pg_temp.shift(f, 'status=''packed'', packed_at=now()-interval ''60 minutes'', store_visible_at=now()-interval ''90 minutes 30 seconds'', rider_id=''00000000-0000-4000-8000-0000000a1ae2'', rider_assigned_at=now()-interval ''5 minutes'', first_rider_assigned_at=now()-interval ''5 minutes''');
 PERFORM run_order_sla(50);
 IF (SELECT cancel_reason FROM orders WHERE id=f) <> 'delivery_timeout' THEN RAISE EXCEPTION 'delivery_timeout missing'; END IF;
 IF (SELECT count(*) FROM store_ledger_entries WHERE order_id=f AND type='ADJUSTMENT') <> 1 THEN RAISE EXCEPTION 'delivery_timeout packed order not paid'; END IF;
END $$;

DO $$
DECLARE a uuid; b uuid; c uuid; d uuid; e uuid; r jsonb;
BEGIN
 -- Scheduled orders: the clock is the slot start, not acceptance or placement.
 UPDATE delivery_settings SET sla_mode='enforce';
 a := pg_temp.mk(true, interval '3 hours');
 PERFORM pg_temp.shift(a, 'deliver_from=now()+interval ''1 hour'', deliver_until=now()+interval ''2 hours''');
 b := pg_temp.mk(true, interval '3 hours');
 PERFORM pg_temp.shift(b, 'deliver_from=now()-interval ''29 minutes 30 seconds'', deliver_until=now()+interval ''30 minutes''');
 c := pg_temp.mk(true, interval '3 hours');
 PERFORM pg_temp.shift(c, 'deliver_from=now()-interval ''30 minutes 30 seconds'', deliver_until=now()+interval ''30 minutes''');
 PERFORM run_order_sla(50);
 IF (SELECT status FROM orders WHERE id=a) = 'cancelled' THEN RAISE EXCEPTION 'Scheduled order cancelled before its slot'; END IF;
 IF (SELECT status FROM orders WHERE id=b) = 'cancelled' THEN RAISE EXCEPTION 'Scheduled order cancelled a minute before slot + 30'; END IF;
 IF (SELECT cancel_reason FROM orders WHERE id=c) <> 'no_rider' THEN RAISE EXCEPTION 'Scheduled no-rider not from slot start'; END IF;

 -- Alert-only (the default): cancels nothing, refunds nothing, records once.
 UPDATE delivery_settings SET sla_mode='alert_only';
 d := pg_temp.mk(true, interval '95 minutes');
 PERFORM run_order_sla(50);
 PERFORM run_order_sla(50);
 IF (SELECT status FROM orders WHERE id=d) <> 'placed' OR EXISTS(SELECT 1 FROM order_refund_jobs WHERE order_id=d) THEN RAISE EXCEPTION 'Alert-only cancelled or refunded'; END IF;
 IF (SELECT count(*) FROM order_sla_events WHERE order_id=d AND action='would_cancel') <> 1 THEN RAISE EXCEPTION 'Alert-only not recorded once'; END IF;
 IF (SELECT minutes_late FROM order_sla_events WHERE order_id=d AND action='would_cancel') < 4 THEN RAISE EXCEPTION 'Minutes late not recorded'; END IF;

 -- Stage 2 prompt at 15 min (not 14), once, both modes.
 a := pg_temp.mk(true, interval '14 minutes 30 seconds');
 b := pg_temp.mk(true, interval '15 minutes 30 seconds');
 PERFORM run_order_sla(50);
 PERFORM run_order_sla(50);
 IF EXISTS(SELECT 1 FROM customer_notifications WHERE order_id=a AND event='sla_delay') THEN RAISE EXCEPTION 'Prompt a minute early'; END IF;
 IF (SELECT count(*) FROM customer_notifications WHERE order_id=b AND event='sla_delay') <> 1 OR (SELECT sla_prompted_at FROM orders WHERE id=b) IS NULL THEN RAISE EXCEPTION 'Prompt not sent once'; END IF;
 -- Customer "Cancel & refund" after the prompt: same guarded cancel.
 BEGIN PERFORM customer_cancel_delayed_order(a, '00000000-0000-4000-8000-0000000a1ac1'); RAISE EXCEPTION 'Unprompted customer cancel allowed';
 EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 r := customer_cancel_delayed_order(b, '00000000-0000-4000-8000-0000000a1ac1');
 IF (SELECT status||'/'||cancel_reason||'/'||cancelled_by FROM orders WHERE id=b) <> 'cancelled/customer_cancel_delay/customer' THEN RAISE EXCEPTION 'Customer delay cancel'; END IF;
 IF NOT EXISTS(SELECT 1 FROM order_refund_jobs WHERE order_id=b) THEN RAISE EXCEPTION 'Customer delay cancel not refunded'; END IF;

 -- Stage 4: picked up and late. One admin alert at promised + 30 (not 29); never cancelled.
 c := pg_temp.mk(true, interval '2 hours');
 PERFORM pg_temp.shift(c, 'status=''out_for_delivery'', packed_at=now()-interval ''90 minutes'', picked_up_at=now()-interval ''80 minutes'', estimated_delivery_at=now()-interval ''29 minutes 30 seconds'', rider_id=''00000000-0000-4000-8000-0000000a1ae1''');
 e := pg_temp.mk(true, interval '2 hours');
 PERFORM pg_temp.shift(e, 'status=''out_for_delivery'', packed_at=now()-interval ''90 minutes'', picked_up_at=now()-interval ''80 minutes'', estimated_delivery_at=now()-interval ''30 minutes 30 seconds'', rider_id=''00000000-0000-4000-8000-0000000a1ae1''');
 UPDATE delivery_settings SET sla_mode='enforce';
 PERFORM run_order_sla(50);
 PERFORM run_order_sla(50);
 IF EXISTS(SELECT 1 FROM order_sla_events WHERE order_id=c AND action='overdue_alert') THEN RAISE EXCEPTION 'Overdue alert a minute early'; END IF;
 IF (SELECT count(*) FROM order_sla_events WHERE order_id=e AND action='overdue_alert') <> 1 OR (SELECT status FROM orders WHERE id=e) <> 'out_for_delivery' THEN RAISE EXCEPTION 'Overdue alert/never cancel'; END IF;
 -- Admin ends the late picked-up order by hand: failed, refunded, store paid.
 r := admin_fail_overdue_order(e, 'Rider unreachable, customer refunded', 'admin@test');
 IF (SELECT status||'/'||cancel_reason||'/'||cancelled_by FROM orders WHERE id=e) <> 'failed/delivery_timeout/admin' THEN RAISE EXCEPTION 'Admin end: %', (SELECT status FROM orders WHERE id=e); END IF;
 IF (SELECT target_paise FROM order_refund_jobs WHERE order_id=e) <> 12500 THEN RAISE EXCEPTION 'Admin end not fully refunded'; END IF;
 IF (SELECT count(*) FROM store_ledger_entries WHERE order_id=e AND type='ADJUSTMENT') <> 1 THEN RAISE EXCEPTION 'Admin end: store not paid'; END IF;
 BEGIN PERFORM admin_fail_overdue_order(e, 'Second try on same order', 'admin@test'); RAISE EXCEPTION 'Ended twice';
 EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 BEGIN PERFORM admin_fail_overdue_order(c, 'Too early to end', 'admin@test'); END;
 IF (SELECT status FROM orders WHERE id=c) <> 'failed' THEN RAISE EXCEPTION 'Admin end on out_for_delivery order'; END IF;
 -- Assignment clock: stamped on assign, first assignment kept across re-assignment.
 d := pg_temp.mk(true, interval '1 minute');
 PERFORM pg_temp.shift(d, 'status=''packed'', packed_at=now()');
 UPDATE orders SET rider_id='00000000-0000-4000-8000-0000000a1ae1' WHERE id=d;
 IF (SELECT rider_assigned_at IS NOT NULL AND first_rider_assigned_at = rider_assigned_at FROM orders WHERE id=d) IS NOT TRUE THEN RAISE EXCEPTION 'Assignment not stamped'; END IF;
 PERFORM pg_temp.shift(d, 'first_rider_assigned_at=now()-interval ''10 minutes''');
 UPDATE orders SET rider_id=NULL WHERE id=d;
 UPDATE orders SET rider_id='00000000-0000-4000-8000-0000000a1ae2' WHERE id=d;
 IF (SELECT first_rider_assigned_at < rider_assigned_at FROM orders WHERE id=d) IS NOT TRUE THEN RAISE EXCEPTION 'First assignment overwritten'; END IF;
END $$;
ROLLBACK;
SELECT 'Delivery SLA verified' AS result;
