\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- complete_rider_delivery (20261204130000): one-slide delivery, no customer code.
DO $$ BEGIN
 IF has_function_privilege('anon','complete_rider_delivery(uuid,uuid)','EXECUTE')
 OR has_function_privilege('authenticated','complete_rider_delivery(uuid,uuid)','EXECUTE') THEN
  RAISE EXCEPTION 'Delivery completion exposed to API roles'; END IF;
 IF NOT has_function_privilege('service_role','complete_rider_delivery(uuid,uuid)','EXECUTE') THEN
  RAISE EXCEPTION 'API cannot complete deliveries'; END IF;
END $$;

-- Fixture rows bypass checkout triggers; every assertion below runs with them on.
SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-000000000ca0','Slide zone','slide-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES
 ('00000000-0000-4000-8000-000000000cc1','+919999970001','customer',true),
 ('00000000-0000-4000-8000-000000000cd1','+919999970002','store_owner',true),
 ('00000000-0000-4000-8000-000000000cd2','+919999970003','store_owner',true),
 ('00000000-0000-4000-8000-000000000ce1','+919999970004','rider',true),
 ('00000000-0000-4000-8000-000000000ce2','+919999970005','rider',true);
INSERT INTO riders(user_id,name,phone,status) VALUES
 ('00000000-0000-4000-8000-000000000ce1','Slide rider','+919999970004','online'),
 ('00000000-0000-4000-8000-000000000ce2','Other rider','+919999970005','online');
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng) VALUES
 ('00000000-0000-4000-8000-000000000cf1','00000000-0000-4000-8000-000000000cd1','00000000-0000-4000-8000-000000000ca0','Slide one','grocery','Test',12.9750,77.5980),
 ('00000000-0000-4000-8000-000000000cf2','00000000-0000-4000-8000-000000000cd2','00000000-0000-4000-8000-000000000ca0','Slide two','grocery','Test',12.9800,77.6000);
INSERT INTO addresses(id,user_id,line1,zone_id) VALUES('00000000-0000-4000-8000-000000000cb1','00000000-0000-4000-8000-000000000cc1','3 Slide Road','00000000-0000-4000-8000-000000000ca0');
-- c91: COD, out for delivery. c92: still packed. c93: another rider's.
INSERT INTO orders(id,customer_id,store_id,address_id,item_total,delivery_fee,commission_amount,total,payment_method,provider_payment_id,status,rider_id) VALUES
 ('00000000-0000-4000-8000-000000000c91','00000000-0000-4000-8000-000000000cc1','00000000-0000-4000-8000-000000000cf1','00000000-0000-4000-8000-000000000cb1',200,0,1,200,'cod',null,'out_for_delivery','00000000-0000-4000-8000-000000000ce1'),
 ('00000000-0000-4000-8000-000000000c92','00000000-0000-4000-8000-000000000cc1','00000000-0000-4000-8000-000000000cf1','00000000-0000-4000-8000-000000000cb1',100,0,1,100,'cod',null,'packed','00000000-0000-4000-8000-000000000ce1'),
 ('00000000-0000-4000-8000-000000000c93','00000000-0000-4000-8000-000000000cc1','00000000-0000-4000-8000-000000000cf1','00000000-0000-4000-8000-000000000cb1',100,0,1,100,'online','pay_slide_c93','out_for_delivery','00000000-0000-4000-8000-000000000ce2');
-- Trip c81: two shops, prepaid.
INSERT INTO trips(id,customer_id,address_id,delivery_fee,item_total,total) VALUES
 ('00000000-0000-4000-8000-000000000c81','00000000-0000-4000-8000-000000000cc1','00000000-0000-4000-8000-000000000cb1',0,200,200);
INSERT INTO orders(id,trip_id,customer_id,store_id,address_id,item_total,delivery_fee,commission_amount,total,payment_method,provider_payment_id,status,rider_id)
 SELECT ('00000000-0000-4000-8000-000000000c8'||s)::uuid,'00000000-0000-4000-8000-000000000c81','00000000-0000-4000-8000-000000000cc1',
  ('00000000-0000-4000-8000-000000000cf'||(s-1))::uuid,'00000000-0000-4000-8000-000000000cb1',100,0,1,100,'online','pay_slide_trip_'||s,
  'out_for_delivery','00000000-0000-4000-8000-000000000ce1'
 FROM generate_series(2,3) s;
INSERT INTO delivery_codes(scope_id,customer_id,code,expires_at) VALUES
 ('00000000-0000-4000-8000-000000000c91','00000000-0000-4000-8000-000000000cc1','1111',now()+interval '1 hour'),
 ('00000000-0000-4000-8000-000000000c81','00000000-0000-4000-8000-000000000cc1','3333',now()+interval '1 hour');
SET LOCAL session_replication_role=origin;
UPDATE delivery_settings SET rider_base_payout=30,rider_extra_stop_payout=12,extra_stop_fee=15;

DO $$ DECLARE r jsonb; e rider_earnings; BEGIN
 -- Not this rider's order: refused, untouched.
 r:=complete_rider_delivery('00000000-0000-4000-8000-000000000c93','00000000-0000-4000-8000-000000000ce1');
 IF (r->>'accepted')::boolean OR r->>'error'<>'ORDER_NOT_FOUND' THEN RAISE EXCEPTION 'Delivered another rider''s order: %',r; END IF;
 IF (SELECT status FROM orders WHERE id='00000000-0000-4000-8000-000000000c93')<>'out_for_delivery' THEN RAISE EXCEPTION 'Other rider''s order changed'; END IF;
 -- Not picked up yet: refused.
 r:=complete_rider_delivery('00000000-0000-4000-8000-000000000c92','00000000-0000-4000-8000-000000000ce1');
 IF (r->>'accepted')::boolean OR r->>'error'<>'ORDER_CHANGED' THEN RAISE EXCEPTION 'Delivered an order still at the store: %',r; END IF;
 IF (SELECT status FROM orders WHERE id='00000000-0000-4000-8000-000000000c92')<>'packed' THEN RAISE EXCEPTION 'Packed order changed'; END IF;

 -- No code needed: delivered, paid, COD cash recorded, code retired.
 r:=complete_rider_delivery('00000000-0000-4000-8000-000000000c91','00000000-0000-4000-8000-000000000ce1');
 IF NOT (r->>'accepted')::boolean OR (r->>'replayed')::boolean THEN RAISE EXCEPTION 'Delivery refused: %',r; END IF;
 IF (SELECT status FROM orders WHERE id='00000000-0000-4000-8000-000000000c91')<>'delivered'
 OR (SELECT delivered_at FROM orders WHERE id='00000000-0000-4000-8000-000000000c91') IS NULL THEN RAISE EXCEPTION 'Order not delivered'; END IF;
 SELECT * INTO STRICT e FROM rider_earnings WHERE order_id='00000000-0000-4000-8000-000000000c91';
 IF e.amount<>30 THEN RAISE EXCEPTION 'Earning wrong: %',e.amount; END IF;
 IF (SELECT amount FROM rider_cash_collections WHERE order_id='00000000-0000-4000-8000-000000000c91')<>200 THEN RAISE EXCEPTION 'COD cash not recorded'; END IF;
 IF (SELECT consumed_at FROM delivery_codes WHERE scope_id='00000000-0000-4000-8000-000000000c91') IS NULL THEN RAISE EXCEPTION 'Code still live'; END IF;

 -- Replay: nothing paid or collected twice.
 r:=complete_rider_delivery('00000000-0000-4000-8000-000000000c91','00000000-0000-4000-8000-000000000ce1');
 IF NOT (r->>'replayed')::boolean THEN RAISE EXCEPTION 'Replay not detected: %',r; END IF;
 IF (SELECT count(*) FROM rider_earnings WHERE order_id='00000000-0000-4000-8000-000000000c91')<>1
 OR (SELECT count(*) FROM rider_cash_collections WHERE order_id='00000000-0000-4000-8000-000000000c91')<>1 THEN RAISE EXCEPTION 'Replay paid twice'; END IF;

 -- Trip: one slide on one leg delivers every leg; one trip earning; no cash on prepaid.
 r:=complete_rider_delivery('00000000-0000-4000-8000-000000000c82','00000000-0000-4000-8000-000000000ce1');
 IF NOT (r->>'accepted')::boolean THEN RAISE EXCEPTION 'Trip delivery refused: %',r; END IF;
 IF EXISTS(SELECT 1 FROM orders WHERE trip_id='00000000-0000-4000-8000-000000000c81' AND status<>'delivered') THEN RAISE EXCEPTION 'Trip leg left undelivered'; END IF;
 SELECT * INTO STRICT e FROM rider_earnings WHERE trip_id='00000000-0000-4000-8000-000000000c81';
 IF e.amount<>42 THEN RAISE EXCEPTION 'Trip earning wrong: %',e.amount; END IF;
 IF EXISTS(SELECT 1 FROM rider_cash_collections WHERE trip_id='00000000-0000-4000-8000-000000000c81') THEN RAISE EXCEPTION 'Prepaid trip recorded as cash'; END IF;
 r:=complete_rider_delivery('00000000-0000-4000-8000-000000000c83','00000000-0000-4000-8000-000000000ce1');
 IF NOT (r->>'replayed')::boolean THEN RAISE EXCEPTION 'Sibling replay not detected: %',r; END IF;
 IF (SELECT count(*) FROM rider_earnings WHERE trip_id='00000000-0000-4000-8000-000000000c81')<>1 THEN RAISE EXCEPTION 'Trip paid twice'; END IF;
END $$;
ROLLBACK;
SELECT 'Rider delivery without a code verified' AS result;
