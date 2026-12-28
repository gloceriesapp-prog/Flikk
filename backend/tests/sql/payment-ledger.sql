\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- 20261225100000_payment_ledger_details: who paid what and what is expected
-- from Razorpay. Dated in 2001 so no other fixture falls in the range.
SET LOCAL session_replication_role=replica;
INSERT INTO users(id,phone,name,role,is_approved) VALUES
 ('00000000-0000-4000-8000-0000000620c1','+919999620001','Ledger customer','customer',true);
INSERT INTO orders(id,customer_id,store_id,address_id,status,item_total,delivery_fee,commission_amount,total,payment_method,provider_payment_id,placed_at,order_number) VALUES
 ('00000000-0000-4000-8000-000000062001','00000000-0000-4000-8000-0000000620c1',gen_random_uuid(),gen_random_uuid(),'delivered',100,0,0,100,'online','pay_ledgerSynced','2001-01-10','GLO-0000-6201'),
 ('00000000-0000-4000-8000-000000062002','00000000-0000-4000-8000-0000000620c1',gen_random_uuid(),gen_random_uuid(),'delivered',50,0,0,50,'online','pay_ledgerNoFee','2001-01-11','GLO-0000-6202'),
 ('00000000-0000-4000-8000-000000062003','00000000-0000-4000-8000-0000000620c1',gen_random_uuid(),gen_random_uuid(),'delivered',30,0,0,30,'cod',NULL,'2001-01-12','GLO-0000-6203'),
 ('00000000-0000-4000-8000-000000062004','00000000-0000-4000-8000-0000000620c1',gen_random_uuid(),gen_random_uuid(),'placed',20,0,0,20,'cod',NULL,'2001-01-13','GLO-0000-6204'),
 ('00000000-0000-4000-8000-000000062005','00000000-0000-4000-8000-0000000620c1',gen_random_uuid(),gen_random_uuid(),'placed',999,0,0,999,'online',NULL,'2001-01-14','GLO-0000-6205');
INSERT INTO payment_capture_inbox(payment_id,amount_paise,currency,state,reason,source,method,fee_paise,tax_paise,refunded_paise,captured_at) VALUES
 ('pay_ledgerSynced',10000,'INR','matched','capture_accepted','ledger','upi',236,36,1000,'2001-01-10'),
 ('pay_ledgerOrphan',7000,'INR','unmatched','checkout_missing','ledger','card',NULL,NULL,NULL,'2001-01-15');
SET LOCAL session_replication_role=origin;

DO $$
DECLARE o jsonb; c jsonb; t jsonb; f timestamptz := '2001-01-01'; u timestamptz := '2001-02-01';
BEGIN
 o := admin_payment_overview(f,u);
 IF (o->>'onlinePaise')::bigint <> 22000 THEN RAISE EXCEPTION 'online: an unpaid order must not count: %', o; END IF;
 IF (o->>'cashPaise')::bigint <> 3000 OR (o->>'cashPendingPaise')::bigint <> 2000 THEN RAISE EXCEPTION 'cash: %', o; END IF;
 IF (o->>'refundedPaise')::bigint <> 1000 OR (o->>'feePaise')::bigint <> 236 THEN RAISE EXCEPTION 'refund/fee: %', o; END IF;
 -- 10000 - 1000 - 236; the fee already holds the GST, and unsynced money is left out.
 IF (o->>'expectedPaise')::bigint <> 8764 THEN RAISE EXCEPTION 'expected: %', o; END IF;
 IF (o->>'unsyncedCount')::int <> 2 OR (o->>'unsyncedPaise')::bigint <> 12000 THEN RAISE EXCEPTION 'unsynced: %', o; END IF;
 c := admin_customer_payments(f,u);
 IF (c->>'total')::int <> 1 OR (c#>>'{rows,0,netPaise}')::bigint <> 17000 THEN RAISE EXCEPTION 'customer: %', c; END IF;
 t := admin_payment_transactions(f,u);
 IF (t->>'total')::int <> 5 THEN RAISE EXCEPTION 'rows: %', t; END IF;
 IF t#>>'{rows,0,kind}' <> 'unattached' OR (t#>>'{rows,0,review}')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'orphan: %', t; END IF;
 IF (admin_payment_transactions(f,u,50,0,gen_random_uuid())->>'total')::int <> 0 THEN RAISE EXCEPTION 'customer filter'; END IF;
 IF (SELECT count(*) FROM jsonb_array_elements(admin_payment_transactions(f,u,2,4)->'rows')) <> 1 THEN RAISE EXCEPTION 'paging'; END IF;

 UPDATE scheduled_work SET next_run_at = now() + interval '1 day' WHERE name='paymentReconciliation';
 PERFORM request_payment_sync('founder@example.test');
 IF (SELECT next_run_at > now() FROM scheduled_work WHERE name='paymentReconciliation') THEN RAISE EXCEPTION 'sync not due'; END IF;
 IF NOT EXISTS(SELECT 1 FROM admin_control_audit WHERE action='payment_sync_requested') THEN RAISE EXCEPTION 'not audited'; END IF;

 IF has_function_privilege('anon','admin_payment_overview(timestamptz,timestamptz)','execute')
   OR has_function_privilege('authenticated','admin_payment_transactions(timestamptz,timestamptz,integer,integer,uuid)','execute')
   OR has_function_privilege('authenticated','admin_payment_rows(timestamptz,timestamptz)','execute')
   OR has_function_privilege('authenticated','request_payment_sync(text)','execute') THEN RAISE EXCEPTION 'open to clients'; END IF;
END $$;
ROLLBACK;
