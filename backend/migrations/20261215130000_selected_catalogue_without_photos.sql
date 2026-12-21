-- User-requested full selected catalogue display, including photo-pending items.
-- Preserve the existing publication scope and function permissions.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $visibility$
DECLARE definition text;
BEGIN
 definition:=pg_get_functiondef('public.enforce_customer_catalogue_visibility()'::regprocedure);
 IF position($anchor$AND nullif(btrim(NEW.image_url),'') IS NOT NULL AND NEW.price>0$anchor$ IN definition)=0 THEN
  RAISE EXCEPTION 'Unexpected publication rule; review before patching';
 END IF;
 definition:=replace(definition,$anchor$AND nullif(btrim(NEW.image_url),'') IS NOT NULL AND NEW.price>0$anchor$,'AND NEW.price>0');
 EXECUTE definition;
END;
$visibility$;
COMMIT;
