-- Raw chicken is also filed under Non Veg in the existing catalogue.
-- Product-name matching is restricted to raw-meat categories, never groceries.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE OR REPLACE FUNCTION public.require_chicken_cut_options()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.category ~* '(^|[^a-z])chicken([^a-z]|$)'
    OR (btrim(NEW.category) ~* '^(non[[:space:]_-]*veg(etarian)?|meat([[:space:]]*(&|and)[[:space:]]*seafood)?|poultry)$'
      AND NEW.name ~* '(^|[^a-z])chicken([^a-z]|$)') THEN
    NEW.cut_options_enabled := true;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER products_require_chicken_cut_options ON public.products;
CREATE TRIGGER products_require_chicken_cut_options
BEFORE INSERT OR UPDATE OF name, category, cut_options_enabled ON public.products
FOR EACH ROW EXECUTE FUNCTION public.require_chicken_cut_options();
UPDATE public.products SET cut_options_enabled = true
WHERE NOT cut_options_enabled AND btrim(category) ~* '^(non[[:space:]_-]*veg(etarian)?|meat([[:space:]]*(&|and)[[:space:]]*seafood)?|poultry)$'
  AND name ~* '(^|[^a-z])chicken([^a-z]|$)';
COMMIT;
