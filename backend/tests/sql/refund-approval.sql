\set ON_ERROR_STOP on
-- Refund approval (migration 20261229100000). Disposable fresh migration
-- fixture only; everything is rolled back. No payment provider calls.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated flikk_migrations_tests'; END IF; END $$;
BEGIN;
SET session_replication_role=replica;
INSERT INTO public.zones(id,name,slug,is_active) VALUES('f0000000-0000-4000-8000-000000000001','Approval test','approval-test',true);
INSERT INTO public.users(id,phone,role) VALUES
 ('f0000000-0000-4000-8000-000000000002','+919876004231','customer'),
 ('f0000000-0000-4000-8000-000000000003','+919876004232','store_owner');
INSERT INTO public.addresses(id,user_id,line1,zone_id) VALUES
 ('f0000000-0000-4000-8000-000000000004','f0000000-0000-4000-8000-000000000002','Test','f0000000-0000-4000-8000-000000000001');
INSERT INTO public.stores(id,owner_user_id,zone_id,name,category,district,is_active,lat,lng) VALUES
 ('f0000000-0000-4000-8000-000000000005','f0000000-0000-4000-8000-000000000003','f0000000-0000-4000-8000-000000000001','Test','grocery','Udupi',true,13.21,74.75);
INSERT INTO public.trips(id,customer_id,address_id,item_total,delivery_fee,total,status,payment_provider,provider_payment_id,reservation_expires_at,reservation_release_after)
VALUES('f2000000-0000-4000-8000-000000000001','f0000000-0000-4000-8000-000000000002','f0000000-0000-4000-8000-000000000004',5,0,5,'cancelled','razorpay','pay_trip',now(),now());
-- 1: customer cancelled. 2: money arrived after checkout closed. 3: trip leg.
INSERT INTO public.orders(id,customer_id,store_id,address_id,trip_id,item_total,delivery_fee,commission_amount,total,status,payment_method,provider_payment_id,payment_provider,checkout_payment_rejected,reservation_expires_at,reservation_release_after)
SELECT v.id::uuid,'f0000000-0000-4000-8000-000000000002','f0000000-0000-4000-8000-000000000005','f0000000-0000-4000-8000-000000000004',v.trip::uuid,v.total,0,0,v.total,'cancelled','online',v.pay,'razorpay',v.rejected,now(),now()
FROM (VALUES
 ('f1000000-0000-4000-8000-000000000001',NULL,4,'pay_one',false),
 ('f1000000-0000-4000-8000-000000000002',NULL,3,'pay_two',true),
 ('f1000000-0000-4000-8000-000000000003','f2000000-0000-4000-8000-000000000001',5,'pay_trip',false)) v(id,trip,total,pay,rejected);
INSERT INTO public.order_refund_jobs(order_id,payment_id,target_paise) VALUES
 ('f1000000-0000-4000-8000-000000000001','pay_one',400),
 ('f1000000-0000-4000-8000-000000000002','pay_two',300);
INSERT INTO public.trip_refunds(trip_id,payment_id,target_paise) VALUES('f2000000-0000-4000-8000-000000000001','pay_trip',200);
SET session_replication_role=origin;

DO $$
DECLARE one constant uuid:='f1000000-0000-4000-8000-000000000001';
 leg constant uuid:='f1000000-0000-4000-8000-000000000003';
 trip constant uuid:='f2000000-0000-4000-8000-000000000001';
 claimed uuid[];
BEGIN
 SELECT array_agg(order_id) INTO claimed FROM claim_order_refunds();
 IF claimed IS DISTINCT FROM ARRAY['f1000000-0000-4000-8000-000000000002'::uuid] THEN
  RAISE EXCEPTION 'Only the late payment may be sent without approval, got %', claimed; END IF;
 IF EXISTS(SELECT 1 FROM claim_trip_refunds()) THEN RAISE EXCEPTION 'Unapproved trip refund was claimed'; END IF;

 BEGIN PERFORM approve_refund(one,'admin@example.com',399); RAISE EXCEPTION 'Wrong amount accepted';
 EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 BEGIN PERFORM approve_refund(one,'admin@example.com',NULL); RAISE EXCEPTION 'Missing amount accepted';
 EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 PERFORM approve_refund(one,'Admin@Example.com',400);
 BEGIN PERFORM approve_refund(one,'admin@example.com',400); RAISE EXCEPTION 'Approved twice';
 EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 IF (SELECT approved_by FROM order_refund_jobs WHERE order_id=one)<>'admin@example.com' THEN RAISE EXCEPTION 'Approver not recorded'; END IF;
 IF (SELECT count(*) FROM admin_order_actions WHERE order_id=one AND action='approve_refund' AND to_value='400')<>1 THEN RAISE EXCEPTION 'Approval not audited'; END IF;
 IF NOT EXISTS(SELECT 1 FROM claim_order_refunds() WHERE order_id=one) THEN RAISE EXCEPTION 'Approved refund not claimed'; END IF;

 PERFORM approve_refund(leg,'admin@example.com',200);
 IF NOT EXISTS(SELECT 1 FROM claim_trip_refunds() WHERE trip_id=trip) THEN RAISE EXCEPTION 'Approved trip refund not claimed'; END IF;
 UPDATE trip_refunds SET refunded_paise=200,target_paise=500,status='queued',lease_token=NULL,lease_until=NULL,next_attempt_at=now() WHERE trip_id=trip;
 IF (SELECT approved_at FROM trip_refunds WHERE trip_id=trip) IS NOT NULL THEN RAISE EXCEPTION 'A larger amount must be approved again'; END IF;
 IF EXISTS(SELECT 1 FROM claim_trip_refunds()) THEN RAISE EXCEPTION 'Grown trip refund was claimed'; END IF;
 PERFORM approve_refund(leg,'admin@example.com',300);
 IF NOT EXISTS(SELECT 1 FROM claim_trip_refunds() WHERE trip_id=trip) THEN RAISE EXCEPTION 'Re-approved trip refund not claimed'; END IF;

 IF has_function_privilege('anon','public.approve_refund(uuid,text,bigint)','EXECUTE')
  OR has_function_privilege('authenticated','public.approve_refund(uuid,text,bigint)','EXECUTE')
  OR has_function_privilege('authenticated','public.claim_order_refunds()','EXECUTE')
  OR has_function_privilege('authenticated','public.claim_trip_refunds()','EXECUTE') THEN
  RAISE EXCEPTION 'Refund functions must remain service only'; END IF;
END $$;
ROLLBACK;
