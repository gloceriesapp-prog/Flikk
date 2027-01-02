-- Synthetic fixtures in the disposable database only.
DO $$ BEGIN
  IF current_database()<>'flikk_store_reporting_tests' THEN RAISE EXCEPTION 'Disposable database required'; END IF;
END $$;
INSERT INTO public.orders VALUES
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-0000000000a1','delivered','2026-12-27 12:00+05:30'),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-0000000000a1','delivered','2026-12-28 00:00+05:30'),
 ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-0000000000a1','delivered','2026-12-31 23:59:59.999999+05:30'),
 ('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-0000000000a1','delivered','2027-01-01 00:00+05:30'),
 ('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-0000000000a1','delivered','2027-01-01 00:15+05:30'),
 ('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-0000000000a1','delivered','2027-01-01 01:00+05:30'),
 ('00000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-0000000000a1','failed','2027-01-01 00:05+05:30'),
 ('00000000-0000-4000-8000-000000000008','00000000-0000-4000-8000-0000000000a2','delivered','2027-01-01 00:01+05:30');
INSERT INTO public.order_line_money
 SELECT id,store_id,(right(id::text,1)::integer)*100 FROM public.orders;
INSERT INTO public.order_line_money VALUES
 ('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-0000000000a1',50);
INSERT INTO public.store_payouts VALUES
 ('00000000-0000-4000-8000-0000000000a1',50,'2026-12-27 12:00+05:30'),
 ('00000000-0000-4000-8000-0000000000a1',100,'2026-12-28 00:00+05:30'),
 ('00000000-0000-4000-8000-0000000000a1',150,'2026-12-31 23:59:59.999999+05:30'),
 ('00000000-0000-4000-8000-0000000000a1',200,'2027-01-01 00:00+05:30'),
 ('00000000-0000-4000-8000-0000000000a1',300,'2027-01-01 00:15+05:30'),
 ('00000000-0000-4000-8000-0000000000a1',400,'2027-01-01 01:00+05:30'),
 ('00000000-0000-4000-8000-0000000000a2',5000,'2027-01-01 00:01+05:30');
INSERT INTO public.store_ledger_entries VALUES
 ('00000000-0000-4000-8000-0000000000a1',1000),
 ('00000000-0000-4000-8000-0000000000a1',-400),
 ('00000000-0000-4000-8000-0000000000a1',-50),
 ('00000000-0000-4000-8000-0000000000a1',25),
 ('00000000-0000-4000-8000-0000000000a2',9999);
INSERT INTO public.orders
 SELECT md5('report-test-'||n)::uuid,'00000000-0000-4000-8000-0000000000a4','delivered','2027-01-01 00:01+05:30'
 FROM generate_series(1,5100) n;
INSERT INTO public.order_line_money
 SELECT id,store_id,1 FROM public.orders WHERE store_id='00000000-0000-4000-8000-0000000000a4';

BEGIN READ ONLY;
SET LOCAL TIME ZONE 'America/Los_Angeles';
SET LOCAL ROLE service_role;
DO $$
DECLARE r record; p text; expected_sales bigint; expected_paid bigint; expected_count bigint;
BEGIN
  FOREACH p IN ARRAY ARRAY['today','week','month','all'] LOOP
    SELECT * INTO STRICT r FROM public.store_money_period_summary('00000000-0000-4000-8000-0000000000a1',p,'2027-01-01 00:15+05:30');
    expected_sales:=CASE p WHEN 'week' THEN 950 WHEN 'all' THEN 1050 ELSE 450 END;
    expected_paid:=CASE p WHEN 'week' THEN 450 WHEN 'all' THEN 500 ELSE 200 END;
    expected_count:=CASE p WHEN 'week' THEN 3 WHEN 'all' THEN 4 ELSE 1 END;
    IF r.sales_paise<>expected_sales OR r.paid_paise<>expected_paid OR r.order_count<>expected_count OR r.balance_paise<>575 THEN
      RAISE EXCEPTION 'Wrong totals or balance for %: %',p,row_to_json(r);
    END IF;
    IF p IN ('today','month') AND r.period_start<>'2026-12-31 18:30Z'::timestamptz THEN RAISE EXCEPTION 'IST month/day start failed'; END IF;
    IF p='week' AND r.period_start<>'2026-12-27 18:30Z'::timestamptz THEN RAISE EXCEPTION 'IST Monday start failed'; END IF;
    IF p='all' AND r.period_start IS NOT NULL THEN RAISE EXCEPTION 'All time was bounded'; END IF;
  END LOOP;
  SELECT * INTO STRICT r FROM public.store_money_period_summary('00000000-0000-4000-8000-0000000000a1','today','2026-12-31 18:29:59Z');
  IF r.sales_paise<>0 OR r.period_start<>'2026-12-30 18:30Z'::timestamptz THEN RAISE EXCEPTION 'Pre-midnight boundary failed'; END IF;
  SELECT * INTO STRICT r FROM public.store_money_period_summary('00000000-0000-4000-8000-0000000000a3','all','2027-01-01 00:15+05:30');
  IF r.sales_paise<>0 OR r.paid_paise<>0 OR r.order_count<>0 OR r.balance_paise<>0 THEN RAISE EXCEPTION 'Empty store did not return zeros'; END IF;
  SELECT * INTO STRICT r FROM public.store_money_period_summary('00000000-0000-4000-8000-0000000000a4','today','2027-01-01 00:15+05:30');
  IF r.sales_paise<>5100 OR r.order_count<>5100 THEN RAISE EXCEPTION 'Large report was truncated'; END IF;
  BEGIN
    PERFORM public.store_money_period_summary('00000000-0000-4000-8000-0000000000a1','invalid');
    RAISE EXCEPTION 'Invalid period accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM public.store_money_period_summary(NULL,'today');
    RAISE EXCEPTION 'Null store accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM public.store_money_period_summary('00000000-0000-4000-8000-0000000000a1',NULL);
    RAISE EXCEPTION 'Null period accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM public.store_money_period_summary('00000000-0000-4000-8000-0000000000a1','today',NULL);
    RAISE EXCEPTION 'Null clock accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF has_function_privilege('anon','public.store_money_period_summary(uuid,text,timestamptz)','EXECUTE')
     OR has_function_privilege('authenticated','public.store_money_period_summary(uuid,text,timestamptz)','EXECUTE') THEN
    RAISE EXCEPTION 'Reporting function exposed to clients';
  END IF;
END $$;
COMMIT;
