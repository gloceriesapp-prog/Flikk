-- Two actionable, synthetic COD orders for the existing local demo store.
-- Run only with the exact-local guarded fixture runner. No timers/settings changed.
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
DO $demo$
DECLARE
  target constant uuid := '295046f9-abf7-402d-9503-3ce64b9c18a1';
  buyer constant uuid := '00000000-0000-4000-b100-000000000001';
  address constant uuid := '00000000-0000-4000-b100-000000000002';
  shop public.stores%ROWTYPE;
  oid uuid; product uuid; variant uuid; item uuid; i integer; j integer; qty integer;
  prices numeric[]:=ARRAY[120,48];
  names text[]:=ARRAY['LOCAL TEST Rice 1 kg','LOCAL TEST Sugar 1 kg'];
  subtotal numeric; rate numeric; cap numeric; fee numeric; existing integer;
  balance_before bigint; earned_before bigint; paid_before bigint; snap record;
BEGIN
  SELECT s.* INTO STRICT shop FROM public.stores s JOIN public.users u ON u.id=s.owner_user_id
    WHERE s.id=target AND s.name='Local Test Kirana' AND s.store_code='BA-7285'
      AND u.phone='+919100000002' AND u.is_approved FOR UPDATE OF s;
  IF current_database()<>'postgres' THEN RAISE EXCEPTION 'Expected local database'; END IF;
  PERFORM 1 FROM public.users WHERE id=buyer AND phone='+910000009901' AND name='LOCAL TEST Reporting Customer';
  IF NOT FOUND THEN RAISE EXCEPTION 'Synthetic reporting customer required'; END IF;
  PERFORM 1 FROM public.addresses WHERE id=address AND user_id=buyer AND line1='LOCAL TEST ONLY - imaginary address';
  IF NOT FOUND THEN RAISE EXCEPTION 'Synthetic reporting address required'; END IF;
  IF EXISTS(SELECT 1 FROM public.orders WHERE id::text LIKE '00000000-0000-4000-b201-%' AND store_id<>target) THEN
    RAISE EXCEPTION 'Fixture ID belongs to another store';
  END IF;
  SELECT count(*) INTO existing FROM public.orders WHERE id IN
    ('00000000-0000-4000-b201-000000000001','00000000-0000-4000-b201-000000000002');
  IF existing=2 THEN
    RAISE NOTICE 'New-order fixtures already exist; preserving their current state.';
    RETURN;
  ELSIF existing<>0 THEN RAISE EXCEPTION 'Partial new-order fixture set; refusing to overwrite'; END IF;

  SELECT * INTO STRICT snap FROM public.store_money_summary(target);
  balance_before:=snap.balance_paise; earned_before:=snap.earned_paise; paid_before:=snap.paid_paise;
  SELECT coalesce(shop.commission_rate,
    (SELECT commission_rate FROM public.category_commission_rates WHERE lower(btrim(category))='grocery'),
    p.commission_rate),p.commission_cap_per_order INTO STRICT rate,cap FROM public.platform_settings p LIMIT 1;
  IF rate IS NULL OR rate<0 OR rate>1 THEN RAISE EXCEPTION 'Valid local commission settings required'; END IF;

  FOR j IN 1..2 LOOP
    product:=('00000000-0000-4000-b210-'||lpad(j::text,12,'0'))::uuid;
    variant:=('00000000-0000-4000-b211-'||lpad(j::text,12,'0'))::uuid;
    INSERT INTO public.products(id,store_id,name,price,unit,category,customer_visible,stock_tracking_enabled,stock_quantity)
      VALUES(product,target,names[j],prices[j],'1 kg','Grocery',false,true,20);
    INSERT INTO public.product_variants(id,product_id,unit_type,quantity,price,is_default,stock_quantity)
      VALUES(variant,product,'kg',1,prices[j],true,20);
  END LOOP;
  FOR i IN 1..2 LOOP
    oid:=('00000000-0000-4000-b201-'||lpad(i::text,12,'0'))::uuid;
    subtotal:=CASE i WHEN 1 THEN 216 ELSE 288 END;
    fee:=round(subtotal*rate,2);
    IF cap IS NOT NULL THEN fee:=least(fee,cap); END IF;
    INSERT INTO public.orders(id,customer_id,store_id,address_id,status,item_total,store_item_total,
      delivery_fee,commission_amount,total,payment_method,order_number)
      VALUES(oid,buyer,target,address,'placed',subtotal,0,0,fee,subtotal,'cod','GLO-9900-'||(2000+i)::text);
    FOR j IN 1..2 LOOP
      product:=('00000000-0000-4000-b210-'||lpad(j::text,12,'0'))::uuid;
      variant:=('00000000-0000-4000-b211-'||lpad(j::text,12,'0'))::uuid;
      item:=('00000000-0000-4000-b202-'||lpad(((i-1)*2+j)::text,12,'0'))::uuid;
      qty:=CASE WHEN i=j THEN 1 ELSE 2 END;
      INSERT INTO public.order_items(id,order_id,product_id,variant_id,quantity,unit_price_at_order,store_unit_price_at_order)
        VALUES(item,oid,product,variant,qty,prices[j],prices[j]);
    END LOOP;
  END LOOP;
  -- Keep all normal triggers, but never send external fixture notifications.
  UPDATE public.merchant_order_push_outbox SET state='skipped',completed_at=now(),
    lease_token=NULL,lease_until=NULL,last_error='LOCAL TEST ONLY - notification suppressed'
    WHERE store_id=target AND order_id::text LIKE '00000000-0000-4000-b201-%';
  UPDATE public.customer_notifications SET attempts=6,lease_token=NULL,lease_until=NULL,
    body='LOCAL TEST ONLY - no notification sent. '||body
    WHERE customer_id=buyer AND order_id::text LIKE '00000000-0000-4000-b201-%';

  IF EXISTS(SELECT 1 FROM public.orders WHERE id::text LIKE '00000000-0000-4000-b201-%'
    AND (store_id<>target OR status<>'placed' OR accepted_at IS NOT NULL OR store_visible_at IS NULL
      OR acceptance_deadline_at<=now() OR store_item_total<>item_total)) THEN
    RAISE EXCEPTION 'New-order fixture is not actionable or totals do not match';
  END IF;
  SELECT * INTO STRICT snap FROM public.store_money_summary(target);
  IF snap.balance_paise<>balance_before OR snap.earned_paise<>earned_before OR snap.paid_paise<>paid_before THEN
    RAISE EXCEPTION 'Undelivered fixtures changed the money ledger';
  END IF;
  IF EXISTS(SELECT 1 FROM public.merchant_order_push_outbox WHERE store_id=target
      AND order_id::text LIKE '00000000-0000-4000-b201-%' AND state<>'skipped')
    OR EXISTS(SELECT 1 FROM public.customer_notifications WHERE customer_id=buyer
      AND order_id::text LIKE '00000000-0000-4000-b201-%' AND attempts<6) THEN
    RAISE EXCEPTION 'Fixture notification was not suppressed';
  END IF;
END
$demo$;
-- Durable suppression: pre-create reminder keys too, so later worker passes
-- cannot create an external notification after this transaction commits.
DO $$ DECLARE o record; BEGIN
 FOR o IN SELECT id,store_id FROM public.orders WHERE id IN
  ('00000000-0000-4000-b201-000000000001','00000000-0000-4000-b201-000000000002')
  AND store_id='295046f9-abf7-402d-9503-3ce64b9c18a1' LOOP
  PERFORM public.enqueue_store_alert(o.id,o.store_id,'accept_reminder');
  UPDATE public.merchant_order_push_outbox SET state='skipped',completed_at=now(),
   lease_token=NULL,lease_until=NULL,last_error='LOCAL TEST ONLY - notification suppressed'
   WHERE order_id=o.id;
 END LOOP;
END $$;
SELECT order_number,status,total,acceptance_deadline_at AT TIME ZONE 'Asia/Kolkata' AS accept_before_ist
  FROM public.orders WHERE id IN
  ('00000000-0000-4000-b201-000000000001','00000000-0000-4000-b201-000000000002') ORDER BY order_number;
