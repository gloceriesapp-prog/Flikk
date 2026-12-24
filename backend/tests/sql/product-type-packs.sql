\set ON_ERROR_STOP on
-- A type's own sizes: saved apart from the product's, left alone by a product
-- save, sold only as that type, with their own stock taken and given back.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-0000000180a0','Type zone','type-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES('00000000-0000-4000-8000-0000000180d1','+919999180002','store_owner',true),
 ('00000000-0000-4000-8000-0000000180d2','+919999180003','customer',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng) VALUES
 ('00000000-0000-4000-8000-0000000180f1','00000000-0000-4000-8000-0000000180d1','00000000-0000-4000-8000-0000000180a0','Fish shop','grocery','Test',12.97,77.59),
 ('00000000-0000-4000-8000-0000000180f2','00000000-0000-4000-8000-0000000180d1','00000000-0000-4000-8000-0000000180a0','Fish shop 2','grocery','Test',12.97,77.59);
INSERT INTO products(id,store_id,name,unit,price,category,approval_status) VALUES
 ('00000000-0000-4000-8000-000000018011','00000000-0000-4000-8000-0000000180f1','Anjal','500 g',400,'Fish','approved');
INSERT INTO product_variants(product_id,unit_type,quantity,price,is_default,stock_quantity) VALUES
 ('00000000-0000-4000-8000-000000018011','g',500,400,true,5),('00000000-0000-4000-8000-000000018011','kg',1,780,false,5);
INSERT INTO addresses(id,user_id,line1,zone_id) VALUES('00000000-0000-4000-8000-0000000180b2','00000000-0000-4000-8000-0000000180d2','1 Flavour Road','00000000-0000-4000-8000-0000000180a0');
INSERT INTO orders(id,customer_id,store_id,address_id,item_total,delivery_fee,commission_amount,handling_fee,discount_amount,total,payment_method,status,placed_at,reservation_expires_at,reservation_release_after) VALUES
 ('00000000-0000-4000-8000-0000000180b1','00000000-0000-4000-8000-0000000180d2','00000000-0000-4000-8000-0000000180f1','00000000-0000-4000-8000-0000000180b2',40,30,0,0,0,70,'cod','placed','2001-04-01 10:00+05:30','2001-04-01 10:20+05:30','2001-04-01 10:50+05:30');
SET LOCAL session_replication_role=origin;
CREATE FUNCTION pg_temp.must_fail(q text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 BEGIN EXECUTE q; EXCEPTION WHEN OTHERS THEN
  IF SQLERRM NOT LIKE '%'||wanted||'%' THEN RAISE EXCEPTION 'Wrong error for %: %',wanted,SQLERRM; END IF; RETURN; END;
 RAISE EXCEPTION 'Accepted, expected: %',wanted;
END $$;
DO $$
DECLARE p uuid:='00000000-0000-4000-8000-000000018011'; ord uuid:='00000000-0000-4000-8000-0000000180b1';
 steaks uuid; plain uuid; big uuid; kilo uuid; own_kilo uuid; copied uuid; line uuid; shared jsonb;
BEGIN
 PERFORM save_product_options(p,'[{"name":"Steaks","packs":[{"unit_type":"g","quantity":750,"price":700,"original_price":750,"platform_markup":10,"stock_quantity":3},{"unit_type":"kg","quantity":1,"price":920,"stock_quantity":2}]},{"name":"Plain"}]');
 SELECT id INTO steaks FROM product_options WHERE product_id=p AND name='Steaks';
 SELECT id INTO plain FROM product_options WHERE product_id=p AND name='Plain';
 SELECT id INTO big FROM product_variants WHERE option_id=steaks AND quantity=750;
 SELECT id INTO own_kilo FROM product_variants WHERE option_id=steaks AND unit_type='kg';
 SELECT id INTO kilo FROM product_variants WHERE product_id=p AND option_id IS NULL AND unit_type='kg';
 IF (SELECT stock_quantity FROM products WHERE id=p)<>15 THEN RAISE EXCEPTION 'Product stock must count every size'; END IF;

 -- Saving the product alone, with fewer sizes, leaves the type's sizes.
 PERFORM save_catalogue_product(p,NULL,'{}','[{"unit_type":"kg","quantity":1,"price":800,"stock_quantity":5}]');
 IF (SELECT count(*) FROM product_variants WHERE product_id=p AND option_id IS NULL)<>1 OR (SELECT count(*) FROM product_variants WHERE option_id=steaks)<>2
  OR (SELECT price FROM product_variants WHERE id=own_kilo)<>920 THEN RAISE EXCEPTION 'A product save changed a type size'; END IF;
 IF (SELECT stock_quantity FROM products WHERE id=p)<>10 THEN RAISE EXCEPTION 'Product stock lost the type sizes'; END IF;
 -- An older admin that does not send packs keeps them; swapped sizes keep their rows.
 PERFORM save_product_options(p,jsonb_build_array(jsonb_build_object('id',steaks,'name','Steaks'),jsonb_build_object('id',plain,'name','Plain')));
 IF (SELECT count(*) FROM product_variants WHERE option_id=steaks)<>2 THEN RAISE EXCEPTION 'An older admin erased type sizes'; END IF;

 -- Order lines: right type only, at the type's own price, from its own stock.
 INSERT INTO order_items(order_id,product_id,variant_id,option_id,quantity,unit_price_at_order) VALUES(ord,p,big,steaks,2,710) RETURNING id INTO line;
 IF (SELECT stock_quantity FROM product_variants WHERE id=big)<>1 OR (SELECT stock_quantity FROM product_variants WHERE id=kilo)<>5
  OR (SELECT stock_quantity FROM products WHERE id=p)<>8 THEN RAISE EXCEPTION 'Wrong stock taken'; END IF;
 IF (SELECT unit_at_order||'|'||option_name_at_order||'|'||store_unit_price_at_order FROM order_items WHERE id=line)<>'750 g|Steaks|700.00' THEN
  RAISE EXCEPTION 'Wrong order line %',(SELECT unit_at_order||'|'||option_name_at_order||'|'||store_unit_price_at_order FROM order_items WHERE id=line); END IF;
 PERFORM pg_temp.must_fail(format('INSERT INTO order_items(order_id,product_id,variant_id,option_id,quantity,unit_price_at_order) VALUES(%L,%L,%L,%L,1,800)',ord,p,kilo,steaks),'not sold for this type');
 PERFORM pg_temp.must_fail(format('INSERT INTO order_items(order_id,product_id,variant_id,option_id,quantity,unit_price_at_order) VALUES(%L,%L,%L,%L,1,710)',ord,p,big,plain),'not sold for this type');
 PERFORM pg_temp.must_fail(format('INSERT INTO order_items(order_id,product_id,variant_id,quantity,unit_price_at_order) VALUES(%L,%L,%L,1,710)',ord,p,big),'not sold for this type');
 PERFORM pg_temp.must_fail(format('INSERT INTO order_items(order_id,product_id,variant_id,option_id,quantity,unit_price_at_order) VALUES(%L,%L,%L,%L,2,710)',ord,p,big,steaks),'insufficient');
 INSERT INTO order_items(order_id,product_id,variant_id,option_id,quantity,unit_price_at_order) VALUES(ord,p,kilo,plain,1,800);

 -- Reserved sizes and types stay; a cancelled order gives the stock back.
 shared:=jsonb_build_object('id',plain,'name','Plain');
 PERFORM pg_temp.must_fail(format('SELECT save_product_options(%L,%L)',p,jsonb_build_array(shared)),'active order');
 PERFORM pg_temp.must_fail(format('SELECT save_product_options(%L,%L)',p,jsonb_build_array(shared,jsonb_build_object('id',steaks,'name','Steaks','packs','[]'::jsonb))),'active order');
 UPDATE inventory_reservations SET state='released' WHERE order_item_id=line;
 IF (SELECT stock_quantity FROM product_variants WHERE id=big)<>3 THEN RAISE EXCEPTION 'Stock not given back'; END IF;

 PERFORM pg_temp.must_fail(format('SELECT save_product_options(%L,%L)',p,jsonb_build_array(shared,'{"name":"X","packs":[{"unit_type":"kg","quantity":1,"price":1,"stock_quantity":1},{"unit_type":"kg","quantity":1.0,"price":2,"stock_quantity":1}]}'::jsonb)),'only be listed once');
 PERFORM pg_temp.must_fail(format('SELECT save_product_options(%L,%L)',p,jsonb_build_array(shared,'{"name":"X","packs":[{"unit_type":"kg","quantity":1,"price":1}]}'::jsonb)),'stock count');

 -- Resized in place, by id, even when two sizes swap.
 PERFORM save_product_options(p,jsonb_build_array(shared,jsonb_build_object('id',steaks,'name','Steaks','packs',jsonb_build_array(
  jsonb_build_object('id',big,'unit_type','kg','quantity',1,'price',930,'stock_quantity',4),jsonb_build_object('id',own_kilo,'unit_type','g','quantity',750,'price',705,'stock_quantity',6)))));
 IF (SELECT price FROM product_variants WHERE id=big AND unit_type='kg')<>930 OR (SELECT platform_markup FROM product_variants WHERE id=big)<>10 THEN RAISE EXCEPTION 'Swap lost a size'; END IF;

 copied:=(copy_product_to_stores(p,ARRAY['00000000-0000-4000-8000-0000000180f2'::uuid])#>>'{created,0,product_id}')::uuid;
 IF (SELECT count(*) FROM product_variants v JOIN product_options o ON o.id=v.option_id AND o.product_id=copied WHERE v.product_id=copied AND o.name='Steaks' AND o.stock_quantity IS NULL)<>2
  OR (SELECT count(*) FROM product_variants WHERE product_id=copied AND option_id IS NULL)<>1 THEN RAISE EXCEPTION 'Copy lost type sizes'; END IF;

 -- Back to the product's sizes, then removed with its own sizes.
 PERFORM save_product_options(p,jsonb_build_array(shared,jsonb_build_object('id',steaks,'name','Steaks','packs','[]'::jsonb)));
 IF EXISTS(SELECT 1 FROM product_variants WHERE option_id=steaks) THEN RAISE EXCEPTION 'Type sizes not cleared'; END IF;
END $$;
ROLLBACK;
