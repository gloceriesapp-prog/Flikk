-- Ring until answered (2026-12-08). Partner builds that can loop an alarm for
-- a new order (apps/partner features/order-ring) register their push token
-- with rings: true; the merchant order worker then sends that device a
-- data-only push instead of a one-off notification. Every token save rewrites
-- it, so an older build on the same phone falls back to normal pushes.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS push_rings boolean NOT NULL DEFAULT false;
COMMIT;
NOTIFY pgrst, 'reload schema';
