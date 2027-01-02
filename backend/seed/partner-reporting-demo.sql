-- Synthetic fixtures for the isolated Local Test Kirana store only.
-- The guarded Python runner supplies BEGIN / COMMIT (or ROLLBACK for --check).
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
DO $demo$
DECLARE
  target constant uuid := '295046f9-abf7-402d-9503-3ce64b9c18a1';
  buyer constant uuid := '00000000-0000-4000-b100-000000000001';
  address constant uuid := '00000000-0000-4000-b100-000000000002';
  shop public.stores%ROWTYPE;
  day_start timestamptz := date_trunc('day',now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
  week_start timestamptz := date_trunc('week',now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
  month_start timestamptz := date_trunc('month',now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
  sales_at timestamptz[];
  paid_at_times timestamptz[];
  gross_rupees numeric[] := ARRAY[1800,1500,1750,1250];
  payout_paise bigint[] := ARRAY[162000,100000,100000,92500];
  names text[] := ARRAY['previous month','earlier this month','this week','today'];
  oid uuid; product uuid; variant uuid; item uuid; payout uuid; i integer; existing integer; payable bigint;
BEGIN
  SELECT s.* INTO STRICT shop FROM public.stores s JOIN public.users u ON u.id=s.owner_user_id
    WHERE s.id=target AND s.name='Local Test Kirana' AND s.store_code='BA-7285'
      AND u.phone='+919100000002' AND u.is_approved=true FOR UPDATE OF s;
  IF current_database()<>'postgres' THEN RAISE EXCEPTION 'Expected local application database'; END IF;
  SELECT count(*) INTO existing FROM public.store_payouts
    WHERE idempotency_key LIKE 'local-partner-reporting-demo-v1:%';
  IF existing=4 THEN
    IF EXISTS (SELECT 1 FROM public.store_payouts WHERE idempotency_key LIKE 'local-partner-reporting-demo-v1:%'
      AND (store_id<>target OR recorded_by<>'local-test-fixture' OR note NOT LIKE 'LOCAL TEST ONLY%')) THEN
      RAISE EXCEPTION 'Existing fixture identity mismatch';
    END IF;
    RAISE NOTICE 'Local reporting demo already exists; no rows changed.';
    RETURN;
  END IF;
  IF existing<>0 OR EXISTS(SELECT 1 FROM public.orders WHERE store_id=target)
    OR EXISTS(SELECT 1 FROM public.store_ledger_entries WHERE store_id=target)
    OR EXISTS(SELECT 1 FROM public.store_payouts WHERE store_id=target) THEN
    RAISE EXCEPTION 'Expected an empty synthetic store; refusing to mix with existing money/order data.';
  END IF;
  IF shop.close_time<>'21:00' OR EXISTS(SELECT 1 FROM public.current_money_settings()
    WHERE gst_on_commission_bps<>0 OR tcs_bps<>0 OR tds_bps<>0) THEN
    RAISE EXCEPTION 'Demo expects local 21:00 closing and zero test tax settings; no settings will be changed.';
  END IF;
  -- Distinct calendar buckets are possible for the current late-month demo.
  sales_at:=ARRAY[month_start-interval '2 days'+interval '12 hours',
    month_start+interval '14 days 12 hours',week_start+interval '12 hours',day_start+interval '10 hours'];
  paid_at_times:=ARRAY[month_start-interval '1 day'+interval '12 hours',
    month_start+interval '15 days 12 hours',week_start+interval '22 hours',day_start+interval '16 hours'];
  IF NOT (sales_at[1]<month_start AND paid_at_times[1]<month_start
    AND sales_at[2]>=month_start AND paid_at_times[2]<week_start
    AND sales_at[3]>=week_start AND paid_at_times[3]<day_start
    AND paid_at_times[4]<now()) THEN
    RAISE EXCEPTION 'Current calendar/time cannot support these distinct test buckets; refusing misleading dates.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE id=buyer AND (phone<>'+910000009901' OR name<>'LOCAL TEST Reporting Customer')) THEN
    RAISE EXCEPTION 'Test customer ID collision';
  END IF;
  INSERT INTO public.users(id,phone,name,role,account_type,is_approved)
    VALUES(buyer,'+910000009901','LOCAL TEST Reporting Customer','customer','customer',true) ON CONFLICT(id) DO NOTHING;
  INSERT INTO public.addresses(id,user_id,line1,zone_id,latitude,longitude,recipient_name,recipient_phone,map_address)
    VALUES(address,buyer,'LOCAL TEST ONLY - imaginary address',shop.zone_id,shop.lat,shop.lng,
      'LOCAL TEST Reporting Customer','+910000009901','Synthetic local test address, Kaup');

  FOR i IN 1..4 LOOP
    oid:=('00000000-0000-4000-b101-'||lpad(i::text,12,'0'))::uuid;
    product:=('00000000-0000-4000-b110-'||lpad(i::text,12,'0'))::uuid;
    variant:=('00000000-0000-4000-b111-'||lpad(i::text,12,'0'))::uuid;
    item:=('00000000-0000-4000-b102-'||lpad(i::text,12,'0'))::uuid;
    INSERT INTO public.products(id,store_id,name,price,unit,category,customer_visible,stock_tracking_enabled,stock_quantity)
      VALUES(product,target,'LOCAL TEST reporting sale - '||names[i],gross_rupees[i],'1 pc','Grocery',false,true,10);
    INSERT INTO public.product_variants(id,product_id,unit_type,quantity,price,is_default,stock_quantity)
      VALUES(variant,product,'pc',1,gross_rupees[i],true,10);
    -- COD fixtures are below the existing local cap; no gateway or transfer.
    -- Keep every database trigger and constraint enabled.
    INSERT INTO public.orders(id,customer_id,store_id,address_id,status,item_total,store_item_total,
      delivery_fee,commission_amount,total,payment_method,order_number,placed_at,delivered_at)
      VALUES(oid,buyer,target,address,'delivered',gross_rupees[i],0,0,
        gross_rupees[i]/10,gross_rupees[i],'cod','GLO-9900-'||(1000+i)::text,
        sales_at[i]-interval '30 minutes',sales_at[i]);
    INSERT INTO public.order_items(id,order_id,product_id,variant_id,quantity,unit_price_at_order,store_unit_price_at_order)
      VALUES(item,oid,product,variant,1,gross_rupees[i],gross_rupees[i]);
    PERFORM public.post_order_earning(oid);
  END LOOP;

  FOR i IN 1..4 LOOP
    payout:=('00000000-0000-4000-b103-'||lpad(i::text,12,'0'))::uuid;
    SELECT coalesce(sum(amount_paise),0) INTO payable FROM public.store_ledger_entries
      WHERE store_id=target AND payable_at<=paid_at_times[i];
    IF payable<payout_paise[i] THEN RAISE EXCEPTION 'Demo payout exceeds payable historical earnings'; END IF;
    -- Append-only historical fixtures, paired with their ledger debits in this
    -- transaction. No RPC calls to banks, providers, or external services.
    INSERT INTO public.store_payouts(id,store_id,amount_paise,mode,utr,paid_at,covers_until,
      proof_path,note,recorded_by,idempotency_key,created_at)
      VALUES(payout,target,payout_paise[i],'bank_transfer','LOCALTESTDEMO000'||i::text,
        paid_at_times[i],paid_at_times[i],target::text||'/'||payout::text||'.jpg',
        'LOCAL TEST ONLY - no money was sent - '||names[i],'local-test-fixture',
        'local-partner-reporting-demo-v1:'||i::text,paid_at_times[i]);
    INSERT INTO public.store_ledger_entries(store_id,payout_id,type,amount_paise,payable_at,
      created_by,reference,idempotency_key,notes,created_at)
      VALUES(target,payout,'PAYOUT',-payout_paise[i],paid_at_times[i],'local-test-fixture',
        'LOCALTESTDEMO000'||i::text,'payout:'||payout::text,
        'LOCAL TEST ONLY - synthetic payout, no transfer',paid_at_times[i]);
  END LOOP;
  -- Triggers remain enabled, but fixture notifications must never be sent,
  -- even if a developer starts a local notification worker in a later session.
  UPDATE public.store_payout_push_outbox SET state='skipped',completed_at=now(),
    lease_token=NULL,lease_until=NULL,last_error='LOCAL TEST ONLY - notification intentionally suppressed'
    WHERE store_id=target AND payout_id IN (
      SELECT id FROM public.store_payouts WHERE idempotency_key LIKE 'local-partner-reporting-demo-v1:%');
  UPDATE public.customer_notifications SET attempts=6,lease_token=NULL,lease_until=NULL,
    body='LOCAL TEST ONLY - no notification sent. '||body
    WHERE customer_id=buyer AND order_id::text LIKE '00000000-0000-4000-b101-%';
  UPDATE public.merchant_order_push_outbox SET state='skipped',completed_at=now(),
    lease_token=NULL,lease_until=NULL,last_error='LOCAL TEST ONLY - notification intentionally suppressed'
    WHERE store_id=target AND order_id::text LIKE '00000000-0000-4000-b101-%';
  IF EXISTS(SELECT 1 FROM public.store_payout_push_outbox WHERE store_id=target
      AND payout_id::text LIKE '00000000-0000-4000-b103-%' AND state<>'skipped')
    OR EXISTS(SELECT 1 FROM public.customer_notifications WHERE customer_id=buyer
      AND order_id::text LIKE '00000000-0000-4000-b101-%' AND attempts<6) THEN
    RAISE EXCEPTION 'Fixture notifications were not suppressed';
  END IF;
  IF (SELECT balance_paise FROM public.store_money_summary(target))<>112500 THEN
    RAISE EXCEPTION 'Fixture ledger does not reconcile';
  END IF;
  IF EXISTS (
    SELECT 1 FROM (VALUES('today',125000::bigint,92500::bigint),('week',300000,192500),
      ('month',450000,292500),('all',630000,454500)) expected(period,sales,paid)
    CROSS JOIN LATERAL public.store_money_period_summary(target,expected.period) r
    WHERE r.sales_paise<>expected.sales OR r.paid_paise<>expected.paid OR r.balance_paise<>112500
  ) THEN RAISE EXCEPTION 'Fixture period totals do not match'; END IF;
END
$demo$;
SELECT p.period, r.sales_paise/100.0 AS sales_rupees,r.paid_paise/100.0 AS paid_rupees,
  r.balance_paise/100.0 AS balance_rupees
FROM (VALUES('today'),('week'),('month'),('all')) p(period)
CROSS JOIN LATERAL public.store_money_period_summary('295046f9-abf7-402d-9503-3ce64b9c18a1',p.period) r;
