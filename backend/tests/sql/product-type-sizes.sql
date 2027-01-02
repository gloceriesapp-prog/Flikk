\set ON_ERROR_STOP on
-- Types with their own sizes, beside the product's (migration 20261230190000).
-- Disposable fresh migration fixture only; everything is rolled back.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated flikk_migrations_tests'; END IF; END $$;
BEGIN;
INSERT INTO public.zones(id,name,slug,is_active) VALUES('f6000000-0000-4000-8000-000000000001','Type test','type-test',true);
INSERT INTO public.stores(id,zone_id,name,category,district,is_active)
VALUES('f6000000-0000-4000-8000-000000000002','f6000000-0000-4000-8000-000000000001','Types','Bakery','',false);
INSERT INTO public.categories(id,name) VALUES('f6000000-0000-4000-8000-000000000003','Type Bakery');
INSERT INTO public.sub_categories(id,category_id,name) VALUES('f6000000-0000-4000-8000-000000000004','f6000000-0000-4000-8000-000000000003','Type Bread');

DO $$
DECLARE pid uuid;
BEGIN
  pid := public.save_catalogue_product(NULL, NULL, jsonb_build_object('store_id','f6000000-0000-4000-8000-000000000002','name','Typed','unit','50 g',
    'price',40,'original_price',50,'category','Type Bakery','sub_category_id','f6000000-0000-4000-8000-000000000004'),
    '[{"unit_type":"g","quantity":50,"price":40,"original_price":50,"stock_quantity":10}]');
  PERFORM public.save_product_options(pid, '[
    {"id":null,"name":"One","image_url":"https://img.example.test/1.webp","is_available":true,"sort_order":0,"packs":[{"unit_type":"g","quantity":50,"price":123,"original_price":141,"stock_quantity":100,"platform_markup":0}]},
    {"id":null,"name":"Two","image_url":"https://img.example.test/2.webp","is_available":true,"sort_order":1,"packs":[{"unit_type":"g","quantity":50,"price":24,"original_price":27,"stock_quantity":1000,"platform_markup":0}]}]');
  IF (SELECT count(*) FROM public.product_variants WHERE product_id=pid) <> 3 THEN RAISE EXCEPTION 'product and both types need their own 50 g'; END IF;
END $$;
ROLLBACK;
