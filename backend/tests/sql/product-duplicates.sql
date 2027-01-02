\set ON_ERROR_STOP on
-- Duplicate warnings and photo choice (migration 20261231100000). Disposable
-- fresh migration fixture only; everything is rolled back.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated flikk_migrations_tests'; END IF; END $$;
BEGIN;
INSERT INTO public.zones(id,name,slug,is_active) VALUES('f5000000-0000-4000-8000-000000000001','Dup test','dup-test',true);
INSERT INTO public.stores(id,zone_id,name,category,district,is_active) VALUES
  ('f5000000-0000-4000-8000-000000000002','f5000000-0000-4000-8000-000000000001','Shop A','Bakery','',false),
  ('f5000000-0000-4000-8000-000000000003','f5000000-0000-4000-8000-000000000001','Shop B','Bakery','',false);
INSERT INTO public.categories(id,name) VALUES('f5000000-0000-4000-8000-000000000004','Dup Sweets');
INSERT INTO public.sub_categories(id,category_id,name) VALUES('f5000000-0000-4000-8000-000000000005','f5000000-0000-4000-8000-000000000004','Dup Kaju');

CREATE FUNCTION pg_temp.add(store int, label text, photo text) RETURNS uuid LANGUAGE sql AS $$
  SELECT (public.create_bulk_product('editor@example.test', jsonb_build_object(
    'store_id', 'f5000000-0000-4000-8000-00000000000' || store, 'name', label, 'unit', '1 kg', 'price', 100, 'original_price', 100,
    'category', 'Dup Sweets', 'sub_category_id', 'f5000000-0000-4000-8000-000000000005', 'image_url', 'https://img.example.test/' || photo),
    '[{"unit_type":"kg","quantity":1,"price":100,"original_price":100,"stock_quantity":3}]', NULL)->>'id')::uuid
$$;

CREATE FUNCTION pg_temp.seen(p uuid) RETURNS text[] LANGUAGE sql AS $$
  SELECT ARRAY[image_url] || coalesce(extra_image_urls, '{}'::text[]) FROM public.products WHERE id = p
$$;

CREATE FUNCTION pg_temp.tier(mine uuid, theirs uuid) RETURNS text LANGUAGE sql AS $$
  SELECT m->>'tier' FROM jsonb_array_elements(public.similar_products(ARRAY[mine])) m WHERE m->>'match_id' = theirs::text
$$;

DO $$
DECLARE
  old uuid; other uuid; spelled uuid; cassata uuid; gone uuid; gram uuid; huruli uuid; twin uuid;
BEGIN
  old := pg_temp.add(2, 'Kaju Barfi', 'old.webp');
  PERFORM public.review_product(old, true, NULL, 'admin@example.test');
  other := pg_temp.add(3, 'kaju  barfi.', 'new.webp');
  spelled := pg_temp.add(3, 'Kaju Burfi', 'spelled.webp');
  cassata := pg_temp.add(3, 'Kaju Cassata', 'cassata.webp');
  gone := pg_temp.add(3, 'Kaju Barfi Old', 'gone.webp');
  PERFORM public.review_product(gone, false, 'test', 'admin@example.test');
  gram := pg_temp.add(2, 'Horse Gram (Huruli)', 'gram.webp');
  huruli := pg_temp.add(3, 'Huruli', 'huruli.webp');

  IF pg_temp.tier(other, old) IS DISTINCT FROM 'same' THEN RAISE EXCEPTION 'same name'; END IF;
  IF pg_temp.tier(spelled, old) IS DISTINCT FROM 'similar' THEN RAISE EXCEPTION 'spelling'; END IF;
  IF pg_temp.tier(cassata, old) IS DISTINCT FROM 'word' THEN RAISE EXCEPTION 'shared word'; END IF;
  IF pg_temp.tier(huruli, gram) IS DISTINCT FROM 'similar' THEN RAISE EXCEPTION 'bracket name'; END IF;
  IF pg_temp.tier(other, gone) IS NOT NULL OR pg_temp.tier(other, other) IS NOT NULL THEN RAISE EXCEPTION 'rejected or self matched'; END IF;

  -- Another shop may sell it; the same shop may not have it twice.
  IF public.review_product(other, true, NULL, 'admin@example.test') IS NOT NULL THEN RAISE EXCEPTION 'other shop allowed'; END IF;
  twin := pg_temp.add(2, 'Kaju Burfi', 'twin.webp');
  UPDATE public.products SET name = 'Kaju Barfi!' WHERE id = twin;
  IF public.review_product(twin, true, NULL, 'admin@example.test') NOT LIKE 'This shop already has%' THEN RAISE EXCEPTION 'same shop refused'; END IF;

  -- A refused approval leaves the other shop's photo alone.
  UPDATE public.products SET sub_category_id = NULL WHERE id = spelled;
  BEGIN
    PERFORM public.decide_product_photo(spelled, 'approve', old, ARRAY[cassata], pg_temp.seen(old), 'admin@example.test');
    RAISE EXCEPTION 'approved without a sub-category';
  EXCEPTION WHEN SQLSTATE 'P0400' THEN NULL; END;
  IF (pg_temp.seen(cassata))[1] <> 'https://img.example.test/cassata.webp' OR (pg_temp.seen(spelled))[1] <> 'https://img.example.test/spelled.webp' THEN
    RAISE EXCEPTION 'must roll back';
  END IF;

  -- A photo swapped after the admin looked is not copied.
  BEGIN
    PERFORM public.decide_product_photo(twin, 'reject', twin, ARRAY[old], ARRAY['https://img.example.test/seen-earlier.webp'], 'admin@example.test');
    RAISE EXCEPTION 'a swapped photo was copied';
  EXCEPTION WHEN SQLSTATE 'P0400' THEN NULL; END;

  -- Reject the duplicate, its photo on two listings.
  PERFORM public.decide_product_photo(twin, 'reject', twin, ARRAY[old, other], pg_temp.seen(twin), 'admin@example.test');
  IF (SELECT count(*) FROM public.products WHERE id IN (old, other) AND image_url = 'https://img.example.test/twin.webp') <> 2 THEN RAISE EXCEPTION 'photo copied'; END IF;
  IF (pg_temp.seen(cassata))[1] <> 'https://img.example.test/cassata.webp' THEN RAISE EXCEPTION 'unticked untouched'; END IF;
  IF (SELECT approval_status FROM public.products WHERE id = twin) <> 'rejected' THEN RAISE EXCEPTION 'duplicate rejected'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.product_photo_changes WHERE product_id = old AND old_image_url = 'https://img.example.test/old.webp' AND changed_by = 'admin@example.test') THEN
    RAISE EXCEPTION 'old photo kept';
  END IF;

  -- Approve with another shop's photo.
  UPDATE public.products SET sub_category_id = 'f5000000-0000-4000-8000-000000000005' WHERE id = spelled;
  PERFORM public.decide_product_photo(spelled, 'approve', old, ARRAY[cassata], pg_temp.seen(old), 'admin@example.test');
  IF (SELECT count(*) FROM public.products WHERE id IN (spelled, cassata) AND image_url = 'https://img.example.test/twin.webp') <> 2
     OR (SELECT approval_status FROM public.products WHERE id = spelled) <> 'approved' THEN RAISE EXCEPTION 'approve with photo'; END IF;

  -- A queued partner photo: published and copied, or dropped for another.
  UPDATE public.products SET pending_image_url = 'https://img.example.test/queued.webp', premium_image_url = 'https://img.example.test/premium.webp' WHERE id = old;
  PERFORM public.decide_product_photo(old, 'image', old, ARRAY[other], ARRAY['https://img.example.test/queued.webp'], 'admin@example.test');
  IF NOT EXISTS (SELECT 1 FROM public.products WHERE id = old AND image_url = 'https://img.example.test/queued.webp' AND pending_image_url IS NULL AND premium_image_url IS NULL)
     OR (pg_temp.seen(other))[1] <> 'https://img.example.test/queued.webp' THEN RAISE EXCEPTION 'queued photo published'; END IF;
  UPDATE public.products SET pending_image_url = 'https://img.example.test/unwanted.webp' WHERE id = old;
  PERFORM public.decide_product_photo(old, 'image', cassata, ARRAY[]::uuid[], pg_temp.seen(cassata), 'admin@example.test');
  IF NOT EXISTS (SELECT 1 FROM public.products WHERE id = old AND image_url = 'https://img.example.test/twin.webp' AND pending_image_url IS NULL) THEN
    RAISE EXCEPTION 'queued photo dropped for another';
  END IF;

  -- A rename into a repeat is refused; an ordinary save is not.
  BEGIN
    UPDATE public.products SET name = 'Kaju Barfi' WHERE id = spelled;
    RAISE EXCEPTION 'renamed into a repeat';
  EXCEPTION WHEN SQLSTATE 'P0400' THEN NULL; END;
  UPDATE public.products SET name = name, price = 101 WHERE id = other;

  -- A name the size of a paragraph still saves (an index entry has a size limit).
  UPDATE public.products SET name = (SELECT string_agg(md5(n::text), ' ') FROM generate_series(1, 200) n) WHERE id = gram;

  IF has_table_privilege('anon','public.product_photo_changes','SELECT')
     OR has_function_privilege('anon','public.decide_product_photo(uuid,text,uuid,uuid[],text[],text)','EXECUTE')
     OR has_function_privilege('authenticated','public.similar_products(uuid[])','EXECUTE')
     OR has_function_privilege('anon','public.review_product(uuid,boolean,text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'server only';
  END IF;
END $$;
ROLLBACK;
