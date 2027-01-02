-- Bulk product upload (apps/catalogue) and bulk approval (admin). One function
-- adds a product once per store and name, one approves or rejects after checking
-- it again, and every decision is logged with who and when. Also stops the
-- public keys reading products.submitted_by (editor emails).
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- Kept apart from products, which anyone may read.
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  decision text not null check (decision in ('approved', 'rejected')),
  reason text check (reason is null or char_length(reason) <= 500),
  reviewed_by text not null check (char_length(reviewed_by) between 3 and 254),
  reviewed_at timestamptz not null default now()
);
CREATE INDEX IF NOT EXISTS product_reviews_product_idx ON public.product_reviews (product_id, reviewed_at desc);
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_reviews FROM anon, authenticated;

-- Sizes saved with the default stock of 7, so approval can point them out.
CREATE TABLE IF NOT EXISTS public.product_stock_defaults (
  variant_id uuid primary key references public.product_variants(id) on delete cascade,
  stock integer not null check (stock >= 0)
);
ALTER TABLE public.product_stock_defaults ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_stock_defaults FROM anon, authenticated;

-- Re-uploading the same photo reuses the stored one.
CREATE INDEX IF NOT EXISTS media_assets_sha256_idx ON public.media_assets (sha256);

-- NULL = done. Anything else says why the product was left as it was.
CREATE OR REPLACE FUNCTION public.review_product(p_product uuid, p_approve boolean, p_reason text, p_actor text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  p products;
  sizes integer;
BEGIN
  SELECT * INTO p FROM products WHERE id = p_product FOR UPDATE;
  IF NOT FOUND THEN RETURN 'Product not found.'; END IF;
  IF p.approval_status <> 'pending' THEN RETURN 'Already ' || p.approval_status || '.'; END IF;
  IF p_approve THEN
    IF coalesce(btrim(p.name), '') = '' THEN RETURN 'Add a product name before approving it.'; END IF;
    IF coalesce(btrim(p.image_url), '') = '' THEN RETURN 'Add a photo to this product before approving it.'; END IF;
    IF p.sub_category_id IS NULL THEN RETURN 'Edit this product and pick its Category › Sub-category before approving it.'; END IF;
    SELECT count(*) INTO sizes FROM product_variants WHERE product_id = p.id;
    IF coalesce(p.price, 0) <= 0 OR EXISTS (SELECT 1 FROM product_variants WHERE product_id = p.id AND coalesce(price, 0) <= 0) THEN
      RETURN 'Every size needs a price above zero.';
    END IF;
    IF NOT (sizes = 1 AND coalesce(p.stock_tracking_enabled, false))
       AND EXISTS (SELECT 1 FROM product_variants WHERE product_id = p.id AND stock_quantity IS NULL) THEN
      RETURN 'Enter packs in stock for every size before approving it.';
    END IF;
  END IF;
  UPDATE products SET approval_status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END WHERE id = p.id;
  INSERT INTO product_reviews (product_id, decision, reason, reviewed_by)
  VALUES (p.id, CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
          CASE WHEN p_approve THEN NULL ELSE nullif(btrim(p_reason), '') END, p_actor);
  RETURN NULL;
END $function$;

-- p_fields may carry extra_image_urls (up to 4 after the cover); a size with
-- stock_defaulted true had no stock in the file.
-- {id, created, mine}. A product with the same name in the store is returned,
-- never added again. Everything about a new one is saved together or not at all.
CREATE OR REPLACE FUNCTION public.create_bulk_product(p_email text, p_fields jsonb, p_variants jsonb, p_name_kn text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  store uuid := (p_fields->>'store_id')::uuid;
  wanted text := lower(btrim(regexp_replace(p_fields->>'name', '\s+', ' ', 'g')));
  existing record;
  pid uuid;
  extras jsonb := coalesce(p_fields->'extra_image_urls', '[]'::jsonb);
BEGIN
  IF coalesce(p_email, '') = '' OR store IS NULL OR coalesce(wanted, '') = '' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = 'A store, a name and an editor are required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM stores WHERE id = store) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = 'Choose a store';
  END IF;
  IF jsonb_typeof(extras) <> 'array' OR jsonb_array_length(extras) > 4 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = 'A product can have at most 5 photos';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(store::text || '|' || wanted, 180000));
  SELECT id, submitted_by INTO existing FROM products
   WHERE store_id = store AND lower(btrim(regexp_replace(name, '\s+', ' ', 'g'))) = wanted
   ORDER BY created_at LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('id', existing.id, 'created', false, 'mine', existing.submitted_by IS NOT DISTINCT FROM p_email);
  END IF;

  pid := save_catalogue_product(NULL, NULL, (p_fields - 'extra_image_urls') || '{"approval_status":"pending"}'::jsonb, p_variants);
  UPDATE products SET submitted_by = p_email,
    extra_image_urls = ARRAY(SELECT x.url FROM jsonb_array_elements_text(extras) WITH ORDINALITY x(url, n) ORDER BY x.n),
    catalogue_item_id = (SELECT ci.id FROM catalogue_items ci
      WHERE ci.sub_category_id = products.sub_category_id AND lower(btrim(ci.name)) = wanted LIMIT 1)
   WHERE id = pid;
  INSERT INTO product_stock_defaults (variant_id, stock)
  SELECT v.id, v.stock_quantity FROM product_variants v
  JOIN jsonb_array_elements(p_variants) e
    ON v.unit_type = e->>'unit_type' AND v.quantity = (e->>'quantity')::numeric
  WHERE v.product_id = pid AND v.stock_quantity IS NOT NULL AND (e->>'stock_defaulted')::boolean;
  IF coalesce(btrim(p_name_kn), '') <> '' THEN
    PERFORM save_localization_batch(p_email, jsonb_build_array(jsonb_build_object(
      'entity', 'product', 'entityId', pid, 'locale', 'kn', 'source', jsonb_build_object('name', p_fields->>'name'),
      'text', jsonb_build_object('name', btrim(p_name_kn)), 'synonyms', '[]'::jsonb, 'status', 'published',
      'nativeReviewed', false, 'origin', 'human', 'expectedRevision', 0)));
  END IF;
  RETURN jsonb_build_object('id', pid, 'created', true, 'mine', true);
END $function$;

REVOKE ALL ON FUNCTION public.review_product(uuid, boolean, text, text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_bulk_product(text, jsonb, jsonb, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_product(uuid, boolean, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_bulk_product(text, jsonb, jsonb, text) TO service_role;

-- Editor emails are not for the public keys. Every other column stays readable;
-- a column added later needs its own GRANT SELECT.
REVOKE SELECT ON public.products FROM anon, authenticated;
DO $$
DECLARE columns text;
BEGIN
  SELECT string_agg(quote_ident(attname), ',') INTO columns FROM pg_attribute
   WHERE attrelid = 'public.products'::regclass AND attnum > 0 AND NOT attisdropped AND attname <> 'submitted_by';
  EXECUTE format('GRANT SELECT (%s) ON public.products TO anon, authenticated', columns);
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
