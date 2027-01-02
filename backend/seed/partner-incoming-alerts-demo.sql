-- Three actionable, synthetic COD orders for the existing local demo store.
-- Run only with the exact-local guarded fixture runner. No timers/settings changed.
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
DO $demo$
DECLARE
  target constant uuid := '295046f9-abf7-402d-9503-3ce64b9c18a1';
  buyer uuid := '00000000-0000-4000-b100-000000000001';
  address uuid := '00000000-0000-4000-b100-000000000002';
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
  IF EXISTS(SELECT 1 FROM public.orders WHERE id::text LIKE '00000000-0000-4000-b301-%' AND store_id<>target) THEN
    RAISE EXCEPTION 'Fixture ID belongs to another store';
  END IF;
  SELECT count(*) INTO existing FROM public.orders WHERE id IN
    ('00000000-0000-4000-b301-000000000001','00000000-0000-4000-b301-000000000002','00000000-0000-4000-b301-000000000003');
  IF existing=3 THEN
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
    product:=('00000000-0000-4000-b310-'||lpad(j::text,12,'0'))::uuid;
    variant:=('00000000-0000-4000-b311-'||lpad(j::text,12,'0'))::uuid;
    INSERT INTO public.products(id,store_id,name,price,unit,category,customer_visible,stock_tracking_enabled,stock_quantity,image_url)
      VALUES(product,target,names[j],prices[j],'1 kg','Grocery',false,true,20,'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAIAAABt+uBvAAAClElEQVR4nO3cT0iTcRzH8e/zbOoifYx1WTXGstAgCIwIT4IQuxUEEdihQ4GHRDMYdTDoUBdB8U8QHgQxhHWJQghily526ZQQohI6Df8kaMFkD7JnLmLQQXSfQz+f58eez2uX7Xng4cd73z3PBuMxtu3vQoczy+wjBsI4QQADAQwEMBDAQAADAQwEMBDAQEBQjkB65a54JBF7rfaAhtofq2nv0hxRJrPy6ojSlZiVV0fteniSdiVQWrPxUbgqThDAQAADAQzkyjfprlRAtDT/5H+PwAkCGAhgIICBAAYCGMiVy/zL9oJUKE4QwEAAAwEMBDAQwEAAAwEMBDAQwEAAAwEMBDAQwEAAAwEMBDAQwEAAA+kXKLdTmOhb67k+t2/7oxv7t/g00KveH7HGkGGIf/8GXF7Hs6gVDk6Nbx64N/vbGUou338ara0PTA6s57KFk5Gqb192Bt41iU8myAof+q44TnHs+ertzsjpeM3b0Z9X2qzkcLy51dq198Qjep2k3wyvX71W39R8XEQWZnKXWy0RudRSa5qefSA1CuTki6uZ3aXZ3L+XpSd7Rfn78IhGgYJVxuORs1sb+ekPv0Tk3MVjM5+zIvJ1OutdH50CiYhhyL3e6MfUVmbOvvUg8un9dn9PZmXBrg6ZPrqKlQxOXZCDttSdCLyYPC8iE31r7d2RMw2hzLy9OGuL3wJBbTfDqZGN6hrTyRfvPDwlHtE3UKwxlByKe70Kzc5BGmIggIEABgIYCGAggIEABgIYCGAggIEABgIYCGAggIEABgIYCGAggIEABnIlUEL1ncP0WRUnyK1ACc2GSNV6VE5QQptGClei+DaBJbyPoo/wJA0wEMBAAAMBDAQwEMBAAAMBDAQwkJT3B0rPmtJ0hf8JAAAAAElFTkSuQmCC');
    INSERT INTO public.product_variants(id,product_id,unit_type,quantity,price,is_default,stock_quantity)
      VALUES(variant,product,'kg',1,prices[j],true,20);
  END LOOP;
  FOR i IN 1..3 LOOP
    buyer:=('00000000-0000-4000-b300-'||lpad(i::text,12,'0'))::uuid;
    address:=('00000000-0000-4000-b309-'||lpad(i::text,12,'0'))::uuid;
    INSERT INTO public.users(id,phone,name,role,account_type,is_approved)
      VALUES(buyer,'+9100000099'||(10+i)::text,'LOCAL TEST Incoming Customer '||i,'customer','customer',true);
    INSERT INTO public.addresses(id,user_id,line1,zone_id,latitude,longitude,recipient_name,recipient_phone,map_address)
      VALUES(address,buyer,'LOCAL TEST ONLY - imaginary address',shop.zone_id,shop.lat,shop.lng,
        'LOCAL TEST Incoming Customer '||i,'+9100000099'||(10+i)::text,'Synthetic local test address, Kaup');
    oid:=('00000000-0000-4000-b301-'||lpad(i::text,12,'0'))::uuid;
    subtotal:=CASE WHEN i%2=1 THEN 216 ELSE 288 END;
    fee:=round(subtotal*rate,2);
    IF cap IS NOT NULL THEN fee:=least(fee,cap); END IF;
    INSERT INTO public.orders(id,customer_id,store_id,address_id,status,item_total,store_item_total,
      delivery_fee,commission_amount,total,payment_method,order_number)
      VALUES(oid,buyer,target,address,'placed',subtotal,0,0,fee,subtotal,'cod','GLO-9900-'||(3000+i)::text);
    FOR j IN 1..2 LOOP
      product:=('00000000-0000-4000-b310-'||lpad(j::text,12,'0'))::uuid;
      variant:=('00000000-0000-4000-b311-'||lpad(j::text,12,'0'))::uuid;
      item:=('00000000-0000-4000-b302-'||lpad(((i-1)*2+j)::text,12,'0'))::uuid;
      qty:=CASE WHEN (i-1)%2+1=j THEN 1 ELSE 2 END;
      INSERT INTO public.order_items(id,order_id,product_id,variant_id,quantity,unit_price_at_order,store_unit_price_at_order)
        VALUES(item,oid,product,variant,qty,prices[j],prices[j]);
    END LOOP;
  END LOOP;
  -- Keep all normal triggers, but never send external fixture notifications.
  UPDATE public.merchant_order_push_outbox SET state='skipped',completed_at=now(),
    lease_token=NULL,lease_until=NULL,last_error='LOCAL TEST ONLY - notification suppressed'
    WHERE store_id=target AND order_id::text LIKE '00000000-0000-4000-b301-%';
  UPDATE public.customer_notifications SET attempts=6,lease_token=NULL,lease_until=NULL,
    body='LOCAL TEST ONLY - no notification sent. '||body
    WHERE order_id::text LIKE '00000000-0000-4000-b301-%';

  IF EXISTS(SELECT 1 FROM public.orders WHERE id::text LIKE '00000000-0000-4000-b301-%'
    AND (store_id<>target OR status<>'placed' OR accepted_at IS NOT NULL OR store_visible_at IS NULL
      OR acceptance_deadline_at<=now() OR store_item_total<>item_total)) THEN
    RAISE EXCEPTION 'New-order fixture is not actionable or totals do not match';
  END IF;
  SELECT * INTO STRICT snap FROM public.store_money_summary(target);
  IF snap.balance_paise<>balance_before OR snap.earned_paise<>earned_before OR snap.paid_paise<>paid_before THEN
    RAISE EXCEPTION 'Undelivered fixtures changed the money ledger';
  END IF;
  IF EXISTS(SELECT 1 FROM public.merchant_order_push_outbox WHERE store_id=target
      AND order_id::text LIKE '00000000-0000-4000-b301-%' AND state<>'skipped')
    OR EXISTS(SELECT 1 FROM public.customer_notifications WHERE customer_id=buyer
      AND order_id::text LIKE '00000000-0000-4000-b301-%' AND attempts<6) THEN
    RAISE EXCEPTION 'Fixture notification was not suppressed';
  END IF;
END
$demo$;
-- Durable suppression: pre-create reminder keys too, so later worker passes
-- cannot create an external notification after this transaction commits.
DO $$ DECLARE o record; BEGIN
 FOR o IN SELECT id,store_id FROM public.orders WHERE id IN
  ('00000000-0000-4000-b301-000000000001','00000000-0000-4000-b301-000000000002','00000000-0000-4000-b301-000000000003')
  AND store_id='295046f9-abf7-402d-9503-3ce64b9c18a1' LOOP
  PERFORM public.enqueue_store_alert(o.id,o.store_id,'accept_reminder');
  UPDATE public.merchant_order_push_outbox SET state='skipped',completed_at=now(),
   lease_token=NULL,lease_until=NULL,last_error='LOCAL TEST ONLY - notification suppressed'
   WHERE order_id=o.id;
 END LOOP;
END $$;
SELECT order_number,status,total,acceptance_deadline_at AT TIME ZONE 'Asia/Kolkata' AS accept_before_ist
  FROM public.orders WHERE id IN
  ('00000000-0000-4000-b301-000000000001','00000000-0000-4000-b301-000000000002','00000000-0000-4000-b301-000000000003') ORDER BY order_number;
