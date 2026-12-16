\set ON_ERROR_STOP on
-- Migration 20261213120000: admin copies a product into other stores (own
-- stock, starting at 0) and may move it only while no order is in progress.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-0000000c0aa0','Copy zone','copy-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES
 ('00000000-0000-4000-8000-0000000c0ad1','+919999722001','store_owner',true),
 ('00000000-0000-4000-8000-0000000c0ad2','+919999722002','store_owner',true),
 ('00000000-0000-4000-8000-0000000c0ad3','+919999722003','store_owner',true),
 ('00000000-0000-4000-8000-0000000c0ac1','+919999722004','customer',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng,is_active) VALUES
 ('00000000-0000-4000-8000-0000000c0af1','00000000-0000-4000-8000-0000000c0ad1','00000000-0000-4000-8000-0000000c0aa0','Shop A','grocery','Test',12.97,77.59,true),
 ('00000000-0000-4000-8000-0000000c0af2','00000000-0000-4000-8000-0000000c0ad2','00000000-0000-4000-8000-0000000c0aa0','Shop B','grocery','Test',12.97,77.59,true),
 ('00000000-0000-4000-8000-0000000c0af3','00000000-0000-4000-8000-0000000c0ad3','00000000-0000-4000-8000-0000000c0aa0','Shop C','grocery','Test',12.97,77.59,true);
INSERT INTO products(id,store_id,name,unit,price,original_price,category,approval_status,is_in_stock,stock_status,stock_tracking_enabled,stock_quantity,description,image_url) VALUES
 ('00000000-0000-4000-8000-0000000c0a11','00000000-0000-4000-8000-0000000c0af1','Basmati Rice','1 kg',120,150,'Grocery','approved',true,'in_stock',true,40,'Long grain','https://img.test/rice.webp'),
 ('00000000-0000-4000-8000-0000000c0a12','00000000-0000-4000-8000-0000000c0af3','basmati rice ','1 kg',110,110,'Grocery','approved',true,'in_stock',true,5,null,null);
INSERT INTO addresses(id,user_id,line1,zone_id,latitude,longitude) VALUES('00000000-0000-4000-8000-0000000c0ab1','00000000-0000-4000-8000-0000000c0ac1','1 Copy Road','00000000-0000-4000-8000-0000000c0aa0',12.97,77.59);
INSERT INTO product_variants(product_id,unit_type,quantity,price,original_price,is_default,stock_quantity) VALUES
 ('00000000-0000-4000-8000-0000000c0a11','kg',1,120,150,true,30),
 ('00000000-0000-4000-8000-0000000c0a11','kg',5,560,700,false,10);
INSERT INTO product_options(product_id,name,sort_order,price_overrides,stock_quantity) VALUES
 ('00000000-0000-4000-8000-0000000c0a11','Aged',1,'{"kg:5":{"price":600,"original_price":700}}',8);
SET LOCAL session_replication_role=origin;

DO $$
DECLARE r jsonb; copy_id uuid;
BEGIN
 r := copy_product_to_stores('00000000-0000-4000-8000-0000000c0a11',
   ARRAY['00000000-0000-4000-8000-0000000c0af1','00000000-0000-4000-8000-0000000c0af2','00000000-0000-4000-8000-0000000c0af3','00000000-0000-4000-8000-0000000c0af2']::uuid[]);
 -- B gets a copy (once, despite being listed twice); A is its own store; C already sells "basmati rice".
 IF jsonb_array_length(r->'created') <> 1 THEN RAISE EXCEPTION 'Expected one copy: %', r; END IF;
 IF (SELECT array_agg(x->>'reason' ORDER BY x->>'reason') FROM jsonb_array_elements(r->'skipped') x) <> ARRAY['already_here','same_name_exists'] THEN RAISE EXCEPTION 'Skips: %', r; END IF;
 copy_id := (r->'created'->0->>'product_id')::uuid;
 IF (SELECT store_id FROM products WHERE id=copy_id) <> '00000000-0000-4000-8000-0000000c0af2' THEN RAISE EXCEPTION 'Copy in the wrong store'; END IF;
 -- Same catalogue details and prices.
 IF (SELECT (name,unit,price,original_price,category,description,image_url,approval_status) IS DISTINCT FROM
   ('Basmati Rice','1 kg',120::numeric,150::numeric,'Grocery','Long grain','https://img.test/rice.webp','approved')
   FROM products WHERE id=copy_id) THEN RAISE EXCEPTION 'Copy details differ'; END IF;
 -- Its own stock: zero everywhere until that store counts it.
 IF (SELECT stock_quantity FROM products WHERE id=copy_id) <> 0 THEN RAISE EXCEPTION 'Copy kept the stock count'; END IF;
 IF (SELECT count(*) FROM product_variants WHERE product_id=copy_id) <> 2
   OR EXISTS (SELECT 1 FROM product_variants WHERE product_id=copy_id AND stock_quantity <> 0) THEN RAISE EXCEPTION 'Packs not copied with zero stock'; END IF;
 IF (SELECT price_overrides->'kg:5'->>'price' FROM product_options WHERE product_id=copy_id AND name='Aged') <> '600'
   OR (SELECT stock_quantity FROM product_options WHERE product_id=copy_id) <> 0 THEN RAISE EXCEPTION 'Flavour not copied'; END IF;
 -- The original is untouched.
 IF (SELECT stock_quantity FROM products WHERE id='00000000-0000-4000-8000-0000000c0a11') <> 40
   OR (SELECT sum(stock_quantity) FROM product_variants WHERE product_id='00000000-0000-4000-8000-0000000c0a11') <> 40 THEN RAISE EXCEPTION 'Original changed'; END IF;
 -- Copying again skips the store that now has it.
 r := copy_product_to_stores('00000000-0000-4000-8000-0000000c0a11', ARRAY['00000000-0000-4000-8000-0000000c0af2']::uuid[]);
 IF jsonb_array_length(r->'created') <> 0 THEN RAISE EXCEPTION 'Copied twice'; END IF;
 BEGIN PERFORM copy_product_to_stores('00000000-0000-4000-8000-0000000c0a11', '{}'::uuid[]); RAISE EXCEPTION 'Empty store list allowed';
 EXCEPTION WHEN SQLSTATE 'P0400' THEN NULL; END;

 -- Open-order check for moving a product to another store.
 IF product_has_open_orders('00000000-0000-4000-8000-0000000c0a11') THEN RAISE EXCEPTION 'No order yet'; END IF;
 SET LOCAL session_replication_role=replica;
 INSERT INTO orders(id,customer_id,store_id,address_id,status,item_total,delivery_fee,commission_amount,total,payment_method)
 VALUES('00000000-0000-4000-8000-0000000c0e01','00000000-0000-4000-8000-0000000c0ac1','00000000-0000-4000-8000-0000000c0af1','00000000-0000-4000-8000-0000000c0ab1','packed',120,0,0,120,'cod');
 INSERT INTO order_items(order_id,product_id,quantity,unit_price_at_order) VALUES('00000000-0000-4000-8000-0000000c0e01','00000000-0000-4000-8000-0000000c0a11',1,120);
 SET LOCAL session_replication_role=origin;
 IF NOT product_has_open_orders('00000000-0000-4000-8000-0000000c0a11') THEN RAISE EXCEPTION 'Packed order not seen'; END IF;
 SET LOCAL session_replication_role=replica;
 UPDATE orders SET status='delivered' WHERE id='00000000-0000-4000-8000-0000000c0e01';
 SET LOCAL session_replication_role=origin;
 IF product_has_open_orders('00000000-0000-4000-8000-0000000c0a11') THEN RAISE EXCEPTION 'Delivered order blocks a move'; END IF;
END $$;
ROLLBACK;
SELECT 'Copy product to stores verified' AS result;
