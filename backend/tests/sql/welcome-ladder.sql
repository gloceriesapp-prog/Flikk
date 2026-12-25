\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- 20261223120000_welcome_ladder on the complete schema: a new customer's four
-- steps through the real order functions, and the shop earns the same as on an
-- order without the offer. Order, races, expiry and devices are covered by
-- scripts/test-welcome-delivery.mjs.
SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-0000000610a0','Ladder zone','ladder-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES
 ('00000000-0000-4000-8000-0000000610c1','+919999610001','customer',true),
 ('00000000-0000-4000-8000-0000000610d1','+919999610002','store_owner',true),
 ('00000000-0000-4000-8000-0000000610e1','+919999610003','rider',true);
INSERT INTO riders(user_id,name,phone) VALUES('00000000-0000-4000-8000-0000000610e1','Ladder rider','+919999610003');
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng,is_active) VALUES
 ('00000000-0000-4000-8000-0000000610f1','00000000-0000-4000-8000-0000000610d1','00000000-0000-4000-8000-0000000610a0','Ladder shop','grocery','Test',12.97,77.59,true);
INSERT INTO addresses(id,user_id,line1,zone_id,latitude,longitude) VALUES('00000000-0000-4000-8000-0000000610b1','00000000-0000-4000-8000-0000000610c1','1 Ladder Road','00000000-0000-4000-8000-0000000610a0',12.97,77.59);
INSERT INTO products(id,store_id,name,unit,price,category,approval_status,is_in_stock,stock_status,stock_tracking_enabled,stock_quantity) VALUES
 ('00000000-0000-4000-8000-000000061011','00000000-0000-4000-8000-0000000610f1','Rice','5 kg',300,'Staples','approved',true,'in_stock',true,500);
SET LOCAL session_replication_role=origin;
CREATE OR REPLACE FUNCTION checkout_assert_store(customer uuid, address_id uuid, store_id uuid) RETURNS void LANGUAGE sql AS $$ SELECT $$;
UPDATE platform_settings SET cod_max_open_orders=10;

DO $$
DECLARE
 customer uuid := '00000000-0000-4000-8000-0000000610c1'; device text := '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
 s jsonb; cur jsonb; o jsonb; v_order uuid; n int; cost numeric; off numeric; fee numeric; handling numeric; earned bigint; normal bigint; spent numeric := 0; config jsonb;
BEGIN
 SELECT welcome_ladder INTO config FROM delivery_settings LIMIT 1;
 IF (config->>'enabled')::boolean THEN RAISE EXCEPTION 'Migration turned the offer on'; END IF;
 PERFORM save_welcome_ladder('test@gloceries.com','Turn on for this test',(config->>'version')::int,jsonb_set(config,'{slots}',(config->'slots')||'[{"step":4,"type":"gift","amount":null,"giftItem":"Cloth bag","minCart":299,"validDays":14}]'::jsonb)||'{"enabled":true,"budget":1000}');
 -- Steps 1-4 with the offer, then a normal fifth order to compare earnings.
 FOR n IN 1..5 LOOP
  s := welcome_ladder_status(customer,device); cur := s->'current';
  IF n<=4 AND (s->>'status'<>'active' OR (cur->>'step')::int<>n) THEN RAISE EXCEPTION 'Order % got %', n, s; END IF;
  IF n=5 AND (s->>'status'<>'completed' OR NOT (s->>'showCompletion')::boolean) THEN RAISE EXCEPTION 'Not completed: %', s; END IF;
  fee := CASE WHEN n<=4 AND cur->>'type'='free_delivery' THEN 0 ELSE 25 END;
  off := CASE WHEN n<=4 AND cur->>'type'='flat_off' THEN (cur->>'amount')::numeric ELSE 0 END;
  cost := CASE WHEN n<=4 AND cur->>'type'='free_delivery' THEN 25 ELSE off END;
  -- Free delivery charges the free-delivery handling rate, like the quote does.
  handling := CASE WHEN fee=0 THEN (SELECT free_delivery_handling_fee FROM delivery_settings LIMIT 1) ELSE 0 END;
  o := create_checkout_attempt(customer,('00000000-0000-4000-8000-00000006110'||n)::uuid,'fp'||n,'order',
   jsonb_build_object('p_store_id','00000000-0000-4000-8000-0000000610f1','p_address_id','00000000-0000-4000-8000-0000000610b1',
    'p_item_total',300,'p_delivery_fee',fee,'p_commission_amount',30,'p_total',300+fee-off+handling,'p_discount_amount',off,'p_handling_fee',handling,'p_payment_method','cod',
    'p_items',jsonb_build_array(jsonb_build_object('product_id','00000000-0000-4000-8000-000000061011','quantity',1,'unit_price_at_order',300)))
   || CASE WHEN n<=4 THEN jsonb_build_object('p_welcome',jsonb_build_object('step',n,'type',cur->>'type','value',cost,'version',s->'version'),'p_welcome_device',device) ELSE '{}' END) -> 'result';
  v_order := (o->>'id')::uuid;
  IF n<=4 AND (SELECT welcome_reward->>'type' FROM orders WHERE id=v_order) IS DISTINCT FROM cur->>'type' THEN RAISE EXCEPTION 'Reward missing on order %', n; END IF;
  IF n=4 AND (SELECT welcome_reward->>'giftItem' FROM orders WHERE id=v_order) IS DISTINCT FROM 'Cloth bag' THEN RAISE EXCEPTION 'Gift line missing'; END IF;
  IF n=5 AND (SELECT welcome_reward FROM orders WHERE id=v_order) IS NOT NULL THEN RAISE EXCEPTION 'Fifth order got a reward'; END IF;
  SET LOCAL session_replication_role=replica;
  UPDATE orders SET status='out_for_delivery', rider_id='00000000-0000-4000-8000-0000000610e1' WHERE id=v_order;
  SET LOCAL session_replication_role=origin;
  UPDATE orders SET status='delivered', delivered_at=now() WHERE id=v_order;
  SELECT amount_paise INTO earned FROM store_ledger_entries WHERE order_id=v_order AND type='ORDER_EARNING';
  IF earned IS NULL THEN RAISE EXCEPTION 'Shop earned nothing on order %', n; END IF;
  normal := coalesce(normal,earned);
  IF earned<>normal THEN RAISE EXCEPTION 'Welcome offer changed the shop payout: order % earned %, expected %', n, earned, normal; END IF;
  spent := spent+cost;
 END LOOP;
 IF welcome_ladder_spent()<>spent OR spent<>105 THEN RAISE EXCEPTION 'Budget spent %, expected 105', welcome_ladder_spent(); END IF;
 PERFORM mark_welcome_completion_seen(customer);
 IF (welcome_ladder_status(customer,device)->>'showCompletion')::boolean THEN RAISE EXCEPTION 'Completion shown twice'; END IF;
END $$;
ROLLBACK;
\echo Welcome ladder on the full schema passed
