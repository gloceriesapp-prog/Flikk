-- Conditional handling fee. Historical orders and idempotent attempts retain
-- their stored bill. New quotes use the final delivery charge, not eligibility.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.delivery_settings
 ADD COLUMN free_delivery_handling_fee numeric(10,2) NOT NULL DEFAULT 9
 CHECK (free_delivery_handling_fee >= 0);
ALTER TABLE public.delivery_settings ALTER COLUMN handling_fee SET DEFAULT 6.70;
UPDATE public.delivery_settings SET handling_fee=6.70;
COMMENT ON COLUMN public.delivery_settings.free_delivery_handling_fee IS
 'Handling charged when the final delivery fee is zero, including welcome waivers. Otherwise handling_fee applies.';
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
  SELECT welcome_offer,free_delivery_handling_fee INTO c,normal_handling FROM delivery_settings LIMIT 1 FOR UPDATE;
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
COMMIT;
NOTIFY pgrst,'reload schema';
