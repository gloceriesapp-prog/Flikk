-- The deploy workflow asks which of the release's migrations the database has
-- not recorded (backend/scripts/check-applied-migrations.mjs). The ledger lives
-- in the private ops schema, so the answer comes through one function that only
-- the service role can call. Without a ledger every file counts as missing.
BEGIN;
SET LOCAL lock_timeout='5s';

CREATE OR REPLACE FUNCTION public.missing_migrations(p_files text[]) RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE missing text[];
BEGIN
  IF pg_catalog.to_regclass('ops.applied_migrations') IS NULL THEN RETURN p_files; END IF;
  EXECUTE 'SELECT coalesce(pg_catalog.array_agg(f ORDER BY f), ''{}'') FROM pg_catalog.unnest($1) f
             WHERE NOT EXISTS (SELECT 1 FROM ops.applied_migrations a WHERE a.file = f)'
    INTO missing USING p_files;
  RETURN missing;
END $$;
REVOKE ALL ON FUNCTION public.missing_migrations(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.missing_migrations(text[]) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
