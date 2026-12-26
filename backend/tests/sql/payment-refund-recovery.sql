\set ON_ERROR_STOP on
-- Trip refund leg sync and manual handling of rejected trip refunds, against the current database functions. Run on the disposable
-- fresh-migration fixture, after checkout-deadline-fixture-defaults.sql.
-- Fixture rows are left in the disposable database.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated flikk_migrations_tests'; END IF; END $$;

SET session_replication_role=replica;
INSERT INTO public.zones(id,name,slug,is_active) VALUES('e9000000-0000-4000-8000-000000000001','Refund Zone','refund-recovery-zone',true);
INSERT INTO public.users(id,phone,role) VALUES
 ('e9000000-0000-4000-8000-000000000002','+910000009902','customer'),
 ('e9000000-0000-4000-8000-000000000003','+910000009903','store_owner'),
 ('e9000000-0000-4000-8000-000000000009','+910000009909','admin');
INSERT INTO public.addresses(id,user_id,line1,zone_id) VALUES
 ('e9000000-0000-4000-8000-000000000004','e9000000-0000-4000-8000-000000000002','1 Main St','e9000000-0000-4000-8000-000000000001');
INSERT INTO public.stores(id,owner_user_id,zone_id,name,category,district,is_active,lat,lng) VALUES
 ('e9000000-0000-4000-8000-000000000005','e9000000-0000-4000-8000-000000000003','e9000000-0000-4000-8000-000000000001','Kirana','grocery','Udupi',true,13.21,74.75);
-- One open order, so account deletion has something to clear first.
INSERT INTO public.orders(id,customer_id,store_id,address_id,item_total,delivery_fee,commission_amount,total,status,payment_method,placed_at) VALUES
 ('e1000000-0000-4000-8000-000000000001','e9000000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000005','e9000000-0000-4000-8000-000000000004',50,20,5,70,'placed','online',now());
-- Paid Razorpay trips: T1 refund completed (legs still 'processing' / 'none'),
-- T2 refund failed (legs 'processing'), T3 refund queued (legs 'none').
INSERT INTO public.trips(id,customer_id,address_id,delivery_fee,item_total,total,status,provider_payment_id,payment_provider) VALUES
 ('e2000000-0000-4000-8000-000000000001','e9000000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000004',30,100,130,'cancelled','pay_t1','razorpay'),
 ('e2000000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000004',30,100,130,'failed','pay_t2','razorpay'),
 ('e2000000-0000-4000-8000-000000000003','e9000000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000004',30,100,130,'cancelled','pay_t3','razorpay');
INSERT INTO public.orders(id,customer_id,store_id,address_id,item_total,delivery_fee,commission_amount,total,status,payment_method,provider_payment_id,refund_status,trip_id) VALUES
 ('e2100000-0000-4000-8000-000000000001','e9000000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000005','e9000000-0000-4000-8000-000000000004',50,15,5,65,'cancelled','online','pay_t1','completed','e2000000-0000-4000-8000-000000000001'),
 ('e2100000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000005','e9000000-0000-4000-8000-000000000004',50,15,5,65,'cancelled','online','pay_t1','completed','e2000000-0000-4000-8000-000000000001'),
 ('e2200000-0000-4000-8000-000000000001','e9000000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000005','e9000000-0000-4000-8000-000000000004',50,15,5,65,'failed','online','pay_t2','manual_required','e2000000-0000-4000-8000-000000000002'),
 ('e2200000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000005','e9000000-0000-4000-8000-000000000004',50,15,5,65,'failed','online','pay_t2','manual_required','e2000000-0000-4000-8000-000000000002'),
 ('e2300000-0000-4000-8000-000000000001','e9000000-0000-4000-8000-000000000002','e9000000-0000-4000-8000-000000000005','e9000000-0000-4000-8000-000000000004',50,15,5,65,'cancelled','online','pay_t3','none','e2000000-0000-4000-8000-000000000003');
INSERT INTO public.trip_refunds(trip_id,payment_id,target_paise,refunded_paise,status,provider_refund_id) VALUES
 ('e2000000-0000-4000-8000-000000000001','pay_t1',13000,13000,'completed','rf_t1'),
 ('e2000000-0000-4000-8000-000000000002','pay_t2',13000,0,'manual_required','rf_t2'),
 ('e2000000-0000-4000-8000-000000000003','pay_t3',13000,0,'queued',null);
SET session_replication_role=origin;

DO $$
DECLARE cust uuid:='e9000000-0000-4000-8000-000000000002';
 t4 uuid:='e2000000-0000-4000-8000-000000000004'; j public.trip_refunds; ok boolean; req public.customer_deletion_requests;
BEGIN
 -- Grants.
 IF has_function_privilege('anon','public.save_trip_refund(uuid,uuid,jsonb)','execute')
  OR has_function_privilege('authenticated','public.save_trip_refund(uuid,uuid,jsonb)','execute')
  OR has_function_privilege('authenticated','public.enqueue_trip_refund(uuid)','execute')
  OR NOT has_function_privilege('service_role','public.save_trip_refund(uuid,uuid,jsonb)','execute') THEN RAISE EXCEPTION 'Function grants wrong'; END IF;

 -- Admin closes the rejected trip refund through the existing manual path.
 PERFORM public.mark_order_refund_manual('e2200000-0000-4000-8000-000000000002','UTR77001');
 IF (SELECT row(status,provider_refund_id,refunded_paise)::text FROM public.trip_refunds WHERE trip_id='e2000000-0000-4000-8000-000000000002')<>'(completed,manual:UTR77001,13000)'
  OR EXISTS(SELECT 1 FROM public.orders WHERE trip_id='e2000000-0000-4000-8000-000000000002' AND refund_status<>'completed') THEN RAISE EXCEPTION 'Manual close of rejected trip refund failed'; END IF;

 -- New paid Razorpay trip cancelled: refund queued and legs 'processing'.
 SET LOCAL session_replication_role=replica;
 INSERT INTO public.trips(id,customer_id,address_id,delivery_fee,item_total,total,status,provider_payment_id,payment_provider) VALUES
  (t4,cust,'e9000000-0000-4000-8000-000000000004',30,100,130,'placed','pay_t4','razorpay');
 INSERT INTO public.orders(id,customer_id,store_id,address_id,item_total,delivery_fee,commission_amount,total,status,payment_method,provider_payment_id,trip_id) VALUES
  ('e2400000-0000-4000-8000-000000000001',cust,'e9000000-0000-4000-8000-000000000005','e9000000-0000-4000-8000-000000000004',50,15,5,65,'cancelled','online','pay_t4',t4),
  ('e2400000-0000-4000-8000-000000000002',cust,'e9000000-0000-4000-8000-000000000005','e9000000-0000-4000-8000-000000000004',50,15,5,65,'cancelled','online','pay_t4',t4);
 SET LOCAL session_replication_role=origin;
 UPDATE public.trips SET status='cancelled' WHERE id=t4;
 SELECT * INTO j FROM public.trip_refunds WHERE trip_id=t4;
 IF j.status<>'queued' OR EXISTS(SELECT 1 FROM public.orders WHERE trip_id=t4 AND refund_status<>'processing') THEN RAISE EXCEPTION 'Razorpay trip refund legs not processing: %',j.status; END IF;

 -- Worker save: lease-guarded, amount frozen, outcome copied to the legs.
 UPDATE public.trip_refunds SET next_attempt_at=now()-interval '1 second' WHERE id=j.id;
 PERFORM public.claim_trip_refunds();
 SELECT * INTO j FROM public.trip_refunds WHERE id=j.id;
 IF j.lease_token IS NULL THEN RAISE EXCEPTION 'Trip refund not claimed'; END IF;
 IF public.save_trip_refund(j.id,gen_random_uuid(),'{"status":"completed"}') THEN RAISE EXCEPTION 'Save without lease accepted'; END IF;
 IF NOT public.save_trip_refund(j.id,j.lease_token,'{"request_paise":13000}') THEN RAISE EXCEPTION 'Leased save refused'; END IF;
 BEGIN PERFORM public.save_trip_refund(j.id,j.lease_token,'{"request_paise":12000}'); RAISE EXCEPTION 'Frozen amount changed';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Frozen refund amount%' THEN RAISE; END IF; END;
 ok:=public.save_trip_refund(j.id,j.lease_token,jsonb_build_object('status','processing','provider_refund_id','rf_t4','refunded_paise',0,'last_error',null,'next_attempt_at',now()+interval '1 minute'));
 IF EXISTS(SELECT 1 FROM public.orders WHERE trip_id=t4 AND (refund_status<>'processing' OR provider_refund_id<>'rf_t4')) THEN RAISE EXCEPTION 'Processing refund id not on legs'; END IF;
 ok:=public.save_trip_refund(j.id,j.lease_token,'{"status":"completed","refunded_paise":13000,"release":true}');
 SELECT * INTO j FROM public.trip_refunds WHERE id=j.id;
 IF NOT ok OR j.status<>'completed' OR j.lease_token IS NOT NULL OR j.refunded_paise<>13000 OR j.request_paise<>13000 OR j.provider_refund_id<>'rf_t4'
  OR EXISTS(SELECT 1 FROM public.orders WHERE trip_id=t4 AND (refund_status<>'completed' OR provider_refund_id<>'rf_t4' OR refunded_at IS NULL)) THEN RAISE EXCEPTION 'Completed trip refund not synced'; END IF;

 -- T3 (claimed in the same batch) completes too.
 SELECT * INTO j FROM public.trip_refunds WHERE trip_id='e2000000-0000-4000-8000-000000000003';
 ok:=public.save_trip_refund(j.id,j.lease_token,'{"status":"completed","provider_refund_id":"rf_t3","refunded_paise":13000,"release":true}');
 IF NOT ok OR (SELECT refund_status FROM public.orders WHERE id='e2300000-0000-4000-8000-000000000001')<>'completed' THEN RAISE EXCEPTION 'T3 not completed'; END IF;

 -- Account deletion is no longer blocked by refunded paid trip legs.
 INSERT INTO public.customer_deletion_requests(customer_id) VALUES(cust) RETURNING * INTO req;
 UPDATE public.orders SET status='cancelled' WHERE id='e1000000-0000-4000-8000-000000000001';
 req:=public.review_customer_deletion(req.id,'e9000000-0000-4000-8000-000000000009',true,'Refunds complete');
 IF req.status<>'approved' THEN RAISE EXCEPTION 'Deletion still blocked'; END IF;
END $$;
SELECT 'Trip refund leg sync and manual handling passed' AS result;
