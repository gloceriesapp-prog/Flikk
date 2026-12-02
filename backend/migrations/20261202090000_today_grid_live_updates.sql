-- Publish/on-off updates notify open customer apps. Draft versions are never
-- broadcast, and adding a publication does not grant direct client access.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $$
BEGIN
  IF to_regclass('public.today_grid_state') IS NULL THEN
    RAISE EXCEPTION 'Apply 20261128130000_today_grid.sql first';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND
     NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime'
       AND schemaname = 'public' AND tablename = 'today_grid_state') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.today_grid_state;
  END IF;
END $$;
COMMIT;
