-- DRAFT MIGRATION — DO NOT APPLY TO PRODUCTION WITHOUT OWNER APPROVAL.
-- First run EXPLAIN (ANALYZE, BUFFERS) on a staging copy with 12,000+ SKUs.
--
-- Goal (Wave 3): support replacing backend/src/customer-experience/categoryPages.ts
-- (which currently fetches all 12,000+ approved products into Node RAM via
-- sequential .range() loops) with an indexed SQL read.
--
-- Safety:
--   * Strictly additive (one partial index + one read-only SECURITY DEFINER RPC).
--   * Zero writes/locks on existing rows when applied with CONCURRENTLY outside
--     a transaction block.
--   * Execute restricted strictly to service_role.

-- 1. Partial index matching the exact grouped-category metadata filter in
--    categoryPages.ts: approved + customer_visible + non-preorder + non-quick-tab.
--    Note: run CREATE INDEX CONCURRENTLY outside BEGIN/COMMIT in Supabase SQL.
CREATE INDEX CONCURRENTLY IF NOT EXISTS products_grouped_browse_idx
  ON public.products (store_id, sub_category_id, id)
  WHERE approval_status = 'approved'
    AND customer_visible = true
    AND preorder_enabled = false
    AND quick_tab_key IS NULL;

-- 2. Bounded keyset metadata reader so Node never buffers the entire catalogue
--    when querying a store set or a single subcategory page.
CREATE OR REPLACE FUNCTION public.browse_grouped_category_page(
  p_stores uuid[],
  p_sub_category_ids uuid[] DEFAULT NULL,
  p_after_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 500
)
RETURNS TABLE (
  id uuid,
  name text,
  category text,
  price numeric,
  original_price numeric,
  is_veg boolean,
  brand_name text,
  image_url text,
  sub_category_id uuid,
  sub_category_name text,
  sub_category_image_url text,
  category_id uuid,
  category_image_url text,
  category_show_on_home boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    p.id,
    p.name,
    p.category,
    p.price,
    p.original_price,
    p.is_veg,
    p.brand_name,
    p.image_url,
    sc.id AS sub_category_id,
    sc.name AS sub_category_name,
    sc.image_url AS sub_category_image_url,
    sc.category_id AS category_id,
    c.image_url AS category_image_url,
    c.show_on_home AS category_show_on_home
  FROM public.products p
  INNER JOIN public.sub_categories sc ON sc.id = p.sub_category_id AND sc.is_active = true
  INNER JOIN public.categories c ON c.id = sc.category_id AND c.is_active = true
  WHERE p.approval_status = 'approved'
    AND p.customer_visible = true
    AND p.preorder_enabled = false
    AND p.quick_tab_key IS NULL
    AND (p_stores IS NULL OR p.store_id = ANY(p_stores))
    AND (p_sub_category_ids IS NULL OR p.sub_category_id = ANY(p_sub_category_ids))
    AND (p_after_id IS NULL OR p.id > p_after_id)
  ORDER BY p.id ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 500), 1), 1000);
$$;

REVOKE ALL ON FUNCTION public.browse_grouped_category_page(uuid[], uuid[], uuid, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.browse_grouped_category_page(uuid[], uuid[], uuid, integer)
  TO service_role;
