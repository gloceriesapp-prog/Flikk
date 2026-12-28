\set ON_ERROR_STOP on
-- Meat and fish orders (migration 20261226100000): what counts as meat, the
-- shop's ready time, when the rider is called, and removing only the meat shop
-- with a refund of its items. Run from backend/. Disposable; rolls back.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated flikk_migrations_tests'; END IF; END $$;
BEGIN;
\set cases `cat src/lib/__fixtures__/meatCases.json`
SELECT set_config('test.cases', :'cases', true) \gset ignored_
DO $$ DECLARE bad text; BEGIN
 SELECT string_agg(c->>'name', ', ') INTO bad FROM jsonb_array_elements(current_setting('test.cases')::jsonb) c
  WHERE public.is_meat_delivery_product(c->>'category', c->>'name') <> (c->>'meat')::boolean;
 IF bad IS NOT NULL THEN RAISE EXCEPTION 'SQL and JS disagree on meat: %', bad; END IF;
END $$;

SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-0000000226a0','Meat zone','meat-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES
 ('00000000-0000-4000-8000-0000000226c1','+919999226001','customer',true),
 ('00000000-0000-4000-8000-0000000226d1','+919999226002','store_owner',true),
 ('00000000-0000-4000-8000-0000000226d2','+919999226003','store_owner',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng,avg_prep_minutes) VALUES
 ('00000000-0000-4000-8000-0000000226f1','00000000-0000-4000-8000-0000000226d1','00000000-0000-4000-8000-0000000226a0','Grocer','grocery','Test',12.97,77.59,12),
 ('00000000-0000-4000-8000-0000000226f2','00000000-0000-4000-8000-0000000226d2','00000000-0000-4000-8000-0000000226a0','Butcher','grocery','Test',12.98,77.59,12);
INSERT INTO addresses(id,user_id,line1,zone_id) VALUES('00000000-0000-4000-8000-0000000226b1','00000000-0000-4000-8000-0000000226c1','1 Meat Road','00000000-0000-4000-8000-0000000226a0');
INSERT INTO products(id,store_id,name,category,price,unit,stock_quantity) VALUES
 ('00000000-0000-4000-8000-000000022601','00000000-0000-4000-8000-0000000226f1','Milk','Milk & Dairy Drinks',30,'500 ml',10),
 ('00000000-0000-4000-8000-000000022602','00000000-0000-4000-8000-0000000226f2','White Pomfret','Meat, Poultry & Seafood',220,'500 g',4);

-- One paid or cash trip: milk 30 + fish 220 + delivery 45 = 295.
CREATE FUNCTION pg_temp.make_trip(n int, method text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE trip uuid := format('00000000-0000-4000-8000-0000226%s0000', n)::uuid;
 leg uuid; item uuid; i int;
BEGIN
 INSERT INTO trips(id,customer_id,address_id,delivery_fee,item_total,total,status,reservation_expires_at,reservation_release_after,payment_provider,provider_payment_id)
 VALUES(trip,'00000000-0000-4000-8000-0000000226c1','00000000-0000-4000-8000-0000000226b1',45,250,295,'placed',now()+interval '1 hour',now()+interval '1 hour','razorpay',
  CASE WHEN method='online' THEN 'pay_test_'||n END);
 FOR i IN 1..2 LOOP
  leg := format('00000000-0000-4000-8000-0000226%s000%s', n, i)::uuid;
  item := format('00000000-0000-4000-8000-0000226%s001%s', n, i)::uuid;
  INSERT INTO orders(id,trip_id,customer_id,store_id,address_id,item_total,delivery_fee,commission_amount,total,payment_method,status,
    placed_at,store_visible_at,acceptance_deadline_at,reservation_expires_at,reservation_release_after,payment_provider,provider_payment_id)
  VALUES(leg,trip,'00000000-0000-4000-8000-0000000226c1',format('00000000-0000-4000-8000-0000000226f%s',i)::uuid,'00000000-0000-4000-8000-0000000226b1',
    CASE i WHEN 1 THEN 30 ELSE 220 END,0,1,CASE i WHEN 1 THEN 30 ELSE 220 END,method,'placed',
    now(),now(),now()+interval '10 minutes',now()+interval '1 hour',now()+interval '1 hour','razorpay',CASE WHEN method='online' THEN 'pay_test_'||n END);
  INSERT INTO order_items(id,order_id,product_id,quantity,unit_price_at_order)
  VALUES(item,leg,format('00000000-0000-4000-8000-00000002260%s',i)::uuid,1,CASE i WHEN 1 THEN 30 ELSE 220 END);
  INSERT INTO inventory_reservations(order_item_id,order_id,product_id,quantity,state)
  VALUES(item,leg,format('00000000-0000-4000-8000-00000002260%s',i)::uuid,1,'committed');
 END LOOP;
END $$;
SELECT pg_temp.make_trip(1,'online'), pg_temp.make_trip(2,'cod'), pg_temp.make_trip(3,'online'), pg_temp.make_trip(4,'cod'), pg_temp.make_trip(5,'cod'), pg_temp.make_trip(6,'online'), pg_temp.make_trip(7,'cod') \gset made_
-- Trips 6 and 7: a 200 rupee discount, more than the milk. Total 95.
UPDATE trips SET discount_amount=200, total=95 WHERE id IN
 ('00000000-0000-4000-8000-000022660000','00000000-0000-4000-8000-000022670000');
SET LOCAL session_replication_role=origin;

-- Ready time and rider timing (trip 1).
DO $$
DECLARE milk uuid := '00000000-0000-4000-8000-000022610001'; fish uuid := '00000000-0000-4000-8000-000022610002';
 o orders;
BEGIN
 BEGIN PERFORM partner_accept_order(fish,'00000000-0000-4000-8000-0000000226f2','00000000-0000-4000-8000-0000000226d2',20);
  RAISE EXCEPTION 'odd ready time accepted'; EXCEPTION WHEN sqlstate 'P0422' THEN NULL; END;
 o := partner_accept_order(fish,'00000000-0000-4000-8000-0000000226f2','00000000-0000-4000-8000-0000000226d2',35);
 ASSERT o.preparation_deadline_at = now()+interval '35 minutes', 'ready time not recorded';
 ASSERT NOT meat_dispatch_due(milk,10), 'rider called before the grocer accepted';
 -- Older partner app: three arguments.
 o := partner_accept_order(milk,'00000000-0000-4000-8000-0000000226f1','00000000-0000-4000-8000-0000000226d1');
 ASSERT o.preparation_deadline_at = now()+interval '12 minutes', 'grocery keeps the store average';
 ASSERT NOT meat_dispatch_due(milk,10), 'rider called 35 minutes early';
 ASSERT meat_dispatch_due(milk,35), 'rider not called inside the lead time';
 ASSERT rider_search_start(milk)=now()+interval '25 minutes', 'no-rider clock starts before the rider is called';
 ASSERT (admin_attention_counts(now()+interval '30 minutes')->>'lateToPack')::int = 0;
 ASSERT (admin_attention_counts(now()+interval '40 minutes')->>'lateToPack')::int = 1, 'late meat not counted';
 UPDATE orders SET status='packed', packed_at=now() WHERE id IN (milk,fish);
 ASSERT meat_dispatch_due(milk,0), 'packed order must dispatch at once';
 ASSERT rider_search_start(milk)=now(), 'packing early moved the clock back';
END $$;

-- Online: only the fish shop is removed (trip 1).
DO $$
DECLARE milk uuid := '00000000-0000-4000-8000-000022610001'; fish uuid := '00000000-0000-4000-8000-000022610002';
 trip uuid := '00000000-0000-4000-8000-000022610000'; r jsonb; j trip_refunds; lease uuid := gen_random_uuid();
BEGIN
 ASSERT decline_meat_trip_leg(milk,'no milk','store_owner')->>'outcome' = 'not_applicable', 'grocery removed alone';
 r := decline_meat_trip_leg(fish,'no fish today','store_owner');
 ASSERT r->>'outcome'='declined' AND NOT (r->>'replayed')::boolean;
 ASSERT (SELECT status||'/'||refund_status FROM orders WHERE id=fish) = 'cancelled/processing';
 ASSERT (SELECT status||'/'||refund_status FROM orders WHERE id=milk) = 'packed/none', 'other shop touched';
 ASSERT (SELECT status FROM trips WHERE id=trip) <> 'cancelled';
 ASSERT (SELECT stock_quantity FROM products WHERE id='00000000-0000-4000-8000-000000022602') = 5, 'stock not released';
 SELECT * INTO j FROM trip_refunds WHERE trip_id=trip;
 ASSERT j.target_paise=22000 AND j.decline_paise=22000 AND j.status='queued', 'refund must be the fish only';
 ASSERT (SELECT title FROM customer_notifications WHERE order_id=fish AND event='cancelled') = 'Part of your order was removed';
 ASSERT (decline_meat_trip_leg(fish,'again','system')->>'replayed')::boolean;
 ASSERT (SELECT count(*) FROM trip_refunds WHERE trip_id=trip)=1;

 -- The worker sends and completes the first refund.
 UPDATE trip_refunds SET lease_token=lease WHERE id=j.id;
 ASSERT save_trip_refund(j.id,lease,'{"request_paise":22000}');
 ASSERT save_trip_refund(j.id,lease,'{"status":"completed","refunded_paise":22000}');
 ASSERT (SELECT refund_status FROM orders WHERE id=milk)='none', 'refund status leaked to the live shop';
 -- Later the rest is cancelled too: the same row asks for the remainder.
 PERFORM cancel_trip_from_leg(milk,'closing','store_owner');
 SELECT * INTO j FROM trip_refunds WHERE trip_id=trip;
 ASSERT j.target_paise=29500 AND j.status='queued', 'second refund lost';
 ASSERT (SELECT refund_status FROM orders WHERE id=milk)='processing';
 ASSERT (SELECT refund_status FROM orders WHERE id=fish)='completed';
 BEGIN PERFORM save_trip_refund(j.id,lease,'{"request_paise":7300}');
  RAISE EXCEPTION 'frozen amount changed'; EXCEPTION WHEN raise_exception THEN
  IF SQLERRM NOT LIKE 'Frozen%' THEN RAISE; END IF; END;
 ASSERT save_trip_refund(j.id,lease,'{"round":1,"request_paise":7500}');
 ASSERT (SELECT round||':'||request_paise FROM trip_refunds WHERE id=j.id)='1:7500';
END $$;

-- Cash (trip 2): removed, nothing to refund; last shop cancels the whole trip.
DO $$
DECLARE milk uuid := '00000000-0000-4000-8000-000022620001'; fish uuid := '00000000-0000-4000-8000-000022620002';
 trip uuid := '00000000-0000-4000-8000-000022620000';
BEGIN
 ASSERT decline_meat_trip_leg(fish,'no answer','system')->>'outcome'='declined';
 ASSERT NOT EXISTS(SELECT 1 FROM trip_refunds WHERE trip_id=trip);
 ASSERT (SELECT refund_status FROM orders WHERE id=fish)='none';
 ASSERT decline_meat_trip_leg(milk,'x y z','store_owner')->>'outcome'='not_applicable';
END $$;

-- Fish is the only live shop: the caller cancels the whole trip as before.
-- A failed trip after a removal: the admin amount is on top of it (trip 3).
DO $$
DECLARE milk uuid := '00000000-0000-4000-8000-000022630001'; fish uuid := '00000000-0000-4000-8000-000022630002';
 trip uuid := '00000000-0000-4000-8000-000022630000';
BEGIN
 PERFORM decline_meat_trip_leg(fish,'sold out','store_owner');
 UPDATE trips SET status='failed' WHERE id=trip;
 PERFORM approve_failed_trip_refund(trip,3000);
 ASSERT (SELECT target_paise FROM trip_refunds WHERE trip_id=trip)=25000;
 PERFORM approve_failed_trip_refund(trip,3000);
 BEGIN PERFORM approve_failed_trip_refund(trip,4000); RAISE EXCEPTION 'approved twice';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%frozen%' THEN RAISE; END IF; END;
END $$;

-- Admin paid the first refund by hand: a later round must not be sent automatically.
DO $$
DECLARE trip uuid := '00000000-0000-4000-8000-000022630000'; milk uuid := '00000000-0000-4000-8000-000022630001';
BEGIN
 UPDATE trip_refunds SET status='completed', provider_refund_id='manual:utr-1' WHERE trip_id=trip;
 UPDATE trips SET status='cancelled' WHERE id=trip;
 PERFORM enqueue_trip_refund(trip);
 ASSERT (SELECT status FROM trip_refunds WHERE trip_id=trip)='manual_required';
END $$;

-- No answer: the silent fish shop goes alone (trip 4); a silent grocer still
-- cancels everything (trip 5).
UPDATE orders SET acceptance_deadline_at=now()-interval '1 minute' WHERE id IN
 ('00000000-0000-4000-8000-000022640002','00000000-0000-4000-8000-000022650001','00000000-0000-4000-8000-000022650002');
UPDATE orders SET accepted_at=now() WHERE id='00000000-0000-4000-8000-000022640001';
DO $$ DECLARE r jsonb; BEGIN
 r := cancel_unanswered_store_orders(50);
 ASSERT (SELECT status FROM orders WHERE id='00000000-0000-4000-8000-000022640002')='cancelled';
 ASSERT (SELECT status FROM orders WHERE id='00000000-0000-4000-8000-000022640001')='placed', 'grocery cancelled with the fish';
 ASSERT (SELECT count(*) FROM orders WHERE trip_id='00000000-0000-4000-8000-000022650000' AND status='cancelled')=2;
 ASSERT (SELECT status FROM trips WHERE id='00000000-0000-4000-8000-000022650000')='cancelled';
END $$;

-- A discounted trip: the fish never takes the delivery fee with it (95 paid,
-- 45 of it delivery), online or cash.
DO $$ BEGIN
 ASSERT decline_meat_trip_leg('00000000-0000-4000-8000-000022660002','sold out','store_owner')->>'outcome'='declined';
 ASSERT (SELECT target_paise FROM trip_refunds WHERE trip_id='00000000-0000-4000-8000-000022660000')=5000, 'delivery fee refunded';
 ASSERT decline_meat_trip_leg('00000000-0000-4000-8000-000022670002','sold out','store_owner')->>'outcome'='declined';
 ASSERT cod_cash_due('00000000-0000-4000-8000-000022670001')=45, 'delivery fee not collected';
END $$;

-- The target grows while the worker is paying the first part: not completed.
DO $$
DECLARE j trip_refunds; lease uuid := gen_random_uuid(); trip uuid := '00000000-0000-4000-8000-000022660000';
BEGIN
 UPDATE trip_refunds SET lease_token=lease, request_paise=5000, status='processing' WHERE trip_id=trip RETURNING * INTO j;
 PERFORM cancel_trip_from_leg('00000000-0000-4000-8000-000022660001','closing','store_owner');
 ASSERT save_trip_refund(j.id,lease,'{"status":"completed","refunded_paise":5000}');
 ASSERT (SELECT status FROM trip_refunds WHERE id=j.id)='processing', 'remainder lost';
 ASSERT (SELECT refund_status FROM orders WHERE id='00000000-0000-4000-8000-000022660001')='processing';
 ASSERT (SELECT target_paise FROM trip_refunds WHERE id=j.id)=9500;
END $$;

-- The removed shop is off the bill, and both reports still count the trip.
DO $$ BEGIN
 ASSERT (SELECT removed_amount FROM trips WHERE id='00000000-0000-4000-8000-000022640000')=220;
 ASSERT (SELECT removed_amount FROM trips WHERE id='00000000-0000-4000-8000-000022670000')=50;
 ASSERT (SELECT body FROM customer_notifications WHERE order_id='00000000-0000-4000-8000-000022610002' AND event='refund_completed') IS NOT NULL,
  'no refund message for the removed shop';
END $$;

-- Removing the meat shop late does not move the no-rider clock back.
SET LOCAL session_replication_role=replica;
UPDATE orders SET leg_declined_at=now()+interval '31 minutes', preparation_deadline_at=now()+interval '35 minutes'
 WHERE id='00000000-0000-4000-8000-000022640002';
-- Trip 7 delivered: only the milk, on a day of its own for the reports.
UPDATE orders SET status='delivered', delivered_at='2031-01-06 12:00+05:30' WHERE id='00000000-0000-4000-8000-000022670001';
SET LOCAL session_replication_role=origin;
DO $$ DECLARE e jsonb; BEGIN
 ASSERT rider_search_start('00000000-0000-4000-8000-000022640001')=now()+interval '25 minutes', 'clock moved back after removal';
 e := admin_money_summary('2031-01-06 00:00+05:30','2031-01-07 00:00+05:30')->'earned';
 ASSERT (e->>'deliveries')::int=1 AND (e->>'customerPaid')::numeric=45 AND (e->>'discounts')::numeric=30, e::text;
 ASSERT EXISTS(SELECT 1 FROM admin_revenue_trend() WHERE week_start='2031-01-06');
END $$;

-- A manual refund is closed only for the amount the admin saw.
DO $$
DECLARE trip uuid := '00000000-0000-4000-8000-000022630000'; leg uuid := '00000000-0000-4000-8000-000022630001';
BEGIN
 UPDATE trip_refunds SET status='manual_required', refunded_paise=0 WHERE trip_id=trip;
 UPDATE orders SET refund_status='manual_required' WHERE id=leg;
 BEGIN PERFORM mark_order_refund_manual(leg,'utr-2',1); RAISE EXCEPTION 'closed a different amount';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%amount changed%' THEN RAISE; END IF; END;
 PERFORM mark_order_refund_manual(leg,'utr-2',(SELECT target_paise FROM trip_refunds WHERE trip_id=trip));
 ASSERT (SELECT status FROM trip_refunds WHERE trip_id=trip)='completed';
END $$;

DO $$ BEGIN
 IF has_function_privilege('anon','public.decline_meat_trip_leg(uuid,text,text)','EXECUTE')
  OR has_function_privilege('authenticated','public.partner_accept_order(uuid,uuid,uuid,integer)','EXECUTE')
 THEN RAISE EXCEPTION 'Service role only'; END IF;
END $$;
ROLLBACK;
