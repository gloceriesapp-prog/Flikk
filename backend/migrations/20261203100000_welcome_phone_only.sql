-- Phone-only welcome offer, explicitly requested before device verification rollout.
-- No activation and no normal delivery/handling price changes in this migration.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.welcome_delivery_redemptions ALTER COLUMN device_id DROP NOT NULL;
UPDATE public.delivery_settings SET welcome_offer=welcome_offer||jsonb_build_object(
 'identityMode','phone','enabled',false,'version',(welcome_offer->>'version')::integer+1);
ALTER TABLE public.delivery_settings ALTER COLUMN welcome_offer SET DEFAULT
 '{"enabled":false,"identityMode":"phone","limit":3,"minCartValue":0,"maxDistanceKm":12,"startsAt":null,"endsAt":null,"validityDays":null,"budget":null,"failedDeliveryPolicy":"consume","version":1}';
-- This private ledger keeps subsequently paid deliveries in lifetime phone history.
CREATE TABLE public.welcome_delivery_paid_usage (
 kind text NOT NULL CHECK(kind IN('order','trip')),target_id uuid NOT NULL,
 mobile_hash text NOT NULL,PRIMARY KEY(kind,target_id)
);
ALTER TABLE public.welcome_delivery_paid_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.welcome_delivery_paid_usage FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.welcome_delivery_paid_usage TO service_role;
CREATE FUNCTION public.welcome_delivery_enroll_mobile(p_customer uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE mh text; v_phone text; hist integer;
BEGIN
 mh:=welcome_mobile_hash(p_customer);
 IF mh IS NULL THEN RETURN NULL; END IF;
 -- Preserve mobile history across account deletion. Seed only once. Trips count
 -- once; their child orders are excluded, including partially delivered trips.
 PERFORM pg_advisory_xact_lock(hashtextextended(mh,17));
 SELECT regexp_replace(phone,'[^0-9]','','g') INTO v_phone FROM users WHERE id=p_customer;
 IF length(v_phone)=10 THEN v_phone:='91'||v_phone; END IF;
 IF NOT EXISTS(SELECT 1 FROM welcome_delivery_mobile WHERE mobile_hash=mh) THEN
 SELECT (SELECT count(*) FROM orders o JOIN users u ON u.id=o.customer_id
   WHERE u.phone=ANY(ARRAY[v_phone,'+'||v_phone,right(v_phone,10)]) AND o.trip_id IS NULL AND o.status='delivered'
   AND NOT EXISTS(SELECT 1 FROM welcome_delivery_redemptions r WHERE r.kind='order' AND r.target_id=o.id))+
   (SELECT count(DISTINCT o.trip_id) FROM orders o JOIN users u ON u.id=o.customer_id
   WHERE u.phone=ANY(ARRAY[v_phone,'+'||v_phone,right(v_phone,10)]) AND o.trip_id IS NOT NULL AND o.status='delivered'
   AND NOT EXISTS(SELECT 1 FROM welcome_delivery_redemptions r WHERE r.kind='trip' AND r.target_id=o.trip_id)) INTO hist;
 INSERT INTO welcome_delivery_paid_usage(kind,target_id,mobile_hash)
 SELECT CASE WHEN o.trip_id IS NULL THEN 'order' ELSE 'trip' END,coalesce(o.trip_id,o.id),mh
 FROM orders o JOIN users u ON u.id=o.customer_id
 WHERE u.phone=ANY(ARRAY[v_phone,'+'||v_phone,right(v_phone,10)]) AND o.status='delivered'
 ON CONFLICT DO NOTHING;
 INSERT INTO welcome_delivery_mobile(mobile_hash,historical_used) VALUES(mh,hist) ON CONFLICT DO NOTHING;
 END IF;
 RETURN mh;
END $$;
CREATE OR REPLACE FUNCTION public.welcome_delivery_status(p_customer uuid,p_session uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c jsonb; mh text; v_phone text; mu integer; hist integer; used_budget numeric; remaining integer; enrolled timestamptz;
BEGIN
 SELECT welcome_offer INTO c FROM delivery_settings LIMIT 1;
 IF c->>'identityMode' IS DISTINCT FROM 'phone' OR NOT coalesce((c->>'enabled')::boolean,false) THEN RETURN jsonb_build_object('status','inactive','remaining',0); END IF;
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
 RETURN jsonb_build_object('status',CASE WHEN remaining>0 THEN 'eligible' ELSE 'exhausted' END,'remaining',remaining,'identityMode','phone','version',(c->>'version')::integer,'budgetRemaining',CASE WHEN c->>'budget' IS NULL THEN NULL ELSE greatest(0,(c->>'budget')::numeric-used_budget) END);
END $$;
CREATE OR REPLACE FUNCTION public.create_checkout_attempt(p_customer_id uuid,p_attempt_id uuid,p_fingerprint text,p_kind text,p_args jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c jsonb; w jsonb:=p_args->'p_welcome'; v_result jsonb; eligibility jsonb; dev uuid; mh text; spent numeric;
BEGIN
 -- Idempotent replays take the existing function's normal path, even after an
 -- offer expires. No new reservation, repricing or provider call on replay.
 IF EXISTS(SELECT 1 FROM checkout_attempts WHERE customer_id=p_customer_id AND attempt_id=p_attempt_id AND result IS NOT NULL) THEN
  RETURN create_checkout_attempt_before_welcome(p_customer_id,p_attempt_id,p_fingerprint,p_kind,p_args); END IF;
 IF w IS NOT NULL AND w<>'null'::jsonb THEN
  -- Serializes config, campaign budget and final-unit allocation. The critical
  -- section contains only local SQL; no attestation/payment network I/O.
  SELECT welcome_offer INTO c FROM delivery_settings LIMIT 1 FOR UPDATE;
  IF EXISTS(SELECT 1 FROM checkout_attempts WHERE customer_id=p_customer_id AND attempt_id=p_attempt_id AND result IS NOT NULL) THEN
   RETURN create_checkout_attempt_before_welcome(p_customer_id,p_attempt_id,p_fingerprint,p_kind,p_args); END IF;
  eligibility:=welcome_delivery_status(p_customer_id,NULL);
  IF c->>'identityMode' IS DISTINCT FROM 'phone' OR w->>'identityMode' IS DISTINCT FROM 'phone' OR eligibility->>'status'<>'eligible' OR (c->>'version')::integer<>(w->>'version')::integer
    OR coalesce((p_args->>'p_delivery_fee')::numeric,-1)<>0 OR coalesce((p_args->>'p_handling_fee')::numeric,-1)<>0
    OR coalesce((w->>'waivedDelivery')::numeric,-1)<0 OR coalesce((w->>'waivedHandling')::numeric,-1)<0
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
CREATE OR REPLACE FUNCTION public.welcome_delivery_resolve() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_kind text; v_target uuid; v_state text; r welcome_delivery_redemptions; delivered boolean; open_legs boolean; any_failed boolean;
BEGIN
 IF NEW.status NOT IN('delivered','cancelled','failed') THEN RETURN NEW; END IF;
 v_kind:=CASE WHEN TG_TABLE_NAME='orders' THEN 'order' ELSE 'trip' END; v_target:=NEW.id;
 IF TG_TABLE_NAME='orders' THEN
  IF NEW.trip_id IS NOT NULL THEN v_kind:='trip'; v_target:=NEW.trip_id; END IF;
 END IF;
 IF v_kind='trip' THEN PERFORM id FROM trips WHERE id=v_target FOR UPDATE; END IF;
 SELECT * INTO r FROM welcome_delivery_redemptions WHERE kind=v_kind AND target_id=v_target FOR UPDATE;
 IF r.id IS NULL OR r.state<>'reserved' THEN RETURN NEW; END IF;
 delivered:=NEW.status='delivered'; any_failed:=NEW.status='failed';
 IF v_kind='trip' THEN
  SELECT EXISTS(SELECT 1 FROM orders WHERE trip_id=v_target AND status='delivered'),
   EXISTS(SELECT 1 FROM orders WHERE trip_id=v_target AND status NOT IN('delivered','cancelled','failed')),
   EXISTS(SELECT 1 FROM orders WHERE trip_id=v_target AND status='failed') INTO delivered,open_legs,any_failed;
  IF open_legs THEN RETURN NEW; END IF;
 END IF;
 v_state:=CASE WHEN delivered OR (any_failed AND r.failed_policy='consume') THEN 'consumed' ELSE 'released' END;
 UPDATE welcome_delivery_redemptions SET state=v_state,resolved_at=now() WHERE id=r.id;
 IF r.device_id IS NOT NULL THEN
 INSERT INTO welcome_delivery_sync(device_id) VALUES(r.device_id) ON CONFLICT(device_id) DO UPDATE SET revision=welcome_delivery_sync.revision+1,updated_at=now();
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.save_welcome_delivery_offer(p_actor text,p_reason text,p_expected_version integer,p_config jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old_config jsonb; new_config jsonb;
BEGIN
 IF length(trim(p_reason))<8 OR length(p_reason)>500 THEN RAISE EXCEPTION 'A correction reason is required'; END IF;
 IF p_config->>'identityMode' IS DISTINCT FROM 'phone' OR jsonb_typeof(p_config)<>'object' OR (p_config->>'limit')::integer NOT BETWEEN 1 AND 3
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
CREATE OR REPLACE FUNCTION public.correct_welcome_delivery(p_actor text,p_reason text,p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r welcome_delivery_redemptions;
BEGIN
 IF length(trim(p_reason))<8 OR length(p_reason)>500 THEN RAISE EXCEPTION 'A correction reason is required'; END IF;
 SELECT * INTO r FROM welcome_delivery_redemptions WHERE id=p_id FOR UPDATE;
 -- Pending orders cannot be restored by hand: that would allow an order and
 -- a replacement reward simultaneously. Use order cancellation instead.
 IF r.state<>'consumed' OR r.id IS NULL THEN RAISE EXCEPTION 'Only consumed rewards can be corrected'; END IF;
 UPDATE welcome_delivery_redemptions SET state='released',resolved_at=now() WHERE id=p_id;
 IF r.device_id IS NOT NULL THEN
 INSERT INTO welcome_delivery_sync(device_id) VALUES(r.device_id) ON CONFLICT(device_id) DO UPDATE SET revision=welcome_delivery_sync.revision+1,updated_at=now();
 END IF;
 INSERT INTO welcome_delivery_audit(actor,action,reason,detail) VALUES(p_actor,'correction',p_reason,jsonb_build_object('redemptionId',p_id,'from','consumed','to','released'));
END $$;

-- Track non-promotional deliveries too, including after an eligibility read while
-- the campaign is paused. The ledger survives account/order deletion and retries.
CREATE FUNCTION public.welcome_delivery_record_paid() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE mh text; v_kind text; v_target uuid; inserted integer;
BEGIN
 IF NEW.status<>'delivered' OR OLD.status='delivered' THEN RETURN NEW; END IF;
 v_kind:=CASE WHEN NEW.trip_id IS NULL THEN 'order' ELSE 'trip' END;
 v_target:=coalesce(NEW.trip_id,NEW.id);
 IF EXISTS(SELECT 1 FROM welcome_delivery_redemptions WHERE kind=v_kind AND target_id=v_target) THEN RETURN NEW; END IF;
 mh:=welcome_mobile_hash(NEW.customer_id);
 IF mh IS NULL THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(mh,17));
 INSERT INTO welcome_delivery_paid_usage VALUES(v_kind,v_target,mh) ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS inserted=ROW_COUNT;
 IF inserted>0 THEN UPDATE welcome_delivery_mobile SET historical_used=historical_used+1 WHERE mobile_hash=mh; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER welcome_paid_order AFTER UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.welcome_delivery_record_paid();
-- Capture pre-rollout delivered history before an account's order FKs are cleared.
CREATE FUNCTION public.welcome_delivery_preserve_mobile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 -- Enrollment must also run while an offer is inactive. The status function
 -- below exposes only inactive in that case, so use the private history helper.
 PERFORM welcome_delivery_enroll_mobile(OLD.id);
 RETURN OLD;
END $$;

CREATE TRIGGER welcome_preserve_account BEFORE DELETE ON public.users FOR EACH ROW EXECUTE FUNCTION public.welcome_delivery_preserve_mobile();
REVOKE ALL ON FUNCTION public.welcome_delivery_record_paid(),public.welcome_delivery_enroll_mobile(uuid),public.welcome_delivery_preserve_mobile() FROM PUBLIC,anon,authenticated;
COMMIT;
NOTIFY pgrst,'reload schema';
