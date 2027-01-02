-- New mixed LL-12345-6789 order references; existing references never change.
-- Freeze the presentation packing reminder at acceptance (non-veg 35, other 5).
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE SEQUENCE public.order_identification_seq AS bigint MINVALUE 1 MAXVALUE 547560000000 NO CYCLE;
ALTER SEQUENCE public.order_identification_seq OWNED BY public.orders.order_number;
REVOKE ALL ON SEQUENCE public.order_identification_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SEQUENCE public.order_identification_seq TO service_role;

-- Coprime affine permutation over 26^2 * 90000 * 9000 allocations. Numeric
-- intermediate prevents bigint overflow. Cosmetic mixing, never an auth token.
CREATE FUNCTION public.order_identification_code_for(p_n bigint)
RETURNS text LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
DECLARE mixed bigint; letters integer; digits bigint;
BEGIN
 IF p_n IS NULL OR p_n < 1 OR p_n > 547560000000 THEN
  RAISE EXCEPTION USING ERRCODE='22003', MESSAGE='Order identification capacity exceeded';
 END IF;
 mixed := mod((p_n - 1)::numeric * 104729000003 + 2774444394, 547560000000)::bigint;
 letters := (mixed / 810000000)::integer;
 digits := mixed % 810000000;
 RETURN chr(65 + letters / 26) || chr(65 + letters % 26) || '-'
   || (10000 + digits / 9000)::text || '-' || (1000 + digits % 9000)::text;
END $$;
REVOKE ALL ON FUNCTION public.order_identification_code_for(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.order_identification_code_for(bigint) TO service_role;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_number_format;
ALTER TABLE public.orders ADD CONSTRAINT orders_order_number_format
 CHECK (order_number ~ '^GLO-[0-9]{4}-[0-9]{4}$' OR order_number ~ '^[A-Z]{2}-[1-9][0-9]{4}-[1-9][0-9]{3}$');
ALTER TABLE public.orders ALTER COLUMN order_number SET DEFAULT
 public.order_identification_code_for(nextval('public.order_identification_seq'::regclass));
-- Keep the existing unique constraint and all old IDs/sequence values intact.

ALTER TABLE public.orders ADD COLUMN packing_reminder_minutes smallint
 CHECK (packing_reminder_minutes IN (5,35));
REVOKE INSERT(packing_reminder_minutes), UPDATE(packing_reminder_minutes)
 ON public.orders FROM anon, authenticated;

CREATE FUNCTION public.snapshot_order_packing_reminder()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 -- An already-accepted import has no line items at INSERT time. Leave its
 -- snapshot unknown so legacy metadata fallback can classify it after import.
 IF TG_OP='INSERT' THEN NEW.packing_reminder_minutes:=NULL; RETURN NEW; END IF;
 IF OLD.packing_reminder_minutes IS NOT NULL THEN
  IF NEW.packing_reminder_minutes IS DISTINCT FROM OLD.packing_reminder_minutes THEN
   RAISE EXCEPTION USING ERRCODE='23514', MESSAGE='Packing reminder snapshot is immutable';
  END IF;
  RETURN NEW;
 END IF;
 IF NEW.accepted_at IS NOT NULL AND OLD.accepted_at IS NULL THEN
  NEW.packing_reminder_minutes := CASE WHEN EXISTS (
   SELECT 1 FROM public.order_items i JOIN public.products p ON p.id=i.product_id
    WHERE i.order_id=NEW.id AND p.is_veg IS FALSE
  ) THEN 35 ELSE 5 END;
 ELSE
  -- Historical accepted rows stay null; legacy readers use catalogue metadata.
  NEW.packing_reminder_minutes := NULL;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.snapshot_order_packing_reminder() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.snapshot_order_packing_reminder() TO service_role;
-- Run after orders_store_visible_at, which accepts older clients' direct pack.
CREATE TRIGGER zz_orders_packing_reminder BEFORE INSERT OR UPDATE OF accepted_at,status,packing_reminder_minutes
 ON public.orders FOR EACH ROW EXECUTE FUNCTION public.snapshot_order_packing_reminder();

NOTIFY pgrst, 'reload schema';
COMMIT;
