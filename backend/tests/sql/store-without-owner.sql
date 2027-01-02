\set ON_ERROR_STOP on
-- Stores without an owner (migration 20261230160000). Disposable fresh
-- migration fixture only; everything is rolled back.
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated flikk_migrations_tests'; END IF; END $$;
BEGIN;
INSERT INTO public.zones(id,name,slug,is_active) VALUES('f3000000-0000-4000-8000-000000000001','Owner test','owner-test',true);
-- Two hidden stores may both wait for an owner.
INSERT INTO public.stores(id,zone_id,name,category,district,is_active) VALUES
 ('f3000000-0000-4000-8000-000000000002','f3000000-0000-4000-8000-000000000001','Waiting one','Bakery','',false),
 ('f3000000-0000-4000-8000-000000000003','f3000000-0000-4000-8000-000000000001','Waiting two','Bakery','',false);
-- Opening one does not take effect: the availability rule keeps it closed, and
-- the CHECK stands behind it.
UPDATE public.stores SET is_active=true WHERE id='f3000000-0000-4000-8000-000000000002';
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.stores WHERE owner_user_id IS NULL AND is_active) THEN
    RAISE EXCEPTION 'a store without an owner went live';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='stores_live_needs_owner' AND conrelid='public.stores'::regclass) THEN
    RAISE EXCEPTION 'stores_live_needs_owner is missing';
  END IF;
END $$;
ROLLBACK;
