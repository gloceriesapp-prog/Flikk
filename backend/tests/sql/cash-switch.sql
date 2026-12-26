\set ON_ERROR_STOP on
-- An unpaid online checkout switched to cash must reach the shop, and refunding
-- a late online payment on a cash order must not take the shop's earning back.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated migration fixture'; END IF; END $$;
BEGIN;
SET LOCAL session_replication_role=replica;
INSERT INTO users(id,phone,role,is_approved) VALUES
 ('e0000000-0000-4000-8000-000000000001','+910000000101','customer',true),
 ('e0000000-0000-4000-8000-000000000002','+910000000102','store_owner',true);
INSERT INTO zones(id,name,slug,is_active) VALUES ('e0000000-0000-4000-8000-000000000005','Cash switch','test-cash-switch',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district) VALUES ('e0000000-0000-4000-8000-000000000003','e0000000-0000-4000-8000-000000000002','e0000000-0000-4000-8000-000000000005','Test shop','grocery','Udupi');
INSERT INTO addresses(id,user_id,line1,zone_id) VALUES ('e0000000-0000-4000-8000-000000000004','e0000000-0000-4000-8000-000000000001','Test address','e0000000-0000-4000-8000-000000000005');
-- 1: switched at checkout. 2: delivered cash order. 3: delivered online order.
INSERT INTO orders(id,customer_id,store_id,address_id,item_total,delivery_fee,commission_amount,total,status,payment_method,provider_payment_id,reservation_expires_at,reservation_release_after,payment_provider)
SELECT ('e1000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'e0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000003','e0000000-0000-4000-8000-000000000004',50,20,5,70,
 CASE WHEN n=1 THEN 'placed' ELSE 'delivered' END, CASE WHEN n=3 THEN 'online' WHEN n=2 THEN 'cod' ELSE 'online' END,
 CASE WHEN n=3 THEN 'pay_online3' END, now()+interval '30 minutes',now()+interval '1 hour','razorpay' FROM generate_series(1,3) n;
INSERT INTO store_ledger_entries(store_id,order_id,type,amount_paise,payable_at,created_by,reference,idempotency_key)
SELECT 'e0000000-0000-4000-8000-000000000003',('e1000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'ORDER_EARNING',4500,now(),'system','t'||n,'earning:t'||n FROM generate_series(2,3) n;
SET LOCAL session_replication_role=origin;

DO $$
DECLARE switched uuid:='e1000000-0000-4000-8000-000000000001'; o orders;
BEGIN
 UPDATE orders SET payment_method='cod' WHERE id=switched;
 SELECT * INTO o FROM orders WHERE id=switched;
 ASSERT o.store_visible_at IS NOT NULL, 'the shop cannot see the switched order';
 ASSERT o.acceptance_deadline_at > now(), 'no accept window';
 ASSERT EXISTS(SELECT 1 FROM merchant_order_push_outbox WHERE order_id=switched), 'no shop alert queued';
 PERFORM partner_accept_order(switched,'e0000000-0000-4000-8000-000000000003','e0000000-0000-4000-8000-000000000002');

 UPDATE orders SET refund_status='completed' WHERE id='e1000000-0000-4000-8000-000000000002';
 ASSERT NOT EXISTS(SELECT 1 FROM store_ledger_entries WHERE order_id='e1000000-0000-4000-8000-000000000002' AND type='REFUND_REVERSAL'),
  'refunding a late online payment took the shop''s cash earning back';
 UPDATE orders SET refund_status='completed' WHERE id='e1000000-0000-4000-8000-000000000003';
 ASSERT EXISTS(SELECT 1 FROM store_ledger_entries WHERE order_id='e1000000-0000-4000-8000-000000000003' AND type='REFUND_REVERSAL'),
  'a real refund must still reverse the earning';
END $$;
ROLLBACK;
SELECT 'Cash switch: visible to the shop, alerted, earning kept' AS result;
