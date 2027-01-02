\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' OR NOT EXISTS(SELECT 1 FROM _fulfilment_test_guard WHERE name='codex-local-fulfilment') THEN RAISE EXCEPTION 'Disposable local fixture only'; END IF; END $$;
-- Only this rolled-back disposable fixture uses a fixed operating clock.
CREATE OR REPLACE FUNCTION public.checkout_clock() RETURNS timestamptz LANGUAGE sql VOLATILE AS $$ SELECT date_trunc('day',now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'+interval '12 hours' $$;
INSERT INTO zones(id,name,slug,is_active) VALUES('00000000-0000-4000-ca00-000000000001','LOCAL TEST','local-packing-test',true);
INSERT INTO users(id,phone,name,role,is_approved) VALUES
 ('00000000-0000-4000-ca00-000000000002','+910000008801','LOCAL TEST Owner','store_owner',true),
 ('00000000-0000-4000-ca00-000000000003','+910000008802','LOCAL TEST Buyer','customer',true),
 ('00000000-0000-4000-ca00-000000000004','+910000008803','LOCAL TEST Stranger','store_owner',true),
 ('00000000-0000-4000-ca00-000000000008','+910000008808','LOCAL TEST Admin','admin',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng,open_time,close_time,commission_rate)
 VALUES('00000000-0000-4000-ca00-000000000005','00000000-0000-4000-ca00-000000000002','00000000-0000-4000-ca00-000000000001','LOCAL TEST Packing','Grocery','Udupi',13.27,74.75,'00:00','00:00',0.1);
INSERT INTO addresses(id,user_id,line1,zone_id,latitude,longitude)
 VALUES('00000000-0000-4000-ca00-000000000006','00000000-0000-4000-ca00-000000000003','LOCAL TEST imaginary address','00000000-0000-4000-ca00-000000000001',13.27,74.75);
UPDATE platform_settings SET commission_cap_per_order=15;
CREATE FUNCTION pg_temp.fixture_order(p_online boolean DEFAULT false,p_discount numeric DEFAULT 100) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE item jsonb; items jsonb:='[]'; product uuid; variant uuid; price numeric; result jsonb; oid uuid;
BEGIN
 FOREACH price IN ARRAY ARRAY[120,80,60,40] LOOP
  product:=gen_random_uuid();variant:=gen_random_uuid();
  INSERT INTO products(id,store_id,name,price,unit,category,stock_tracking_enabled,stock_quantity,approval_status)
   VALUES(product,'00000000-0000-4000-ca00-000000000005','LOCAL TEST Item '||price,price,'1 pc','Grocery',true,20,'approved');
  INSERT INTO product_variants(id,product_id,unit_type,quantity,price,stock_quantity,is_default) VALUES(variant,product,'pc',1,price,20,true);
  items:=items||jsonb_build_array(jsonb_build_object('product_id',product,'variant_id',variant,'quantity',1,'unit_price_at_order',price,'store_unit_price_at_order',price,'unit_at_order','1 pc'));
 END LOOP;
 result:=create_checkout_attempt('00000000-0000-4000-ca00-000000000003',gen_random_uuid(),'packing-local','order',jsonb_build_object(
 'p_store_id','00000000-0000-4000-ca00-000000000005','p_address_id','00000000-0000-4000-ca00-000000000006',
 'p_item_total',300,'p_delivery_fee',20,'p_commission_amount',15,'p_total',320-p_discount,'p_discount_amount',p_discount,'p_handling_fee',0,
 'p_payment_method',CASE WHEN p_online THEN 'online' ELSE 'cod' END,'p_items',items));
 oid:=(result->'result'->>'id')::uuid;
 IF p_online THEN UPDATE orders SET provider_payment_id='pay_Mock'||replace(oid::text,'-',''),payment_provider='razorpay' WHERE id=oid; END IF;
 PERFORM partner_accept_order(oid,'00000000-0000-4000-ca00-000000000005','00000000-0000-4000-ca00-000000000002');
 RETURN oid;
END $$;
DO $$
DECLARE oid uuid; line uuid; product uuid; variant uuid; key uuid:=gen_random_uuid(); rev integer; response jsonb; a fulfilment_refund_attempts; l record; original_total numeric;
 shop uuid:='00000000-0000-4000-ca00-000000000005'; owner_id uuid:='00000000-0000-4000-ca00-000000000002';
BEGIN
 oid:=pg_temp.fixture_order();
 IF (SELECT fulfilment_pricing IS NULL FROM orders WHERE id=oid) THEN RAISE EXCEPTION 'Checkout did not freeze rules'; END IF;
 BEGIN PERFORM partner_ready_order(oid,shop,owner_id); RAISE EXCEPTION 'Ready bypass'; EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 BEGIN UPDATE orders SET status='packed' WHERE id=oid; RAISE EXCEPTION 'Direct Ready bypass'; EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 SELECT id,product_id,variant_id INTO line,product,variant FROM order_items WHERE order_id=oid AND unit_price_at_order=80;
 BEGIN PERFORM partner_packing_command(oid,shop,'00000000-0000-4000-ca00-000000000004',line,'pick',true,0,key); RAISE EXCEPTION 'Foreign actor'; EXCEPTION WHEN SQLSTATE 'P0403' THEN NULL; END;
 response:=partner_packing_command(oid,shop,owner_id,line,'pick',true,0,key);
 IF response<>partner_packing_command(oid,shop,owner_id,line,'pick',true,0,key) THEN RAISE EXCEPTION 'Idempotency replay'; END IF;
 BEGIN PERFORM partner_packing_command(oid,shop,owner_id,line,'pick',false,0,key); RAISE EXCEPTION 'Reused key'; EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 BEGIN PERFORM partner_packing_command(oid,shop,owner_id,line,'pick',false,0,gen_random_uuid()); RAISE EXCEPTION 'Stale writer'; EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 PERFORM partner_packing_command(oid,shop,owner_id,line,'unavailable',NULL,1,gen_random_uuid());
 IF NOT EXISTS(SELECT 1 FROM orders WHERE id=oid AND total=220 AND fulfilment_total=140 AND fulfilment_item_total=220 AND fulfilment_discount_amount=100 AND fulfilment_commission_amount=15) THEN RAISE EXCEPTION 'Coupon/commission cap or original total changed'; END IF;
 IF cod_cash_due(oid)<>140 THEN RAISE EXCEPTION 'COD due'; END IF;
 IF (SELECT stock_quantity FROM product_variants WHERE id=variant)<>0 THEN RAISE EXCEPTION 'Stock-out'; END IF;
 UPDATE product_variants SET stock_quantity=99 WHERE id=variant;
 IF (SELECT stock_quantity FROM product_variants WHERE id=variant)<>0 THEN RAISE EXCEPTION 'Sticky stock bypass'; END IF;
 UPDATE products SET stock_quantity=99 WHERE id=product;
 IF EXISTS(SELECT 1 FROM products WHERE id=product AND (stock_quantity<>0 OR is_in_stock OR stock_status<>'out_of_stock')) THEN RAISE EXCEPTION 'Released reservation revived stock flags'; END IF;
 FOR l IN SELECT id FROM order_items WHERE order_id=oid AND packing_state='pending' LOOP
  SELECT packing_revision INTO rev FROM orders WHERE id=oid;
  PERFORM partner_packing_command(oid,shop,owner_id,l.id,'pick',true,rev,gen_random_uuid());
 END LOOP;
 PERFORM partner_ready_order(oid,shop,owner_id);
 BEGIN PERFORM partner_ready_order(oid,shop,'00000000-0000-4000-ca00-000000000004'); RAISE EXCEPTION 'Packed replay leaked to foreign actor'; EXCEPTION WHEN SQLSTATE 'P0403' THEN NULL; END;
 -- Delivered accounting excludes missing goods and uses frozen capped commission.
 IF snapshot_order_money(oid) IS NULL OR (SELECT sum(gross_paise) FROM order_line_money WHERE order_id=oid)<>22000 OR (SELECT sum(commission_paise) FROM order_line_money WHERE order_id=oid)<>1500 THEN RAISE EXCEPTION 'Settlement overpaid missing goods'; END IF;
 PERFORM set_product_pack_stock(product,variant,5);
 IF (SELECT stock_quantity FROM product_variants WHERE id=variant)<>5 THEN RAISE EXCEPTION 'Deliberate restock'; END IF;
 UPDATE orders SET status='cancelled',cancel_reason='store_out_of_stock' WHERE id=oid;
 -- Online debt, immutable attempt, scoped provider capacity, truthful timeline.
 oid:=pg_temp.fixture_order(true);
 SELECT id INTO line FROM order_items WHERE order_id=oid AND unit_price_at_order=80;
 PERFORM partner_packing_command(oid,shop,owner_id,line,'unavailable',NULL,0,gen_random_uuid());
 SELECT * INTO STRICT a FROM fulfilment_refund_attempts WHERE order_id=oid;
 IF a.amount_paise<>8000 OR a.status<>'queued' OR (SELECT refund_status FROM orders WHERE id=oid)<>'none' THEN RAISE EXCEPTION 'Partial refund attribution'; END IF;
 PERFORM reserve_refund_payment(a.payment_id,a.request_key,8000,22000);
 BEGIN PERFORM reserve_refund_payment(a.payment_id,gen_random_uuid(),15000,22000); RAISE EXCEPTION 'Overrefund'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Overrefund' THEN RAISE; END IF; END;
 BEGIN UPDATE fulfilment_refund_attempts SET amount_paise=9000 WHERE id=a.id; RAISE EXCEPTION 'Attempt rewrite'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Attempt rewrite' THEN RAISE; END IF; END;
 -- All-missing COD keeps capped discount, then zero due and cancellation.
 oid:=pg_temp.fixture_order();
 FOR l IN SELECT id FROM order_items WHERE order_id=oid ORDER BY unit_price_at_order DESC LOOP
  SELECT packing_revision INTO rev FROM orders WHERE id=oid; key:=gen_random_uuid();
  response:=partner_packing_command(oid,shop,owner_id,l.id,'unavailable',NULL,rev,key);
  IF response<>partner_packing_command(oid,shop,owner_id,l.id,'unavailable',NULL,rev,key) THEN RAISE EXCEPTION 'Terminal retry lost'; END IF;
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM orders WHERE id=oid AND status='cancelled' AND fulfilment_total=0 AND fulfilment_discount_amount=0) OR cod_cash_due(oid)<>0 THEN RAISE EXCEPTION 'All missing'; END IF;
 IF (SELECT count(*) FROM fulfilment_adjustments WHERE order_id=oid)<>4 THEN RAISE EXCEPTION 'Duplicate adjustment'; END IF;
 IF EXISTS(SELECT 1 FROM order_items i JOIN product_variants v ON v.id=i.variant_id WHERE i.order_id=oid AND v.stock_quantity<>0) THEN RAISE EXCEPTION 'Cancellation resurrected stock'; END IF;
 IF has_function_privilege('authenticated','public.partner_packing_command(uuid,uuid,uuid,uuid,text,boolean,integer,uuid)','EXECUTE') OR has_table_privilege('anon','public.fulfilment_refund_attempts','SELECT') THEN RAISE EXCEPTION 'Client access'; END IF;
END $$;
DO $$
DECLARE oid uuid; oid2 uuid; l record; rev integer; a fulfilment_refund_attempts; b fulfilment_refund_attempts; claim fulfilment_refund_attempts;
 shop uuid:='00000000-0000-4000-ca00-000000000005'; owner_id uuid:='00000000-0000-4000-ca00-000000000002'; admin_id uuid:='00000000-0000-4000-ca00-000000000008';
BEGIN
 -- Commissions use the frozen rate, then cap, even if catalogue rates change.
 oid:=pg_temp.fixture_order();
 UPDATE stores SET commission_rate=0.3 WHERE id=shop;
 FOR l IN SELECT id FROM order_items WHERE order_id=oid AND unit_price_at_order IN(120,80) LOOP
  SELECT packing_revision INTO rev FROM orders WHERE id=oid;
  PERFORM partner_packing_command(oid,shop,owner_id,l.id,'unavailable',NULL,rev,gen_random_uuid());
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM orders WHERE id=oid AND fulfilment_commission_amount=10 AND fulfilment_discount_amount=100 AND fulfilment_total=20) THEN RAISE EXCEPTION 'Frozen rate or discount below minimum'; END IF;
 UPDATE stores SET commission_rate=0.1 WHERE id=shop;
 -- Same final goods, opposite removal sequence, same financial result.
 oid2:=pg_temp.fixture_order();
 FOR l IN SELECT id FROM order_items WHERE order_id=oid2 AND unit_price_at_order IN(120,80) ORDER BY unit_price_at_order LOOP
  SELECT packing_revision INTO rev FROM orders WHERE id=oid2;
  PERFORM partner_packing_command(oid2,shop,owner_id,l.id,'unavailable',NULL,rev,gen_random_uuid());
 END LOOP;
 IF (SELECT (fulfilment_total,fulfilment_discount_amount,fulfilment_commission_amount) FROM orders WHERE id=oid) IS DISTINCT FROM
  (SELECT (fulfilment_total,fulfilment_discount_amount,fulfilment_commission_amount) FROM orders WHERE id=oid2) THEN RAISE EXCEPTION 'Removal order changed money'; END IF;
 UPDATE orders SET status='cancelled',cancel_reason='store_out_of_stock' WHERE id IN(oid,oid2);
 -- Legacy partial shortages fail atomically; whole cancellation still works.
 oid:=pg_temp.fixture_order();UPDATE orders SET fulfilment_pricing=NULL WHERE id=oid;
 SELECT * INTO l FROM order_items WHERE order_id=oid LIMIT 1;
 BEGIN PERFORM partner_packing_command(oid,shop,owner_id,l.id,'unavailable',NULL,0,gen_random_uuid()); RAISE EXCEPTION 'Legacy rate guessed'; EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 IF (SELECT packing_state FROM order_items WHERE id=l.id)<>'pending' OR EXISTS(SELECT 1 FROM fulfilment_adjustments WHERE order_id=oid) THEN RAISE EXCEPTION 'Legacy failure committed shortage'; END IF;
 UPDATE orders SET status='cancelled',cancel_reason='store_out_of_stock' WHERE id=oid;
 -- Amount-scoped retry/manual settlement and a later full cancellation.
 oid:=pg_temp.fixture_order(true);
 SELECT * INTO l FROM order_items WHERE order_id=oid AND unit_price_at_order=80;
 PERFORM partner_packing_command(oid,shop,owner_id,l.id,'unavailable',NULL,0,gen_random_uuid());
 SELECT * INTO a FROM fulfilment_refund_attempts WHERE order_id=oid;
 FOR claim IN SELECT * FROM claim_fulfilment_refunds(25) LOOP
  IF claim.id=a.id THEN a:=claim; END IF;
 END LOOP;
 PERFORM save_fulfilment_refund(a.id,a.lease_token,jsonb_build_object('request_paise',8000));
 PERFORM save_fulfilment_refund(a.id,a.lease_token,jsonb_build_object('status','manual_required','release',true));
 BEGIN PERFORM resolve_fulfilment_refund(a.id,admin_id,'retry',8000); RAISE EXCEPTION 'Unknown request got a fresh key'; EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 BEGIN PERFORM resolve_fulfilment_refund(a.id,admin_id,'manual',8000,'MOCK-UNCERTAIN'); RAISE EXCEPTION 'Uncertain request manually paid twice'; EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 PERFORM resolve_fulfilment_refund(a.id,admin_id,'reconcile',8000);
 IF (SELECT request_key FROM fulfilment_refund_attempts WHERE id=a.id)<>a.request_key THEN RAISE EXCEPTION 'Reconciliation rotated provider key'; END IF;
 FOR claim IN SELECT * FROM claim_fulfilment_refunds(25) LOOP IF claim.id=a.id THEN a:=claim; END IF; END LOOP;
 PERFORM save_fulfilment_refund(a.id,a.lease_token,jsonb_build_object('status','completed','provider_refund_id','MOCK-REFUND-1','release',true));
 SELECT packing_revision INTO rev FROM orders WHERE id=oid;
 SELECT * INTO l FROM order_items WHERE order_id=oid AND unit_price_at_order=40;
 PERFORM partner_packing_command(oid,shop,owner_id,l.id,'unavailable',NULL,rev,gen_random_uuid());
 SELECT * INTO b FROM fulfilment_refund_attempts WHERE order_id=oid AND id<>a.id;
 FOR claim IN SELECT * FROM claim_fulfilment_refunds(25) LOOP IF claim.id=b.id THEN b:=claim; END IF; END LOOP;
 PERFORM save_fulfilment_refund(b.id,b.lease_token,jsonb_build_object('request_paise',4000));
 PERFORM save_fulfilment_refund(b.id,b.lease_token,jsonb_build_object('status','failed','release',true));
 BEGIN PERFORM resolve_fulfilment_refund(b.id,admin_id,'manual',3999,'MOCK-INVALID'); RAISE EXCEPTION 'Wrong manual amount'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Wrong manual amount' THEN RAISE; END IF; END;
 PERFORM resolve_fulfilment_refund(b.id,admin_id,'manual',4000,'MOCK-REFUND-2');
 IF (SELECT refund_status FROM orders WHERE id=oid)<>'none' THEN RAISE EXCEPTION 'Partial completion marked whole order refunded'; END IF;
 IF (SELECT amount FROM customer_refund_history WHERE target_id=oid AND kind='order')<>120 THEN RAISE EXCEPTION 'History displayed original capture instead of partial'; END IF;
 UPDATE orders SET status='cancelled',cancel_reason='store_out_of_stock' WHERE id=oid;
 BEGIN PERFORM resolve_fulfilment_refund(a.id,admin_id,'manual_full',22000,'MOCK-WRONG-FULL'); RAISE EXCEPTION 'Full manual ignored prior partial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Full manual ignored prior partial' THEN RAISE; END IF; END;
 PERFORM resolve_fulfilment_refund(a.id,admin_id,'manual_full',10000,'MOCK-FULL-REMAINDER');
 IF (SELECT sum(amount_paise) FROM refund_payment_reservations WHERE payment_id=a.payment_id AND status='completed')<>22000 OR (SELECT refund_status FROM orders WHERE id=oid)<>'completed' THEN RAISE EXCEPTION 'Cancellation remainder reconciliation'; END IF;
 IF (SELECT count(*) FROM fulfilment_refund_audit WHERE attempt_id IN(a.id,b.id))<>3 THEN RAISE EXCEPTION 'Missing manual audit'; END IF;
END $$;
-- Real shared-checkout RPC, with distinct shops and one shared discount.
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng,open_time,close_time,commission_rate)
 VALUES('00000000-0000-4000-ca00-000000000007','00000000-0000-4000-ca00-000000000004','00000000-0000-4000-ca00-000000000001','LOCAL TEST Packing Two','Grocery','Udupi',13.27,74.75,'00:00','00:00',0.1);
CREATE FUNCTION pg_temp.fixture_trip(p_online boolean DEFAULT false) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE items jsonb; legs jsonb:='[]'; product uuid; variant uuid; price numeric; result jsonb; tid uuid; sid uuid; oid uuid;
BEGIN
 FOREACH sid IN ARRAY ARRAY['00000000-0000-4000-ca00-000000000005'::uuid,'00000000-0000-4000-ca00-000000000007'::uuid] LOOP
  items:='[]';
  FOREACH price IN ARRAY ARRAY[120,80,60,40] LOOP
   product:=gen_random_uuid();variant:=gen_random_uuid();
   INSERT INTO products(id,store_id,name,price,unit,category,stock_tracking_enabled,stock_quantity,approval_status)
    VALUES(product,sid,'LOCAL TEST Multi-shop '||price,price,'1 pc','Grocery',true,20,'approved');
   INSERT INTO product_variants(id,product_id,unit_type,quantity,price,stock_quantity,is_default) VALUES(variant,product,'pc',1,price,20,true);
   items:=items||jsonb_build_array(jsonb_build_object('product_id',product,'variant_id',variant,'quantity',1,'unit_price_at_order',price,'store_unit_price_at_order',price,'unit_at_order','1 pc'));
  END LOOP;
  legs:=legs||jsonb_build_array(jsonb_build_object('store_id',sid,'item_total',300,'commission_amount',15,'items',items));
 END LOOP;
 result:=create_checkout_attempt('00000000-0000-4000-ca00-000000000003',gen_random_uuid(),'packing-trip-local','trip',jsonb_build_object(
 'p_address_id','00000000-0000-4000-ca00-000000000006','p_item_total',600,'p_delivery_fee',20,'p_total',520,'p_discount_amount',100,'p_handling_fee',0,
 'p_payment_method',CASE WHEN p_online THEN 'online' ELSE 'cod' END,'p_legs',legs));
 tid:=(result->'result'->>'id')::uuid;
 IF p_online THEN
  UPDATE trips SET provider_payment_id='pay_MockTrip'||replace(tid::text,'-',''),payment_provider='razorpay' WHERE id=tid;
  UPDATE orders SET provider_payment_id='pay_MockTrip'||replace(tid::text,'-',''),payment_provider='razorpay' WHERE trip_id=tid;
 END IF;
 FOR oid,sid IN SELECT id,store_id FROM orders WHERE trip_id=tid LOOP PERFORM partner_accept_order(oid,sid,(SELECT owner_user_id FROM stores WHERE id=sid)); END LOOP;
 RETURN tid;
END $$;
DO $$ DECLARE tid uuid; oid uuid; sid uuid; rev integer; l record; amount numeric; owner_id uuid:='00000000-0000-4000-ca00-000000000002';
BEGIN
 tid:=pg_temp.fixture_trip(true);
 SELECT id,store_id INTO oid,sid FROM orders WHERE trip_id=tid ORDER BY id LIMIT 1;
 SELECT owner_user_id INTO owner_id FROM stores WHERE id=sid;
 FOR l IN SELECT id FROM order_items WHERE order_id=oid ORDER BY unit_price_at_order DESC LOOP
  SELECT packing_revision INTO rev FROM orders WHERE id=oid;
  PERFORM partner_packing_command(oid,sid,owner_id,l.id,'unavailable',NULL,rev,gen_random_uuid());
 END LOOP;
 IF (SELECT status FROM trips WHERE id=tid)<>'placed' OR (SELECT fulfilment_total FROM trips WHERE id=tid)<>220 THEN RAISE EXCEPTION 'One missing shop cancelled whole checkout or lost discount'; END IF;
 IF (SELECT sum(fulfilment_discount_amount) FROM orders WHERE trip_id=tid)<>100 THEN RAISE EXCEPTION 'Shared discount allocation'; END IF;
 IF EXISTS(SELECT 1 FROM trip_refunds WHERE trip_id=tid) THEN RAISE EXCEPTION 'Whole payment queued for one shop shortage'; END IF;
 SELECT id,store_id INTO oid,sid FROM orders WHERE trip_id=tid AND status='placed';
 SELECT owner_user_id INTO owner_id FROM stores WHERE id=sid;
 FOR l IN SELECT id FROM order_items WHERE order_id=oid ORDER BY unit_price_at_order LOOP
  SELECT packing_revision INTO rev FROM orders WHERE id=oid;
  PERFORM partner_packing_command(oid,sid,owner_id,l.id,'unavailable',NULL,rev,gen_random_uuid());
 END LOOP;
 IF (SELECT status FROM trips WHERE id=tid)<>'cancelled' OR (SELECT fulfilment_total FROM trips WHERE id=tid)<>0 THEN RAISE EXCEPTION 'Nothing to deliver left active'; END IF;
 IF NOT EXISTS(SELECT 1 FROM trip_refunds WHERE trip_id=tid AND target_paise=52000) THEN RAISE EXCEPTION 'Full captured charges not queued'; END IF;
 IF (SELECT sum(refund_paise) FROM fulfilment_adjustments WHERE scope_id=tid)<>52000 THEN RAISE EXCEPTION 'Cumulative obligation exceeds/lacks original paid fees'; END IF;
END $$;
-- Review regressions: ordinary cancellation, failure recovery and real Inventory saves.
DO $$
DECLARE tid uuid; oid uuid; sid uuid; line uuid; rev integer; a fulfilment_refund_attempts; j trip_refunds; oj order_refund_jobs; original_key uuid; product uuid; variant uuid; available_qty integer;
 owner_id uuid:='00000000-0000-4000-ca00-000000000002'; buyer uuid:='00000000-0000-4000-ca00-000000000003'; admin_id uuid:='00000000-0000-4000-ca00-000000000008'; online boolean; claim fulfilment_refund_attempts;
BEGIN
 FOREACH online IN ARRAY ARRAY[false,true] LOOP
  tid:=pg_temp.fixture_trip(online);
  SELECT id,store_id INTO oid,sid FROM public.orders WHERE trip_id=tid ORDER BY id LIMIT 1;
  SELECT owner_user_id INTO owner_id FROM stores WHERE id=sid;
  SELECT id INTO line FROM order_items WHERE order_id=oid AND unit_price_at_order=80;
  PERFORM partner_packing_command(oid,sid,owner_id,line,'unavailable',NULL,0,gen_random_uuid());
  -- Old direct leg writes must not create an unsupported partial refund.
  BEGIN UPDATE public.orders SET status='cancelled' WHERE id=oid; RAISE EXCEPTION 'Direct partial cancellation bypassed checkout policy'; EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
  PERFORM cancel_customer_trip(tid,buyer,'LOCAL TEST ordinary cancellation');
  IF (SELECT fulfilment_total FROM trips WHERE id=tid)<>0 OR EXISTS(SELECT 1 FROM public.orders WHERE trip_id=tid AND status<>'cancelled') THEN RAISE EXCEPTION 'Shortage then cancellation retained revised due'; END IF;
  IF NOT online AND cod_cash_due(oid)<>0 THEN RAISE EXCEPTION 'Cancelled shortage charged cash'; END IF;
  IF online AND NOT EXISTS(SELECT 1 FROM trip_refunds WHERE trip_id=tid AND target_paise=52000) THEN RAISE EXCEPTION 'Cancelled shared capture not fully owed'; END IF;
  IF EXISTS(SELECT 1 FROM fulfilment_refund_attempts WHERE scope_id=tid AND request_paise IS NULL AND status<>'superseded') THEN RAISE EXCEPTION 'Unsent item debt still owed after full cancel'; END IF;
 END LOOP;
 -- Failed full-trip request releases only proven-failed capacity; manual
 -- completion transfers exactly the remainder after the earlier item refund.
 tid:=pg_temp.fixture_trip(true);
 SELECT id,store_id INTO oid,sid FROM public.orders WHERE trip_id=tid ORDER BY id LIMIT 1;
 SELECT owner_user_id INTO owner_id FROM stores WHERE id=sid;
 SELECT id INTO line FROM order_items WHERE order_id=oid AND unit_price_at_order=80;
 PERFORM partner_packing_command(oid,sid,owner_id,line,'unavailable',NULL,0,gen_random_uuid());
 SELECT * INTO a FROM fulfilment_refund_attempts WHERE order_id=oid;
 FOR claim IN SELECT * FROM claim_fulfilment_refunds(25) LOOP IF claim.id=a.id THEN a:=claim; END IF; END LOOP;
 PERFORM save_fulfilment_refund(a.id,a.lease_token,jsonb_build_object('request_paise',8000));
 PERFORM save_fulfilment_refund(a.id,a.lease_token,jsonb_build_object('status','completed','provider_refund_id','MOCK-TRIP-PARTIAL','release',true));
 PERFORM cancel_customer_trip(tid,buyer,'LOCAL TEST cancel after partial refund');
 UPDATE trip_refunds SET lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes' WHERE trip_id=tid RETURNING * INTO j;
 PERFORM save_trip_refund(j.id,j.lease_token,jsonb_build_object('request_paise',44000));
 PERFORM save_trip_refund(j.id,j.lease_token,jsonb_build_object('status','manual_required','definitive_failure',true,'last_error','Provider rejected the refund: refund manually','release',true));
 IF EXISTS(SELECT 1 FROM refund_payment_reservations WHERE payment_id=j.payment_id AND request_key=j.id AND status='active') THEN RAISE EXCEPTION 'Definitively failed trip reservation remained active'; END IF;
 PERFORM resolve_fulfilment_refund(a.id,admin_id,'manual_full',44000,'MOCK-TRIP-REMAINDER');
 IF (SELECT sum(amount_paise) FROM refund_payment_reservations WHERE payment_id=j.payment_id AND status='completed')<>52000 THEN RAISE EXCEPTION 'Full trip manual remainder wrong'; END IF;
 -- Definitive HTTP rejection rotates a released single-order request key.
 oid:=pg_temp.fixture_order(true);
 UPDATE public.orders SET status='cancelled',cancel_reason='LOCAL TEST refund retry' WHERE id=oid;
 UPDATE order_refund_jobs SET lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes' WHERE order_id=oid RETURNING * INTO oj;
 original_key:=oj.request_key;
 PERFORM save_order_refund(oj.id,oj.lease_token,jsonb_build_object('request_paise',22000));
 PERFORM save_order_refund(oj.id,oj.lease_token,jsonb_build_object('status','failed','last_error','Provider rejected the refund (input_validation_failed)','release',true));
 PERFORM request_order_refund(oid);
 SELECT * INTO oj FROM order_refund_jobs WHERE order_id=oid;
 IF oj.request_key=original_key OR oj.request_paise IS NOT NULL OR oj.status<>'queued' THEN RAISE EXCEPTION 'Released HTTP rejection reused failed request'; END IF;
 original_key:=oj.request_key;
 UPDATE order_refund_jobs SET lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes' WHERE id=oj.id RETURNING * INTO oj;
 PERFORM save_order_refund(oj.id,oj.lease_token,jsonb_build_object('request_paise',22000));
 PERFORM save_order_refund(oj.id,oj.lease_token,jsonb_build_object('status','processing','release',true));
 PERFORM retry_order_refund(oid);
 IF (SELECT request_key FROM order_refund_jobs WHERE id=oj.id)<>original_key THEN RAISE EXCEPTION 'Unknown outcome rotated request key'; END IF;
 -- A normal owned Partner catalogue save is an explicit, audited restock.
 oid:=pg_temp.fixture_order(true); sid:='00000000-0000-4000-ca00-000000000005';owner_id:='00000000-0000-4000-ca00-000000000002';
 SELECT id,product_id,variant_id INTO line,product,variant FROM order_items WHERE order_id=oid AND unit_price_at_order=80;
 PERFORM partner_packing_command(oid,sid,owner_id,line,'unavailable',NULL,0,gen_random_uuid());
 BEGIN PERFORM save_catalogue_product_with_fulfilment(product,sid,'00000000-0000-4000-ca00-000000000004','{}',NULL); RAISE EXCEPTION 'Foreign restock'; EXCEPTION WHEN SQLSTATE 'P0403' THEN NULL; END;
 PERFORM save_catalogue_product_with_fulfilment(product,sid,owner_id,'{}',NULL);
 IF NOT EXISTS(SELECT 1 FROM fulfilment_stock_blocks WHERE variant_id=variant) THEN RAISE EXCEPTION 'Unrelated edit unblocked missing stock'; END IF;
 PERFORM save_catalogue_product_with_fulfilment(product,sid,owner_id,'{"stock_status":"in_stock"}',jsonb_build_array(jsonb_build_object('id',variant,'unit_type','pc','quantity',1,'price',80,'original_price',NULL,'stock_quantity',5,'is_default',true)));
 IF (SELECT stock_quantity FROM product_variants WHERE id=variant)<>5 OR EXISTS(SELECT 1 FROM fulfilment_stock_blocks WHERE variant_id=variant) THEN RAISE EXCEPTION 'Partner save could not deliberately restock'; END IF;
 IF NOT EXISTS(SELECT 1 FROM fulfilment_restock_events WHERE product_id=product AND actor_id=owner_id AND quantity=5) THEN RAISE EXCEPTION 'Restock missing audit'; END IF;
 IF (SELECT packing_state FROM order_items WHERE id=line)<>'unavailable' THEN RAISE EXCEPTION 'Restock reversed a purchased shortage'; END IF;
END $$;
DO $$
DECLARE product uuid:=gen_random_uuid(); oid uuid; line uuid; result jsonb; variants jsonb;
 shop uuid:='00000000-0000-4000-ca00-000000000005'; owner_id uuid:='00000000-0000-4000-ca00-000000000002'; buyer uuid:='00000000-0000-4000-ca00-000000000003'; admin_id uuid:='00000000-0000-4000-ca00-000000000008';
BEGIN
 INSERT INTO products(id,store_id,name,price,unit,category,stock_tracking_enabled,stock_quantity,approval_status)
 VALUES(product,shop,'LOCAL TEST Legacy no-pack product',50,'1 pc','Grocery',true,20,'approved');
 result:=create_checkout_attempt(buyer,gen_random_uuid(),'legacy-pack-test','order',jsonb_build_object('p_store_id',shop,'p_address_id','00000000-0000-4000-ca00-000000000006',
 'p_item_total',50,'p_delivery_fee',0,'p_commission_amount',5,'p_total',50,'p_discount_amount',0,'p_handling_fee',0,'p_payment_method','online',
 'p_items',jsonb_build_array(jsonb_build_object('product_id',product,'quantity',1,'unit_price_at_order',50,'store_unit_price_at_order',50,'unit_at_order','1 pc'))));
 oid:=(result->'result'->>'id')::uuid;
 UPDATE public.orders SET provider_payment_id='pay_MOCKLegacy'||replace(oid::text,'-',''),payment_provider='razorpay' WHERE id=oid;
 PERFORM partner_accept_order(oid,shop,owner_id);
 SELECT id INTO line FROM order_items WHERE order_id=oid;
 PERFORM partner_packing_command(oid,shop,owner_id,line,'unavailable',NULL,0,gen_random_uuid());
 IF NOT EXISTS(SELECT 1 FROM fulfilment_stock_blocks WHERE product_id=product AND variant_id IS NULL) THEN RAISE EXCEPTION 'Missing legacy product block'; END IF;
 variants:=jsonb_build_array(jsonb_build_object('unit_type','pc','quantity',1,'price',50,'original_price',NULL,'stock_quantity',5,'is_default',true));
 PERFORM save_catalogue_product_with_fulfilment(product,shop,owner_id,'{"stock_status":"in_stock"}',variants);
 IF EXISTS(SELECT 1 FROM fulfilment_stock_blocks WHERE product_id=product AND variant_id IS NULL) THEN RAISE EXCEPTION 'First real counted pack remained blocked'; END IF;
 IF (SELECT pending_changes->'variants' FROM products WHERE id=product) IS NULL THEN RAISE EXCEPTION 'First pack bypassed catalogue approval'; END IF;
 PERFORM save_catalogue_product_with_fulfilment(product,NULL,admin_id,'{"stock_status":"in_stock"}',variants);
 IF (SELECT sum(stock_quantity) FROM product_variants WHERE product_id=product)<>5 OR NOT (SELECT is_in_stock FROM products WHERE id=product) THEN RAISE EXCEPTION 'Approved first pack could not restock'; END IF;
 IF NOT EXISTS(SELECT 1 FROM fulfilment_restock_events WHERE product_id=product AND actor_id=owner_id AND quantity=5) THEN RAISE EXCEPTION 'Legacy restock missing owner audit'; END IF;
END $$;
-- The guard also protects new fields when a legacy table-wide grant exists.
CREATE TEMP TABLE orders (LIKE public.orders INCLUDING DEFAULTS);
GRANT ALL ON pg_temp.orders TO authenticated;
CREATE TRIGGER guard_test BEFORE INSERT OR UPDATE ON pg_temp.orders FOR EACH ROW EXECUTE FUNCTION public.guard_fulfilment_fields();
DO $$ BEGIN
 SET LOCAL ROLE authenticated;
 BEGIN INSERT INTO pg_temp.orders(packing_revision,order_number) VALUES(1,'LOCAL-TEST'); RAISE EXCEPTION 'Client supplied checklist';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Fulfilment fields are server managed' THEN RAISE; END IF; END;
 RESET ROLE;
END $$;
SELECT 'Packing, auth, replay, stock, money and refund assertions passed' AS result;
ROLLBACK;
