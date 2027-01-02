-- Integrate revised fulfilment bills with ordinary cancellation, legacy
-- refund recovery and deliberate inventory restocking.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';

-- Take payment -> checkout -> rows -> job before delegating any legacy save.
-- Cached reads in older functions are now made while these locks are held.
ALTER FUNCTION public.save_fulfilment_refund(uuid,uuid,jsonb) RENAME TO save_fulfilment_refund_before_scope_lock;
CREATE FUNCTION public.save_fulfilment_refund(p_id uuid,p_lease uuid,p_patch jsonb) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.fulfilment_refund_attempts; o public.orders;
BEGIN
 SELECT * INTO a FROM public.fulfilment_refund_attempts WHERE id=p_id;
 IF NOT FOUND THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(a.payment_id,791));
 PERFORM pg_advisory_xact_lock(hashtextextended(a.scope_id::text,790));
 IF a.scope_kind='trip' THEN PERFORM 1 FROM public.trips WHERE id=a.scope_id FOR UPDATE; END IF;
 PERFORM 1 FROM public.orders WHERE id=a.order_id OR (a.scope_kind='trip' AND trip_id=a.scope_id) ORDER BY id FOR UPDATE;
 SELECT * INTO a FROM public.fulfilment_refund_attempts WHERE id=p_id AND lease_token=p_lease FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO STRICT o FROM public.orders WHERE id=a.order_id;
 -- Fence every status save, including canCreate=false/unsupported-provider
 -- branches that never submit a request_paise patch.
 IF a.request_paise IS NULL AND ((a.scope_kind='order' AND o.status='cancelled') OR
  (a.scope_kind='trip' AND EXISTS(SELECT 1 FROM public.trips WHERE id=a.scope_id AND status='cancelled'))) THEN
  UPDATE public.fulfilment_refund_attempts SET status='superseded',lease_token=NULL,lease_until=NULL,updated_at=now() WHERE id=a.id;
  RETURN false;
 END IF;
 RETURN public.save_fulfilment_refund_before_scope_lock(p_id,p_lease,p_patch);
END $$;
ALTER FUNCTION public.save_order_refund(uuid,uuid,jsonb) RENAME TO save_order_refund_before_scope_lock;
CREATE FUNCTION public.save_order_refund(p_id uuid,p_lease uuid,p_patch jsonb) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j public.order_refund_jobs; scope uuid;
BEGIN
 SELECT * INTO j FROM public.order_refund_jobs WHERE id=p_id;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT coalesce(trip_id,id) INTO scope FROM public.orders WHERE id=j.order_id;
 PERFORM pg_advisory_xact_lock(hashtextextended(j.payment_id,791));
 PERFORM pg_advisory_xact_lock(hashtextextended(scope::text,790));
 PERFORM 1 FROM public.orders WHERE id=j.order_id FOR UPDATE;
 PERFORM 1 FROM public.order_refund_jobs WHERE id=p_id AND lease_token=p_lease FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 RETURN public.save_order_refund_before_scope_lock(p_id,p_lease,p_patch);
END $$;
ALTER FUNCTION public.save_trip_refund(uuid,uuid,jsonb) RENAME TO save_trip_refund_before_scope_lock;
CREATE FUNCTION public.save_trip_refund(p_id uuid,p_lease uuid,p_patch jsonb) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j public.trip_refunds; ok boolean;
BEGIN
 SELECT * INTO j FROM public.trip_refunds WHERE id=p_id;
 IF NOT FOUND THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(j.payment_id,791));
 PERFORM pg_advisory_xact_lock(hashtextextended(j.trip_id::text,790));
 PERFORM 1 FROM public.trips WHERE id=j.trip_id FOR UPDATE;
 PERFORM 1 FROM public.orders WHERE trip_id=j.trip_id ORDER BY id FOR UPDATE;
 PERFORM 1 FROM public.trip_refunds WHERE id=p_id AND lease_token=p_lease FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 ok:=public.save_trip_refund_before_scope_lock(p_id,p_lease,p_patch);
 -- Existing trip workers expose confirmed failures as manual_required.
 -- Unknown/legacy outcomes never set this explicit service-worker signal.
 IF ok AND p_patch->>'status'='manual_required' AND coalesce((p_patch->>'definitive_failure')::boolean,false) THEN
  UPDATE public.refund_payment_reservations SET status='released' WHERE payment_id=j.payment_id AND request_key=j.id AND status='active';
 END IF;
 RETURN ok;
END $$;
ALTER FUNCTION public.retry_order_refund(uuid) RENAME TO retry_order_refund_before_fulfilment_recovery;
CREATE FUNCTION public.retry_order_refund(p_order uuid) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j public.order_refund_jobs; scope uuid; released boolean;
BEGIN
 SELECT * INTO j FROM public.order_refund_jobs WHERE order_id=p_order;
 IF NOT FOUND THEN RAISE EXCEPTION 'No durable refund intent'; END IF;
 SELECT coalesce(trip_id,id) INTO scope FROM public.orders WHERE id=p_order;
 PERFORM pg_advisory_xact_lock(hashtextextended(j.payment_id,791));
 PERFORM pg_advisory_xact_lock(hashtextextended(scope::text,790));
 PERFORM 1 FROM public.orders WHERE id=p_order FOR UPDATE;
 SELECT * INTO j FROM public.order_refund_jobs WHERE order_id=p_order FOR UPDATE;
 IF j.status='failed' AND EXISTS(SELECT 1 FROM public.refund_payment_reservations WHERE payment_id=j.payment_id AND request_key=j.request_key AND status='active') THEN
  RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='RECONCILE_FROZEN_REFUND_FIRST'; END IF;
 released:=EXISTS(SELECT 1 FROM public.refund_payment_reservations WHERE payment_id=j.payment_id AND request_key=j.request_key AND status='released');
 PERFORM public.retry_order_refund_before_fulfilment_recovery(p_order);
 IF j.status='failed' AND released AND EXISTS(SELECT 1 FROM public.orders WHERE id=p_order AND payment_provider='razorpay') THEN
  UPDATE public.order_refund_jobs SET request_key=gen_random_uuid(),request_paise=NULL,provider_refund_id=NULL
   WHERE id=j.id AND request_key=j.request_key AND status='queued';
  UPDATE public.orders SET provider_refund_id=NULL WHERE id=p_order AND refund_status<>'completed';
 END IF;
END $$;
ALTER FUNCTION public.request_order_refund(uuid) RENAME TO request_order_refund_before_fulfilment_recovery;
CREATE FUNCTION public.request_order_refund(p_order uuid) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=p_order;
 IF o.provider_payment_id IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended(o.provider_payment_id,791)); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(coalesce(o.trip_id,o.id)::text,790));
 PERFORM public.request_order_refund_before_fulfilment_recovery(p_order);
END $$;

-- Canonical whole-trip cancellation takes the same scope lock before rows.
ALTER FUNCTION public.cancel_customer_trip(uuid,uuid,text) RENAME TO cancel_customer_trip_before_fulfilment;
CREATE FUNCTION public.cancel_customer_trip(p_trip_id uuid,p_customer_id uuid,p_reason text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_trip_id::text,790));
 RETURN public.cancel_customer_trip_before_fulfilment(p_trip_id,p_customer_id,p_reason);
END $$;
CREATE FUNCTION public.sync_cancelled_fulfilment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE scope uuid:=coalesce(NEW.trip_id,NEW.id); has_bill boolean; remaining boolean;
BEGIN
 IF OLD.status=NEW.status OR NEW.status<>'cancelled' THEN RETURN NEW; END IF;
 -- A direct old-client status UPDATE already holds its row. Never wait for
 -- an advisory lock here: abort/retry instead of inverting the lock order.
 IF NOT pg_try_advisory_xact_lock(hashtextextended(scope::text,790)) THEN RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='ORDER_CHANGED'; END IF;
 IF NEW.trip_id IS NOT NULL THEN
  SELECT fulfilment_total IS NOT NULL INTO has_bill FROM public.trips WHERE id=NEW.trip_id FOR UPDATE;
  SELECT EXISTS(SELECT 1 FROM public.orders WHERE trip_id=NEW.trip_id AND status<>'cancelled') INTO remaining;
  IF has_bill THEN
   -- Existing ordinary cancellations are whole-checkout operations. Only
   -- the atomic all-items-unavailable path may cancel a single shop leg.
   IF remaining AND EXISTS(SELECT 1 FROM public.order_items WHERE order_id=NEW.id AND packing_state<>'unavailable') THEN
    RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='TRIP_CANCELLATION_REQUIRED'; END IF;
   PERFORM public.reprice_fulfilment(NEW.id);
  END IF;
  IF NOT remaining THEN
   UPDATE public.trips SET fulfilment_total=CASE WHEN has_bill THEN 0 ELSE fulfilment_total END,status='cancelled' WHERE id=NEW.trip_id;
   UPDATE public.fulfilment_refund_attempts SET status='superseded',lease_token=NULL,lease_until=NULL,updated_at=now()
    WHERE scope_kind='trip' AND scope_id=NEW.trip_id AND request_paise IS NULL AND status NOT IN('completed','superseded');
   PERFORM public.enqueue_trip_refund(NEW.trip_id);
  END IF;
 ELSE
  IF NEW.fulfilment_total IS NOT NULL THEN UPDATE public.orders SET fulfilment_total=0,fulfilment_item_total=0,fulfilment_store_total=0,fulfilment_discount_amount=0,fulfilment_commission_amount=0 WHERE id=NEW.id; END IF;
  UPDATE public.fulfilment_refund_attempts SET status='superseded',lease_token=NULL,lease_until=NULL,updated_at=now()
   WHERE scope_kind='order' AND scope_id=NEW.id AND request_paise IS NULL AND status NOT IN('completed','superseded');
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zzzz_cancelled_fulfilment AFTER UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.sync_cancelled_fulfilment();

-- A real explicit Inventory save can restock exactly the pack the shop counted.
ALTER TABLE public.fulfilment_stock_blocks DROP CONSTRAINT fulfilment_stock_blocks_variant_id_fkey;
ALTER TABLE public.fulfilment_stock_blocks ADD CONSTRAINT fulfilment_stock_blocks_variant_id_fkey FOREIGN KEY(variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE;
CREATE TABLE public.fulfilment_restock_events(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),product_id uuid NOT NULL REFERENCES public.products(id),variant_id uuid, -- Immutable historical pack ID may outlive a removed catalogue pack.
 actor_id uuid NOT NULL REFERENCES public.users(id),quantity integer NOT NULL CHECK(quantity>0),created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX fulfilment_restock_product ON public.fulfilment_restock_events(product_id);
CREATE INDEX fulfilment_restock_variant ON public.fulfilment_restock_events(variant_id);
CREATE INDEX fulfilment_restock_actor ON public.fulfilment_restock_events(actor_id);
ALTER TABLE public.fulfilment_restock_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fulfilment_restock_events FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.fulfilment_restock_events TO service_role;
CREATE TRIGGER fulfilment_restock_append_only BEFORE UPDATE OR DELETE ON public.fulfilment_restock_events FOR EACH ROW EXECUTE FUNCTION public.refuse_money_rewrite();
CREATE FUNCTION public.save_catalogue_product_with_fulfilment(p_product uuid,p_store uuid,p_actor uuid,p_fields jsonb,p_variants jsonb) RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item jsonb; variant uuid; count integer; removed integer; actor_role text;
BEGIN
 SELECT role INTO actor_role FROM public.users WHERE id=p_actor;
 IF actor_role IS DISTINCT FROM 'admin' AND NOT EXISTS(
  SELECT 1 FROM public.users u JOIN public.stores s ON s.id=p_store JOIN public.users owner_account ON owner_account.id=s.owner_user_id
  WHERE u.id=p_actor AND u.role='store_owner' AND u.is_approved AND NOT coalesce(u.partner_suspended,false)
   AND NOT coalesce(owner_account.partner_suspended,false) AND NOT coalesce(s.admin_suspended,false)
   AND (s.owner_user_id=u.id OR EXISTS(SELECT 1 FROM public.store_memberships m WHERE m.store_id=s.id AND m.user_id=u.id AND m.is_active))) THEN
  RAISE EXCEPTION USING ERRCODE='P0403',MESSAGE='STORE_ACCESS_DENIED'; END IF;
 IF p_product IS NOT NULL THEN
  PERFORM 1 FROM public.products WHERE id=p_product AND (p_store IS NULL AND actor_role='admin' OR store_id=p_store) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='PRODUCT_NOT_FOUND'; END IF;
  PERFORM 1 FROM public.product_variants WHERE product_id=p_product ORDER BY id FOR UPDATE;
  -- A product-level shortage may predate real packs. Counted pack saves
  -- replace that broad block with exact blocks on all unconfirmed packs.
  -- Reservation releases still cannot perform this deliberate conversion.
  IF jsonb_typeof(p_variants)='array' AND EXISTS(SELECT 1 FROM jsonb_array_elements(p_variants) e WHERE jsonb_typeof(e->'stock_quantity')='number' AND (e->>'stock_quantity')::numeric>0)
   AND EXISTS(SELECT 1 FROM public.fulfilment_stock_blocks WHERE product_id=p_product AND variant_id IS NULL) THEN
   INSERT INTO public.fulfilment_stock_blocks(product_id,variant_id) SELECT p_product,id FROM public.product_variants WHERE product_id=p_product ON CONFLICT DO NOTHING;
   UPDATE public.product_variants SET stock_quantity=0 WHERE product_id=p_product;
   DELETE FROM public.fulfilment_stock_blocks WHERE product_id=p_product AND variant_id IS NULL;
   INSERT INTO public.fulfilment_restock_events(product_id,actor_id,quantity)
    SELECT p_product,p_actor,sum((e->>'stock_quantity')::integer)::integer FROM jsonb_array_elements(p_variants) e
    WHERE jsonb_typeof(e->'stock_quantity')='number' AND (e->>'stock_quantity')::numeric>0;
  END IF;
  IF p_variants IS NOT NULL AND jsonb_typeof(p_variants)='array' THEN
   FOR item IN SELECT value FROM jsonb_array_elements(p_variants) LOOP
    IF jsonb_typeof(item->'stock_quantity')='number' AND (item->>'stock_quantity')::numeric>0 THEN
     count:=(item->>'stock_quantity')::integer;
     SELECT v.id INTO variant FROM public.product_variants v WHERE v.product_id=p_product AND
       (v.id::text=item->>'id' OR (v.unit_type=item->>'unit_type' AND v.quantity=(item->>'quantity')::numeric))
      ORDER BY (v.id::text=item->>'id') DESC NULLS LAST,v.is_default DESC,v.created_at,v.id LIMIT 1;
     DELETE FROM public.fulfilment_stock_blocks WHERE product_id=p_product AND variant_id=variant;
     GET DIAGNOSTICS removed=ROW_COUNT;
     IF removed>0 THEN INSERT INTO public.fulfilment_restock_events(product_id,variant_id,actor_id,quantity) VALUES(p_product,variant,p_actor,count); END IF;
    END IF;
   END LOOP;
  ELSIF jsonb_typeof(p_fields->'stock_quantity')='number' AND (p_fields->>'stock_quantity')::numeric>0
    AND NOT EXISTS(SELECT 1 FROM public.product_variants WHERE product_id=p_product) THEN
   DELETE FROM public.fulfilment_stock_blocks WHERE product_id=p_product AND variant_id IS NULL;
   GET DIAGNOSTICS removed=ROW_COUNT;
   IF removed>0 THEN INSERT INTO public.fulfilment_restock_events(product_id,actor_id,quantity) VALUES(p_product,p_actor,(p_fields->>'stock_quantity')::integer); END IF;
  END IF;
 END IF;
 RETURN public.save_catalogue_product(p_product,p_store,p_fields,p_variants);
END $$;
DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY['save_fulfilment_refund_before_scope_lock(uuid,uuid,jsonb)','save_fulfilment_refund(uuid,uuid,jsonb)',
 'save_order_refund_before_scope_lock(uuid,uuid,jsonb)','save_order_refund(uuid,uuid,jsonb)',
 'save_trip_refund_before_scope_lock(uuid,uuid,jsonb)','save_trip_refund(uuid,uuid,jsonb)',
 'retry_order_refund_before_fulfilment_recovery(uuid)','retry_order_refund(uuid)',
 'request_order_refund_before_fulfilment_recovery(uuid)','request_order_refund(uuid)',
 'cancel_customer_trip_before_fulfilment(uuid,uuid,text)','cancel_customer_trip(uuid,uuid,text)',
 'sync_cancelled_fulfilment()','save_catalogue_product_with_fulfilment(uuid,uuid,uuid,jsonb,jsonb)'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon,authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO service_role';
 END LOOP;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
