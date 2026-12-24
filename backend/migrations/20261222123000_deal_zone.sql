-- DRAFT MIGRATION — DO NOT APPLY TO PRODUCTION WITHOUT OWNER APPROVAL ("migrate it").
-- Dedicated Deal Zone schema for rails, sticky grid tabs, curated products, and
-- quick-filter offer coins. The backend automatically falls back to live store
-- deals via deal_customer_product_ids until this migration is applied.

CREATE TABLE IF NOT EXISTS public.deal_zone_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,47}$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 80),
  subtitle text CHECK (subtitle IS NULL OR char_length(btrim(subtitle)) <= 120),
  kind text NOT NULL CHECK (kind IN ('rail', 'grid_tab')),
  rule_type text NOT NULL DEFAULT 'manual' CHECK (rule_type IN ('manual', 'max_price', 'min_discount')),
  rule_value numeric(10, 2) CHECK (rule_value IS NULL OR rule_value >= 0),
  highlight_price boolean NOT NULL DEFAULT false,
  badge_label text CHECK (badge_label IS NULL OR char_length(btrim(badge_label)) <= 40),
  enabled boolean NOT NULL DEFAULT true,
  sort_index integer NOT NULL DEFAULT 0,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT deal_zone_sections_schedule_check CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS public.deal_zone_section_products (
  section_id uuid NOT NULL REFERENCES public.deal_zone_sections(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sort_index integer NOT NULL DEFAULT 0,
  price_highlight boolean NOT NULL DEFAULT false,
  promo_tag text CHECK (promo_tag IS NULL OR char_length(btrim(promo_tag)) <= 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (section_id, product_id)
);

CREATE INDEX IF NOT EXISTS deal_zone_section_products_order_idx
  ON public.deal_zone_section_products (section_id, sort_index);

CREATE TABLE IF NOT EXISTS public.deal_zone_coins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 32),
  badge_text text NOT NULL CHECK (char_length(btrim(badge_text)) BETWEEN 1 AND 8),
  icon_key text NOT NULL CHECK (icon_key IN ('price', 'clock', 'combo', 'percent')),
  target_slug text CHECK (target_slug IS NULL OR target_slug ~ '^[a-z0-9][a-z0-9-]{0,47}$'),
  enabled boolean NOT NULL DEFAULT true,
  sort_index integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Public read access for enabled Deal Zone config; writes remain service-role only.
ALTER TABLE public.deal_zone_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_zone_section_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_zone_coins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS deal_zone_sections_public_read ON public.deal_zone_sections;
CREATE POLICY deal_zone_sections_public_read
  ON public.deal_zone_sections FOR SELECT
  USING (enabled = true);

DROP POLICY IF EXISTS deal_zone_section_products_public_read ON public.deal_zone_section_products;
CREATE POLICY deal_zone_section_products_public_read
  ON public.deal_zone_section_products FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.deal_zone_sections s
    WHERE s.id = deal_zone_section_products.section_id AND s.enabled = true
  ));

DROP POLICY IF EXISTS deal_zone_coins_public_read ON public.deal_zone_coins;
CREATE POLICY deal_zone_coins_public_read
  ON public.deal_zone_coins FOR SELECT
  USING (enabled = true);

-- Transactional replacement for a section's ordered curated products.
CREATE OR REPLACE FUNCTION public.admin_set_deal_zone_section_products(
  p_section_id uuid,
  p_items jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.deal_zone_sections WHERE id = p_section_id) THEN
    RAISE EXCEPTION 'Deal Zone section not found' USING ERRCODE = 'P0002';
  END IF;
  DELETE FROM public.deal_zone_section_products WHERE section_id = p_section_id;
  INSERT INTO public.deal_zone_section_products (section_id, product_id, sort_index, price_highlight, promo_tag)
  SELECT
    p_section_id,
    (elem->>'product_id')::uuid,
    (ord - 1)::integer,
    COALESCE((elem->>'price_highlight')::boolean, false),
    NULLIF(btrim(elem->>'promo_tag'), '')
  FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) WITH ORDINALITY AS t(elem, ord)
  ON CONFLICT (section_id, product_id) DO NOTHING;
  UPDATE public.deal_zone_sections SET updated_at = now() WHERE id = p_section_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_deal_zone_section_products(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_deal_zone_section_products(uuid, jsonb) TO service_role;

-- Default Noon-inspired sections and offer coins (idempotent on slug).
INSERT INTO public.deal_zone_sections (slug, title, subtitle, kind, rule_type, rule_value, highlight_price, badge_label, enabled, sort_index)
VALUES
  ('under-99', 'Under ₹99 deals', 'Delivered fast!', 'rail', 'max_price', 99, true, NULL, true, 0),
  ('pantry-staples', 'Pantry staples', 'Up to 70% off', 'rail', 'min_discount', 15, false, NULL, true, 1),
  ('this-hours-picks', 'This hour’s picks', 'Top discounts right now', 'rail', 'min_discount', 10, false, NULL, true, 2),
  ('for-you', 'FOR YOU', 'Best deals near you', 'grid_tab', 'min_discount', 1, true, NULL, true, 3),
  ('combo-deals', 'COMBO DEALS', 'Value packs & multi-saves', 'grid_tab', 'min_discount', 15, false, 'Combo Deals', true, 4),
  ('exclusive', 'EXCLUSIVE', 'Gloceries specials', 'grid_tab', 'min_discount', 25, true, 'Exclusive Deal', true, 5)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.deal_zone_coins (label, badge_text, icon_key, target_slug, enabled, sort_index)
SELECT v.label, v.badge_text, v.icon_key, v.target_slug, true, v.sort_index
FROM (VALUES
  ('Under ₹99', '₹99', 'price', 'under-99', 0),
  ('Limited Time', 'NOW', 'clock', 'this-hours-picks', 1),
  ('Combo', '2×', 'combo', 'combo-deals', 2),
  ('Big Savings', '50%', 'percent', 'exclusive', 3)
) AS v(label, badge_text, icon_key, target_slug, sort_index)
WHERE NOT EXISTS (SELECT 1 FROM public.deal_zone_coins);
