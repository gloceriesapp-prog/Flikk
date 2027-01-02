-- Permanent, human-readable store identifiers. Keep UUID primary keys and
-- references unchanged; allocate short codes centrally for every insert path.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE SEQUENCE public.store_identification_code_seq
  AS bigint MINVALUE 1 MAXVALUE 6759999 START WITH 1 NO CYCLE;
REVOKE ALL ON SEQUENCE public.store_identification_code_seq FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.next_store_identification_code() RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE n bigint;
BEGIN
  -- nextval is atomic across concurrent approvals and admin-created stores.
  -- AA-0001 through ZZ-9999; exhaustion fails instead of recycling a code.
  n := pg_catalog.nextval('public.store_identification_code_seq'::regclass);
  RETURN pg_catalog.chr(65 + (n / 260000)::integer)
    || pg_catalog.chr(65 + ((n / 10000) % 26)::integer)
    || '-' || pg_catalog.lpad((n % 10000)::text, 4, '0');
END;
$$;
REVOKE ALL ON FUNCTION public.next_store_identification_code() FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE public.stores ADD COLUMN store_code text;
UPDATE public.stores SET store_code = public.next_store_identification_code();
ALTER TABLE public.stores
  ALTER COLUMN store_code SET NOT NULL,
  ADD CONSTRAINT stores_store_code_format CHECK (store_code ~ '^[A-Z]{2}-[0-9]{4}$'),
  ADD CONSTRAINT stores_store_code_unique UNIQUE (store_code);

CREATE FUNCTION public.enforce_store_identification_code() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.store_code IS NOT NULL THEN
      RAISE EXCEPTION 'Store ID is assigned automatically.' USING ERRCODE = '22023';
    END IF;
    NEW.store_code := public.next_store_identification_code();
  ELSIF NEW.store_code IS DISTINCT FROM OLD.store_code THEN
    RAISE EXCEPTION 'Store ID cannot be changed.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_store_identification_code() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER stores_identification_code
  BEFORE INSERT OR UPDATE OF store_code ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.enforce_store_identification_code();

COMMENT ON COLUMN public.stores.store_code IS
  'Permanent unique human-readable ID, allocated by the database. UUID remains the relational key.';
NOTIFY pgrst, 'reload schema';
COMMIT;
