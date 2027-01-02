-- Item-shortage attempts share the existing refund workers/provider transport.
-- Each attempt owns one immutable amount/key; payment-wide reservations cap
-- concurrent shortage, cancellation and manually recorded refunds together.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
CREATE TABLE public.fulfilment_refund_attempts(
 id uuid PRIMARY KEY REFERENCES public.fulfilment_adjustments(id),order_id uuid NOT NULL REFERENCES public.orders(id),
 scope_kind text NOT NULL CHECK(scope_kind IN('order','trip')),scope_id uuid NOT NULL,payment_id text NOT NULL,
 captured_paise bigint NOT NULL CHECK(captured_paise>0),amount_paise bigint NOT NULL CHECK(amount_paise>0 AND amount_paise<=captured_paise),
 request_key uuid NOT NULL DEFAULT gen_random_uuid(),request_paise bigint,
 status text NOT NULL DEFAULT 'queued' CHECK(status IN('queued','processing','completed','failed','manual_required','superseded')),
 provider_refund_id text,lease_token uuid,lease_until timestamptz,attempts integer NOT NULL DEFAULT 0,
 next_attempt_at timestamptz NOT NULL DEFAULT now(),last_error text,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(request_paise IS NULL OR request_paise=amount_paise));
CREATE INDEX fulfilment_refund_order ON public.fulfilment_refund_attempts(order_id);
CREATE INDEX fulfilment_refund_payment ON public.fulfilment_refund_attempts(payment_id);
CREATE INDEX fulfilment_refund_due ON public.fulfilment_refund_attempts(next_attempt_at) WHERE status IN('queued','processing');
CREATE TABLE public.refund_payment_reservations(
 payment_id text NOT NULL,request_key uuid NOT NULL,amount_paise bigint NOT NULL CHECK(amount_paise>0),
 captured_paise bigint NOT NULL CHECK(captured_paise>=amount_paise),
 status text NOT NULL DEFAULT 'active' CHECK(status IN('active','completed','released')),
 provider_refund_id text,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(payment_id,request_key));
ALTER TABLE public.fulfilment_refund_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refund_payment_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fulfilment_refund_attempts,public.refund_payment_reservations FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.fulfilment_refund_attempts,public.refund_payment_reservations TO service_role;
CREATE FUNCTION public.protect_refund_reservation() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF TG_OP='DELETE' OR NEW.amount_paise<>OLD.amount_paise OR NEW.captured_paise<>OLD.captured_paise OR NEW.payment_id<>OLD.payment_id OR NEW.request_key<>OLD.request_key THEN RAISE EXCEPTION 'Refund reservation is immutable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER refund_reservation_immutable BEFORE UPDATE OR DELETE ON public.refund_payment_reservations FOR EACH ROW EXECUTE FUNCTION public.protect_refund_reservation();
CREATE FUNCTION public.protect_fulfilment_refund_amount() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF TG_OP='DELETE' OR NEW.amount_paise<>OLD.amount_paise OR NEW.captured_paise<>OLD.captured_paise OR NEW.payment_id<>OLD.payment_id OR NEW.order_id<>OLD.order_id OR NEW.scope_id<>OLD.scope_id THEN RAISE EXCEPTION 'Refund attempt amount is immutable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER fulfilment_refund_amount_immutable BEFORE UPDATE OR DELETE ON public.fulfilment_refund_attempts FOR EACH ROW EXECUTE FUNCTION public.protect_fulfilment_refund_amount();
CREATE FUNCTION public.reserve_refund_payment(p_payment text,p_key uuid,p_amount bigint,p_captured bigint) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE existing public.refund_payment_reservations; reserved bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_payment,791));
 SELECT * INTO existing FROM public.refund_payment_reservations WHERE payment_id=p_payment AND request_key=p_key;
 IF FOUND THEN
  IF existing.amount_paise<>p_amount OR existing.captured_paise<>p_captured OR existing.status='released' THEN RAISE EXCEPTION 'Refund reservation conflict'; END IF;
  RETURN;
 END IF;
 SELECT coalesce(sum(amount_paise),0) INTO reserved FROM public.refund_payment_reservations WHERE payment_id=p_payment AND status<>'released';
 IF p_amount IS NULL OR p_amount<=0 OR p_amount+reserved>p_captured THEN RAISE EXCEPTION 'Refund payment capacity reserved; reconcile before retry'; END IF;
 INSERT INTO public.refund_payment_reservations(payment_id,request_key,amount_paise,captured_paise) VALUES(p_payment,p_key,p_amount,p_captured);
END $$;
CREATE FUNCTION public.enqueue_fulfilment_refund(p_adjustment uuid) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.fulfilment_adjustments; o public.orders; payment text; captured bigint; provider text;
BEGIN
 SELECT * INTO STRICT a FROM public.fulfilment_adjustments WHERE id=p_adjustment;
 SELECT * INTO STRICT o FROM public.orders WHERE id=a.order_id;
 IF o.payment_method<>'online' OR a.refund_paise=0 THEN RETURN; END IF;
 IF o.trip_id IS NULL THEN payment:=o.provider_payment_id; captured:=round(o.total*100)::bigint; provider:=o.payment_provider;
 ELSE SELECT provider_payment_id,round(total*100)::bigint,payment_provider INTO payment,captured,provider FROM public.trips WHERE id=o.trip_id; END IF;
 IF payment IS NULL THEN RAISE EXCEPTION 'Captured payment missing'; END IF;
 INSERT INTO public.fulfilment_refund_attempts(id,order_id,scope_kind,scope_id,payment_id,captured_paise,amount_paise,status)
 VALUES(a.id,o.id,a.scope_kind,a.scope_id,payment,captured,a.refund_paise,CASE WHEN provider='razorpay' THEN 'queued' ELSE 'manual_required' END) ON CONFLICT(id) DO NOTHING;
END $$;
CREATE FUNCTION public.claim_fulfilment_refunds(p_limit integer DEFAULT 25) RETURNS SETOF public.fulfilment_refund_attempts
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid batch limit'; END IF;
 -- Cancellation is fenced in save_fulfilment_refund before request freeze.
 -- Claims never update owning order rows while holding attempt row locks.
 RETURN QUERY WITH candidates AS (
  SELECT id FROM public.fulfilment_refund_attempts WHERE status IN('queued','processing') AND next_attempt_at<=now()
   AND (lease_until IS NULL OR lease_until<now()) ORDER BY created_at,id LIMIT p_limit FOR UPDATE SKIP LOCKED
 ) UPDATE public.fulfilment_refund_attempts a SET lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes',attempts=attempts+1
 FROM candidates c WHERE a.id=c.id RETURNING a.*;
END $$;
CREATE FUNCTION public.save_fulfilment_refund(p_id uuid,p_lease uuid,p_patch jsonb) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.fulfilment_refund_attempts; o public.orders; state text; amount bigint;
BEGIN
 SELECT * INTO a FROM public.fulfilment_refund_attempts WHERE id=p_id;
 IF NOT FOUND THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(a.payment_id,791));
 SELECT * INTO o FROM public.orders WHERE id=a.order_id;
 PERFORM pg_advisory_xact_lock(hashtextextended(coalesce(o.trip_id,o.id)::text,790));
 IF o.trip_id IS NOT NULL THEN PERFORM 1 FROM public.trips WHERE id=o.trip_id FOR UPDATE; END IF;
 PERFORM 1 FROM public.orders WHERE id=o.id OR (o.trip_id IS NOT NULL AND trip_id=o.trip_id) ORDER BY id FOR UPDATE;
 SELECT * INTO a FROM public.fulfilment_refund_attempts WHERE id=p_id AND lease_token=p_lease FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF p_patch ? 'request_paise' THEN
  amount:=(p_patch->>'request_paise')::bigint;
  IF amount<>a.amount_paise THEN RAISE EXCEPTION 'Refund amount mismatch'; END IF;
  IF a.request_paise IS NULL AND ((o.trip_id IS NULL AND o.status='cancelled') OR EXISTS(SELECT 1 FROM public.trips WHERE id=o.trip_id AND status='cancelled')) THEN
   UPDATE public.fulfilment_refund_attempts SET status='superseded',lease_token=NULL,lease_until=NULL,updated_at=now() WHERE id=a.id; RETURN false;
  END IF;
  PERFORM public.reserve_refund_payment(a.payment_id,a.request_key,amount,a.captured_paise);
 END IF;
 state:=coalesce(p_patch->>'status',a.status);
 UPDATE public.fulfilment_refund_attempts SET request_paise=coalesce(amount,request_paise),status=state,
  provider_refund_id=coalesce(p_patch->>'provider_refund_id',provider_refund_id),last_error=p_patch->>'last_error',
  lease_token=CASE WHEN coalesce((p_patch->>'release')::boolean,false) THEN NULL ELSE lease_token END,
  lease_until=CASE WHEN coalesce((p_patch->>'release')::boolean,false) THEN NULL ELSE lease_until END,
  next_attempt_at=coalesce((p_patch->>'next_attempt_at')::timestamptz,now()+interval '1 minute'),updated_at=now()
 WHERE id=a.id;
 IF state IN('completed','failed') THEN UPDATE public.refund_payment_reservations SET status=CASE WHEN state='completed' THEN 'completed' ELSE 'released' END,
  provider_refund_id=coalesce(p_patch->>'provider_refund_id',provider_refund_id) WHERE payment_id=a.payment_id AND request_key=a.request_key; END IF;
 IF state IS DISTINCT FROM a.status AND state IN('processing','completed','failed','manual_required') THEN
  INSERT INTO public.customer_notifications(customer_id,order_id,trip_id,event,title,body) VALUES(o.customer_id,o.id,o.trip_id,
   'item_refund:'||a.id||':'||state,CASE WHEN state='completed' THEN 'Item refund completed' ELSE 'Item refund update' END,
   CASE WHEN state='completed' THEN 'Your item refund of ₹'||to_char(a.amount_paise/100.0,'FM999999990.00')||' has been processed to your original payment method.'
    WHEN state IN('failed','manual_required') THEN 'Your item refund needs attention. We still owe this refund; open My refunds for updates.'
    ELSE 'Your item refund is processing. Open My refunds for the latest status.' END) ON CONFLICT(order_id,event) DO NOTHING;
 END IF;
 RETURN true;
END $$;

-- Extend the existing order worker's claim to drain item attempts too. No
-- provider transport or independent worker schedule is introduced.
ALTER FUNCTION public.claim_order_refunds() RENAME TO claim_order_refunds_before_fulfilment;
CREATE FUNCTION public.claim_order_refunds() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE legacy jsonb; item_jobs jsonb;
BEGIN
 SELECT coalesce(jsonb_agg(to_jsonb(j)),'[]') INTO legacy FROM public.claim_order_refunds_before_fulfilment() j;
 SELECT coalesce(jsonb_agg(to_jsonb(j)||jsonb_build_object('fulfilment_refund',true)),'[]') INTO item_jobs FROM public.claim_fulfilment_refunds(25) j;
 RETURN legacy||item_jobs;
END $$;
-- Reserve legacy/full refunds under the same payment lock BEFORE the old
-- save functions lock order rows and freeze provider request bodies.
ALTER FUNCTION public.save_order_refund(uuid,uuid,jsonb) RENAME TO save_order_refund_before_fulfilment;
CREATE FUNCTION public.save_order_refund(p_id uuid,p_lease uuid,p_patch jsonb) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j public.order_refund_jobs; captured bigint; ok boolean;
BEGIN
 SELECT * INTO j FROM public.order_refund_jobs WHERE id=p_id AND lease_token=p_lease;
 IF NOT FOUND THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(j.payment_id,791));
 PERFORM pg_advisory_xact_lock(hashtextextended((SELECT coalesce(trip_id,id)::text FROM public.orders WHERE id=j.order_id),790));
 IF p_patch ? 'request_paise' THEN
  SELECT round(total*100)::bigint INTO captured FROM public.orders WHERE id=j.order_id;
  PERFORM public.reserve_refund_payment(j.payment_id,j.request_key,(p_patch->>'request_paise')::bigint,captured);
 END IF;
 ok:=public.save_order_refund_before_fulfilment(p_id,p_lease,p_patch);
 IF ok AND p_patch->>'status' IN('completed','failed') THEN
  UPDATE public.refund_payment_reservations SET status=CASE WHEN p_patch->>'status'='completed' THEN 'completed' ELSE 'released' END
   WHERE payment_id=j.payment_id AND request_key=j.request_key;
 END IF;
 RETURN ok;
END $$;
ALTER FUNCTION public.save_trip_refund(uuid,uuid,jsonb) RENAME TO save_trip_refund_before_fulfilment;
CREATE FUNCTION public.save_trip_refund(p_id uuid,p_lease uuid,p_patch jsonb) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j public.trip_refunds; captured bigint; ok boolean;
BEGIN
 SELECT * INTO j FROM public.trip_refunds WHERE id=p_id AND lease_token=p_lease;
 IF NOT FOUND THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(j.payment_id,791));
 PERFORM pg_advisory_xact_lock(hashtextextended(j.trip_id::text,790));
 IF p_patch ? 'request_paise' THEN
  SELECT round(total*100)::bigint INTO captured FROM public.trips WHERE id=j.trip_id;
  PERFORM public.reserve_refund_payment(j.payment_id,j.id,(p_patch->>'request_paise')::bigint,captured);
 END IF;
 ok:=public.save_trip_refund_before_fulfilment(p_id,p_lease,p_patch);
 IF ok AND p_patch->>'status' IN('completed','failed') THEN UPDATE public.refund_payment_reservations
  SET status=CASE WHEN p_patch->>'status'='completed' THEN 'completed' ELSE 'released' END WHERE payment_id=j.payment_id AND request_key=j.id; END IF;
 RETURN ok;
END $$;

-- Legacy manual completion cannot silently settle unrelated partial debts.
ALTER FUNCTION public.mark_order_refund_manual(uuid,text) RENAME TO mark_order_refund_manual_before_fulfilment;
CREATE FUNCTION public.mark_order_refund_manual(p_order uuid,p_reference text) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=p_order;
 IF EXISTS(SELECT 1 FROM public.fulfilment_refund_attempts WHERE order_id=o.id OR (o.trip_id IS NOT NULL AND scope_kind='trip' AND scope_id=o.trip_id)) THEN
  RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='AMOUNT_SCOPED_REFUND_REVIEW_REQUIRED'; END IF;
 PERFORM public.mark_order_refund_manual_before_fulfilment(p_order,p_reference);
END $$;
CREATE FUNCTION public.resolve_fulfilment_refund(p_id uuid,p_admin uuid,p_action text,p_amount bigint,p_reference text DEFAULT NULL) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.fulfilment_refund_attempts; remaining bigint; full_ref text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.users WHERE id=p_admin AND role='admin') THEN RAISE EXCEPTION 'Admin required'; END IF;
 SELECT * INTO STRICT a FROM public.fulfilment_refund_attempts WHERE id=p_id;
 PERFORM pg_advisory_xact_lock(hashtextextended(a.payment_id,791));
 PERFORM pg_advisory_xact_lock(hashtextextended(a.scope_id::text,790));
 IF a.scope_kind='trip' THEN PERFORM 1 FROM public.trips WHERE id=a.scope_id FOR UPDATE; END IF;
 PERFORM 1 FROM public.orders WHERE id=a.order_id OR (a.scope_kind='trip' AND trip_id=a.scope_id) ORDER BY id FOR UPDATE;
 SELECT * INTO STRICT a FROM public.fulfilment_refund_attempts WHERE id=p_id FOR UPDATE;
 IF p_action='manual_full' THEN
  IF length(btrim(p_reference)) NOT BETWEEN 4 AND 64 THEN RAISE EXCEPTION 'Refund reference must be 4-64 characters'; END IF;
  IF a.scope_kind='trip' THEN
   PERFORM 1 FROM public.trips WHERE id=a.scope_id AND status='cancelled' FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Whole checkout must be cancelled'; END IF;
   PERFORM 1 FROM public.orders WHERE trip_id=a.scope_id ORDER BY id FOR UPDATE;
  ELSE
   PERFORM 1 FROM public.orders WHERE id=a.order_id AND status='cancelled' FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Order must be cancelled'; END IF;
  END IF;
  IF EXISTS(SELECT 1 FROM public.refund_payment_reservations WHERE payment_id=a.payment_id AND status='active') OR
   EXISTS(SELECT 1 FROM public.fulfilment_refund_attempts WHERE payment_id=a.payment_id AND lease_until>now()) THEN RAISE EXCEPTION 'Reconcile pending provider requests first'; END IF;
  SELECT a.captured_paise-coalesce(sum(amount_paise),0) INTO remaining FROM public.refund_payment_reservations WHERE payment_id=a.payment_id AND status='completed';
  IF p_amount IS DISTINCT FROM remaining OR remaining<=0 THEN RAISE EXCEPTION 'Enter exact unpaid cancellation amount'; END IF;
  -- Every manual payment is separately reserved and audited. Prior item
  -- refunds count toward capture, but are never labelled as this transfer.
  a.request_key:=gen_random_uuid();full_ref:='manual:'||btrim(p_reference);
  PERFORM public.reserve_refund_payment(a.payment_id,a.request_key,remaining,a.captured_paise);
  UPDATE public.refund_payment_reservations SET status='completed',provider_refund_id=full_ref WHERE payment_id=a.payment_id AND request_key=a.request_key;
  UPDATE public.fulfilment_refund_attempts SET status='superseded',lease_token=NULL,lease_until=NULL,updated_at=now() WHERE payment_id=a.payment_id AND status<>'completed';
  IF a.scope_kind='trip' THEN
   UPDATE public.trip_refunds SET status='completed',provider_refund_id=full_ref,refunded_paise=target_paise,lease_token=NULL,lease_until=NULL,updated_at=now() WHERE trip_id=a.scope_id;
   UPDATE public.orders SET refund_status='completed',provider_refund_id=full_ref,refunded_at=now() WHERE trip_id=a.scope_id AND status='cancelled';
  ELSE
   UPDATE public.order_refund_jobs SET status='completed',provider_refund_id=full_ref,lease_token=NULL,lease_until=NULL,updated_at=now() WHERE order_id=a.order_id;
   UPDATE public.orders SET refund_status='completed',provider_refund_id=full_ref,refunded_at=now() WHERE id=a.order_id;
  END IF;
  INSERT INTO public.fulfilment_refund_audit(attempt_id,admin_id,action,amount_paise,reference) VALUES(a.id,p_admin,p_action,p_amount,full_ref);
  RETURN;
 END IF;
 IF p_amount<>a.amount_paise OR a.status NOT IN('failed','manual_required') OR a.lease_until>now() THEN RAISE EXCEPTION 'Refund changed'; END IF;
 IF EXISTS(SELECT 1 FROM public.orders WHERE id=a.order_id AND status='cancelled' AND trip_id IS NULL) OR EXISTS(SELECT 1 FROM public.trips WHERE id=a.scope_id AND a.scope_kind='trip' AND status='cancelled') THEN RAISE EXCEPTION 'Use full cancellation reconciliation'; END IF;
 IF p_action='retry' THEN
  UPDATE public.refund_payment_reservations SET status='released' WHERE payment_id=a.payment_id AND request_key=a.request_key AND status<>'completed';
  UPDATE public.fulfilment_refund_attempts SET request_key=gen_random_uuid(),request_paise=NULL,status='queued',provider_refund_id=NULL,
   next_attempt_at=now(),last_error='Retry approved by admin',updated_at=now() WHERE id=a.id;
 ELSIF p_action='manual' AND length(btrim(p_reference)) BETWEEN 3 AND 200 THEN
  IF EXISTS(SELECT 1 FROM public.refund_payment_reservations WHERE payment_id=a.payment_id AND request_key=a.request_key AND status='released') THEN
   a.request_key:=gen_random_uuid();
   UPDATE public.fulfilment_refund_attempts SET request_key=a.request_key WHERE id=a.id;
  END IF;
  PERFORM public.reserve_refund_payment(a.payment_id,a.request_key,a.amount_paise,a.captured_paise);
  UPDATE public.refund_payment_reservations SET status='completed',provider_refund_id=p_reference WHERE payment_id=a.payment_id AND request_key=a.request_key;
  UPDATE public.fulfilment_refund_attempts SET status='completed',provider_refund_id=p_reference,updated_at=now(),last_error='Manual refund recorded by admin' WHERE id=a.id;
 ELSE RAISE EXCEPTION 'Invalid refund resolution'; END IF;
 INSERT INTO public.fulfilment_refund_audit(attempt_id,admin_id,action,amount_paise,reference) VALUES(a.id,p_admin,p_action,p_amount,p_reference);
END $$;

CREATE TABLE public.fulfilment_refund_audit(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),attempt_id uuid NOT NULL REFERENCES public.fulfilment_refund_attempts(id),
 admin_id uuid NOT NULL REFERENCES public.users(id),action text NOT NULL CHECK(action IN('retry','manual','manual_full')),
 amount_paise bigint NOT NULL CHECK(amount_paise>0),reference text,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX fulfilment_refund_audit_attempt ON public.fulfilment_refund_audit(attempt_id);
CREATE INDEX fulfilment_refund_audit_admin ON public.fulfilment_refund_audit(admin_id);
ALTER TABLE public.fulfilment_refund_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fulfilment_refund_audit FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.fulfilment_refund_audit TO service_role;
CREATE TRIGGER fulfilment_refund_audit_immutable BEFORE UPDATE OR DELETE ON public.fulfilment_refund_audit FOR EACH ROW EXECUTE FUNCTION public.refuse_money_rewrite();
-- Share lifecycle updates with the existing customer refund detail timeline.
CREATE FUNCTION public.publish_fulfilment_refund_update() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
  INSERT INTO public.customer_refund_updates(kind,target_id,status,amount,reason)
   VALUES(NEW.scope_kind,NEW.scope_id,NEW.status,NEW.amount_paise/100.0,'Item unavailable');
  UPDATE public.orders SET packing_revision=packing_revision+1 WHERE id=NEW.order_id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER fulfilment_refund_customer_update AFTER INSERT OR UPDATE OF status ON public.fulfilment_refund_attempts FOR EACH ROW EXECUTE FUNCTION public.publish_fulfilment_refund_update();
REVOKE ALL ON FUNCTION public.publish_fulfilment_refund_update() FROM PUBLIC,anon,authenticated;
-- Existing frozen provider requests also reserve capacity. No legacy financial
-- row is rewritten; ambiguous over-cap historical records fail migration.
INSERT INTO public.refund_payment_reservations(payment_id,request_key,amount_paise,captured_paise,status,provider_refund_id)
 SELECT j.payment_id,j.request_key,j.request_paise,round(o.total*100)::bigint,
 CASE WHEN j.status='completed' THEN 'completed' ELSE 'active' END,j.provider_refund_id
 FROM public.order_refund_jobs j JOIN public.orders o ON o.id=j.order_id
 WHERE j.request_paise>0 AND j.status<>'failed' ON CONFLICT DO NOTHING;
INSERT INTO public.refund_payment_reservations(payment_id,request_key,amount_paise,captured_paise,status,provider_refund_id)
 SELECT j.payment_id,j.id,j.request_paise,round(t.total*100)::bigint,
 CASE WHEN j.status='completed' THEN 'completed' ELSE 'active' END,j.provider_refund_id
 FROM public.trip_refunds j JOIN public.trips t ON t.id=j.trip_id
 WHERE j.request_paise>0 AND j.status<>'failed' ON CONFLICT DO NOTHING;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.refund_payment_reservations GROUP BY payment_id HAVING sum(amount_paise)>min(captured_paise)) THEN RAISE EXCEPTION 'Historical refund reservations require reconciliation'; END IF; END $$;

-- One customer history row per original scope; multiple shortage attempts
-- aggregate actual amounts rather than displaying the original whole bill.
ALTER VIEW public.customer_refund_history RENAME TO customer_refund_history_before_fulfilment;
CREATE VIEW public.customer_refund_history WITH(security_invoker=true) AS
 SELECT * FROM public.customer_refund_history_before_fulfilment
 UNION ALL
 SELECT 'shortage:'||a.scope_id::text,a.scope_kind,a.scope_id,o.customer_id,
 CASE WHEN a.scope_kind='trip' THEN 'Multi-shop item refund' ELSE max(o.order_number) END,
 sum(a.amount_paise)/100.0,
 CASE WHEN bool_or(a.status='manual_required') THEN 'manual_required' WHEN bool_or(a.status='failed') THEN 'failed'
  WHEN bool_or(a.status='processing') THEN 'processing' WHEN bool_or(a.status='queued') THEN 'queued' ELSE 'completed' END,
 'Item unavailable','Original payment method',min(o.placed_at),max(a.updated_at),max(a.provider_refund_id)
 FROM public.fulfilment_refund_attempts a JOIN public.orders o ON o.id=a.order_id
 WHERE a.status<>'superseded' AND NOT EXISTS(SELECT 1 FROM public.customer_refund_history_before_fulfilment h WHERE h.kind=a.scope_kind AND h.target_id=a.scope_id)
 GROUP BY a.scope_kind,a.scope_id,o.customer_id;
REVOKE ALL ON public.customer_refund_history,public.customer_refund_history_before_fulfilment FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.customer_refund_history TO service_role;
DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY['protect_refund_reservation()','protect_fulfilment_refund_amount()',
 'reserve_refund_payment(text,uuid,bigint,bigint)','enqueue_fulfilment_refund(uuid)','claim_fulfilment_refunds(integer)',
 'save_fulfilment_refund(uuid,uuid,jsonb)','claim_order_refunds_before_fulfilment()','claim_order_refunds()',
 'save_order_refund_before_fulfilment(uuid,uuid,jsonb)','save_order_refund(uuid,uuid,jsonb)',
 'save_trip_refund_before_fulfilment(uuid,uuid,jsonb)','save_trip_refund(uuid,uuid,jsonb)',
 'mark_order_refund_manual_before_fulfilment(uuid,text)','mark_order_refund_manual(uuid,text)',
 'resolve_fulfilment_refund(uuid,uuid,text,bigint,text)'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon,authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO service_role';
 END LOOP;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
