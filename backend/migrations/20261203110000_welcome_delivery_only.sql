-- Delivery-only welcome allowance. Handling is always the normal Admin fee.
-- Preserve usage, invalidate old quotes, and leave activation to the rollout.
BEGIN;
SET LOCAL lock_timeout='5s';
UPDATE public.delivery_settings SET welcome_offer=welcome_offer||jsonb_build_object(
 'feeScope','delivery_only','enabled',false,'version',(welcome_offer->>'version')::integer+1);
ALTER TABLE public.delivery_settings ALTER COLUMN welcome_offer SET DEFAULT
 '{"enabled":false,"identityMode":"phone","feeScope":"delivery_only","limit":3,"minCartValue":0,"maxDistanceKm":12,"startsAt":null,"endsAt":null,"validityDays":null,"budget":null,"failedDeliveryPolicy":"consume","version":1}';
CREATE OR REPLACE FUNCTION public.welcome_delivery_status(p_customer uuid,p_session uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c jsonb; mh text; v_phone text; mu integer; hist integer; used_budget numeric; remaining integer; enrolled timestamptz;
BEGIN
 SELECT welcome_offer INTO c FROM delivery_settings LIMIT 1;
 IF c->>'feeScope' IS DISTINCT FROM 'delivery_only' OR c->>'identityMode' IS DISTINCT FROM 'phone' OR NOT coalesce((c->>'enabled')::boolean,false) THEN RETURN jsonb_build_object('status','inactive','remaining',0); END IF;
 IF (c->>'startsAt')::timestamptz>now() OR (c->>'endsAt')::timestamptz<=now() THEN RETURN jsonb_build_object('status','inactive','remaining',0); END IF;
 mh:=welcome_delivery_enroll_mobile(p_customer);
 IF mh IS NULL THEN RETURN jsonb_build_object('status','verification_required','remaining',0); END IF;
 SELECT regexp_replace(phone,'[^0-9]','','g') INTO v_phone FROM users WHERE id=p_customer;
 IF length(v_phone)=10 THEN v_phone:='91'||v_phone; END IF;
 SELECT historical_used,enrolled_at INTO hist,enrolled FROM welcome_delivery_mobile WHERE mobile_hash=mh;
 IF (c->>'validityDays') IS NOT NULL AND enrolled+make_interval(days=>(c->>'validityDays')::integer)<=now() THEN
  RETURN jsonb_build_object('status','expired','remaining',0); END IF;
 -- OTP-authenticated customer identity is resolved from users, never a body phone.
 SELECT hist+count(*) INTO mu FROM welcome_delivery_redemptions WHERE mobile_hash=mh AND state<>'released';
 -- Existing paid checkouts in flight also reserve their place in the first three.
 -- Trip children count once; a partially delivered trip is already in history.
 SELECT mu+(SELECT count(*) FROM orders o JOIN users u ON u.id=o.customer_id
   WHERE u.phone=ANY(ARRAY[v_phone,'+'||v_phone,right(v_phone,10)]) AND o.trip_id IS NULL
   AND o.status NOT IN('delivered','cancelled','failed')
   AND NOT EXISTS(SELECT 1 FROM welcome_delivery_redemptions r WHERE r.kind='order' AND r.target_id=o.id))+
   (SELECT count(DISTINCT o.trip_id) FROM orders o JOIN users u ON u.id=o.customer_id
   WHERE u.phone=ANY(ARRAY[v_phone,'+'||v_phone,right(v_phone,10)]) AND o.trip_id IS NOT NULL
   AND o.status NOT IN('delivered','cancelled','failed')
   AND NOT EXISTS(SELECT 1 FROM orders d WHERE d.trip_id=o.trip_id AND d.status='delivered')
   AND NOT EXISTS(SELECT 1 FROM welcome_delivery_redemptions r WHERE r.kind='trip' AND r.target_id=o.trip_id)) INTO mu;
 remaining:=greatest(0,(c->>'limit')::integer-mu);
 used_budget:=0;
 IF c->>'budget' IS NOT NULL THEN
  SELECT coalesce(sum(waived),0) INTO used_budget FROM welcome_delivery_redemptions WHERE state<>'released';
 END IF;
 IF (c->>'budget') IS NOT NULL AND used_budget>=(c->>'budget')::numeric THEN remaining:=0; END IF;
 RETURN jsonb_build_object('status',CASE WHEN remaining>0 THEN 'eligible' ELSE 'exhausted' END,'remaining',remaining,'identityMode','phone','feeScope','delivery_only','version',(c->>'version')::integer,'budgetRemaining',CASE WHEN c->>'budget' IS NULL THEN NULL ELSE greatest(0,(c->>'budget')::numeric-used_budget) END);
END $$;
CREATE OR REPLACE FUNCTION public.create_checkout_attempt(p_customer_id uuid,p_attempt_id uuid,p_fingerprint text,p_kind text,p_args jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c jsonb; w jsonb:=p_args->'p_welcome'; v_result jsonb; eligibility jsonb; dev uuid; mh text; spent numeric; normal_handling numeric;
BEGIN
 -- Idempotent replays take the existing function's normal path, even after an
 -- offer expires. No new reservation, repricing or provider call on replay.
 IF EXISTS(SELECT 1 FROM checkout_attempts WHERE customer_id=p_customer_id AND attempt_id=p_attempt_id AND result IS NOT NULL) THEN
  RETURN create_checkout_attempt_before_welcome(p_customer_id,p_attempt_id,p_fingerprint,p_kind,p_args); END IF;
 IF w IS NOT NULL AND w<>'null'::jsonb THEN
  -- Serializes config, campaign budget and final-unit allocation. The critical
  -- section contains only local SQL; no attestation/payment network I/O.
  SELECT welcome_offer,handling_fee INTO c,normal_handling FROM delivery_settings LIMIT 1 FOR UPDATE;
  IF EXISTS(SELECT 1 FROM checkout_attempts WHERE customer_id=p_customer_id AND attempt_id=p_attempt_id AND result IS NOT NULL) THEN
   RETURN create_checkout_attempt_before_welcome(p_customer_id,p_attempt_id,p_fingerprint,p_kind,p_args); END IF;
  eligibility:=welcome_delivery_status(p_customer_id,NULL);
  IF c->>'feeScope' IS DISTINCT FROM 'delivery_only' OR c->>'identityMode' IS DISTINCT FROM 'phone' OR w->>'identityMode' IS DISTINCT FROM 'phone' OR w->>'feeScope' IS DISTINCT FROM 'delivery_only' OR eligibility->>'status'<>'eligible' OR (c->>'version')::integer<>(w->>'version')::integer
    OR coalesce((p_args->>'p_delivery_fee')::numeric,-1)<>0 OR (p_args->>'p_handling_fee')::numeric IS DISTINCT FROM normal_handling
    OR coalesce((w->>'waivedDelivery')::numeric,-1)<0 OR coalesce((w->>'waivedHandling')::numeric,-1)<>0
    OR (w->>'waived')::numeric IS DISTINCT FROM (w->>'waivedDelivery')::numeric+(w->>'waivedHandling')::numeric OR coalesce((w->>'waived')::numeric,0)<=0
    OR (p_args->>'p_item_total')::numeric<(c->>'minCartValue')::numeric
    OR (w->>'distanceKm') IS NULL OR (w->>'distanceKm')::numeric<0 OR (w->>'distanceKm')::numeric>(c->>'maxDistanceKm')::numeric THEN
   RAISE EXCEPTION 'Welcome eligibility changed' USING ERRCODE='P0420'; END IF;
  spent:=0;
  IF c->>'budget' IS NOT NULL THEN
   SELECT coalesce(sum(waived),0) INTO spent FROM welcome_delivery_redemptions WHERE state<>'released';
  END IF;
  IF (c->>'budget') IS NOT NULL AND spent+(w->>'waived')::numeric>(c->>'budget')::numeric THEN
   RAISE EXCEPTION 'Welcome budget changed' USING ERRCODE='P0420'; END IF;
  mh:=welcome_mobile_hash(p_customer_id);
 END IF;
 v_result:=create_checkout_attempt_before_welcome(p_customer_id,p_attempt_id,p_fingerprint,p_kind,p_args);
 IF w IS NOT NULL AND w<>'null'::jsonb AND NOT (v_result->>'replayed')::boolean THEN
  INSERT INTO welcome_delivery_redemptions(customer_id,attempt_id,kind,target_id,mobile_hash,device_id,waived,config_version,failed_policy,snapshot)
   VALUES(p_customer_id,p_attempt_id,p_kind,(v_result->'result'->>'id')::uuid,mh,dev,(w->>'waived')::numeric,(c->>'version')::integer,c->>'failedDeliveryPolicy',(w-'sessionId')||jsonb_build_object('terms',c,'handlingFee',p_args->'p_handling_fee','total',p_args->'p_total','itemTotal',p_args->'p_item_total'));
 END IF;
 RETURN v_result;
END $$;
CREATE OR REPLACE FUNCTION public.save_welcome_delivery_offer(p_actor text,p_reason text,p_expected_version integer,p_config jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old_config jsonb; new_config jsonb;
BEGIN
 IF length(trim(p_reason))<8 OR length(p_reason)>500 THEN RAISE EXCEPTION 'A correction reason is required'; END IF;
 IF p_config->>'feeScope' IS DISTINCT FROM 'delivery_only' OR p_config->>'identityMode' IS DISTINCT FROM 'phone' OR jsonb_typeof(p_config)<>'object' OR (p_config->>'limit')::integer NOT BETWEEN 1 AND 3
 OR (p_config->>'minCartValue')::numeric NOT BETWEEN 0 AND 1000000 OR (p_config->>'maxDistanceKm')::numeric NOT BETWEEN 0.1 AND 100
 OR p_config->>'failedDeliveryPolicy' NOT IN('consume','restore') OR jsonb_typeof(p_config->'enabled')<>'boolean'
 OR (p_config->>'budget')::numeric<0 OR (p_config->>'validityDays')::integer NOT BETWEEN 1 AND 3650
 OR (p_config->>'startsAt')::timestamptz >= (p_config->>'endsAt')::timestamptz
 THEN RAISE EXCEPTION 'Invalid welcome offer settings'; END IF;
 SELECT welcome_offer INTO old_config FROM delivery_settings LIMIT 1 FOR UPDATE;
 IF (old_config->>'version')::integer<>p_expected_version THEN RAISE EXCEPTION 'Settings changed; reload before saving' USING ERRCODE='P0421'; END IF;
 new_config:=p_config||jsonb_build_object('version',p_expected_version+1);
 UPDATE delivery_settings SET welcome_offer=new_config;
 INSERT INTO welcome_delivery_audit(actor,action,reason,detail) VALUES(p_actor,'configuration',p_reason,jsonb_build_object('from',old_config,'to',new_config));
 RETURN new_config;
END $$;
COMMIT;
NOTIFY pgrst,'reload schema';
