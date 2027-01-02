-- A store can be added by name before its owner is known (admin "Add store"),
-- so products can be entered early. Without an owner it can never be live:
-- customers, orders and payouts only ever see stores that have one.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE public.stores ALTER COLUMN owner_user_id DROP NOT NULL;
ALTER TABLE public.stores DROP CONSTRAINT IF EXISTS stores_live_needs_owner;
ALTER TABLE public.stores ADD CONSTRAINT stores_live_needs_owner
  CHECK (owner_user_id IS NOT NULL OR NOT is_active);

COMMIT;
