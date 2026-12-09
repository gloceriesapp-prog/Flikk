\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- 20261208090000_area_bestsellers: admin-only tables, 7-product cap, ordered replace.
DO $$ BEGIN
 IF has_table_privilege('anon','public.area_shelf_tabs','SELECT') OR has_table_privilege('authenticated','public.area_shelf_products','INSERT')
 THEN RAISE EXCEPTION 'Shelf tables exposed to clients'; END IF;
 IF (SELECT enabled FROM area_shelf WHERE id=1) THEN RAISE EXCEPTION 'Shelf should start switched off'; END IF;
END $$;
SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-0000000590a0','Shelf zone','shelf-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES('00000000-0000-4000-8000-0000000590d1','+919999590001','store_owner',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng) VALUES
 ('00000000-0000-4000-8000-0000000590f1','00000000-0000-4000-8000-0000000590d1','00000000-0000-4000-8000-0000000590a0','Shelf shop','grocery','Test',12.97,77.59);
INSERT INTO products(id,store_id,name,unit,price,category)
SELECT ('00000000-0000-4000-8000-0000000590'||lpad(i::text,2,'0'))::uuid,'00000000-0000-4000-8000-0000000590f1','P'||i,'1',10,'Snacks' FROM generate_series(10,18) i;
SET LOCAL session_replication_role=origin;
INSERT INTO area_shelf_tabs(id,name) VALUES('00000000-0000-4000-8000-0000000591a1','Top Picks');
DO $$ DECLARE tab uuid:='00000000-0000-4000-8000-0000000591a1'; BEGIN
 PERFORM set_area_shelf_products(tab, ARRAY['00000000-0000-4000-8000-000000059012','00000000-0000-4000-8000-000000059010']::uuid[]);
 IF (SELECT array_agg(product_id ORDER BY sort_order) FROM area_shelf_products WHERE tab_id=tab)
    <> ARRAY['00000000-0000-4000-8000-000000059012','00000000-0000-4000-8000-000000059010']::uuid[] THEN RAISE EXCEPTION 'Order not kept'; END IF;
 BEGIN
  PERFORM set_area_shelf_products(tab, (SELECT array_agg(id) FROM products WHERE store_id='00000000-0000-4000-8000-0000000590f1'));
  RAISE EXCEPTION 'More than 7 products accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 DELETE FROM area_shelf_tabs WHERE id=tab;
 IF EXISTS (SELECT 1 FROM area_shelf_products WHERE tab_id=tab) THEN RAISE EXCEPTION 'Tab delete left products'; END IF;
END $$;
ROLLBACK;
SELECT 'Area bestsellers verified' AS result;
