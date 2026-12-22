-- Push the store when its payout is recorded (payments audit B5). One outbox
-- row per recipient (owner + active staff, same rule as new-order alerts),
-- written in the same transaction as the payout, sent by the worker queue
-- storePayoutPush. The push carries the amount and the UTR's last 4 only.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.store_payout_push_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_id uuid NOT NULL REFERENCES public.store_payouts(id),
  store_id uuid NOT NULL REFERENCES public.stores(id),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','sent','failed','skipped')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_token uuid,
  lease_until timestamptz,
  last_error text CHECK (last_error IS NULL OR length(last_error) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE (payout_id, user_id)
);
CREATE INDEX store_payout_push_due ON public.store_payout_push_outbox(next_attempt_at) WHERE state = 'pending';
ALTER TABLE public.store_payout_push_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.store_payout_push_outbox FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.store_payout_push_outbox TO service_role;

CREATE OR REPLACE FUNCTION public.enqueue_store_payout_push() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.store_payout_push_outbox(payout_id, store_id, user_id)
  SELECT NEW.id, NEW.store_id, u.id FROM public.users u
  WHERE u.is_approved AND u.role = 'store_owner' AND NOT coalesce(u.partner_suspended, false) AND (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = NEW.store_id AND s.owner_user_id = u.id)
    OR EXISTS (SELECT 1 FROM public.store_memberships m WHERE m.store_id = NEW.store_id AND m.user_id = u.id AND m.is_active))
  ON CONFLICT (payout_id, user_id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER store_payouts_push AFTER INSERT ON public.store_payouts
  FOR EACH ROW EXECUTE FUNCTION public.enqueue_store_payout_push();

-- Claim due rows with a 2-minute lease. No device token yet: retried later.
CREATE OR REPLACE FUNCTION public.claim_store_payout_push(p_limit integer DEFAULT 20)
RETURNS TABLE(id uuid, payout_id uuid, user_id uuid, lease_token uuid, attempts integer, token text, amount_paise bigint, utr_last4 text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  RETURN QUERY
  WITH due AS (
    SELECT q.id FROM public.store_payout_push_outbox q
    WHERE q.state = 'pending' AND q.next_attempt_at <= now() AND (q.lease_until IS NULL OR q.lease_until < now())
    ORDER BY q.next_attempt_at, q.id LIMIT greatest(1, least(p_limit, 50)) FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE public.store_payout_push_outbox q SET lease_token = gen_random_uuid(), lease_until = now() + interval '2 minutes',
      attempts = q.attempts + 1
    FROM due WHERE q.id = due.id RETURNING q.*
  )
  SELECT c.id, c.payout_id, c.user_id, c.lease_token, c.attempts, u.expo_push_token, p.amount_paise, right(p.utr, 4)
  FROM claimed c JOIN public.users u ON u.id = c.user_id JOIN public.store_payouts p ON p.id = c.payout_id;
END $$;

-- 'sent' | 'retry' (backs off, gives up after 6 tries) | 'failed'.
CREATE OR REPLACE FUNCTION public.finish_store_payout_push(p_id uuid, p_lease uuid, p_outcome text, p_error text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_outcome NOT IN ('sent','retry','failed') THEN RAISE EXCEPTION 'Invalid outcome'; END IF;
  UPDATE public.store_payout_push_outbox q SET
    state = CASE WHEN p_outcome = 'sent' THEN 'sent' WHEN p_outcome = 'failed' OR q.attempts >= 6 THEN 'failed' ELSE 'pending' END,
    next_attempt_at = now() + make_interval(mins => 2 * q.attempts),
    completed_at = CASE WHEN p_outcome = 'sent' OR p_outcome = 'failed' OR q.attempts >= 6 THEN now() END,
    last_error = left(p_error, 300), lease_token = NULL, lease_until = NULL
  WHERE q.id = p_id AND q.lease_token = p_lease;
END $$;

REVOKE ALL ON FUNCTION public.enqueue_store_payout_push(), public.claim_store_payout_push(integer),
  public.finish_store_payout_push(uuid,uuid,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_store_payout_push(integer), public.finish_store_payout_push(uuid,uuid,text,text) TO service_role;
COMMIT;
