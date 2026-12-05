-- Fix for 20261205100000_store_money_ledger: retiring the weekly store
-- payout job deleted its scheduled_work row, but background_worker_ready()
-- (checked once at worker start) still required it, so every fresh worker
-- exited at boot. Store payouts are daily from the ledger now; the worker
-- needs only the rider payout and dispatch schedules.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE OR REPLACE FUNCTION public.background_worker_ready() RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $function$
 SELECT count(*)=2 AND to_regprocedure('public.expire_checkout_reservation_batch(integer)') IS NOT NULL
 FROM public.scheduled_work WHERE name IN ('weeklyRiderPayouts','riderDispatch');
$function$;
COMMIT;
