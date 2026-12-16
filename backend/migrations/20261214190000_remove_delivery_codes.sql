-- Doorstep delivery code removed (owner decision 2026-12-14). Riders already
-- finish a delivery with one slide (complete_rider_delivery, migration
-- 20261204130000), so the code no longer proves anything and the customer
-- app no longer shows it.
--
-- 1. The orders trigger keeps clearing the legacy orders.delivery_otp column
--    (so no old client or SELECT * ever shows a value) but stops issuing a
--    new code when an order goes out for delivery.
-- 2. Codes still open are marked used, so customer_delivery_codes() returns
--    nothing and older customer app builds stop showing a code.
--
-- Kept on purpose, unused: the delivery_codes and delivery_code_resets
-- tables, the orders.delivery_otp column, and the old functions
-- (complete_verified_delivery, customer_delivery_codes, reissue and
-- admin_reissue_delivery_code, prune_delivery_codes). Dropping them is not
-- needed to stop the feature, and older rider builds may still call
-- complete_verified_delivery. The prune job empties delivery_codes over time.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.protect_delivery_code() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 NEW.delivery_otp:=null; -- legacy column stays empty; no code is issued
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_delivery_code() FROM PUBLIC,anon,authenticated;

UPDATE public.delivery_codes SET consumed_at=now() WHERE consumed_at IS NULL;

COMMIT;
