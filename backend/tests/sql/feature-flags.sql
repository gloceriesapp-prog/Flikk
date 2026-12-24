\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- Feature flags (20261224090000) and customer events (20261224091000).
DO $$ DECLARE f text := 'admin_set_feature_flag(text,boolean,text,text)'; BEGIN
  IF has_function_privilege('anon', f, 'EXECUTE') OR has_function_privilege('authenticated', f, 'EXECUTE')
    OR NOT has_function_privilege('service_role', f, 'EXECUTE') THEN RAISE EXCEPTION 'Wrong grants on %', f; END IF;
  IF has_table_privilege('anon', 'customer_events', 'SELECT') OR has_table_privilege('authenticated', 'customer_events', 'INSERT')
    OR NOT has_table_privilege('service_role', 'customer_events', 'INSERT') THEN RAISE EXCEPTION 'Wrong grants on customer_events'; END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'customer_events'::regclass) THEN RAISE EXCEPTION 'customer_events has no RLS'; END IF;
  IF (SELECT checkout_enabled AND welcome_offer_enabled AND affiliates_enabled AND festival_enabled FROM platform_settings LIMIT 1) IS NOT TRUE THEN
    RAISE EXCEPTION 'A new flag does not default to on'; END IF;
END $$;

DO $$ DECLARE r jsonb; flag text; col text; BEGIN
  -- Each flag moves its own column only, and is audited with the reason.
  FOR flag, col IN VALUES ('checkout','checkout_enabled'),('welcome_offer','welcome_offer_enabled'),('affiliates','affiliates_enabled'),
    ('festival','festival_enabled'),('cod','cod_enabled'),('online_payments','online_payments_enabled') LOOP
    r := admin_set_feature_flag(flag, false, '  Testing the switch  ', 'Admin@Example.com');
    IF NOT (r->>'changed')::boolean THEN RAISE EXCEPTION '% did not change', flag; END IF;
    IF (SELECT count(*) FROM jsonb_each_text((SELECT to_jsonb(s) FROM platform_settings s LIMIT 1)) e
        WHERE e.key IN ('checkout_enabled','welcome_offer_enabled','affiliates_enabled','festival_enabled','cod_enabled','online_payments_enabled') AND e.value = 'false') <> 1
      OR (SELECT to_jsonb(s)->>col FROM platform_settings s LIMIT 1) <> 'false' THEN RAISE EXCEPTION '% changed the wrong column', flag; END IF;
    IF (SELECT count(*) FROM admin_control_audit WHERE action = 'feature_flag_update' AND target_id = flag AND admin_email = 'admin@example.com'
        AND detail = '{"from": true, "to": false, "reason": "Testing the switch"}'::jsonb) <> 1 THEN RAISE EXCEPTION '% not audited', flag; END IF;
    PERFORM admin_set_feature_flag(flag, true, 'Testing is finished', 'admin@example.com');
  END LOOP;
  r := admin_set_feature_flag('checkout', true, 'Already switched on', 'admin@example.com');
  IF (r->>'changed')::boolean OR (SELECT count(*) FROM admin_control_audit WHERE action = 'feature_flag_update' AND target_id = 'checkout') <> 2 THEN
    RAISE EXCEPTION 'No-op was audited'; END IF;

  BEGIN PERFORM admin_set_feature_flag('checkout', false, ' short ', 'admin@example.com'); RAISE EXCEPTION 'No reason accepted';
    EXCEPTION WHEN sqlstate 'P0422' THEN NULL; END;
  BEGIN PERFORM admin_set_feature_flag('checkout', NULL, 'A good enough reason', 'admin@example.com'); RAISE EXCEPTION 'Null accepted';
    EXCEPTION WHEN sqlstate 'P0422' THEN NULL; END;
  BEGIN PERFORM admin_set_feature_flag('commission_rate', false, 'A good enough reason', 'admin@example.com'); RAISE EXCEPTION 'Unknown flag accepted';
    EXCEPTION WHEN sqlstate 'P0422' THEN NULL; END;
  BEGIN PERFORM admin_set_feature_flag('checkout', false, 'A good enough reason', ' '); RAISE EXCEPTION 'Anonymous change accepted';
    EXCEPTION WHEN sqlstate 'P0422' THEN NULL; END;
  PERFORM admin_set_feature_flag('cod', false, 'Cash is paused today', 'admin@example.com');
  BEGIN PERFORM admin_set_feature_flag('online_payments', false, 'A good enough reason', 'admin@example.com'); RAISE EXCEPTION 'Both payment methods off';
    EXCEPTION WHEN sqlstate 'P0422' THEN NULL; END;
END $$;

-- order_delivered: written once, by any route to "delivered", with no person or order in it.
SET LOCAL session_replication_role = replica;
INSERT INTO orders(id, customer_id, store_id, address_id, item_total, delivery_fee, commission_amount, total, payment_method, status, order_number)
 VALUES ('00000000-0000-4000-8000-0000000fe001', '00000000-0000-4000-8000-0000000fe002', '00000000-0000-4000-8000-0000000fe003',
  '00000000-0000-4000-8000-0000000fe004', 100, 20, 6, 120, 'cod', 'out_for_delivery', 'GLO-0000-0888');
ALTER TABLE orders ENABLE ALWAYS TRIGGER orders_record_delivered_event;
UPDATE orders SET status = 'delivered' WHERE id = '00000000-0000-4000-8000-0000000fe001';
UPDATE orders SET status = 'delivered' WHERE id = '00000000-0000-4000-8000-0000000fe001';
DO $$ BEGIN
  IF (SELECT count(*) FROM customer_events WHERE name = 'order_delivered') <> 1 THEN RAISE EXCEPTION 'order_delivered not recorded exactly once'; END IF;
  IF (SELECT session_id IS NULL AND props = '{"method": "cod"}'::jsonb FROM customer_events WHERE name = 'order_delivered') IS NOT TRUE THEN
    RAISE EXCEPTION 'order_delivered carries too much'; END IF;
  BEGIN INSERT INTO customer_events(name, occurred_at) VALUES ('anything_else', now()); RAISE EXCEPTION 'Unknown event stored';
    EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
-- A broken events table must not stop a delivery.
ALTER TABLE customer_events ADD CONSTRAINT broken CHECK (false) NOT VALID;
UPDATE orders SET status = 'out_for_delivery' WHERE id = '00000000-0000-4000-8000-0000000fe001';
UPDATE orders SET status = 'delivered' WHERE id = '00000000-0000-4000-8000-0000000fe001';
DO $$ BEGIN IF (SELECT status FROM orders WHERE id = '00000000-0000-4000-8000-0000000fe001') <> 'delivered' THEN RAISE EXCEPTION 'Delivery blocked by analytics'; END IF; END $$;
ROLLBACK;
