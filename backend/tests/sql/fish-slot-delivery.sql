\set ON_ERROR_STOP on
-- Migration 20261207120000: fish delivery types. 'required' (pre-order only)
-- needs a slot; 'optional' may have one; groceries ride along in a booked
-- cart; bulk pre-orders and trips keep their rules.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-0000000490a0','Fish zone','fish-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES
 ('00000000-0000-4000-8000-0000000490c1','+919999490001','customer',true),
 ('00000000-0000-4000-8000-0000000490d1','+919999490002','store_owner',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng) VALUES
 ('00000000-0000-4000-8000-0000000490f1','00000000-0000-4000-8000-0000000490d1','00000000-0000-4000-8000-0000000490a0','Fish shop','grocery','Test',12.97,77.59);
INSERT INTO addresses(id,user_id,line1,zone_id,latitude,longitude) VALUES('00000000-0000-4000-8000-0000000490b1','00000000-0000-4000-8000-0000000490c1','1 Fish Road','00000000-0000-4000-8000-0000000490a0',12.97,77.59);
INSERT INTO products(id,store_id,name,unit,price,category,approval_status,is_in_stock,stock_status,stock_tracking_enabled,stock_quantity,slot_delivery) VALUES
 ('00000000-0000-4000-8000-000000049011','00000000-0000-4000-8000-0000000490f1','Seer fish','500 g',400,'Fish','approved',true,'in_stock',true,500,'required'),
 ('00000000-0000-4000-8000-000000049012','00000000-0000-4000-8000-0000000490f1','Mackerel','500 g',120,'Fish','approved',true,'in_stock',true,500,'optional'),
 ('00000000-0000-4000-8000-000000049013','00000000-0000-4000-8000-0000000490f1','Onion','1 kg',40,'Vegetables','approved',true,'in_stock',true,500,'none');
SET LOCAL session_replication_role=origin;
CREATE OR REPLACE FUNCTION checkout_assert_store(customer uuid, address_id uuid, store_id uuid) RETURNS void LANGUAGE sql AS $$ SELECT $$;
UPDATE platform_settings SET cod_max_open_orders=10; -- several test orders, rolled back

CREATE FUNCTION pg_temp.attempt(attempt uuid, items jsonb, total numeric, slot timestamptz) RETURNS jsonb LANGUAGE sql AS $f$
 SELECT create_checkout_attempt('00000000-0000-4000-8000-0000000490c1',attempt,'fp','order',
  jsonb_build_object('p_store_id','00000000-0000-4000-8000-0000000490f1','p_address_id','00000000-0000-4000-8000-0000000490b1',
   'p_item_total',total,'p_delivery_fee',0,'p_commission_amount',0,'p_total',total,'p_discount_amount',0,'p_handling_fee',0,
   'p_payment_method','cod','p_items',items)
  || CASE WHEN slot IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('p_deliver_from',slot,'p_deliver_until',slot+interval '2 hours') END)
$f$;
CREATE FUNCTION pg_temp.line(product text, price numeric) RETURNS jsonb LANGUAGE sql AS $f$
 SELECT jsonb_build_object('product_id',product::uuid,'quantity',1,'unit_price_at_order',price) $f$;

DO $$
DECLARE slot timestamptz := date_trunc('hour', now()) + interval '1 day'; o jsonb;
 seer jsonb := pg_temp.line('00000000-0000-4000-8000-000000049011',400);
 mackerel jsonb := pg_temp.line('00000000-0000-4000-8000-000000049012',120);
 onion jsonb := pg_temp.line('00000000-0000-4000-8000-000000049013',40);
BEGIN
 -- Pre-order-only fish without a time is refused.
 BEGIN
  PERFORM pg_temp.attempt('00000000-0000-4000-8000-000000049101',jsonb_build_array(seer,onion),440,NULL);
  RAISE EXCEPTION 'Pre-order fish sold for quick delivery';
 EXCEPTION WHEN serialization_failure THEN NULL; END;
 -- Any cart may be scheduled (migration 20261208130000): groceries alone too.
 o := pg_temp.attempt('00000000-0000-4000-8000-000000049102',jsonb_build_array(onion),40,slot) -> 'result';
 IF (o->>'deliver_from')::timestamptz<>slot THEN RAISE EXCEPTION 'Scheduled grocery cart not booked'; END IF;
 -- Pre-order fish + groceries in a slot: one order, both delivered then.
 o := pg_temp.attempt('00000000-0000-4000-8000-000000049103',jsonb_build_array(seer,onion),440,slot) -> 'result';
 IF (o->>'deliver_from')::timestamptz<>slot OR (SELECT count(*) FROM order_items WHERE order_id=(o->>'id')::uuid)<>2 THEN RAISE EXCEPTION 'Booked fish cart wrong'; END IF;
 -- "Now or later" fish: either way.
 o := pg_temp.attempt('00000000-0000-4000-8000-000000049104',jsonb_build_array(mackerel,onion),160,NULL) -> 'result';
 IF o->>'deliver_from' IS NOT NULL THEN RAISE EXCEPTION 'Quick fish order got a slot'; END IF;
 o := pg_temp.attempt('00000000-0000-4000-8000-000000049105',jsonb_build_array(mackerel),120,slot) -> 'result';
 IF (o->>'deliver_from')::timestamptz<>slot THEN RAISE EXCEPTION 'Optional fish not booked'; END IF;
 -- A product cannot be both a bulk pre-order and a fish slot product.
 BEGIN
  UPDATE products SET preorder_enabled=true WHERE id='00000000-0000-4000-8000-000000049012';
  RAISE EXCEPTION 'Bulk pre-order and slot delivery mixed on one product';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
SELECT 'Fish slot delivery verified' AS result;
