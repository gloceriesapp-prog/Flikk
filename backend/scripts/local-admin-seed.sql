-- Sample data for local-admin-db.mjs only. Never run on a hosted project.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Local test database only'; END IF; END $$;
INSERT INTO auth.users(id) VALUES(':ADMIN_ID') ON CONFLICT DO NOTHING;
SET session_replication_role=replica;
INSERT INTO users(id,phone,role,is_approved) VALUES
 (':ADMIN_ID','+910000000001','admin',true),
 ('00000000-0000-4000-8000-00000000a001','+910000000002','store_owner',true) ON CONFLICT DO NOTHING;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-00000000a002','Local test zone','local-test-zone') ON CONFLICT DO NOTHING;
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng) VALUES
 ('00000000-0000-4000-8000-00000000a003','00000000-0000-4000-8000-00000000a001','00000000-0000-4000-8000-00000000a002','Test Fish Shop','grocery','Udupi',13.22,74.74);
INSERT INTO categories(id,name) VALUES('00000000-0000-4000-8000-00000000a005','Fish');
INSERT INTO sub_categories(id,category_id,name) VALUES('00000000-0000-4000-8000-00000000a006','00000000-0000-4000-8000-00000000a005','Sea fish');
INSERT INTO products(id,store_id,name,unit,price,category,approval_status,is_in_stock,stock_status,stock_tracking_enabled,stock_quantity,is_veg,sub_category_id) VALUES
 ('00000000-0000-4000-8000-00000000a004','00000000-0000-4000-8000-00000000a003','Anjal','500 g',400,'Fish','approved',true,'in_stock',true,20,false,'00000000-0000-4000-8000-00000000a006');
INSERT INTO product_variants(product_id,unit_type,quantity,price,is_default,stock_quantity) VALUES
 ('00000000-0000-4000-8000-00000000a004','g',500,400,true,10),('00000000-0000-4000-8000-00000000a004','kg',1,780,false,10);
SET session_replication_role=origin;
SELECT save_product_options('00000000-0000-4000-8000-00000000a004','[
 {"name":"Whole cleaned","sort_order":0,"packs":[{"unit_type":"kg","quantity":1,"price":850,"stock_quantity":8}]},
 {"name":"Steaks","sort_order":1,"packs":[{"unit_type":"g","quantity":750,"price":700,"stock_quantity":6},{"unit_type":"kg","quantity":1,"price":920,"stock_quantity":6}]}]');
