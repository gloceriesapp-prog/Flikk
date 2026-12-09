BEGIN;
SET LOCAL lock_timeout='5s';
-- Minimal provider ledger evidence, never webhook payloads/customer/card data.
CREATE TABLE public.payment_capture_inbox (
 payment_id text PRIMARY KEY CHECK(payment_id ~ '^pay_[A-Za-z0-9]+$'),
 provider_order_id text CHECK(provider_order_id ~ '^order_[A-Za-z0-9]+$'),
 amount_paise bigint NOT NULL CHECK(amount_paise>0), currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
 state text NOT NULL DEFAULT 'unmatched' CHECK(state IN('unmatched','review','matched','resolved')),
 reason text NOT NULL CHECK(reason IN('checkout_missing','capture_mismatch','extra_capture','capture_accepted','late_capture_refunding')),
 source text NOT NULL CHECK(source IN('webhook','ledger')), target_kind text CHECK(target_kind IN('order','trip')),
 target_id uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), resolution_reference text
);
CREATE INDEX payment_capture_review ON public.payment_capture_inbox(created_at) WHERE state IN('unmatched','review');
ALTER TABLE public.payment_capture_inbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_capture_inbox FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.payment_capture_inbox TO service_role;
CREATE TABLE public.payment_reconciliation_cursor (
 id boolean PRIMARY KEY DEFAULT true CHECK(id), window_start timestamptz NOT NULL DEFAULT now()-interval '72 hours',
 window_end timestamptz, page_offset integer NOT NULL DEFAULT 0 CHECK(page_offset>=0),
 lease_token uuid, lease_until timestamptz, last_success_at timestamptz
);
INSERT INTO public.payment_reconciliation_cursor(id) VALUES(true);
ALTER TABLE public.payment_reconciliation_cursor ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_reconciliation_cursor FROM PUBLIC,anon,authenticated;
GRANT SELECT,UPDATE ON public.payment_reconciliation_cursor TO service_role;
CREATE FUNCTION public.claim_payment_ledger_page() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE c payment_reconciliation_cursor;
BEGIN
 SELECT * INTO c FROM payment_reconciliation_cursor WHERE id AND (lease_until IS NULL OR lease_until<now()) FOR UPDATE SKIP LOCKED;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE payment_reconciliation_cursor SET window_end=coalesce(window_end,now()-interval '2 minutes'),lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes'
 WHERE id RETURNING * INTO c;
 RETURN jsonb_build_object('from',floor(extract(epoch FROM c.window_start)),'to',floor(extract(epoch FROM c.window_end)),'offset',c.page_offset,'token',c.lease_token);
END $$;
CREATE FUNCTION public.finish_payment_ledger_page(p_token uuid,p_offset integer,p_count integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_token IS NULL OR p_count IS NULL OR p_offset IS NULL OR p_count<0 OR p_count>100 OR p_offset<0 THEN RAISE EXCEPTION 'Invalid ledger page'; END IF;
 UPDATE payment_reconciliation_cursor SET
 window_start=CASE WHEN p_count<100 THEN window_end-interval '72 hours' ELSE window_start END,
 window_end=CASE WHEN p_count<100 THEN NULL ELSE window_end END,
 page_offset=CASE WHEN p_count<100 THEN 0 ELSE page_offset+100 END,
 last_success_at=now(),lease_until=NULL,lease_token=NULL
 WHERE id AND lease_token=p_token AND lease_until>now() AND page_offset=p_offset;
 RETURN FOUND;
END $$;
CREATE FUNCTION public.renew_payment_ledger_page(p_token uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 UPDATE payment_reconciliation_cursor SET lease_until=now()+interval '2 minutes' WHERE id AND lease_token=p_token AND lease_until>now();
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.renew_payment_ledger_page(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.renew_payment_ledger_page(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.claim_payment_ledger_page(),public.finish_payment_ledger_page(uuid,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_payment_ledger_page(),public.finish_payment_ledger_page(uuid,integer,integer) TO service_role;
INSERT INTO public.scheduled_work(name,interval_seconds,catch_up,next_run_at) VALUES('paymentReconciliation',300,false,now())
 ON CONFLICT(name) DO NOTHING;
CREATE FUNCTION public.resolve_payment_capture(p_payment_id text,p_reference text,p_admin_email text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_reference IS NULL OR length(trim(p_reference)) NOT BETWEEN 4 AND 64 OR nullif(trim(p_admin_email),'') IS NULL THEN RAISE EXCEPTION 'Investigation reference required'; END IF;
 PERFORM 1 FROM payment_capture_inbox WHERE payment_id=p_payment_id AND state IN('unmatched','review') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Capture is not awaiting review'; END IF;
 UPDATE payment_capture_inbox SET state='resolved',resolution_reference=trim(p_reference),updated_at=now() WHERE payment_id=p_payment_id;
 PERFORM record_admin_control('payment_incident_resolved',p_payment_id,jsonb_build_object('source','payment_capture_inbox','reference',trim(p_reference)),p_admin_email);
END $$;
REVOKE ALL ON FUNCTION public.resolve_payment_capture(text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_payment_capture(text,text,text) TO service_role;
COMMIT;
