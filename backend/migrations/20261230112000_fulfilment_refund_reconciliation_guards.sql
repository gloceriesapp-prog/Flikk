-- Unknown provider outcomes must keep their frozen key/body until reconciled.
-- A fresh refund is allowed only after a definitive failure released capacity.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
CREATE OR REPLACE FUNCTION public.fulfilment_stock_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_TABLE_NAME='product_variants' THEN
  IF EXISTS(SELECT 1 FROM public.fulfilment_stock_blocks WHERE variant_id=NEW.id) THEN NEW.stock_quantity:=0; END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM public.fulfilment_stock_blocks WHERE product_id=NEW.id AND variant_id IS NOT NULL) THEN
   NEW.stock_quantity:=(SELECT coalesce(sum(stock_quantity),0) FROM public.product_variants WHERE product_id=NEW.id);
   -- This late trigger follows normal stock normalization, so repair the
   -- availability flags too when a released reservation tried to revive it.
   IF NEW.stock_quantity=0 THEN NEW.stock_status:='out_of_stock'; NEW.is_in_stock:=false; END IF;
  END IF;
  IF EXISTS(SELECT 1 FROM public.fulfilment_stock_blocks WHERE product_id=NEW.id AND variant_id IS NULL) THEN
   NEW.stock_quantity:=0; NEW.stock_status:='out_of_stock'; NEW.is_in_stock:=false;
  END IF;
 END IF;
 RETURN NEW;
END $$;
ALTER TABLE public.fulfilment_refund_audit DROP CONSTRAINT fulfilment_refund_audit_action_check;
ALTER TABLE public.fulfilment_refund_audit ADD CONSTRAINT fulfilment_refund_audit_action_check CHECK(action IN('retry','manual','manual_full','reconcile'));
ALTER FUNCTION public.resolve_fulfilment_refund(uuid,uuid,text,bigint,text) RENAME TO resolve_fulfilment_refund_before_reconciliation;
CREATE FUNCTION public.resolve_fulfilment_refund(p_id uuid,p_admin uuid,p_action text,p_amount bigint,p_reference text DEFAULT NULL) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.fulfilment_refund_attempts;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.users WHERE id=p_admin AND role='admin') THEN RAISE EXCEPTION USING ERRCODE='P0403',MESSAGE='ADMIN_REQUIRED'; END IF;
 SELECT * INTO STRICT a FROM public.fulfilment_refund_attempts WHERE id=p_id;
 PERFORM pg_advisory_xact_lock(hashtextextended(a.payment_id,791));
 PERFORM pg_advisory_xact_lock(hashtextextended(a.scope_id::text,790));
 IF a.scope_kind='trip' THEN PERFORM 1 FROM public.trips WHERE id=a.scope_id FOR UPDATE; END IF;
 PERFORM 1 FROM public.orders WHERE id=a.order_id OR (a.scope_kind='trip' AND trip_id=a.scope_id) ORDER BY id FOR UPDATE;
 SELECT * INTO STRICT a FROM public.fulfilment_refund_attempts WHERE id=p_id FOR UPDATE;
 IF p_action IN('retry','manual') AND a.request_paise IS NOT NULL AND EXISTS(
  SELECT 1 FROM public.refund_payment_reservations WHERE payment_id=a.payment_id AND request_key=a.request_key AND status='active') THEN
  RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='RECONCILE_FROZEN_REFUND_FIRST';
 END IF;
 IF p_action='reconcile' THEN
  IF p_amount IS DISTINCT FROM a.amount_paise OR a.status<>'manual_required' OR a.request_paise IS NULL OR a.lease_until>now() THEN RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='REFUND_CHANGED'; END IF;
  UPDATE public.fulfilment_refund_attempts SET status='processing',next_attempt_at=now(),lease_token=NULL,lease_until=NULL,
   updated_at=now(),last_error='Reconcile existing request; key and amount unchanged' WHERE id=a.id;
  INSERT INTO public.fulfilment_refund_audit(attempt_id,admin_id,action,amount_paise) VALUES(a.id,p_admin,'reconcile',p_amount);
 ELSE
  PERFORM public.resolve_fulfilment_refund_before_reconciliation(p_id,p_admin,p_action,p_amount,p_reference);
 END IF;
END $$;
ALTER FUNCTION public.save_fulfilment_refund(uuid,uuid,jsonb) RENAME TO save_fulfilment_refund_before_reconciliation;
CREATE FUNCTION public.save_fulfilment_refund(p_id uuid,p_lease uuid,p_patch jsonb) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.fulfilment_refund_attempts;
BEGIN
 SELECT * INTO a FROM public.fulfilment_refund_attempts WHERE id=p_id AND lease_token=p_lease;
 IF NOT FOUND THEN RETURN false; END IF;
 IF p_patch->>'status'='completed' AND a.request_paise IS NULL AND NOT (p_patch ? 'request_paise') THEN
  RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='REFUND_REQUEST_NOT_FROZEN'; END IF;
 RETURN public.save_fulfilment_refund_before_reconciliation(p_id,p_lease,p_patch);
END $$;
UPDATE public.products p SET stock_quantity=p.stock_quantity WHERE EXISTS(SELECT 1 FROM public.fulfilment_stock_blocks b WHERE b.product_id=p.id);
DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY['fulfilment_stock_guard()','resolve_fulfilment_refund_before_reconciliation(uuid,uuid,text,bigint,text)',
  'resolve_fulfilment_refund(uuid,uuid,text,bigint,text)','save_fulfilment_refund_before_reconciliation(uuid,uuid,jsonb)','save_fulfilment_refund(uuid,uuid,jsonb)'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon,authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO service_role';
 END LOOP;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
