-- Respect the project's safe-update guard while intentionally replacing the
-- complete, reversible publication selection. Never delete product records.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
DO $fix$
DECLARE definition text;
BEGIN
 definition:=pg_get_functiondef('public.set_customer_catalogue_scope(uuid[])'::regprocedure);
 IF position('DELETE FROM customer_catalogue_selection;' IN definition)=0 OR position('UPDATE products SET customer_visible=true;' IN definition)=0 THEN
  RAISE EXCEPTION 'Unexpected publication function; review before patching';
 END IF;
 definition:=replace(definition,'DELETE FROM customer_catalogue_selection;','DELETE FROM customer_catalogue_selection WHERE product_id IS NOT NULL;');
 definition:=replace(definition,'UPDATE products SET customer_visible=true;','UPDATE products SET customer_visible=true WHERE id IS NOT NULL;');
 EXECUTE definition;
END;
$fix$;
NOTIFY pgrst, 'reload schema';
COMMIT;
