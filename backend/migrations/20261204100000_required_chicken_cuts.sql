-- Keep existing and future chicken catalogue rows compatible with clients
-- that send explicit cuts. No product-name matching or historical order edits.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE OR REPLACE FUNCTION public.require_chicken_cut_options()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.category ~* '(^|[^a-z])chicken([^a-z]|$)' THEN
    NEW.cut_options_enabled := true;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER products_require_chicken_cut_options
BEFORE INSERT OR UPDATE OF category, cut_options_enabled ON public.products
FOR EACH ROW EXECUTE FUNCTION public.require_chicken_cut_options();
UPDATE public.products SET cut_options_enabled = true
WHERE category ~* '(^|[^a-z])chicken([^a-z]|$)' AND NOT cut_options_enabled;
COMMIT;
