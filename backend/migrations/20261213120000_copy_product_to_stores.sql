-- Admin: sell one product in more stores. Every product row belongs to one
-- store (orders, stock reservations, payouts and the partner app all key on
-- products.store_id), so "the same product in several stores" is a copy per
-- store: same name, photos, category, prices, packs and flavours, its own
-- stock. Stock starts at 0 in each new store (stock is physical, per shop;
-- copying the count would let a store sell what it doesn't have), so the
-- copy shows as out of stock until that store's stock is set.
--
-- The product row is copied column by column from the live table definition,
-- so columns added later are copied too; only identity, ownership, stock and
-- review-queue columns are left to their defaults. A store that already has
-- a product with the same name is skipped and reported, never duplicated.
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
    IF EXISTS (SELECT 1 FROM products WHERE store_id = s AND lower(btrim(name)) = lower(btrim(src.name))) THEN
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

-- Moving a product to another store is refused while an order for it is
-- still in progress: that order is packed and paid out at the old store.
CREATE OR REPLACE FUNCTION public.product_has_open_orders(p_product uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE i.product_id = p_product AND o.status IN ('placed', 'packed', 'out_for_delivery'))
$$;

REVOKE ALL ON FUNCTION public.copy_product_to_stores(uuid, uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.product_has_open_orders(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.copy_product_to_stores(uuid, uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.product_has_open_orders(uuid) TO service_role;
