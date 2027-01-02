-- Refund approval: money for a cancelled or failed order is sent only after an
-- admin approves it (admin Refunds page).
--  * order_refund_jobs / trip_refunds gain approved_at, approved_by.
--  * The worker's claim functions skip unapproved jobs, except money captured
--    for a checkout that had already closed (or was switched to cash): that is
--    a charge for nothing and still goes back by itself.
--  * A trip refund whose amount grows needs approval again.
--  * Jobs that exist today are marked approved, so nothing in flight stops.
-- No worker or payment code changes.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';

ALTER TABLE public.order_refund_jobs ADD COLUMN IF NOT EXISTS approved_at timestamptz,
 ADD COLUMN IF NOT EXISTS approved_by text;
ALTER TABLE public.trip_refunds ADD COLUMN IF NOT EXISTS approved_at timestamptz,
 ADD COLUMN IF NOT EXISTS approved_by text;
UPDATE public.order_refund_jobs SET approved_at=now(), approved_by='system: before approvals' WHERE approved_at IS NULL;
UPDATE public.trip_refunds SET approved_at=now(), approved_by='system: before approvals' WHERE approved_at IS NULL;

CREATE OR REPLACE FUNCTION public.claim_order_refunds() RETURNS SETOF public.order_refund_jobs
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 RETURN QUERY WITH due AS(SELECT r.id FROM order_refund_jobs r WHERE r.status IN('queued','processing') AND r.next_attempt_at<=now()
  AND (r.lease_until IS NULL OR r.lease_until<now())
  AND (r.approved_at IS NOT NULL OR EXISTS(SELECT 1 FROM orders o WHERE o.id=r.order_id
   AND (coalesce(o.checkout_payment_rejected,false) OR o.payment_method='cod')))
  ORDER BY r.next_attempt_at,r.id LIMIT 20 FOR UPDATE SKIP LOCKED)
 UPDATE order_refund_jobs j SET lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',attempts=attempts+1
 FROM due WHERE j.id=due.id RETURNING j.*;
END $$;

CREATE OR REPLACE FUNCTION public.claim_trip_refunds() RETURNS SETOF public.trip_refunds
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 RETURN QUERY WITH due AS(SELECT t.id FROM trip_refunds t WHERE t.status IN('queued','processing') AND t.next_attempt_at<=now()
  AND (t.lease_until IS NULL OR t.lease_until<now())
  AND (t.approved_at IS NOT NULL OR EXISTS(SELECT 1 FROM orders o WHERE o.trip_id=t.trip_id
   AND (coalesce(o.checkout_payment_rejected,false) OR o.payment_method='cod')))
  ORDER BY t.next_attempt_at LIMIT 10 FOR UPDATE SKIP LOCKED)
 UPDATE trip_refunds r SET lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',attempts=attempts+1
 FROM due WHERE r.id=due.id RETURNING r.*;
END $$;

CREATE OR REPLACE FUNCTION public.reset_grown_trip_refund_approval() RETURNS trigger
LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
 NEW.approved_at:=NULL;
 NEW.approved_by:=NULL;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trip_refund_approval_reset ON public.trip_refunds;
CREATE TRIGGER trip_refund_approval_reset BEFORE UPDATE OF target_paise ON public.trip_refunds
 FOR EACH ROW WHEN (NEW.target_paise>OLD.target_paise) EXECUTE FUNCTION public.reset_grown_trip_refund_approval();

ALTER TABLE public.admin_order_actions DROP CONSTRAINT IF EXISTS admin_order_actions_action_check;
ALTER TABLE public.admin_order_actions ADD CONSTRAINT admin_order_actions_action_check CHECK (action IN (
 'assign_rider','unassign_rider','reassign_rider','cancel','advance_status',
 'reissue_delivery_code','trip_failure_refund','mark_complaint','clear_complaint','approve_refund'));

-- p_order is any order of a trip for a trip refund. p_expected_paise is the
-- amount the admin saw (still to be sent); a changed amount is refused.
CREATE OR REPLACE FUNCTION public.approve_refund(p_order uuid,p_admin_email text,p_expected_paise bigint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE o orders; t trip_refunds; j order_refund_jobs; amount bigint; who text:=lower(btrim(p_admin_email));
BEGIN
 SELECT * INTO o FROM orders WHERE id=p_order;
 IF NOT FOUND THEN RAISE EXCEPTION USING errcode='P0404',message='Order not found'; END IF;
 -- Same lock order as settlement, cancellation and the save functions.
 IF o.trip_id IS NOT NULL THEN
  PERFORM 1 FROM trips WHERE id=o.trip_id FOR UPDATE;
  PERFORM 1 FROM orders WHERE trip_id=o.trip_id ORDER BY id FOR UPDATE;
  SELECT * INTO t FROM trip_refunds WHERE trip_id=o.trip_id FOR UPDATE;
  IF NOT FOUND OR t.approved_at IS NOT NULL OR t.status NOT IN('queued','processing') THEN
   RAISE EXCEPTION USING errcode='P0409',message='This refund is not waiting for approval'; END IF;
  amount:=t.target_paise-t.refunded_paise;
 ELSE
  PERFORM 1 FROM orders WHERE id=o.id FOR UPDATE;
  SELECT * INTO j FROM order_refund_jobs WHERE order_id=o.id FOR UPDATE;
  IF NOT FOUND OR j.approved_at IS NOT NULL OR j.status NOT IN('queued','processing') THEN
   RAISE EXCEPTION USING errcode='P0409',message='This refund is not waiting for approval'; END IF;
  amount:=j.target_paise;
 END IF;
 IF p_expected_paise IS DISTINCT FROM amount THEN
  RAISE EXCEPTION USING errcode='P0409',message='The refund amount changed. Reload and check it before approving.'; END IF;
 PERFORM record_admin_order_action(o.id,o.trip_id,'approve_refund',NULL,amount::text,NULL,p_admin_email);
 IF o.trip_id IS NOT NULL THEN
  UPDATE trip_refunds SET approved_at=now(),approved_by=who,next_attempt_at=now(),updated_at=now() WHERE id=t.id;
 ELSE
  UPDATE order_refund_jobs SET approved_at=now(),approved_by=who,next_attempt_at=now(),updated_at=now() WHERE id=j.id;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.approve_refund(uuid,text,bigint),public.reset_grown_trip_refund_approval() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.approve_refund(uuid,text,bigint) TO service_role;

-- 109 plus: the admin typed and confirmed the amount, so it is approved.
CREATE OR REPLACE FUNCTION public.admin_approve_trip_failure_refund(p_order uuid,p_amount_paise bigint,p_admin_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE o orders; r trip_refunds;
BEGIN
 SELECT * INTO o FROM orders WHERE id=p_order;
 IF NOT FOUND THEN RAISE EXCEPTION USING errcode='P0404',message='Order not found'; END IF;
 IF o.trip_id IS NULL THEN RAISE EXCEPTION USING errcode='P0409',message='Not part of a trip; refund the order itself'; END IF;
 BEGIN
  PERFORM approve_failed_trip_refund(o.trip_id,p_amount_paise);
 EXCEPTION WHEN raise_exception THEN
  RAISE EXCEPTION USING errcode='P0409',message=CASE WHEN SQLERRM='Refund amount already frozen'
   THEN 'A different refund amount was already approved for this trip'
   ELSE 'This trip cannot take that refund: it must be failed, paid online, and the amount at most the trip total' END;
 END;
 UPDATE trip_refunds SET approved_at=coalesce(approved_at,now()),approved_by=coalesce(approved_by,lower(btrim(p_admin_email)))
  WHERE trip_id=o.trip_id;
 SELECT * INTO r FROM trip_refunds WHERE trip_id=o.trip_id;
 PERFORM record_admin_order_action(o.id,o.trip_id,'trip_failure_refund',NULL,p_amount_paise::text,NULL,p_admin_email);
 RETURN jsonb_build_object('trip_id',o.trip_id,'status',r.status,'target_paise',r.target_paise);
END $function$;
REVOKE ALL ON FUNCTION public.admin_approve_trip_failure_refund(uuid,bigint,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_approve_trip_failure_refund(uuid,bigint,text) TO service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';
