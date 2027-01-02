-- Approvals: show products that are already listed under the same or a similar
-- name, let the admin put one photo on the listings they tick (keeping the old
-- one), and never approve the same name twice in one shop.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL search_path = public, extensions;

-- Lower case, punctuation and repeated spaces removed.
CREATE OR REPLACE FUNCTION public.clean_product_name(p_name text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = pg_catalog
AS $$ SELECT btrim(regexp_replace(lower(coalesce(p_name, '')), '[[:punct:][:space:]]+', ' ', 'g')) $$;

-- The cleaned forms of each name, indexed so matching stays quick with
-- thousands of products. Kept apart from products, which anyone may read.
CREATE TABLE IF NOT EXISTS public.product_name_keys (
  product_id uuid primary key references public.products(id) on delete cascade,
  whole text not null,
  short text not null,
  bracket text not null,
  words text[] not null
);
ALTER TABLE public.product_name_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_name_keys FROM anon, authenticated;

-- Only the first 200 characters are compared: an index entry has a size limit,
-- and some names hold a whole paragraph.
CREATE OR REPLACE FUNCTION public.save_product_name_key(p_id uuid, p_name text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  INSERT INTO product_name_keys (product_id, whole, short, bracket, words)
  VALUES (p_id, clean_product_name(left(p_name, 200)),
    clean_product_name(regexp_replace(left(p_name, 200), '\([^)]*\)', ' ', 'g')),
    clean_product_name(substring(left(p_name, 200) FROM '\(([^)]*)\)')),
    ARRAY(SELECT w FROM unnest(string_to_array(clean_product_name(left(p_name, 200)), ' ')) w
           WHERE length(w) >= 4 AND w NOT IN ('pack', 'whole', 'seeds', 'fresh', 'with')))
  ON CONFLICT (product_id) DO UPDATE SET whole = excluded.whole, short = excluded.short,
    bracket = excluded.bracket, words = excluded.words
$$;

CREATE OR REPLACE FUNCTION public.sync_product_name_key()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ BEGIN PERFORM save_product_name_key(NEW.id, NEW.name); RETURN NULL; END $$;
DROP TRIGGER IF EXISTS products_sync_name_key ON public.products;
CREATE TRIGGER products_sync_name_key AFTER INSERT OR UPDATE OF name ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.sync_product_name_key();

SELECT public.save_product_name_key(id, name) FROM public.products;

CREATE INDEX IF NOT EXISTS product_name_keys_whole_idx ON public.product_name_keys (whole);
CREATE INDEX IF NOT EXISTS product_name_keys_short_idx ON public.product_name_keys (short);
CREATE INDEX IF NOT EXISTS product_name_keys_bracket_idx ON public.product_name_keys (bracket) WHERE bracket <> '';
CREATE INDEX IF NOT EXISTS product_name_keys_whole_trgm ON public.product_name_keys USING gin (whole gin_trgm_ops);
CREATE INDEX IF NOT EXISTS product_name_keys_short_trgm ON public.product_name_keys USING gin (short gin_trgm_ops);
CREATE INDEX IF NOT EXISTS product_name_keys_words_idx ON public.product_name_keys USING gin (words);

-- Matches for up to 50 products, as one JSON list so no row limit cuts it.
-- tier: same, similar (spelling, or the name in brackets) or word (shares a
-- word of 4+ letters). Rejected ones are ignored.
CREATE OR REPLACE FUNCTION public.similar_products(p_ids uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions, pg_temp
AS $function$
BEGIN
  PERFORM set_config('pg_trgm.similarity_threshold', '0.45', true);
  RETURN (
    SELECT coalesce(jsonb_agg(jsonb_build_object('product_id', r.product_id, 'match_id', r.match_id, 'tier', r.tier, 'score', r.score)), '[]'::jsonb)
    FROM (
      SELECT m.product_id, t.match_id, t.tier, t.score,
             row_number() OVER (PARTITION BY m.product_id, t.tier ORDER BY t.score DESC, t.match_id) AS n
        FROM product_name_keys m
       CROSS JOIN LATERAL (
          SELECT c.id AS match_id,
                 (ARRAY['same', 'similar', 'word'])[min(c.rank)] AS tier,
                 max(c.score) AS score
            FROM (
              SELECT k.product_id AS id, 1 AS rank, 1::real AS score FROM product_name_keys k WHERE k.whole = m.whole
              UNION ALL SELECT k.product_id, 2, similarity(k.whole, m.whole) FROM product_name_keys k WHERE k.whole % m.whole
              UNION ALL SELECT k.product_id, 2, similarity(k.short, m.short) FROM product_name_keys k WHERE m.short <> '' AND k.short % m.short
              UNION ALL SELECT k.product_id, 2, 0.5 FROM product_name_keys k WHERE m.bracket <> '' AND k.whole = m.bracket
              UNION ALL SELECT k.product_id, 2, 0.5 FROM product_name_keys k WHERE m.bracket <> '' AND k.short = m.bracket
              UNION ALL SELECT k.product_id, 2, 0.5 FROM product_name_keys k WHERE k.bracket <> '' AND k.bracket = ANY (ARRAY[m.whole, m.short])
              UNION ALL SELECT k.product_id, 3, 0 FROM product_name_keys k WHERE k.words && m.words
            ) c
            JOIN products o ON o.id = c.id AND o.approval_status <> 'rejected'
           WHERE c.id <> m.product_id
           GROUP BY c.id
       ) t
       WHERE m.product_id = ANY (p_ids[1:50]) AND m.whole <> ''
    ) r
    WHERE r.n <= CASE r.tier WHEN 'same' THEN 10 WHEN 'similar' THEN 8 ELSE 5 END
  );
END $function$;

-- A shop has a name approved once (quick tab items are listed apart).
CREATE OR REPLACE FUNCTION public.shop_has_product_named(p_store uuid, p_name text, p_tab text, p_except uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT clean_product_name(p_name) <> '' AND EXISTS (SELECT 1 FROM products o
    WHERE o.store_id = p_store AND o.id IS DISTINCT FROM p_except AND o.approval_status = 'approved'
      AND o.quick_tab_key IS NOT DISTINCT FROM p_tab AND clean_product_name(o.name) = clean_product_name(p_name))
$$;

-- The same rule for every other way in: Add product, a rename, a store move,
-- a partner's approved rename and "sell in more stores". Repeats that are
-- already live keep saving; only a new one is refused.
CREATE OR REPLACE FUNCTION public.refuse_repeat_product()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.approval_status IS DISTINCT FROM 'approved' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.approval_status = 'approved' AND OLD.store_id = NEW.store_id
       AND clean_product_name(OLD.name) = clean_product_name(NEW.name) THEN
      RETURN NEW;
    END IF;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.store_id::text || '|' || clean_product_name(NEW.name), 231));
  IF shop_has_product_named(NEW.store_id, NEW.name, NEW.quick_tab_key, NEW.id) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = 'This shop already has a product with this name';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS products_refuse_repeat ON public.products;
CREATE TRIGGER products_refuse_repeat BEFORE INSERT OR UPDATE OF name, store_id, approval_status ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.refuse_repeat_product();

-- Every photo an admin replaced, so it can be put back. Server only.
CREATE TABLE IF NOT EXISTS public.product_photo_changes (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  source_product_id uuid references public.products(id) on delete set null,
  old_image_url text,
  old_extra_image_urls text[],
  old_bg_color text,
  old_original_image_url text,
  old_premium_image_url text,
  old_shadow_enabled boolean,
  new_image_url text not null,
  changed_by text not null check (char_length(changed_by) between 3 and 254),
  changed_at timestamptz not null default now()
);
CREATE INDEX IF NOT EXISTS product_photo_changes_product_idx ON public.product_photo_changes (product_id, changed_at desc);
CREATE INDEX IF NOT EXISTS product_photo_changes_source_idx ON public.product_photo_changes (source_product_id);
ALTER TABLE public.product_photo_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_photo_changes FROM anon, authenticated;

-- Copies one product's photos to others, keeping each replaced photo.
CREATE OR REPLACE FUNCTION public.copy_product_photo(p_source uuid, p_targets uuid[], p_actor text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $function$
DECLARE
  src products;
  target products;
BEGIN
  SELECT * INTO src FROM products WHERE id = p_source;
  FOR target IN SELECT * FROM products WHERE id = ANY (p_targets) AND id <> p_source ORDER BY id FOR UPDATE LOOP
    CONTINUE WHEN target.image_url IS NOT DISTINCT FROM src.image_url
      AND target.extra_image_urls IS NOT DISTINCT FROM src.extra_image_urls;
    INSERT INTO product_photo_changes (product_id, source_product_id, old_image_url, old_extra_image_urls, old_bg_color,
        old_original_image_url, old_premium_image_url, old_shadow_enabled, new_image_url, changed_by)
    VALUES (target.id, src.id, target.image_url, target.extra_image_urls, target.bg_color,
        target.original_image_url, target.premium_image_url, target.shadow_enabled, src.image_url, p_actor);
    -- image_has_alpha follows image_url by trigger.
    UPDATE products SET image_url = src.image_url, extra_image_urls = src.extra_image_urls, bg_color = src.bg_color,
        original_image_url = src.original_image_url, premium_image_url = src.premium_image_url,
        shadow_enabled = src.shadow_enabled
     WHERE id = target.id;
  END LOOP;
END $function$;

-- One decision from the Compare screen, all or nothing.
--   approve: a pending product, with the chosen photo.
--   reject:  a pending duplicate, optionally putting the chosen photo on others.
--   image:   a live product with a queued photo: publish it, or drop it for another.
-- p_source is the product whose photo was chosen (p_product itself = the new
-- one). p_expected is the cover and gallery the admin saw: a shop that changed
-- them meanwhile is refused.
CREATE OR REPLACE FUNCTION public.decide_product_photo(p_product uuid, p_action text, p_source uuid, p_targets uuid[], p_expected text[], p_actor text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $function$
DECLARE
  p products;
  src products;
  queued text[];
  seen text[];
  others uuid[] := coalesce(array_remove(p_targets, p_product), '{}');
  problem text;
BEGIN
  IF coalesce(p_actor, '') = '' OR cardinality(others) > 50 OR p_action NOT IN ('approve', 'reject', 'image') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = 'Choose a photo and up to 50 listings';
  END IF;
  PERFORM 1 FROM products WHERE id = ANY (others || p_product || p_source) ORDER BY id FOR UPDATE;
  SELECT * INTO p FROM products WHERE id = p_product;
  SELECT * INTO src FROM products WHERE id = p_source;
  IF p.id IS NULL OR src.id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = 'Product not found. Refresh and look again.';
  END IF;
  IF p_action = 'image' AND p.pending_image_url IS NULL OR p_action <> 'image' AND p.approval_status <> 'pending' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = 'This was already decided. Refresh and look again.';
  END IF;

  IF p_action = 'image' AND p_source = p_product THEN
    queued := coalesce(p.pending_extra_image_urls, p.extra_image_urls);
    seen := ARRAY[p.pending_image_url] || coalesce(queued, '{}'::text[]);
  ELSE
    seen := ARRAY[src.image_url] || coalesce(src.extra_image_urls, '{}'::text[]);
  END IF;
  -- Nothing is copied when a duplicate is only rejected.
  IF p_action <> 'reject' OR cardinality(others) > 0 THEN
    IF coalesce(btrim(seen[1]), '') = '' OR p_expected IS DISTINCT FROM seen THEN
      RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = 'The photo changed. Refresh and look again.';
    END IF;
  END IF;

  IF p_action = 'image' THEN
    IF p_source = p_product THEN
      INSERT INTO product_photo_changes (product_id, source_product_id, old_image_url, old_extra_image_urls, old_bg_color,
          old_original_image_url, old_premium_image_url, old_shadow_enabled, new_image_url, changed_by)
      VALUES (p.id, p.id, p.image_url, p.extra_image_urls, p.bg_color, p.original_image_url, p.premium_image_url,
          p.shadow_enabled, p.pending_image_url, p_actor);
      -- The old photo's tint, premium copy and original do not belong to the new one.
      UPDATE products SET image_url = p.pending_image_url, extra_image_urls = queued, bg_color = DEFAULT,
          original_image_url = NULL, premium_image_url = NULL WHERE id = p.id;
      PERFORM copy_product_photo(p.id, others, p_actor);
    ELSE
      PERFORM copy_product_photo(p_source, others || p.id, p_actor);
    END IF;
    UPDATE products SET pending_image_url = NULL, pending_extra_image_urls = NULL WHERE id = p.id;
    RETURN;
  END IF;

  IF p_action = 'approve' THEN
    IF p_source <> p_product THEN PERFORM copy_product_photo(p_source, ARRAY[p.id], p_actor); END IF;
    problem := review_product(p.id, true, NULL, p_actor);
    -- Raising undoes the photo change with it.
    IF problem IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = problem; END IF;
    PERFORM copy_product_photo(p_source, others, p_actor);
  ELSE
    PERFORM copy_product_photo(p_source, others, p_actor);
    problem := review_product(p.id, false, 'Already listed', p_actor);
    IF problem IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = problem; END IF;
  END IF;
END $function$;

-- As in 20261230180000, plus: a shop cannot have the same name approved twice.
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
    -- One name once per shop. The lock stops two approvals passing together.
    PERFORM pg_advisory_xact_lock(hashtextextended(p.store_id::text || '|' || clean_product_name(p.name), 231));
    IF shop_has_product_named(p.store_id, p.name, p.quick_tab_key, p.id) THEN
      RETURN 'This shop already has a product with this name. Reject this one, or rename it in Edit.';
    END IF;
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

-- As in 20261213120000, matching names the same way as above.
CREATE OR REPLACE FUNCTION public.copy_product_to_stores(p_product uuid, p_stores uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  src products; s uuid; new_id uuid; cols text;
  created jsonb := '[]'; skipped jsonb := '[]';
BEGIN
  SELECT * INTO src FROM products WHERE id = p_product;
  IF NOT FOUND THEN RAISE EXCEPTION USING errcode = 'P0404', message = 'Product not found'; END IF;
  IF p_stores IS NULL OR cardinality(p_stores) NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION USING errcode = 'P0400', message = 'Choose 1 to 50 stores'; END IF;

  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position) INTO cols
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'products' AND is_generated = 'NEVER'
    AND column_name NOT IN ('id', 'store_id', 'created_at', 'updated_at', 'stock_quantity', 'is_in_stock',
                            'pending_image_url', 'pending_changes', 'pending_changes_at');

  FOREACH s IN ARRAY (SELECT array_agg(DISTINCT x) FROM unnest(p_stores) x) LOOP
    IF s = src.store_id THEN
      skipped := skipped || jsonb_build_array(jsonb_build_object('store_id', s, 'reason', 'already_here'));
      CONTINUE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM stores WHERE id = s) THEN
      skipped := skipped || jsonb_build_array(jsonb_build_object('store_id', s, 'reason', 'store_not_found'));
      CONTINUE;
    END IF;
    IF EXISTS (SELECT 1 FROM products WHERE store_id = s AND clean_product_name(name) = clean_product_name(src.name)) THEN
      skipped := skipped || jsonb_build_array(jsonb_build_object('store_id', s, 'reason', 'same_name_exists'));
      CONTINUE;
    END IF;

    EXECUTE format('INSERT INTO products (store_id, stock_quantity, %1$s) SELECT $1, 0, %1$s FROM products WHERE id = $2 RETURNING id', cols)
      INTO new_id USING s, p_product;
    INSERT INTO product_variants (product_id, unit_type, quantity, price, original_price, is_default, stock_quantity, platform_markup)
      SELECT new_id, unit_type, quantity, price, original_price, is_default, 0, platform_markup FROM product_variants WHERE product_id = p_product;
    INSERT INTO product_options (product_id, name, image_url, sort_order, is_available, extra_image_urls, price_overrides, stock_quantity)
      SELECT new_id, name, image_url, sort_order, is_available, extra_image_urls, price_overrides, 0 FROM product_options WHERE product_id = p_product;
    INSERT INTO localization_search_terms (product_id, locale, term, source_name)
      SELECT new_id, locale, term, source_name FROM localization_search_terms WHERE product_id = p_product
      ON CONFLICT DO NOTHING;
    created := created || jsonb_build_array(jsonb_build_object('store_id', s, 'product_id', new_id));
  END LOOP;
  RETURN jsonb_build_object('created', created, 'skipped', skipped);
END $$;

REVOKE ALL ON FUNCTION public.clean_product_name(text), public.save_product_name_key(uuid, text), public.sync_product_name_key(),
  public.similar_products(uuid[]), public.shop_has_product_named(uuid, text, text, uuid), public.refuse_repeat_product(),
  public.copy_product_photo(uuid, uuid[], text), public.decide_product_photo(uuid, text, uuid, uuid[], text[], text),
  public.review_product(uuid, boolean, text, text), public.copy_product_to_stores(uuid, uuid[])
  FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.clean_product_name(text), public.similar_products(uuid[]),
  public.decide_product_photo(uuid, text, uuid, uuid[], text[], text), public.review_product(uuid, boolean, text, text),
  public.copy_product_to_stores(uuid, uuid[]) TO service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';
