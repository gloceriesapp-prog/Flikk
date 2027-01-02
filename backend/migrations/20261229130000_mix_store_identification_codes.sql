-- Mix the allocation order and remove leading-zero numbers: AD-4827 style.
-- One-time conversion of the initial sequential codes; UUID keys never change.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.stores IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF (SELECT last_value FROM public.store_identification_code_seq) > 6084000
     OR EXISTS (
       SELECT 1 FROM public.stores
       WHERE ((ascii(substr(store_code,1,1))-65)*26
         + ascii(substr(store_code,2,1))-65)*10000
         + substr(store_code,4,4)::integer NOT BETWEEN 1 AND 6084000
     ) THEN
    RAISE EXCEPTION 'Existing allocation exceeds the mixed store ID namespace.';
  END IF;
END;
$$;

CREATE FUNCTION public.store_identification_code_for_counter(counter bigint) RETURNS text
LANGUAGE plpgsql IMMUTABLE STRICT SET search_path = '' AS $$
DECLARE mixed bigint;
BEGIN
  IF counter NOT BETWEEN 1 AND 6084000 THEN
    RAISE EXCEPTION 'Store ID allocation is out of range.' USING ERRCODE = '22003';
  END IF;
  -- 104729 is coprime to 6084000, so this permutation cannot collide.
  -- IDs are public identifiers, not secrets or authentication credentials.
  mixed := ((counter - 1) * 104729 + 30827) % 6084000;
  RETURN pg_catalog.chr(65 + (mixed / 234000)::integer)
    || pg_catalog.chr(65 + ((mixed / 9000) % 26)::integer)
    || '-' || (1000 + mixed % 9000)::text;
END;
$$;
REVOKE ALL ON FUNCTION public.store_identification_code_for_counter(bigint)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.next_store_identification_code() RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  RETURN public.store_identification_code_for_counter(
    pg_catalog.nextval('public.store_identification_code_seq'::regclass));
END;
$$;
REVOKE ALL ON FUNCTION public.next_store_identification_code()
  FROM PUBLIC, anon, authenticated, service_role;
ALTER SEQUENCE public.store_identification_code_seq MAXVALUE 6084000 NO CYCLE;

-- The exclusive table lock makes this conversion atomic to all callers.
-- Temporarily remove uniqueness to allow swaps between old/new code values;
-- the bijection preserves distinctness and the constraint is restored below.
ALTER TABLE public.stores DISABLE TRIGGER stores_identification_code;
ALTER TABLE public.stores DROP CONSTRAINT stores_store_code_unique;
ALTER TABLE public.stores DROP CONSTRAINT stores_store_code_format;
UPDATE public.stores SET store_code = public.store_identification_code_for_counter(
  ((ascii(substr(store_code,1,1))-65)*26
    + ascii(substr(store_code,2,1))-65)*10000
    + substr(store_code,4,4)::integer);
ALTER TABLE public.stores
  ADD CONSTRAINT stores_store_code_format CHECK (store_code ~ '^[A-Z]{2}-[1-9][0-9]{3}$'),
  ADD CONSTRAINT stores_store_code_unique UNIQUE (store_code);
ALTER TABLE public.stores ENABLE TRIGGER stores_identification_code;
NOTIFY pgrst, 'reload schema';
COMMIT;
