\set ON_ERROR_STOP on
-- Bulk upload and approval (migration 20261230180000). Disposable fresh
-- migration fixture only; everything is rolled back.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated flikk_migrations_tests'; END IF; END $$;
BEGIN;
INSERT INTO public.zones(id,name,slug,is_active) VALUES('f4000000-0000-4000-8000-000000000001','Bulk test','bulk-test',true);
INSERT INTO public.stores(id,zone_id,name,category,district,is_active)
VALUES('f4000000-0000-4000-8000-000000000002','f4000000-0000-4000-8000-000000000001','Bulk','Bakery','',false);

INSERT INTO public.categories(id,name) VALUES('f4000000-0000-4000-8000-000000000003','Bulk Bakery');
INSERT INTO public.sub_categories(id,category_id,name) VALUES('f4000000-0000-4000-8000-000000000004','f4000000-0000-4000-8000-000000000003','Bulk Bread');

DO $$
DECLARE
  sub uuid; cat text; fields jsonb; sizes jsonb; first jsonb; again jsonb; pid uuid; problem text;
BEGIN
  SELECT s.id, c.name INTO sub, cat FROM public.sub_categories s JOIN public.categories c ON c.id = s.category_id WHERE s.id = 'f4000000-0000-4000-8000-000000000004';
  fields := jsonb_build_object('store_id','f4000000-0000-4000-8000-000000000002','name','Test  Item','unit','500 g','price',40,
    'original_price',50,'category',cat,'sub_category_id',sub,'image_url','https://img.example.test/products/a.webp');
  sizes := '[{"unit_type":"g","quantity":500,"price":40,"original_price":50,"stock_quantity":3},{"unit_type":"kg","quantity":1,"price":70,"original_price":null,"stock_quantity":7,"stock_defaulted":true}]';
  BEGIN
    PERFORM public.create_bulk_product('editor@example.test', fields || '{"extra_image_urls":["1","2","3","4","5"]}', sizes, NULL);
    RAISE EXCEPTION 'six photos accepted';
  EXCEPTION WHEN SQLSTATE 'P0400' THEN NULL; END;
  fields := fields || '{"extra_image_urls":["https://img.example.test/products/b.webp","https://img.example.test/products/c.webp"]}';

  first := public.create_bulk_product('editor@example.test', fields, sizes, 'ಅಕ್ಕಿ');
  pid := (first->>'id')::uuid;
  again := public.create_bulk_product('editor@example.test', fields || '{"name":"test item"}', sizes, 'ಅಕ್ಕಿ');
  IF NOT (first->>'created')::boolean OR (again->>'created')::boolean OR again->>'id' <> pid::text OR NOT (again->>'mine')::boolean THEN
    RAISE EXCEPTION 'same name must not create twice: % %', first, again;
  END IF;
  IF (public.create_bulk_product('other@example.test', fields, sizes, NULL)->>'mine')::boolean THEN RAISE EXCEPTION 'not the other editor''s upload'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.products WHERE id=pid AND approval_status='pending' AND submitted_by='editor@example.test' AND stock_quantity=10
      AND extra_image_urls = ARRAY['https://img.example.test/products/b.webp','https://img.example.test/products/c.webp']) THEN
    RAISE EXCEPTION 'product must be pending, attributed, counted, with its photos in order';
  END IF;
  IF (SELECT count(*) FROM public.product_variants WHERE product_id=pid) <> 2 THEN RAISE EXCEPTION 'two sizes expected'; END IF;
  IF (SELECT count(*) FROM public.product_stock_defaults d JOIN public.product_variants v ON v.id=d.variant_id
      WHERE v.product_id=pid AND v.unit_type='kg' AND d.stock=7) <> 1 OR (SELECT count(*) FROM public.product_stock_defaults) <> 1 THEN
    RAISE EXCEPTION 'only the size without stock is marked';
  END IF;
  UPDATE public.product_variants SET stock_quantity=2 WHERE product_id=pid AND unit_type='kg';
  PERFORM public.create_bulk_product('editor@example.test', fields, sizes, NULL);
  IF (SELECT stock_quantity FROM public.product_variants WHERE product_id=pid AND unit_type='kg') <> 2 THEN RAISE EXCEPTION 're-upload reset the stock'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.localization_translations WHERE entity='product' AND entity_id=pid::text AND locale='kn') THEN
    RAISE EXCEPTION 'Kannada name missing';
  END IF;

  UPDATE public.products SET image_url=NULL WHERE id=pid;
  IF public.review_product(pid, true, NULL, 'admin@example.test') NOT LIKE 'Add a photo%' THEN RAISE EXCEPTION 'photo check'; END IF;
  UPDATE public.products SET image_url='https://img.example.test/products/a.webp', name=' ' WHERE id=pid;
  IF public.review_product(pid, true, NULL, 'admin@example.test') NOT LIKE 'Add a product name%' THEN RAISE EXCEPTION 'name check'; END IF;
  UPDATE public.products SET name='Test  Item' WHERE id=pid;
  -- No check against MRP any more: a price above it does not block approval below.
  UPDATE public.product_variants SET price=60 WHERE product_id=pid AND unit_type='g';
  UPDATE public.product_variants SET stock_quantity=NULL WHERE product_id=pid AND unit_type='g';
  IF public.review_product(pid, true, NULL, 'admin@example.test') NOT LIKE 'Enter packs in stock%' THEN RAISE EXCEPTION 'stock check'; END IF;
  UPDATE public.product_variants SET stock_quantity=3 WHERE product_id=pid AND unit_type='g';
  problem := NULL;
  IF public.review_product(pid, true, NULL, 'admin@example.test') IS NOT NULL THEN RAISE EXCEPTION 'should approve'; END IF;
  IF public.review_product(pid, false, 'late', 'admin@example.test') <> 'Already approved.' THEN RAISE EXCEPTION 'approved stays approved'; END IF;
  IF (SELECT count(*) FROM public.product_reviews WHERE product_id=pid AND decision='approved' AND reviewed_by='admin@example.test') <> 1 THEN
    RAISE EXCEPTION 'approval must be recorded once';
  END IF;

  pid := (public.create_bulk_product('editor@example.test', fields || '{"name":"Second"}', sizes, NULL)->>'id')::uuid;
  IF public.review_product(pid, false, ' Blurry photo ', 'admin@example.test') IS NOT NULL THEN RAISE EXCEPTION 'should reject'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.product_reviews WHERE product_id=pid AND reason='Blurry photo') THEN RAISE EXCEPTION 'reason kept'; END IF;
  IF has_table_privilege('anon','public.product_reviews','SELECT') OR has_function_privilege('anon','public.review_product(uuid,boolean,text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'reviews are server only';
  END IF;
  IF has_table_privilege('anon','public.product_stock_defaults','SELECT') THEN RAISE EXCEPTION 'stock marks are server only'; END IF;
  IF has_column_privilege('anon','public.products','submitted_by','SELECT') OR has_column_privilege('authenticated','public.products','submitted_by','SELECT') THEN
    RAISE EXCEPTION 'editor emails must not be public';
  END IF;
  IF NOT has_column_privilege('anon','public.products','name','SELECT') OR NOT has_column_privilege('authenticated','public.products','price','SELECT')
     OR NOT has_table_privilege('service_role','public.products','SELECT') THEN
    RAISE EXCEPTION 'the rest of products must stay readable';
  END IF;
END $$;
ROLLBACK;
