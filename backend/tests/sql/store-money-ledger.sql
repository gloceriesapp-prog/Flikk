\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- 20261205100000_store_money_ledger: paise math, earnings at close, daily
-- payouts with screenshot + unique UTR, reversals, append-only ledger.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['money_settings','order_line_money','store_ledger_entries','store_payouts'] LOOP
  IF has_table_privilege('anon','public.'||t,'SELECT') OR has_table_privilege('authenticated','public.'||t,'SELECT')
  OR has_table_privilege('service_role','public.'||t,'INSERT') OR has_table_privilege('service_role','public.'||t,'UPDATE')
  OR has_table_privilege('service_role','public.'||t,'DELETE') OR NOT has_table_privilege('service_role','public.'||t,'SELECT')
  THEN RAISE EXCEPTION 'Wrong privileges on %', t; END IF;
 END LOOP;
 IF has_function_privilege('authenticated','record_store_payout(uuid,bigint,text,text,timestamptz,text,text,text,text)','EXECUTE')
 OR has_function_privilege('authenticated','post_store_adjustment(uuid,bigint,text,uuid,text,text)','EXECUTE')
 OR has_function_privilege('authenticated','store_money_summary(uuid)','EXECUTE')
 OR NOT has_function_privilege('service_role','record_store_payout(uuid,bigint,text,text,timestamptz,text,text,text,text)','EXECUTE')
 THEN RAISE EXCEPTION 'Money functions exposed or unusable'; END IF;
 -- The worker refuses to boot unless this holds (workers/index.ts); a
 -- retired schedule must never take it down again.
 IF NOT background_worker_ready() THEN RAISE EXCEPTION 'Worker readiness broken by migrations'; END IF;
 -- Rounding: half up on paise, symmetric for negatives.
 IF money_bps(1120,1800)<>202 OR money_bps(1119,1800)<>201 OR money_bps(28000,50)<>140 OR money_bps(5,1000)<>1
 OR money_bps(4,1000)<>0 OR money_bps(-1120,1800)<>-202 OR money_bps(0,1800)<>0 THEN RAISE EXCEPTION 'money_bps rounding wrong'; END IF;
END $$;

SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-000000001a00','Ledger zone','ledger-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES
 ('00000000-0000-4000-8000-000000001c01','+919999960001','customer',true),
 ('00000000-0000-4000-8000-000000001d01','+919999960002','store_owner',true),
 ('00000000-0000-4000-8000-000000001d02','+919999960003','store_owner',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng,close_time) VALUES
 ('00000000-0000-4000-8000-000000001f01','00000000-0000-4000-8000-000000001d01','00000000-0000-4000-8000-000000001a00','Ledger A','grocery','Test',12.97,77.59,'22:00'),
 ('00000000-0000-4000-8000-000000001f02','00000000-0000-4000-8000-000000001d02','00000000-0000-4000-8000-000000001a00','Ledger B','grocery','Test',12.97,77.59,null);
INSERT INTO addresses(id,user_id,line1,zone_id) VALUES('00000000-0000-4000-8000-000000001b01','00000000-0000-4000-8000-000000001c01','1 Ledger Road','00000000-0000-4000-8000-000000001a00');
INSERT INTO products(id,store_id,name,price,unit,category) VALUES
 ('00000000-0000-4000-8000-000000001e01','00000000-0000-4000-8000-000000001f01','Rice',300,'1 kg','Staples'),
 ('00000000-0000-4000-8000-000000001e02','00000000-0000-4000-8000-000000001f01','Dal',100,'500 g','Staples');
-- 101: the worked example, store total 500, commission 19.20.
-- 102: three equal lines sharing 0.01 commission. 103: will fail delivery.
INSERT INTO orders(id,customer_id,store_id,address_id,item_total,store_item_total,delivery_fee,commission_amount,total,payment_method,provider_payment_id,status,order_number) VALUES
 ('00000000-0000-4000-8000-000000001101','00000000-0000-4000-8000-000000001c01','00000000-0000-4000-8000-000000001f01','00000000-0000-4000-8000-000000001b01',500,500,25,19.20,525,'online','pay_Ledger101','out_for_delivery','GLO-9101-0001'),
 ('00000000-0000-4000-8000-000000001102','00000000-0000-4000-8000-000000001c01','00000000-0000-4000-8000-000000001f01','00000000-0000-4000-8000-000000001b01',3,3,0,0.01,3,'cod',null,'out_for_delivery','GLO-9101-0002'),
 ('00000000-0000-4000-8000-000000001103','00000000-0000-4000-8000-000000001c01','00000000-0000-4000-8000-000000001f02','00000000-0000-4000-8000-000000001b01',100,100,0,4,100,'cod',null,'out_for_delivery','GLO-9101-0003'),
 ('00000000-0000-4000-8000-000000001104','00000000-0000-4000-8000-000000001c01','00000000-0000-4000-8000-000000001f02','00000000-0000-4000-8000-000000001b01',50,50,0,2,50,'cod',null,'out_for_delivery','GLO-9101-0004');
INSERT INTO order_items(id,order_id,product_id,quantity,unit_price_at_order,store_unit_price_at_order) VALUES
 ('00000000-0000-4000-8000-000000001201','00000000-0000-4000-8000-000000001101','00000000-0000-4000-8000-000000001e01',1,310,300),
 ('00000000-0000-4000-8000-000000001202','00000000-0000-4000-8000-000000001101','00000000-0000-4000-8000-000000001e02',2,105,100),
 ('00000000-0000-4000-8000-000000001211','00000000-0000-4000-8000-000000001102','00000000-0000-4000-8000-000000001e02',1,1,1),
 ('00000000-0000-4000-8000-000000001212','00000000-0000-4000-8000-000000001102','00000000-0000-4000-8000-000000001e02',1,1,1),
 ('00000000-0000-4000-8000-000000001213','00000000-0000-4000-8000-000000001102','00000000-0000-4000-8000-000000001e02',1,1,1),
 ('00000000-0000-4000-8000-000000001221','00000000-0000-4000-8000-000000001103','00000000-0000-4000-8000-000000001e02',1,100,100);
SET LOCAL session_replication_role=origin;
-- Only the money trigger fires on these order updates (rolled back below).
ALTER TABLE orders DISABLE TRIGGER USER;
ALTER TABLE orders ENABLE TRIGGER orders_store_money;

DO $$ DECLARE l record; sum_paise bigint; s record; r jsonb; BEGIN
 PERFORM update_money_settings(1800,50,10,90,'Test rates from the worked example','test@gloceries.com');

 -- Delivered at 14:00 IST: payable at 22:00 the same day (store A closes 22:00).
 UPDATE orders SET status='delivered', delivered_at='2026-12-01 14:00+05:30' WHERE id='00000000-0000-4000-8000-000000001101';
 SELECT * INTO l FROM order_line_money WHERE order_item_id='00000000-0000-4000-8000-000000001201';
 IF l.gross_paise<>30000 OR l.commission_paise<>1152 OR l.gst_on_commission_paise<>207 OR l.tcs_paise<>150 OR l.tds_paise<>30
 OR l.net_paise<>28461 OR l.commission_rate_bps<>384 THEN RAISE EXCEPTION 'Line A money wrong: %', to_jsonb(l); END IF;
 SELECT * INTO l FROM order_line_money WHERE order_item_id='00000000-0000-4000-8000-000000001202';
 IF l.gross_paise<>20000 OR l.commission_paise<>768 OR l.gst_on_commission_paise<>138 OR l.tcs_paise<>100 OR l.tds_paise<>20
 OR l.net_paise<>18974 THEN RAISE EXCEPTION 'Line B money wrong: %', to_jsonb(l); END IF;
 IF (SELECT amount_paise FROM store_ledger_entries WHERE order_id='00000000-0000-4000-8000-000000001101' AND type='ORDER_EARNING')<>47435
 OR (SELECT payable_at FROM store_ledger_entries WHERE order_id='00000000-0000-4000-8000-000000001101')<>'2026-12-01 22:00+05:30'
 THEN RAISE EXCEPTION 'Earning amount or payable time wrong'; END IF;
 -- The platform markup (customer paid 310/105) never reaches the store.
 IF EXISTS (SELECT 1 FROM order_line_money WHERE unit_price_paise IN (31000,10500)) THEN RAISE EXCEPTION 'Customer price leaked into store money'; END IF;

 -- 0.01 over three equal lines: exactly one line carries the paisa.
 UPDATE orders SET status='delivered', delivered_at='2026-12-01 23:00+05:30' WHERE id='00000000-0000-4000-8000-000000001102';
 SELECT sum(commission_paise) INTO sum_paise FROM order_line_money WHERE order_id='00000000-0000-4000-8000-000000001102';
 IF sum_paise<>1 OR (SELECT count(*) FROM order_line_money WHERE order_id='00000000-0000-4000-8000-000000001102' AND commission_paise=1)<>1
 THEN RAISE EXCEPTION 'Commission split does not sum'; END IF;
 -- 1 paisa TCS on each 100-paise line (0.5 rounds half up): nets 98 + 99 + 99.
 IF (SELECT sum(net_paise) FROM order_line_money WHERE order_id='00000000-0000-4000-8000-000000001102')<>296 THEN RAISE EXCEPTION 'Small-line net wrong'; END IF;
 -- Delivered after close (23:00): payable at the next day's close.
 IF (SELECT payable_at FROM store_ledger_entries WHERE order_id='00000000-0000-4000-8000-000000001102')<>'2026-12-02 22:00+05:30'
 THEN RAISE EXCEPTION 'After-close delivery not rolled to next day'; END IF;
 -- A store with no closing time closes at 23:59.
 IF store_close_after('00000000-0000-4000-8000-000000001f02','2026-12-01 10:00+05:30')<>'2026-12-01 23:59+05:30'
 THEN RAISE EXCEPTION 'Default close wrong'; END IF;

 -- Failed delivery: refunded, never earned.
 UPDATE orders SET status='failed' WHERE id='00000000-0000-4000-8000-000000001103';
 IF EXISTS (SELECT 1 FROM store_ledger_entries WHERE order_id='00000000-0000-4000-8000-000000001103') THEN RAISE EXCEPTION 'Failed delivery earned'; END IF;

 -- An order with no item rows still completes delivery; it just earns nothing.
 UPDATE orders SET status='delivered', delivered_at=now() WHERE id='00000000-0000-4000-8000-000000001104';
 IF EXISTS (SELECT 1 FROM store_ledger_entries WHERE order_id='00000000-0000-4000-8000-000000001104') THEN RAISE EXCEPTION 'Unpriced order earned'; END IF;
 -- Redelivery or a replayed status change never earns twice.
 PERFORM post_order_earning('00000000-0000-4000-8000-000000001101');
 IF (SELECT count(*) FROM store_ledger_entries WHERE order_id='00000000-0000-4000-8000-000000001101')<>1 THEN RAISE EXCEPTION 'Earning duplicated'; END IF;

 SELECT * INTO s FROM store_money_summary('00000000-0000-4000-8000-000000001f01');
 IF s.earned_paise<>47731 OR s.payable_paise<>47731 OR s.pending_paise<>0 OR s.balance_paise<>47731 THEN
  RAISE EXCEPTION 'Summary wrong: %', to_jsonb(s); END IF;
 -- Payable since 1 Dec 22:00, due 23:30: overdue now.
 IF (store_money_alerts()->>'overdue_payouts')::int<>1 OR (store_money_alerts()->>'overdue_paise')::bigint<>47731
 OR (store_money_alerts()->>'earning_mismatches')::int<>0 THEN RAISE EXCEPTION 'Overdue alert wrong: %', store_money_alerts(); END IF;
END $$;

-- Payouts.
CREATE FUNCTION pg_temp.pay(p_amount bigint, p_utr text, p_key text, p_proof text DEFAULT NULL) RETURNS text
LANGUAGE plpgsql AS $$ DECLARE r jsonb; BEGIN
 r := record_store_payout('00000000-0000-4000-8000-000000001f01', p_amount, 'upi', p_utr, now(),
   coalesce(p_proof, '00000000-0000-4000-8000-000000001f01/11111111-2222-4333-8444-555555555555.jpg'), 'Paid by GPay', 'test@gloceries.com', p_key);
 RETURN CASE WHEN (r->>'replayed')::boolean THEN 'replayed' ELSE 'ok' END;
EXCEPTION WHEN SQLSTATE 'P0422' OR SQLSTATE 'P0409' THEN RETURN SQLERRM; END $$;

DO $$ DECLARE s record; BEGIN
 IF pg_temp.pay(47732,'UTR0000001','key-over-0001')<>'AMOUNT_ABOVE_PAYABLE' THEN RAISE EXCEPTION 'Paid above payable'; END IF;
 IF pg_temp.pay(100,'UTR0000001','key-proof-001','00000000-0000-4000-8000-000000001f02/11111111-2222-4333-8444-555555555555.jpg')<>'PROOF_REQUIRED'
 THEN RAISE EXCEPTION 'Another store''s screenshot accepted'; END IF;
 IF pg_temp.pay(47731,'bad utr','key-badutr-01')<>'INVALID_UTR' THEN RAISE EXCEPTION 'Bad UTR accepted'; END IF;
 IF pg_temp.pay(47731,'utr0000001','key-full-0001')<>'ok' THEN RAISE EXCEPTION 'Full payout refused'; END IF;
 -- Double click / retry: same key returns the same payout, no second entry.
 IF pg_temp.pay(47731,'UTR0000001','key-full-0001')<>'replayed' THEN RAISE EXCEPTION 'Replay not idempotent'; END IF;
 IF (SELECT count(*) FROM store_payouts)<>1 OR (SELECT count(*) FROM store_ledger_entries WHERE type='PAYOUT')<>1 THEN RAISE EXCEPTION 'Duplicate payout'; END IF;
 -- The owner is told once (20261205130000); the replay queued nothing more.
 IF (SELECT count(*) FROM store_payout_push_outbox WHERE user_id='00000000-0000-4000-8000-000000001d01' AND state='pending')<>1
 OR (SELECT count(*) FROM store_payout_push_outbox)<>1 THEN RAISE EXCEPTION 'Payout push not queued exactly once'; END IF;
 IF pg_temp.pay(1,'UTR0000001','key-again-001')<>'UTR_ALREADY_USED' THEN RAISE EXCEPTION 'UTR reused'; END IF;
 IF pg_temp.pay(1,'UTR0000002','key-empty-001')<>'AMOUNT_ABOVE_PAYABLE' THEN RAISE EXCEPTION 'Paid from an empty balance'; END IF;
 SELECT * INTO s FROM store_money_summary('00000000-0000-4000-8000-000000001f01');
 IF s.balance_paise<>0 OR s.paid_paise<>47731 OR s.payable_paise<>0 THEN RAISE EXCEPTION 'Balance after payout wrong: %', to_jsonb(s); END IF;

 -- Refund after payout: the earning reverses and the balance goes negative.
 UPDATE orders SET refund_status='completed' WHERE id='00000000-0000-4000-8000-000000001101';
 UPDATE orders SET refund_status='completed' WHERE id='00000000-0000-4000-8000-000000001101';
 SELECT * INTO s FROM store_money_summary('00000000-0000-4000-8000-000000001f01');
 IF s.balance_paise<>-47435 OR (SELECT count(*) FROM store_ledger_entries WHERE type='REFUND_REVERSAL')<>1 THEN RAISE EXCEPTION 'Reversal wrong: %', to_jsonb(s); END IF;
 IF (store_money_alerts()->>'negative_balances')::int<>1 OR (store_money_alerts()->>'overdue_payouts')::int<>0 THEN RAISE EXCEPTION 'Balance alerts wrong: %', store_money_alerts(); END IF;

 -- Adjustments need a reason and are idempotent.
 BEGIN PERFORM post_store_adjustment('00000000-0000-4000-8000-000000001f01',500,'short',NULL,'test@gloceries.com','adj-1');
  RAISE EXCEPTION 'Adjustment without reason accepted'; EXCEPTION WHEN SQLSTATE 'P0422' THEN NULL; END;
 PERFORM post_store_adjustment('00000000-0000-4000-8000-000000001f01',500,'Goodwill for late pickup',NULL,'test@gloceries.com','adj-2');
 PERFORM post_store_adjustment('00000000-0000-4000-8000-000000001f01',500,'Goodwill for late pickup',NULL,'test@gloceries.com','adj-2');
 IF (SELECT count(*) FROM store_ledger_entries WHERE type='ADJUSTMENT')<>1 THEN RAISE EXCEPTION 'Adjustment duplicated'; END IF;

 -- Append-only, for everyone.
 BEGIN UPDATE store_ledger_entries SET amount_paise=1; RAISE EXCEPTION 'Ledger updated';
 EXCEPTION WHEN SQLSTATE 'P0430' THEN NULL; END;
 BEGIN DELETE FROM store_payouts; RAISE EXCEPTION 'Payout deleted';
 EXCEPTION WHEN SQLSTATE 'P0430' THEN NULL; END;
 BEGIN UPDATE order_line_money SET net_paise=0; RAISE EXCEPTION 'Line money updated';
 EXCEPTION WHEN SQLSTATE 'P0430' THEN NULL; END;
 -- A later rate change never touches frozen lines.
 PERFORM update_money_settings(0,0,0,90,'Rates back to zero for the test','test@gloceries.com');
 IF (SELECT net_paise FROM order_line_money WHERE order_item_id='00000000-0000-4000-8000-000000001201')<>28461 THEN RAISE EXCEPTION 'Frozen line changed'; END IF;
END $$;
ROLLBACK;
SELECT 'Store money ledger verified' AS result;
