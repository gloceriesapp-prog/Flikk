\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- 20261207090000_cart_reminders: 24h then 48h reminder, never at night, never
-- after an order, never when promotional push is off, reset on cart edits.
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS raw_user_meta_data jsonb;
DO $$ BEGIN
 IF has_table_privilege('authenticated','public.customer_carts','SELECT') OR has_table_privilege('anon','public.cart_reminders','SELECT')
 OR has_function_privilege('authenticated','save_customer_cart(uuid,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'Cart data exposed to clients'; END IF;
 IF NOT has_function_privilege('service_role','enqueue_cart_reminders(timestamptz,integer)','EXECUTE') THEN RAISE EXCEPTION 'Worker cannot enqueue'; END IF;
END $$;

SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-000000003a00','Cart zone','cart-zone');
INSERT INTO users(id,phone,role,is_approved,name) VALUES
 ('00000000-0000-4000-8000-000000003c01','+919999970001','customer',true,'Asha'),
 ('00000000-0000-4000-8000-000000003c02','+919999970002','customer',true,'No Push'),
 ('00000000-0000-4000-8000-000000003d01','+919999970003','store_owner',true,null);
INSERT INTO auth.users(id,phone,raw_user_meta_data) VALUES
 ('00000000-0000-4000-8000-000000003c01','919999970001','{}'),
 ('00000000-0000-4000-8000-000000003c02','919999970002','{"customer_promotional_preferences":{"push":false,"sms":true,"email":true}}');
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng) VALUES
 ('00000000-0000-4000-8000-000000003f01','00000000-0000-4000-8000-000000003d01','00000000-0000-4000-8000-000000003a00','Cart store','grocery','Test',12.97,77.59);
INSERT INTO products(id,store_id,name,price,unit,category) VALUES
 ('00000000-0000-4000-8000-000000003e01','00000000-0000-4000-8000-000000003f01','Rice',62.50,'1 kg','Staples'),
 ('00000000-0000-4000-8000-000000003e02','00000000-0000-4000-8000-000000003f01','Dal',100,'500 g','Staples');
SET LOCAL session_replication_role=origin;

DO $$
DECLARE asha uuid:='00000000-0000-4000-8000-000000003c01'; nopush uuid:='00000000-0000-4000-8000-000000003c02';
 noon timestamptz:='2026-12-10 12:00+05:30'; c customer_carts; n integer; a record;
BEGIN
 -- Save: duplicates merged, unknown/invalid lines dropped, units counted.
 IF save_customer_cart(asha,'[{"productId":"00000000-0000-4000-8000-000000003e01","quantity":2},
   {"productId":"00000000-0000-4000-8000-000000003e01","quantity":1},{"productId":"00000000-0000-4000-8000-000000003e02","quantity":1},
   {"productId":"00000000-0000-4000-8000-0000000099ff","quantity":5},{"productId":"nope","quantity":1},
   {"productId":"00000000-0000-4000-8000-000000003e02","quantity":-3}]')<>4 THEN RAISE EXCEPTION 'Cart units wrong'; END IF;
 SELECT * INTO c FROM customer_carts WHERE customer_id=asha;
 IF jsonb_array_length(c.items)<>2 OR c.item_count<>4 THEN RAISE EXCEPTION 'Cart not normalised: %', c.items; END IF;
 PERFORM save_customer_cart(nopush,'[{"productId":"00000000-0000-4000-8000-000000003e02","quantity":1}]');

 -- Re-sync of the same cart keeps the clock; an edit resets it.
 UPDATE customer_carts SET updated_at=noon-interval '25 hours' WHERE true;
 PERFORM save_customer_cart(asha,'[{"productId":"00000000-0000-4000-8000-000000003e02","quantity":1},{"productId":"00000000-0000-4000-8000-000000003e01","quantity":3}]');
 IF (SELECT updated_at FROM customer_carts WHERE customer_id=asha)<>noon-interval '25 hours' THEN RAISE EXCEPTION 'Re-sync reset the clock'; END IF;

 -- Night: nothing. Noon after 25h: only the customer with push on.
 IF enqueue_cart_reminders('2026-12-10 22:30+05:30')<>0 THEN RAISE EXCEPTION 'Reminder sent at night'; END IF;
 IF enqueue_cart_reminders(noon)<>1 THEN RAISE EXCEPTION 'First reminder not queued'; END IF;
 SELECT * INTO a FROM customer_notifications WHERE customer_id=asha AND event='cart-reminder';
 IF a.title<>'Your cart is waiting' OR a.body<>'You left 4 items in your cart. Tap to review and pay.' OR a.cart_reminder_id IS NULL
 THEN RAISE EXCEPTION 'First reminder text wrong: % / %', a.title, a.body; END IF;
 IF EXISTS (SELECT 1 FROM customer_notifications WHERE customer_id=nopush) THEN RAISE EXCEPTION 'Push opt-out ignored'; END IF;
 IF enqueue_cart_reminders(noon+interval '1 hour')<>0 THEN RAISE EXCEPTION 'Duplicate first reminder'; END IF;

 -- Second at 48h, then never again.
 IF enqueue_cart_reminders(noon+interval '22 hours')<>0 THEN RAISE EXCEPTION 'Second reminder too early'; END IF;
 IF enqueue_cart_reminders(noon+interval '24 hours')<>1 THEN RAISE EXCEPTION 'Second reminder not queued'; END IF;
 IF (SELECT body FROM customer_notifications WHERE customer_id=asha AND title='Still want these?')<>'Your 4 items are saved. Tap to finish your order.'
 THEN RAISE EXCEPTION 'Second reminder text wrong'; END IF;
 IF enqueue_cart_reminders(noon+interval '3 days')<>0 THEN RAISE EXCEPTION 'Third reminder sent'; END IF;

 -- Editing starts a new cycle; carts older than 7 days are left alone.
 PERFORM save_customer_cart(asha,'[{"productId":"00000000-0000-4000-8000-000000003e01","quantity":1}]');
 SELECT * INTO c FROM customer_carts WHERE customer_id=asha;
 IF c.reminders_sent<>0 OR c.item_count<>1 THEN RAISE EXCEPTION 'Edit did not reset reminders'; END IF;
 UPDATE customer_carts SET updated_at=noon-interval '8 days' WHERE customer_id=asha;
 IF enqueue_cart_reminders(noon)<>0 THEN RAISE EXCEPTION 'Stale cart reminded'; END IF;

 -- Admin list: value at current prices in paise (62.50 x 1 = 6250).
 SELECT * INTO a FROM admin_pending_carts() WHERE customer_id=asha;
 IF a.estimated_paise<>6250 OR a.customer_name<>'Asha' OR a.item_count<>1 OR a.items->0->>'name'<>'Rice' THEN RAISE EXCEPTION 'Admin cart row wrong: %', row_to_json(a); END IF;

 -- Empty cart clears it.
 n := save_customer_cart(nopush,'[]');
 IF n<>0 OR EXISTS (SELECT 1 FROM customer_carts WHERE customer_id=nopush) THEN RAISE EXCEPTION 'Empty cart kept'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='orders_clear_customer_cart' AND NOT tgisinternal) THEN RAISE EXCEPTION 'Order trigger missing'; END IF;
END $$;

-- Placing an order clears the cart.
INSERT INTO addresses(id,user_id,line1,zone_id) VALUES('00000000-0000-4000-8000-000000003b01','00000000-0000-4000-8000-000000003c01','1 Cart Road','00000000-0000-4000-8000-000000003a00');
-- Only this trigger: checkout guards need a full delivery fixture (rolled back).
ALTER TABLE orders DISABLE TRIGGER USER;
ALTER TABLE orders ENABLE TRIGGER orders_clear_customer_cart;
SELECT save_customer_cart('00000000-0000-4000-8000-000000003c01','[{"productId":"00000000-0000-4000-8000-000000003e02","quantity":2}]');
INSERT INTO orders(id,customer_id,store_id,address_id,item_total,store_item_total,delivery_fee,commission_amount,total,payment_method,status,order_number) VALUES
 ('00000000-0000-4000-8000-000000003101','00000000-0000-4000-8000-000000003c01','00000000-0000-4000-8000-000000003f01','00000000-0000-4000-8000-000000003b01',200,200,0,0,200,'cod','placed','GLO-9301-0001');
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM customer_carts WHERE customer_id='00000000-0000-4000-8000-000000003c01') THEN RAISE EXCEPTION 'Order did not clear the cart'; END IF;
END $$;
ROLLBACK;
SELECT 'Cart reminders verified' AS result;
