\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- 20261205090000_money_lockdown: no direct client reads of money tables,
-- one payment per order/trip, COD value cap and open-order limit.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['orders','order_items','trips','payouts','rider_earnings','riders','rider_payouts'] LOOP
  IF has_table_privilege('anon','public.'||t,'SELECT') OR has_table_privilege('authenticated','public.'||t,'SELECT')
  OR has_any_column_privilege('anon','public.'||t,'SELECT') OR has_any_column_privilege('authenticated','public.'||t,'SELECT')
  THEN RAISE EXCEPTION '% still readable by API roles', t; END IF;
 END LOOP;
 IF has_function_privilege('authenticated','enforce_cod_limits()','EXECUTE')
 OR has_function_privilege('authenticated','admin_update_cod_limits(bigint,integer,text)','EXECUTE')
 OR NOT has_function_privilege('service_role','admin_update_cod_limits(bigint,integer,text)','EXECUTE') THEN RAISE EXCEPTION 'COD functions exposed or unusable'; END IF;
END $$;

SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-000000000ca0','Cod zone','cod-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES
 ('00000000-0000-4000-8000-000000000cc1','+919999970001','customer',true),
 ('00000000-0000-4000-8000-000000000cd1','+919999970002','store_owner',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng) VALUES
 ('00000000-0000-4000-8000-000000000cf1','00000000-0000-4000-8000-000000000cd1','00000000-0000-4000-8000-000000000ca0','Cod store','grocery','Test',12.97,77.59);
INSERT INTO addresses(id,user_id,line1,zone_id) VALUES('00000000-0000-4000-8000-000000000cb1','00000000-0000-4000-8000-000000000cc1','1 Cod Road','00000000-0000-4000-8000-000000000ca0');
INSERT INTO trips(id,customer_id,address_id,delivery_fee,item_total,total) VALUES
 ('00000000-0000-4000-8000-000000000c81','00000000-0000-4000-8000-000000000cc1','00000000-0000-4000-8000-000000000cb1',0,300,300),
 ('00000000-0000-4000-8000-000000000c82','00000000-0000-4000-8000-000000000cc1','00000000-0000-4000-8000-000000000cb1',0,900,900);
SET LOCAL session_replication_role=origin;
-- Only the trigger under test fires on these inserts (rolled back below).
ALTER TABLE orders DISABLE TRIGGER USER;
ALTER TABLE orders ENABLE TRIGGER orders_enforce_cod_limits;

CREATE FUNCTION pg_temp.cod(p_id text, p_total numeric, p_trip uuid DEFAULT NULL, p_status text DEFAULT 'placed') RETURNS text
LANGUAGE plpgsql AS $$ BEGIN
 INSERT INTO orders(id,trip_id,customer_id,store_id,address_id,item_total,delivery_fee,commission_amount,total,payment_method,status)
 VALUES(('00000000-0000-4000-8000-000000000'||p_id)::uuid,p_trip,'00000000-0000-4000-8000-000000000cc1','00000000-0000-4000-8000-000000000cf1',
  '00000000-0000-4000-8000-000000000cb1',p_total,0,0,p_total,'cod',p_status);
 RETURN 'ok';
EXCEPTION WHEN SQLSTATE 'P0423' THEN RETURN SQLERRM; END $$;

DO $$ BEGIN
 UPDATE platform_settings SET cod_max_order_paise=50000, cod_max_open_orders=2;
 -- Value cap: a single order and a whole trip are judged on their own total.
 IF pg_temp.cod('c01',600)<>'COD_ORDER_LIMIT' THEN RAISE EXCEPTION 'COD over the cap accepted'; END IF;
 IF pg_temp.cod('c02',900,'00000000-0000-4000-8000-000000000c82')<>'COD_ORDER_LIMIT' THEN RAISE EXCEPTION 'COD trip over the cap accepted'; END IF;
 -- Open orders: a delivered one does not count; a two-shop trip counts once.
 IF pg_temp.cod('c03',100,NULL,'delivered')<>'ok' THEN RAISE EXCEPTION 'Delivered COD refused'; END IF;
 IF pg_temp.cod('c04',100)<>'ok' THEN RAISE EXCEPTION 'First open COD refused'; END IF;
 IF pg_temp.cod('c05',150,'00000000-0000-4000-8000-000000000c81')<>'ok'
 OR pg_temp.cod('c06',150,'00000000-0000-4000-8000-000000000c81')<>'ok' THEN RAISE EXCEPTION 'Trip legs counted separately'; END IF;
 IF pg_temp.cod('c07',100)<>'COD_OPEN_LIMIT' THEN RAISE EXCEPTION 'Third open COD accepted'; END IF;
 -- 0 turns each limit off.
 UPDATE platform_settings SET cod_max_order_paise=0, cod_max_open_orders=0;
 IF pg_temp.cod('c08',5000)<>'ok' THEN RAISE EXCEPTION 'Limits not switchable off'; END IF;
 -- Online orders are never limited by COD rules.
 UPDATE platform_settings SET cod_max_order_paise=100, cod_max_open_orders=1;
 INSERT INTO orders(id,customer_id,store_id,address_id,item_total,delivery_fee,commission_amount,total,payment_method,status)
 VALUES('00000000-0000-4000-8000-000000000c09','00000000-0000-4000-8000-000000000cc1','00000000-0000-4000-8000-000000000cf1',
  '00000000-0000-4000-8000-000000000cb1',700,0,0,700,'online','placed');
END $$;

-- One captured payment settles one order.
DO $$ BEGIN
 UPDATE orders SET provider_payment_id='pay_LockTest1' WHERE id='00000000-0000-4000-8000-000000000c09';
 BEGIN
  UPDATE orders SET provider_payment_id='pay_LockTest1' WHERE id='00000000-0000-4000-8000-000000000c04';
  RAISE EXCEPTION 'Duplicate provider payment accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
ROLLBACK;
SELECT 'Money lockdown verified' AS result;
