-- Preserve meat-only preparation times and chicken cut options after the
-- category rename. Existing function ownership and permissions stay intact.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE OR REPLACE FUNCTION public.is_meat_delivery_product(category text,name text) RETURNS boolean
 LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT coalesce(CASE WHEN btrim(category) ~* '^meat,[[:space:]]*poultry[[:space:]]*&[[:space:]]*seafood$'
 THEN name ~* '(^|[^a-z])(chicken|mutton|goat|lamb|beef|pork|duck|turkey|poultry)([^a-z]|$)'
 ELSE category ~* '(^|[^a-z])(chicken|mutton|goat|lamb|beef|pork|duck|turkey|poultry)([^a-z]|$)'
  OR btrim(category) ~* '^meat$'
  OR (btrim(category) ~* '^(non[[:space:]_-]*veg(etarian)?|meat[[:space:]]*(&|and)[[:space:]]*(fish|seafood))$'
   AND name ~* '(^|[^a-z])(chicken|mutton|goat|lamb|beef|pork|duck|turkey|poultry)([^a-z]|$)') END,false);
$$;
CREATE OR REPLACE FUNCTION public.require_chicken_cut_options()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.category ~* '(^|[^a-z])chicken([^a-z]|$)'
 OR (btrim(NEW.category) ~* '^(non[[:space:]_-]*veg(etarian)?|meat([[:space:]]*(&|and)[[:space:]]*seafood)?|meat,[[:space:]]*poultry[[:space:]]*&[[:space:]]*seafood|poultry)$'
  AND NEW.name ~* '(^|[^a-z])chicken([^a-z]|$)') THEN
  NEW.cut_options_enabled:=true;
 END IF;
 RETURN NEW;
END;
$$;
COMMIT;
