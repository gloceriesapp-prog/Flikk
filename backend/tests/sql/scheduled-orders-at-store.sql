\set ON_ERROR_STOP on
-- Migration 20261208140000: a scheduled order placed while the shop is closed
-- waits for the shop (no 3-hour cancel), the store gets a quiet 'new' alert,
-- a ringing 'store_open' alert when the shop opens, and a 'slot_reminder'
-- once accepted and the slot is within the hour.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-0000000590a0','Night zone','night-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES
 ('00000000-0000-4000-8000-0000000590c1','+919999590001','customer',true),
 ('00000000-0000-4000-8000-0000000590d1','+919999590002','store_owner',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng,is_active) VALUES
 ('00000000-0000-4000-8000-0000000590f1','00000000-0000-4000-8000-0000000590d1','00000000-0000-4000-8000-0000000590a0','Night shop','grocery','Test',12.97,77.59,false);
INSERT INTO addresses(id,user_id,line1,zone_id,latitude,longitude) VALUES('00000000-0000-4000-8000-0000000590b1','00000000-0000-4000-8000-0000000590c1','1 Night Road','00000000-0000-4000-8000-0000000590a0',12.97,77.59);
INSERT INTO products(id,store_id,name,unit,price,category,approval_status,is_in_stock,stock_status,stock_tracking_enabled,stock_quantity) VALUES
 ('00000000-0000-4000-8000-000000059011','00000000-0000-4000-8000-0000000590f1','Onion','1 kg',40,'Vegetables','approved',true,'in_stock',true,500);
SET LOCAL session_replication_role=origin;
CREATE OR REPLACE FUNCTION checkout_assert_store(customer uuid, address_id uuid, store_id uuid) RETURNS void LANGUAGE sql AS $$ SELECT $$;
UPDATE platform_settings SET cod_max_open_orders=10;

DO $$
DECLARE visible timestamptz := '2026-12-08 22:00+05:30'; slot timestamptz := '2026-12-09 10:00+05:30';
 o jsonb; v_order uuid; d timestamptz; c record;
BEGIN
 -- Deadline: 30 min before the slot, at most 18 h after it is seen, at least 10 min.
 d := scheduled_acceptance_deadline(visible, slot);
 IF d <> '2026-12-09 09:30+05:30' THEN RAISE EXCEPTION 'Night order deadline %', d; END IF;
 IF scheduled_acceptance_deadline(visible, visible + interval '4 days') <> visible + interval '18 hours' THEN RAISE EXCEPTION 'Far pre-order not capped at 18 h'; END IF;
 IF scheduled_acceptance_deadline(visible, visible + interval '20 minutes') <> visible + interval '10 minutes' THEN RAISE EXCEPTION 'Near slot not given 10 min'; END IF;

 -- A scheduled order at a closed shop: visible now, deadline waits for the morning, one 'new' alert.
 o := create_checkout_attempt('00000000-0000-4000-8000-0000000590c1','00000000-0000-4000-8000-000000059101','fp','order',
  jsonb_build_object('p_store_id','00000000-0000-4000-8000-0000000590f1','p_address_id','00000000-0000-4000-8000-0000000590b1',
   'p_item_total',40,'p_delivery_fee',0,'p_commission_amount',0,'p_total',40,'p_discount_amount',0,'p_handling_fee',0,
   'p_payment_method','cod','p_items',jsonb_build_array(jsonb_build_object('product_id','00000000-0000-4000-8000-000000059011','quantity',1,'unit_price_at_order',40)),
   'p_deliver_from',now() + interval '14 hours','p_deliver_until',now() + interval '15 hours')) -> 'result';
 v_order := (o->>'id')::uuid;
 IF (SELECT acceptance_deadline_at FROM orders WHERE id=v_order) <> least(now() + interval '13 hours 30 minutes', now() + interval '18 hours') THEN
  RAISE EXCEPTION 'Scheduled order deadline not extended: %', (SELECT acceptance_deadline_at - now() FROM orders WHERE id=v_order);
 END IF;
 IF (SELECT count(*) FROM merchant_order_push_outbox WHERE order_id=v_order AND kind='new') <> 1 THEN RAISE EXCEPTION 'Arrival alert missing'; END IF;

 -- The claim says the shop is closed so the worker words it quietly.
 SELECT * INTO c FROM claim_merchant_order_push(false, 50) WHERE order_id=v_order;
 IF c.kind <> 'new' OR c.store_open OR c.deliver_from IS NULL THEN RAISE EXCEPTION 'Claim did not describe a closed-shop scheduled order'; END IF;

 -- Shop opens: one ringing 'store_open' alert, and only once.
 UPDATE stores SET is_active=true WHERE id='00000000-0000-4000-8000-0000000590f1';
 IF (SELECT count(*) FROM merchant_order_push_outbox WHERE order_id=v_order AND kind='store_open') <> 1 THEN RAISE EXCEPTION 'No ring when the shop opened'; END IF;
 UPDATE stores SET is_active=false WHERE id='00000000-0000-4000-8000-0000000590f1';
 UPDATE stores SET is_active=true WHERE id='00000000-0000-4000-8000-0000000590f1';
 IF (SELECT count(*) FROM merchant_order_push_outbox WHERE order_id=v_order AND kind='store_open') <> 1 THEN RAISE EXCEPTION 'Rang twice for one order'; END IF;

 -- Once accepted, the waiting alerts are no longer actionable; the slot reminder comes within the hour.
 UPDATE orders SET accepted_at=now() WHERE id=v_order;
 IF merchant_push_actionable(v_order,'store_open') THEN RAISE EXCEPTION 'Accepted order still rings'; END IF;
 PERFORM enqueue_slot_reminders(100);
 IF EXISTS(SELECT 1 FROM merchant_order_push_outbox WHERE order_id=v_order AND kind='slot_reminder') THEN RAISE EXCEPTION 'Reminder sent hours early'; END IF;
 UPDATE orders SET deliver_from=now() + interval '40 minutes', deliver_until=now() + interval '100 minutes' WHERE id=v_order;
 PERFORM enqueue_slot_reminders(100);
 PERFORM enqueue_slot_reminders(100);
 IF (SELECT count(*) FROM merchant_order_push_outbox WHERE order_id=v_order AND kind='slot_reminder') <> 1 THEN RAISE EXCEPTION 'Slot reminder not queued exactly once'; END IF;
 IF NOT merchant_push_actionable(v_order,'slot_reminder') THEN RAISE EXCEPTION 'Reminder not actionable for an accepted order'; END IF;
END $$;
ROLLBACK;
SELECT 'Scheduled orders at the store verified' AS result;
