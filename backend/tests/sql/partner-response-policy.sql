-- Disposable local database only; actual migration functions, no external providers.
DO $$ BEGIN IF current_database()<>'flikk_response_policy_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
INSERT INTO users(id,role) VALUES
 ('00000000-0000-4000-c001-000000000001','store_owner'),
 ('00000000-0000-4000-c001-000000000002','store_owner'),
 ('00000000-0000-4000-c001-000000000003','store_owner'),
 ('00000000-0000-4000-c001-000000000004','customer');
INSERT INTO stores(id,owner_user_id,avg_prep_minutes) VALUES
 ('00000000-0000-4000-c002-000000000001','00000000-0000-4000-c001-000000000001',20),
 ('00000000-0000-4000-c002-000000000002','00000000-0000-4000-c001-000000000003',20);
INSERT INTO store_memberships VALUES
 ('00000000-0000-4000-c002-000000000001','00000000-0000-4000-c001-000000000002',true),
 ('00000000-0000-4000-c002-000000000001','00000000-0000-4000-c001-000000000004',true);
DO $$
DECLARE shop uuid := '00000000-0000-4000-c002-000000000001';
 owner_id uuid := '00000000-0000-4000-c001-000000000001';
 o orders; ordinary uuid:=gen_random_uuid(); online_id uuid:=gen_random_uuid();
 bulk_id uuid:=gen_random_uuid(); scheduled_id uuid:=gen_random_uuid(); legacy_id uuid:=gen_random_uuid();
BEGIN
 INSERT INTO orders(id,store_id) VALUES(ordinary,shop) RETURNING * INTO o;
 IF o.store_response_policy_version<>1 OR o.acceptance_deadline_at<>o.store_visible_at+interval '5 minutes' THEN RAISE EXCEPTION 'Ordinary deadline'; END IF;
 INSERT INTO orders(id,store_id,payment_method) VALUES(online_id,shop,'online') RETURNING * INTO o;
 IF o.store_visible_at IS NOT NULL OR o.acceptance_deadline_at IS NOT NULL OR o.store_response_policy_version IS NOT NULL THEN RAISE EXCEPTION 'Unpaid became visible'; END IF;
 UPDATE orders SET provider_payment_id='LOCAL TEST' WHERE id=online_id RETURNING * INTO o;
 IF o.store_response_policy_version<>1 OR o.acceptance_deadline_at<>o.store_visible_at+interval '5 minutes' THEN RAISE EXCEPTION 'Paid visibility deadline'; END IF;
 INSERT INTO orders(id,store_id,is_bulk) VALUES(bulk_id,shop,true) RETURNING * INTO o;
 IF o.store_response_policy_version IS NOT NULL OR o.acceptance_deadline_at<>o.store_visible_at+interval '30 minutes' THEN RAISE EXCEPTION 'Bulk changed'; END IF;
 -- Match real two-step COD scheduling, not only an INSERT with a slot present.
 INSERT INTO orders(id,store_id) VALUES(scheduled_id,shop);
 UPDATE orders SET deliver_from=now()+interval '14 hours' WHERE id=scheduled_id RETURNING * INTO o;
 IF o.store_response_policy_version IS NOT NULL OR o.acceptance_deadline_at<>scheduled_acceptance_deadline(o.store_visible_at,o.deliver_from) THEN RAISE EXCEPTION 'Two-step scheduled COD misclassified'; END IF;
 UPDATE orders SET is_bulk=true WHERE id=ordinary RETURNING * INTO o;
 IF o.store_response_policy_version IS NOT NULL OR o.acceptance_deadline_at<>o.store_visible_at+interval '30 minutes' THEN RAISE EXCEPTION 'Two-step bulk misclassified'; END IF;
 INSERT INTO orders(id,store_id,store_visible_at,acceptance_deadline_at) VALUES(legacy_id,shop,now(),now()+interval '10 minutes') RETURNING * INTO o;
 IF o.store_response_policy_version IS NOT NULL THEN RAISE EXCEPTION 'Legacy version changed'; END IF;
 -- Isolate the new policy's exact four-minute threshold; closed stores still escalate.
 UPDATE orders SET store_visible_at=now()-interval '239 seconds',acceptance_deadline_at=now()+interval '61 seconds' WHERE id=online_id;
 IF enqueue_accept_reminders()<>0 THEN RAISE EXCEPTION 'Escalation early'; END IF;
 UPDATE stores SET is_active=false WHERE id=shop;
 UPDATE orders SET store_visible_at=now()-interval '4 minutes',acceptance_deadline_at=now()+interval '1 minute' WHERE id=online_id;
 IF enqueue_accept_reminders()<>2 THEN RAISE EXCEPTION 'Owner and manager escalation missing'; END IF;
 IF enqueue_accept_reminders()<>0 THEN RAISE EXCEPTION 'Duplicate escalation'; END IF;
 IF EXISTS(SELECT 1 FROM merchant_order_push_outbox WHERE user_id IN ('00000000-0000-4000-c001-000000000003','00000000-0000-4000-c001-000000000004')) THEN RAISE EXCEPTION 'Recipient isolation'; END IF;
 BEGIN
  PERFORM partner_accept_order(online_id,shop,'00000000-0000-4000-c001-000000000003');
  RAISE EXCEPTION 'Foreign owner accepted';
 EXCEPTION WHEN SQLSTATE 'P0403' THEN NULL; END;
 PERFORM partner_accept_order(online_id,shop,owner_id);
 DELETE FROM merchant_order_push_outbox;
 IF enqueue_accept_reminders()<>0 THEN RAISE EXCEPTION 'Accepted reminder'; END IF;
 -- Deadline, not device time, rejects late acceptance. No reminder at expiry.
 INSERT INTO orders(id,store_id) VALUES(gen_random_uuid(),shop) RETURNING * INTO o;
 UPDATE orders SET acceptance_deadline_at=now() WHERE id=o.id;
 BEGIN
  PERFORM partner_accept_order(o.id,shop,owner_id);
  RAISE EXCEPTION 'Expired order accepted';
 EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 IF enqueue_accept_reminders()<>0 THEN RAISE EXCEPTION 'Expired reminder'; END IF;
 PERFORM cancel_unanswered_store_orders();
 IF NOT EXISTS(SELECT 1 FROM orders WHERE id=o.id AND status='cancelled' AND cancel_reason='store_no_response') THEN RAISE EXCEPTION 'Expired order not cancelled'; END IF;
 UPDATE orders SET acceptance_deadline_at=now()-interval '1 second' WHERE id=online_id;
 PERFORM cancel_unanswered_store_orders();
 IF NOT EXISTS(SELECT 1 FROM orders WHERE id=online_id AND accepted_at IS NOT NULL AND status='placed') THEN RAISE EXCEPTION 'Accepted order cancelled'; END IF;
 IF has_function_privilege('authenticated','public.enqueue_accept_reminders(integer)','EXECUTE') OR
    has_function_privilege('anon','public.partner_accept_order(uuid,uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'Client RPC privilege'; END IF;
END $$;
