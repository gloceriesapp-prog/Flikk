-- Payments audit F8 follow-up: riders holds Aadhaar, bank account, UPI and
-- home address. RLS already limits a session to its own row, but no app
-- reads riders or rider_payouts directly (the rider app uses the API), so a
-- stolen rider session should not reach them either. Same rule as the money
-- tables in 20261205090000.
BEGIN;
SET LOCAL lock_timeout = '5s';
REVOKE ALL ON public.riders, public.rider_payouts FROM anon, authenticated;
COMMIT;
