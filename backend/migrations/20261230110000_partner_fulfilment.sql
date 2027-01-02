-- Persistent packing checks and atomic shortage decisions. Original purchased
-- quantities/payment obligations remain immutable; revised bills are separate.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
ALTER TABLE public.orders
 ADD COLUMN packing_revision integer NOT NULL DEFAULT 0 CHECK(packing_revision>=0),
 ADD COLUMN fulfilment_pricing jsonb,
 ADD COLUMN fulfilment_item_total numeric(12,2),
 ADD COLUMN fulfilment_store_total numeric(12,2),
 ADD COLUMN fulfilment_discount_amount numeric(12,2),
 ADD COLUMN fulfilment_commission_amount numeric(12,2),
 ADD COLUMN fulfilment_total numeric(12,2);
ALTER TABLE public.trips ADD COLUMN fulfilment_total numeric(12,2), ADD COLUMN fulfilment_item_total numeric(12,2), ADD COLUMN fulfilment_discount_amount numeric(12,2);
ALTER TABLE public.order_items ADD COLUMN packing_state text NOT NULL DEFAULT 'pending'
 CHECK(packing_state IN('pending','picked','unavailable')),
 ADD COLUMN packing_updated_at timestamptz,
 ADD COLUMN packing_actor uuid REFERENCES public.users(id);
CREATE INDEX order_items_packing_actor ON public.order_items(packing_actor);
REVOKE UPDATE(packing_revision,fulfilment_pricing,fulfilment_item_total,fulfilment_store_total,fulfilment_discount_amount,fulfilment_commission_amount,fulfilment_total)
 ON public.orders FROM anon,authenticated;
REVOKE UPDATE(packing_state,packing_updated_at,packing_actor) ON public.order_items FROM anon,authenticated;

CREATE TABLE public.fulfilment_commands(
 id uuid PRIMARY KEY,order_id uuid NOT NULL REFERENCES public.orders(id),line_id uuid REFERENCES public.order_items(id),
 actor_id uuid NOT NULL REFERENCES public.users(id),action text NOT NULL,payload jsonb NOT NULL,result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX fulfilment_commands_order ON public.fulfilment_commands(order_id);
CREATE INDEX fulfilment_commands_line ON public.fulfilment_commands(line_id);
CREATE INDEX fulfilment_commands_actor ON public.fulfilment_commands(actor_id);
CREATE TABLE public.fulfilment_adjustments(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_id uuid NOT NULL REFERENCES public.orders(id),
 line_id uuid NOT NULL UNIQUE REFERENCES public.order_items(id),customer_id uuid NOT NULL REFERENCES public.users(id),
 scope_kind text NOT NULL CHECK(scope_kind IN('order','trip')),scope_id uuid NOT NULL,
 previous_due_paise bigint NOT NULL CHECK(previous_due_paise>=0),due_paise bigint NOT NULL CHECK(due_paise>=0),
 refund_paise bigint NOT NULL CHECK(refund_paise>=0),actor_id uuid NOT NULL REFERENCES public.users(id),
 created_at timestamptz NOT NULL DEFAULT now(),CHECK(refund_paise=previous_due_paise-due_paise));
CREATE INDEX fulfilment_adjustments_order ON public.fulfilment_adjustments(order_id);
CREATE INDEX fulfilment_adjustments_customer ON public.fulfilment_adjustments(customer_id);
CREATE INDEX fulfilment_adjustments_scope ON public.fulfilment_adjustments(scope_kind,scope_id);
CREATE INDEX fulfilment_adjustments_actor ON public.fulfilment_adjustments(actor_id);
CREATE TABLE public.fulfilment_stock_blocks(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),product_id uuid NOT NULL REFERENCES public.products(id),
 variant_id uuid REFERENCES public.product_variants(id),created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE NULLS NOT DISTINCT(product_id,variant_id));
CREATE INDEX fulfilment_stock_blocks_variant ON public.fulfilment_stock_blocks(variant_id);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['fulfilment_commands','fulfilment_adjustments','fulfilment_stock_blocks'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
 END LOOP;
END $$;
CREATE TRIGGER fulfilment_commands_append_only BEFORE UPDATE OR DELETE ON public.fulfilment_commands
 FOR EACH ROW EXECUTE FUNCTION public.refuse_money_rewrite();
CREATE TRIGGER fulfilment_adjustments_append_only BEFORE UPDATE OR DELETE ON public.fulfilment_adjustments
 FOR EACH ROW EXECUTE FUNCTION public.refuse_money_rewrite();

-- Authoritative historical commission inputs, captured in the checkout
-- transaction and verified against the amount that transaction committed.
CREATE FUNCTION public.freeze_fulfilment_pricing(p_order uuid) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders; rules jsonb; cap numeric; calculated numeric;
BEGIN
 SELECT * INTO STRICT o FROM public.orders WHERE id=p_order FOR UPDATE;
 IF o.fulfilment_pricing IS NOT NULL THEN RETURN; END IF;
 SELECT commission_cap_per_order INTO cap FROM public.platform_settings LIMIT 1;
 SELECT jsonb_object_agg(i.id::text,CASE WHEN coalesce(p.waive_commission,false) THEN 0 ELSE
  coalesce(s.commission_rate,c.commission_rate,ps.commission_rate) END),
  round(sum(coalesce(i.store_unit_price_at_order,i.unit_price_at_order)*i.quantity*
   CASE WHEN coalesce(p.waive_commission,false) THEN 0 ELSE coalesce(s.commission_rate,c.commission_rate,ps.commission_rate) END),2)
 INTO rules,calculated FROM public.order_items i JOIN public.products p ON p.id=i.product_id
 JOIN public.stores s ON s.id=o.store_id CROSS JOIN public.platform_settings ps
 LEFT JOIN public.category_commission_rates c ON lower(btrim(c.category))=lower(btrim(p.category))
 WHERE i.order_id=o.id;
 IF cap IS NOT NULL THEN calculated:=least(calculated,cap); END IF;
 IF rules IS NULL OR calculated IS DISTINCT FROM o.commission_amount THEN
  RAISE EXCEPTION USING ERRCODE='P0420',MESSAGE='Commission rules changed; refresh checkout'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each_text(rules) x WHERE x.value::numeric NOT BETWEEN 0 AND 1) THEN RAISE EXCEPTION 'Invalid commission snapshot'; END IF;
 UPDATE public.orders SET fulfilment_pricing=jsonb_build_object('version',1,'rates',rules,'cap',cap,'discountFunding','platform') WHERE id=o.id;
END $$;
ALTER FUNCTION public.create_checkout_attempt(uuid,uuid,text,text,jsonb) RENAME TO create_checkout_attempt_before_fulfilment;
CREATE FUNCTION public.create_checkout_attempt(p_customer_id uuid,p_attempt_id uuid,p_fingerprint text,p_kind text,p_args jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb; oid uuid; scope uuid;
BEGIN
 result:=public.create_checkout_attempt_before_fulfilment(p_customer_id,p_attempt_id,p_fingerprint,p_kind,p_args);
 IF NOT coalesce((result->>'replayed')::boolean,false) THEN
  scope:=(result->'result'->>'id')::uuid;
  FOR oid IN SELECT id FROM public.orders WHERE (p_kind='order' AND id=scope) OR (p_kind='trip' AND trip_id=scope) ORDER BY id LOOP
   PERFORM public.freeze_fulfilment_pricing(oid);
  END LOOP;
 END IF;
 RETURN result;
END $$;

CREATE FUNCTION public.fulfilment_stock_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_TABLE_NAME='product_variants' THEN
  IF EXISTS(SELECT 1 FROM public.fulfilment_stock_blocks WHERE variant_id=NEW.id) THEN NEW.stock_quantity:=0; END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM public.fulfilment_stock_blocks WHERE product_id=NEW.id AND variant_id IS NOT NULL) THEN
   NEW.stock_quantity:=(SELECT coalesce(sum(stock_quantity),0) FROM public.product_variants WHERE product_id=NEW.id);
  END IF;
  IF EXISTS(SELECT 1 FROM public.fulfilment_stock_blocks WHERE product_id=NEW.id AND variant_id IS NULL) THEN
   NEW.stock_quantity:=0; NEW.stock_status:='out_of_stock'; NEW.is_in_stock:=false;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zz_fulfilment_variant_block BEFORE UPDATE ON public.product_variants FOR EACH ROW EXECUTE FUNCTION public.fulfilment_stock_guard();
CREATE TRIGGER zz_fulfilment_product_block BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.fulfilment_stock_guard();
ALTER FUNCTION public.set_product_pack_stock(uuid,uuid,integer) RENAME TO set_product_pack_stock_before_fulfilment;
CREATE FUNCTION public.set_product_pack_stock(p_product uuid,p_variant uuid,p_quantity integer) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM 1 FROM public.products WHERE id=p_product FOR UPDATE;
 DELETE FROM public.fulfilment_stock_blocks WHERE product_id=p_product AND variant_id IS NOT DISTINCT FROM p_variant;
 PERFORM public.set_product_pack_stock_before_fulfilment(p_product,p_variant,p_quantity);
END $$;

CREATE FUNCTION public.require_packing_actor(p_order uuid,p_store uuid,p_actor uuid,p_allow_settled boolean DEFAULT false) RETURNS public.orders
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=p_order AND store_id=p_store;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='ORDER_NOT_FOUND'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(coalesce(o.trip_id,o.id)::text,790));
 IF o.trip_id IS NOT NULL THEN PERFORM 1 FROM public.trips WHERE id=o.trip_id FOR UPDATE; END IF;
 PERFORM 1 FROM public.orders WHERE id=o.id OR (o.trip_id IS NOT NULL AND trip_id=o.trip_id) ORDER BY id FOR UPDATE;
 SELECT * INTO o FROM public.orders WHERE id=p_order;
 IF NOT EXISTS(SELECT 1 FROM public.users u JOIN public.stores s ON s.id=p_store
  JOIN public.users owner_account ON owner_account.id=s.owner_user_id
  WHERE u.id=p_actor AND u.role='store_owner' AND u.is_approved AND NOT coalesce(u.partner_suspended,false)
   AND NOT coalesce(owner_account.partner_suspended,false) AND NOT coalesce(s.admin_suspended,false)
   AND (s.owner_user_id=u.id OR EXISTS(SELECT 1 FROM public.store_memberships m WHERE m.store_id=s.id AND m.user_id=u.id AND m.is_active))) THEN
  RAISE EXCEPTION USING ERRCODE='P0403',MESSAGE='STORE_ACCESS_DENIED'; END IF;
 IF NOT p_allow_settled AND (o.status<>'placed' OR o.accepted_at IS NULL OR o.picked_up_at IS NOT NULL
  OR coalesce(o.checkout_payment_rejected,false) OR (o.payment_method<>'cod' AND o.provider_payment_id IS NULL)) THEN
  RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='ORDER_NOT_PACKABLE'; END IF;
 RETURN o;
END $$;

-- Reprice from the original frozen prices and final available set. The current
-- coupon model is platform-funded and order/trip-wide; original discounts and
-- free delivery are retained, without rerunning eligibility/minimum rules.
CREATE FUNCTION public.reprice_fulfilment(p_order uuid) RETURNS numeric
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders; t public.trips; leg public.orders; gross numeric; store_gross numeric; comm numeric;
 discount numeric; fee numeric; due numeric; remaining numeric; cap numeric; raw_rate numeric;
BEGIN
 SELECT * INTO STRICT o FROM public.orders WHERE id=p_order;
 FOR leg IN SELECT * FROM public.orders WHERE id=o.id OR (o.trip_id IS NOT NULL AND trip_id=o.trip_id) ORDER BY id LOOP
  IF leg.status='cancelled' THEN
   UPDATE public.orders SET fulfilment_item_total=0,fulfilment_store_total=0,fulfilment_commission_amount=0,fulfilment_discount_amount=0,fulfilment_total=0 WHERE id=leg.id;
   CONTINUE;
  END IF;
  IF leg.fulfilment_pricing IS NULL OR leg.fulfilment_pricing->>'version'<>'1' THEN
   RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='SHORTAGE_REVIEW_REQUIRED'; END IF;
  SELECT coalesce(sum(unit_price_at_order*quantity),0),coalesce(sum(coalesce(store_unit_price_at_order,unit_price_at_order)*quantity),0),
    coalesce(sum(coalesce(store_unit_price_at_order,unit_price_at_order)*quantity*(leg.fulfilment_pricing->'rates'->>id::text)::numeric),0)
   INTO gross,store_gross,comm FROM public.order_items WHERE order_id=leg.id AND packing_state<>'unavailable';
  IF EXISTS(SELECT 1 FROM public.order_items WHERE order_id=leg.id AND packing_state<>'unavailable'
   AND NOT (leg.fulfilment_pricing->'rates' ? id::text)) THEN RAISE EXCEPTION 'Missing frozen rate'; END IF;
  cap:=(leg.fulfilment_pricing->>'cap')::numeric;
  comm:=round(comm,2); IF cap IS NOT NULL THEN comm:=least(comm,cap); END IF;
  discount:=least(leg.discount_amount,gross);
  fee:=leg.total-leg.item_total+leg.discount_amount;
  due:=CASE WHEN NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=leg.id AND packing_state<>'unavailable') THEN 0 ELSE greatest(0,gross-discount+fee) END;
  UPDATE public.orders SET fulfilment_item_total=gross,fulfilment_store_total=store_gross,
    fulfilment_commission_amount=comm,fulfilment_discount_amount=discount,fulfilment_total=due WHERE id=leg.id;
 END LOOP;
 IF o.trip_id IS NULL THEN RETURN due; END IF;
 SELECT * INTO STRICT t FROM public.trips WHERE id=o.trip_id FOR UPDATE;
 SELECT coalesce(sum(fulfilment_item_total),0) INTO remaining FROM public.orders WHERE trip_id=t.id;
 due:=CASE WHEN NOT EXISTS(SELECT 1 FROM public.order_items i JOIN public.orders x ON x.id=i.order_id WHERE x.trip_id=t.id AND x.status<>'cancelled' AND i.packing_state<>'unavailable') THEN 0 ELSE greatest(0,remaining-least(t.discount_amount,remaining)+(t.total-t.item_total+t.discount_amount)) END;
 -- Allocate the retained shared discount in integer paise. Stable IDs break
 -- equal fractional shares, so removal order never changes the final bill.
 WITH shares AS (
  SELECT id,round(fulfilment_item_total*100)::bigint gross,
   floor(least(t.discount_amount,remaining)*100*fulfilment_item_total/nullif(remaining,0))::bigint base,
   mod(least(t.discount_amount,remaining)*100*fulfilment_item_total,nullif(remaining,0)) rem
  FROM public.orders WHERE trip_id=t.id
 ), ranked AS (
  SELECT *,row_number() OVER(ORDER BY rem DESC NULLS LAST,id) rn,
   round(least(t.discount_amount,remaining)*100)::bigint-sum(coalesce(base,0)) OVER() spread FROM shares
 ) UPDATE public.orders o2 SET fulfilment_discount_amount=(coalesce(r.base,0)+CASE WHEN r.rn<=r.spread THEN 1 ELSE 0 END)/100.0,
  fulfilment_total=(r.gross-coalesce(r.base,0)-CASE WHEN r.rn<=r.spread THEN 1 ELSE 0 END)/100.0
 FROM ranked r WHERE o2.id=r.id;
 UPDATE public.trips SET fulfilment_total=due,fulfilment_item_total=remaining,fulfilment_discount_amount=least(t.discount_amount,remaining) WHERE id=t.id;
 RETURN due;
END $$;

CREATE FUNCTION public.partner_packing_command(p_order uuid,p_store uuid,p_actor uuid,p_line uuid,
 p_action text,p_picked boolean,p_revision integer,p_key uuid) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders; line public.order_items; prior public.fulfilment_commands; payload jsonb;
 result jsonb; prior_due numeric; due numeric; adjustment uuid; r public.inventory_reservations;
 copy text; removed numeric; active_count integer;
BEGIN
 o:=public.require_packing_actor(p_order,p_store,p_actor,true);
 IF p_action NOT IN('pick','unavailable') OR p_key IS NULL OR p_revision IS NULL OR (p_action='pick' AND p_picked IS NULL) THEN RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='INVALID_PACKING_COMMAND'; END IF;
 payload:=jsonb_build_object('line',p_line,'action',p_action,'picked',p_picked,'revision',p_revision);
 SELECT * INTO prior FROM public.fulfilment_commands WHERE id=p_key;
 IF FOUND THEN
  IF prior.order_id<>p_order OR prior.actor_id<>p_actor OR prior.payload<>payload THEN RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='PACKING_KEY_CONFLICT'; END IF;
  RETURN prior.result;
 END IF;
 o:=public.require_packing_actor(p_order,p_store,p_actor);
 IF o.packing_revision<>p_revision THEN RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='PACKING_CHANGED'; END IF;
 SELECT * INTO line FROM public.order_items WHERE id=p_line AND order_id=o.id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='ITEM_NOT_FOUND'; END IF;
 IF line.packing_state='unavailable' THEN
  IF p_action<>'unavailable' THEN RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='ITEM_REMOVED'; END IF;
 ELSE
  IF p_action='pick' THEN
   UPDATE public.order_items SET packing_state=CASE WHEN p_picked THEN 'picked' ELSE 'pending' END,
    packing_actor=p_actor,packing_updated_at=now() WHERE id=line.id;
  ELSE
   prior_due:=CASE WHEN o.trip_id IS NULL THEN coalesce(o.fulfilment_total,o.total) ELSE
    (SELECT coalesce(fulfilment_total,total) FROM public.trips WHERE id=o.trip_id) END;
   -- Product/variant locks precede reservation release and persistent stock-out.
   PERFORM 1 FROM public.products WHERE id=line.product_id FOR UPDATE;
   PERFORM 1 FROM public.product_variants WHERE id=line.variant_id FOR UPDATE;
   UPDATE public.order_items SET packing_state='unavailable',packing_actor=p_actor,packing_updated_at=now() WHERE id=line.id;
   due:=public.reprice_fulfilment(o.id);
   IF due>prior_due THEN RAISE EXCEPTION 'Shortage cannot increase customer bill'; END IF;
   FOR r IN SELECT * FROM public.inventory_reservations WHERE order_item_id=line.id AND state IN('held','committed') FOR UPDATE LOOP
    UPDATE public.inventory_reservations SET state='released' WHERE order_item_id=r.order_item_id;
    UPDATE public.products SET stock_quantity=stock_quantity+r.quantity WHERE id=r.product_id;
   END LOOP;
   INSERT INTO public.fulfilment_stock_blocks(product_id,variant_id) VALUES(line.product_id,line.variant_id) ON CONFLICT DO NOTHING;
   IF line.variant_id IS NOT NULL THEN
    UPDATE public.product_variants SET stock_quantity=0 WHERE id=line.variant_id;
    UPDATE public.products SET stock_quantity=(SELECT coalesce(sum(stock_quantity),0) FROM public.product_variants WHERE product_id=line.product_id) WHERE id=line.product_id;
   ELSE UPDATE public.products SET stock_quantity=0,stock_status='out_of_stock',is_in_stock=false WHERE id=line.product_id; END IF;
   INSERT INTO public.fulfilment_adjustments(order_id,line_id,customer_id,scope_kind,scope_id,previous_due_paise,due_paise,refund_paise,actor_id)
    VALUES(o.id,line.id,o.customer_id,CASE WHEN o.trip_id IS NULL THEN 'order' ELSE 'trip' END,coalesce(o.trip_id,o.id),round(prior_due*100)::bigint,round(due*100)::bigint,round((prior_due-due)*100)::bigint,p_actor) RETURNING id INTO adjustment;
   PERFORM public.enqueue_fulfilment_refund(adjustment);
   SELECT count(*) INTO active_count FROM public.order_items WHERE order_id=o.id AND packing_state<>'unavailable';
   IF active_count=0 THEN
    UPDATE public.orders SET status='cancelled',cancel_reason='store_out_of_stock',cancelled_by='store_owner' WHERE id=o.id;
    IF o.trip_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.orders WHERE trip_id=o.trip_id AND status<>'cancelled') THEN
     UPDATE public.trips SET status='cancelled' WHERE id=o.trip_id;
     PERFORM public.enqueue_trip_refund(o.trip_id);
    END IF;
   END IF;
   copy:='Sorry, '||coalesce(line.product_name_at_order,'this item')||' isn''t available. We''ve removed it. ';
   IF o.payment_method='cod' THEN copy:=copy||'Your cash amount is now ₹'||to_char(due,'FM999999990.00')||'.';
   ELSIF due<prior_due THEN copy:=copy||'₹'||to_char(prior_due-due,'FM999999990.00')||' will be refunded to your original payment method.';
   ELSE copy:=copy||'Your payable amount is unchanged.'; END IF;
   INSERT INTO public.customer_notifications(customer_id,order_id,trip_id,event,title,body)
    VALUES(o.customer_id,o.id,o.trip_id,'item_unavailable:'||line.id,'Item unavailable',copy) ON CONFLICT(order_id,event) DO NOTHING;
  END IF;
  UPDATE public.orders SET packing_revision=packing_revision+1 WHERE id=o.id;
 END IF;
 result:=jsonb_build_object('revision',(SELECT packing_revision FROM public.orders WHERE id=o.id));
 INSERT INTO public.fulfilment_commands(id,order_id,line_id,actor_id,action,payload,result) VALUES(p_key,o.id,line.id,p_actor,p_action,payload,result);
 RETURN result;
END $$;

CREATE FUNCTION public.partner_ready_order(p_order uuid,p_store uuid,p_actor uuid) RETURNS public.orders
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders;
BEGIN
 o:=public.require_packing_actor(p_order,p_store,p_actor,true);
 IF o.status='packed' THEN RETURN o; END IF;
 o:=public.require_packing_actor(p_order,p_store,p_actor);
 IF NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id AND packing_state='picked')
  OR EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id AND packing_state='pending') THEN
  RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='PACKING_INCOMPLETE'; END IF;
 UPDATE public.orders SET status='packed' WHERE id=o.id RETURNING * INTO o;
 RETURN o;
END $$;
CREATE FUNCTION public.guard_packing_complete() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF OLD.status='placed' AND NEW.status='packed' AND
  (NEW.accepted_at IS NULL OR NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=NEW.id AND packing_state='picked')
   OR EXISTS(SELECT 1 FROM public.order_items WHERE order_id=NEW.id AND packing_state='pending')) THEN
  RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='PACKING_INCOMPLETE'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zzz_orders_packing_complete BEFORE UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.guard_packing_complete();

CREATE OR REPLACE FUNCTION public.cod_cash_due(p_order uuid) RETURNS numeric
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN o.payment_method<>'cod' THEN 0 WHEN o.trip_id IS NULL THEN greatest(coalesce(o.fulfilment_total,o.total),0)
 ELSE greatest(coalesce(t.fulfilment_total,t.total-coalesce((SELECT sum(c.total) FROM public.orders c WHERE c.trip_id=o.trip_id AND c.status='cancelled'),0)),0) END
 FROM public.orders o LEFT JOIN public.trips t ON t.id=o.trip_id WHERE o.id=p_order;
$$;
DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY['freeze_fulfilment_pricing(uuid)','create_checkout_attempt_before_fulfilment(uuid,uuid,text,text,jsonb)',
 'create_checkout_attempt(uuid,uuid,text,text,jsonb)','fulfilment_stock_guard()','set_product_pack_stock_before_fulfilment(uuid,uuid,integer)',
 'set_product_pack_stock(uuid,uuid,integer)','require_packing_actor(uuid,uuid,uuid,boolean)','reprice_fulfilment(uuid)',
 'partner_packing_command(uuid,uuid,uuid,uuid,text,boolean,integer,uuid)','partner_ready_order(uuid,uuid,uuid)','guard_packing_complete()'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon,authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO service_role';
 END LOOP;
END $$;
CREATE FUNCTION public.guard_fulfilment_fields() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF current_user NOT IN('postgres','service_role','supabase_admin') THEN
  IF TG_OP='INSERT' THEN
   IF TG_TABLE_NAME='orders' THEN
    IF (NEW.packing_revision<>0 OR NEW.fulfilment_pricing IS NOT NULL OR NEW.fulfilment_total IS NOT NULL OR NEW.fulfilment_item_total IS NOT NULL OR NEW.fulfilment_store_total IS NOT NULL OR NEW.fulfilment_discount_amount IS NOT NULL OR NEW.fulfilment_commission_amount IS NOT NULL) THEN RAISE EXCEPTION 'Fulfilment fields are server managed'; END IF;
   ELSIF TG_TABLE_NAME='order_items' THEN
    IF (NEW.packing_state<>'pending' OR NEW.packing_actor IS NOT NULL OR NEW.packing_updated_at IS NOT NULL) THEN RAISE EXCEPTION 'Packing is server managed'; END IF;
   ELSIF TG_TABLE_NAME='trips' THEN
    IF (NEW.fulfilment_total IS NOT NULL OR NEW.fulfilment_item_total IS NOT NULL OR NEW.fulfilment_discount_amount IS NOT NULL) THEN RAISE EXCEPTION 'Fulfilment bill is server managed'; END IF;
   END IF;
   RETURN NEW;
  END IF;
  IF TG_TABLE_NAME='orders' THEN
   IF (to_jsonb(NEW)->'packing_revision',to_jsonb(NEW)->'fulfilment_pricing',to_jsonb(NEW)->'fulfilment_total',to_jsonb(NEW)->'fulfilment_item_total',to_jsonb(NEW)->'fulfilment_store_total',to_jsonb(NEW)->'fulfilment_discount_amount',to_jsonb(NEW)->'fulfilment_commission_amount') IS DISTINCT FROM
      (to_jsonb(OLD)->'packing_revision',to_jsonb(OLD)->'fulfilment_pricing',to_jsonb(OLD)->'fulfilment_total',to_jsonb(OLD)->'fulfilment_item_total',to_jsonb(OLD)->'fulfilment_store_total',to_jsonb(OLD)->'fulfilment_discount_amount',to_jsonb(OLD)->'fulfilment_commission_amount') THEN RAISE EXCEPTION 'Fulfilment fields are server managed'; END IF;
  ELSIF TG_TABLE_NAME='order_items' THEN
   IF (NEW.packing_state,NEW.packing_actor,NEW.packing_updated_at) IS DISTINCT FROM (OLD.packing_state,OLD.packing_actor,OLD.packing_updated_at) THEN RAISE EXCEPTION 'Packing is server managed'; END IF;
  ELSIF TG_TABLE_NAME='trips' THEN
    IF (NEW.fulfilment_total,NEW.fulfilment_item_total,NEW.fulfilment_discount_amount) IS DISTINCT FROM (OLD.fulfilment_total,OLD.fulfilment_item_total,OLD.fulfilment_discount_amount) THEN RAISE EXCEPTION 'Fulfilment bill is server managed'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_order_fulfilment_fields BEFORE INSERT OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.guard_fulfilment_fields();
CREATE TRIGGER guard_line_fulfilment_fields BEFORE INSERT OR UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.guard_fulfilment_fields();
CREATE TRIGGER guard_trip_fulfilment_fields BEFORE INSERT OR UPDATE ON public.trips FOR EACH ROW EXECUTE FUNCTION public.guard_fulfilment_fields();
REVOKE ALL ON FUNCTION public.guard_fulfilment_fields() FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.snapshot_order_money(p_order uuid, p_legacy boolean DEFAULT false) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE o orders; s money_settings; commission bigint; total_gross bigint; net bigint;
BEGIN
  SELECT * INTO o FROM orders WHERE id = p_order;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'P0404', MESSAGE = 'Order not found'; END IF;
  IF EXISTS (SELECT 1 FROM order_line_money WHERE order_id = p_order) THEN
    RETURN (SELECT sum(net_paise) FROM order_line_money WHERE order_id = p_order);
  END IF;
  s := current_money_settings();
  IF p_legacy THEN s.gst_on_commission_bps := 0; s.tcs_bps := 0; s.tds_bps := 0; END IF;
  commission := round(coalesce(o.fulfilment_commission_amount,o.commission_amount, 0) * 100)::bigint;

  SELECT coalesce(sum(round(coalesce(store_unit_price_at_order, unit_price_at_order) * 100)::bigint * quantity), 0)
    INTO total_gross FROM order_items WHERE order_id = p_order AND packing_state<>'unavailable';
  -- Never block a delivery over bookkeeping: an order that can't be priced
  -- here gets no earning and shows up in the money reconciliation instead.
  IF total_gross = 0 OR commission > total_gross THEN RETURN NULL; END IF;

  -- Commission split by gross, largest remainder: floor shares, then one
  -- more paisa to the lines with the biggest fractions (ties by item id),
  -- so the lines always sum to the order's commission exactly.
  INSERT INTO order_line_money(order_item_id, order_id, store_id, quantity, unit_price_paise, gross_paise,
    commission_rate_bps, commission_paise, gst_on_commission_bps, gst_on_commission_paise,
    tcs_bps, tcs_paise, tds_bps, tds_paise, net_paise, legacy)
  WITH lines AS (
    SELECT i.id item, i.quantity qty, round(coalesce(i.store_unit_price_at_order, i.unit_price_at_order) * 100)::bigint unit
    FROM order_items i WHERE i.order_id = p_order AND i.packing_state<>'unavailable'
  ), shares AS (
    SELECT item, qty, unit, unit * qty gross, (commission * unit * qty) / total_gross floor_share,
           (commission * unit * qty) % total_gross rem
    FROM lines
  ), ranked AS (
    SELECT *, row_number() OVER (ORDER BY rem DESC, item) rn,
           commission - sum(floor_share) OVER () spread
    FROM shares
  ), final AS (
    SELECT item, qty, unit, gross, floor_share + CASE WHEN rn <= spread THEN 1 ELSE 0 END share FROM ranked
  )
  SELECT item, o.id, o.store_id, qty, unit, gross,
    CASE WHEN gross = 0 THEN 0 ELSE least(10000, round(share * 10000.0 / gross))::int END, share,
    s.gst_on_commission_bps, money_bps(share, s.gst_on_commission_bps),
    s.tcs_bps, money_bps(gross, s.tcs_bps), s.tds_bps, money_bps(gross, s.tds_bps),
    gross - share - money_bps(share, s.gst_on_commission_bps) - money_bps(gross, s.tcs_bps) - money_bps(gross, s.tds_bps),
    p_legacy
  FROM final;
  SELECT sum(net_paise) INTO net FROM order_line_money WHERE order_id = p_order;
  RETURN net;
END $$;

NOTIFY pgrst,'reload schema';
COMMIT;
