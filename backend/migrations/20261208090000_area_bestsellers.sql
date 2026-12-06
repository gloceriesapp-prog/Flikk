-- "Bestsellers in your area" (2026-12-08): a Home section under the Today
-- grid on the All tab. A title, a row of admin-made category tabs (name +
-- picture), and per tab up to 7 hand-picked products shown in one horizontal
-- row (no "See all"). The phone only gets products a store delivering to the
-- customer has (GET /browse/area-bestsellers); a tab with none is hidden.
-- Written by admin (service role) only; the backend reads it.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.area_shelf (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  title text NOT NULL DEFAULT 'Bestsellers in your area' CHECK (length(btrim(title)) BETWEEN 1 AND 60),
  enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.area_shelf (id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.area_shelf_tabs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 40),
  image_url text CHECK (image_url IS NULL OR (image_url ~ '^https://' AND length(image_url) <= 2000)),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS area_shelf_tabs_order ON public.area_shelf_tabs (sort_order, created_at) WHERE is_active;

CREATE TABLE IF NOT EXISTS public.area_shelf_products (
  tab_id uuid NOT NULL REFERENCES public.area_shelf_tabs(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (tab_id, product_id)
);
CREATE INDEX IF NOT EXISTS area_shelf_products_product ON public.area_shelf_products (product_id);

-- At most 7 products per tab (the row shows them all; no "See all").
CREATE OR REPLACE FUNCTION public.area_shelf_products_limit() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF (SELECT count(*) FROM area_shelf_products WHERE tab_id = NEW.tab_id) > 7 THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A tab can show at most 7 products';
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS area_shelf_products_limit ON public.area_shelf_products;
CREATE CONSTRAINT TRIGGER area_shelf_products_limit AFTER INSERT OR UPDATE ON public.area_shelf_products
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.area_shelf_products_limit();

-- Replace one tab's products in order (admin saves the whole list at once).
CREATE OR REPLACE FUNCTION public.set_area_shelf_products(p_tab uuid, p_products uuid[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF coalesce(array_length(p_products, 1), 0) > 7 THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A tab can show at most 7 products';
  END IF;
  DELETE FROM area_shelf_products WHERE tab_id = p_tab;
  INSERT INTO area_shelf_products (tab_id, product_id, sort_order)
  SELECT p_tab, id, ordinality FROM unnest(p_products) WITH ORDINALITY AS t(id, ordinality)
  ON CONFLICT DO NOTHING;
END $$;

ALTER TABLE public.area_shelf ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.area_shelf_tabs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.area_shelf_products ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.area_shelf, public.area_shelf_tabs, public.area_shelf_products FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.set_area_shelf_products(uuid, uuid[]), public.area_shelf_products_limit() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_area_shelf_products(uuid, uuid[]), public.area_shelf_products_limit() TO service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';
