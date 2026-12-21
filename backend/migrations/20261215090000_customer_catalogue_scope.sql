-- Reversible customer publication scope. Approval, stock and historical order
-- records remain independent. Scope is OFF until explicitly activated by Admin.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
ALTER TABLE public.products ADD COLUMN customer_visible boolean NOT NULL DEFAULT true;
CREATE TABLE public.customer_catalogue_scope (
 id boolean PRIMARY KEY DEFAULT true CHECK(id), enabled boolean NOT NULL DEFAULT false
);
INSERT INTO public.customer_catalogue_scope(id) VALUES(true);
CREATE TABLE public.customer_catalogue_selection (
 product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE
);
ALTER TABLE public.customer_catalogue_scope ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_catalogue_selection ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.customer_catalogue_scope,public.customer_catalogue_selection FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.customer_catalogue_scope,public.customer_catalogue_selection TO service_role;
CREATE FUNCTION public.enforce_customer_catalogue_visibility() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 NEW.customer_visible := NOT (SELECT enabled FROM customer_catalogue_scope WHERE id)
 OR (EXISTS(SELECT 1 FROM customer_catalogue_selection WHERE product_id=NEW.id)
 AND nullif(btrim(NEW.image_url),'') IS NOT NULL AND NEW.price>0);
 RETURN NEW;
END;
$$;
CREATE TRIGGER products_customer_visibility BEFORE INSERT OR UPDATE OF image_url,price,customer_visible ON public.products
FOR EACH ROW EXECUTE FUNCTION public.enforce_customer_catalogue_visibility();
CREATE FUNCTION public.set_customer_catalogue_scope(p_products uuid[]) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE n integer;
BEGIN
 IF p_products IS NOT NULL AND (cardinality(p_products)=0 OR cardinality(p_products)>1000 OR array_position(p_products,NULL) IS NOT NULL) THEN
 RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Select 1–1000 real products, or null to restore the full catalogue'; END IF;
 LOCK TABLE public.customer_catalogue_scope,public.customer_catalogue_selection IN EXCLUSIVE MODE;
 IF p_products IS NOT NULL AND EXISTS(SELECT 1 FROM unnest(p_products) x WHERE NOT EXISTS(SELECT 1 FROM products p WHERE p.id=x)) THEN
 RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='One or more selected products no longer exist'; END IF;
 DELETE FROM customer_catalogue_selection;
 IF p_products IS NOT NULL THEN INSERT INTO customer_catalogue_selection SELECT DISTINCT unnest(p_products); END IF;
 UPDATE customer_catalogue_scope SET enabled=p_products IS NOT NULL WHERE id;
 UPDATE products SET customer_visible=true;
 SELECT count(*) INTO n FROM products WHERE customer_visible;
 RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_customer_catalogue_visibility(),public.set_customer_catalogue_scope(uuid[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.set_customer_catalogue_scope(uuid[]) TO service_role;

-- Amend only the live discovery selectors, retaining installed fixes.
-- All existing keyset paging happens after publication filtering.
DO $scope$
DECLARE f record; definition text; changed integer:=0;
BEGIN
 FOR f IN SELECT p.oid,p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname=ANY(ARRAY[
 'browse_collection_ids','browse_customer_product_ids','customer_category_facets',
 'popular_customer_product_ids','repeat_purchase_candidates','store_product_page_ids',
 'store_category_facets','deal_customer_product_ids','home_pick_product_ids',
 'search_customer_product_matches','store_catalogue_page_ids','home_section_preview_ids']) LOOP
  definition:=pg_get_functiondef(f.oid);
  IF definition !~ 'p[.]approval_status[[:space:]]*=[[:space:]]*''approved''' THEN
   RAISE EXCEPTION 'Missing expected publication anchor in %',f.proname;
  END IF;
  definition:=regexp_replace(definition,
   '(p[.]approval_status[[:space:]]*=[[:space:]]*''approved'')',
   E'\\1 AND p.customer_visible','g');
  EXECUTE definition;
  changed:=changed+1;
 END LOOP;
 IF changed<>12 THEN RAISE EXCEPTION 'Expected 12 discovery selectors, found %',changed; END IF;
END;
$scope$;
NOTIFY pgrst, 'reload schema';
COMMIT;
