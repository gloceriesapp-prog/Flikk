-- Follow-up to 20261205090000_money_lockdown: that revoked reads and writes;
-- payouts and rider_earnings still carried TRUNCATE / REFERENCES / TRIGGER
-- for anon and authenticated from the project's default grants. No client
-- needs any privilege on these money tables.
BEGIN;
SET LOCAL lock_timeout = '5s';
REVOKE ALL ON public.orders, public.order_items, public.trips, public.payouts, public.rider_earnings FROM anon, authenticated;
COMMIT;
