\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- rider_delivery_pay with a cap (20261204140000): base + per km x each full
-- road km, never above rider_max_payout; extra-shop pay on top.
DO $$
DECLARE got numeric[];
BEGIN
 IF has_function_privilege('authenticated','rider_delivery_pay(numeric,integer,numeric)','EXECUTE') THEN
  RAISE EXCEPTION 'Pay rule exposed to API roles'; END IF;

 -- Default (cap 0) keeps the flat rule: base pay whatever the distance.
 UPDATE delivery_settings SET rider_base_payout=25,rider_per_km_payout=0,rider_extra_stop_payout=0,rider_max_payout=0;
 IF (SELECT amount FROM rider_delivery_pay(28,0,9.8))<>25 THEN RAISE EXCEPTION 'Flat pay changed'; END IF;

 -- The product rule: ₹23, +₹1 per full km, max ₹26.
 UPDATE delivery_settings SET rider_base_payout=23,rider_per_km_payout=1,rider_max_payout=26;
 SELECT array_agg((SELECT amount FROM rider_delivery_pay(28,0,km)) ORDER BY ord) INTO got
 FROM unnest(ARRAY[NULL,0,0.9,1,1.99,2.5,3,3.4,9.8,40]::numeric[]) WITH ORDINALITY AS t(km,ord);
 IF got<>ARRAY[23,23,23,24,24,25,26,26,26,26]::numeric[] THEN RAISE EXCEPTION 'Distance pay wrong: %',got; END IF;

 -- Extra-shop pay stays on top of the cap.
 UPDATE delivery_settings SET rider_extra_stop_payout=5;
 IF (SELECT amount FROM rider_delivery_pay(43,1,8))<>31 OR (SELECT base_amount FROM rider_delivery_pay(43,1,8))<>26
 OR (SELECT extra_stop_amount FROM rider_delivery_pay(43,1,8))<>5 THEN RAISE EXCEPTION 'Extra-shop pay lost under the cap'; END IF;

 -- No cap: distance pay keeps growing.
 UPDATE delivery_settings SET rider_max_payout=0,rider_extra_stop_payout=0;
 IF (SELECT amount FROM rider_delivery_pay(28,0,9))<>32 THEN RAISE EXCEPTION 'Uncapped per-km pay wrong'; END IF;

 -- The cap also bounds a flat base.
 UPDATE delivery_settings SET rider_base_payout=30,rider_per_km_payout=0,rider_max_payout=26;
 IF (SELECT amount FROM rider_delivery_pay(28,0,5))<>26 THEN RAISE EXCEPTION 'Flat base above the cap'; END IF;

 -- Out-of-range caps are refused.
 BEGIN UPDATE delivery_settings SET rider_max_payout=-1; RAISE EXCEPTION 'Negative cap accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
SELECT 'Rider pay cap verified' AS result;
