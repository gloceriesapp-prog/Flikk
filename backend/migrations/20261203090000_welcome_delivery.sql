-- Prepared only: does not activate the offer or change existing fees.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL search_path=public,extensions;
ALTER TABLE public.delivery_settings ADD COLUMN welcome_offer jsonb NOT NULL DEFAULT
 '{"enabled":false,"limit":3,"minCartValue":0,"maxDistanceKm":12,"startsAt":null,"endsAt":null,"validityDays":null,"budget":null,"failedDeliveryPolicy":"consume","version":1}';
CREATE TABLE public.welcome_delivery_private (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), digest_key bytea NOT NULL);
INSERT INTO public.welcome_delivery_private VALUES(true,gen_random_bytes(32));
CREATE TABLE public.welcome_delivery_devices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider text NOT NULL CHECK(provider IN('apple','google')),
 key_hash text NOT NULL UNIQUE, verified_at timestamptz NOT NULL DEFAULT now(),
 sync_state text NOT NULL DEFAULT 'pending' CHECK(sync_state IN('pending','ready','review')),
 historical_used integer NOT NULL DEFAULT 0 CHECK(historical_used>=0)
);
-- Sessions are minted only by a verified provider integration; a client installation
-- identifier is never sufficient. No client-facing INSERT/UPDATE policies exist.
CREATE TABLE public.welcome_delivery_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 device_id uuid NOT NULL REFERENCES public.welcome_delivery_devices(id), expires_at timestamptz NOT NULL,
 revoked boolean NOT NULL DEFAULT false
);
CREATE TABLE public.welcome_delivery_mobile (
 mobile_hash text PRIMARY KEY, historical_used integer NOT NULL CHECK(historical_used>=0), enrolled_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.welcome_delivery_redemptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
 attempt_id uuid NOT NULL, kind text NOT NULL CHECK(kind IN('order','trip')), target_id uuid NOT NULL,
 mobile_hash text NOT NULL REFERENCES public.welcome_delivery_mobile(mobile_hash),
 device_id uuid NOT NULL REFERENCES public.welcome_delivery_devices(id),
 state text NOT NULL DEFAULT 'reserved' CHECK(state IN('reserved','consumed','released')),
 waived numeric(12,2) NOT NULL CHECK(waived>0), config_version integer NOT NULL,
 failed_policy text NOT NULL CHECK(failed_policy IN('consume','restore')),
 snapshot jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz,
 UNIQUE(kind,target_id), UNIQUE(customer_id,attempt_id)
);
CREATE INDEX welcome_mobile_usage ON public.welcome_delivery_redemptions(mobile_hash) WHERE state<>'released';
CREATE INDEX welcome_device_usage ON public.welcome_delivery_redemptions(device_id) WHERE state<>'released';
CREATE INDEX welcome_budget_usage ON public.welcome_delivery_redemptions(state) INCLUDE(waived) WHERE state<>'released';
CREATE INDEX welcome_history ON public.welcome_delivery_redemptions(created_at DESC,id);
CREATE TABLE public.welcome_delivery_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor text NOT NULL, action text NOT NULL,
 reason text NOT NULL, detail jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.welcome_delivery_sync (
 device_id uuid PRIMARY KEY REFERENCES public.welcome_delivery_devices(id), revision bigint NOT NULL DEFAULT 1,
 synced_revision bigint NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION public.welcome_mobile_hash(p_customer uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE v_phone text; v_key bytea;
BEGIN
 SELECT regexp_replace(phone,'[^0-9]','','g') INTO v_phone FROM users WHERE id=p_customer AND role='customer';
 IF length(v_phone)=10 THEN v_phone:='91'||v_phone; END IF;
 IF v_phone IS NULL OR v_phone !~ '^91[6-9][0-9]{9}$' THEN RETURN NULL; END IF;
 SELECT digest_key INTO v_key FROM welcome_delivery_private WHERE singleton;
 RETURN encode(hmac(convert_to('welcome-mobile:v1:'||v_phone,'UTF8'),v_key,'sha256'),'hex');
END $$;
CREATE FUNCTION public.welcome_delivery_status(p_customer uuid,p_session uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c jsonb; mh text; v_phone text; dev uuid; mu integer; du integer; hist integer; used_budget numeric; remaining integer; enrolled timestamptz;
BEGIN
 SELECT welcome_offer INTO c FROM delivery_settings LIMIT 1;
 IF NOT coalesce((c->>'enabled')::boolean,false) THEN RETURN jsonb_build_object('status','inactive','remaining',0); END IF;
 IF (c->>'startsAt')::timestamptz>now() OR (c->>'endsAt')::timestamptz<=now() THEN RETURN jsonb_build_object('status','inactive','remaining',0); END IF;
 mh:=welcome_mobile_hash(p_customer);
 IF mh IS NULL THEN RETURN jsonb_build_object('status','verification_required','remaining',0); END IF;
 -- Preserve mobile history across account deletion. Seed only once. Trips count
 -- once; their child orders are excluded, including partially delivered trips.
 PERFORM pg_advisory_xact_lock(hashtextextended(mh,17));
 IF NOT EXISTS(SELECT 1 FROM welcome_delivery_mobile WHERE mobile_hash=mh) THEN
 SELECT regexp_replace(phone,'[^0-9]','','g') INTO v_phone FROM users WHERE id=p_customer;
 IF length(v_phone)=10 THEN v_phone:='91'||v_phone; END IF;
 SELECT (SELECT count(*) FROM orders o JOIN users u ON u.id=o.customer_id
   WHERE u.phone=ANY(ARRAY[v_phone,'+'||v_phone,right(v_phone,10)]) AND o.trip_id IS NULL AND o.status='delivered')+
   (SELECT count(DISTINCT o.trip_id) FROM orders o JOIN users u ON u.id=o.customer_id
   WHERE u.phone=ANY(ARRAY[v_phone,'+'||v_phone,right(v_phone,10)]) AND o.trip_id IS NOT NULL AND o.status='delivered') INTO hist;
 INSERT INTO welcome_delivery_mobile(mobile_hash,historical_used) VALUES(mh,hist) ON CONFLICT DO NOTHING;
 END IF;
 SELECT historical_used,enrolled_at INTO hist,enrolled FROM welcome_delivery_mobile WHERE mobile_hash=mh;
 IF (c->>'validityDays') IS NOT NULL AND enrolled+make_interval(days=>(c->>'validityDays')::integer)<=now() THEN
  RETURN jsonb_build_object('status','expired','remaining',0); END IF;
 SELECT d.id INTO dev FROM welcome_delivery_sessions s JOIN welcome_delivery_devices d ON d.id=s.device_id
 WHERE s.id=p_session AND s.customer_id=p_customer AND NOT s.revoked AND s.expires_at>now() AND d.sync_state='ready';
 IF dev IS NULL THEN RETURN jsonb_build_object('status','verification_required','remaining',0); END IF;
 SELECT hist+count(*) INTO mu FROM welcome_delivery_redemptions WHERE mobile_hash=mh AND state<>'released';
 SELECT d.historical_used+(SELECT count(*) FROM welcome_delivery_redemptions r WHERE r.device_id=d.id AND r.state<>'released')
 INTO du FROM welcome_delivery_devices d WHERE d.id=dev;
 remaining:=greatest(0,least((c->>'limit')::integer-mu,(c->>'limit')::integer-du));
 used_budget:=0;
 IF c->>'budget' IS NOT NULL THEN
  SELECT coalesce(sum(waived),0) INTO used_budget FROM welcome_delivery_redemptions WHERE state<>'released';
 END IF;
 IF (c->>'budget') IS NOT NULL AND used_budget>=(c->>'budget')::numeric THEN remaining:=0; END IF;
 RETURN jsonb_build_object('status',CASE WHEN remaining>0 THEN 'eligible' ELSE 'exhausted' END,'remaining',remaining,'version',(c->>'version')::integer,'budgetRemaining',CASE WHEN c->>'budget' IS NULL THEN NULL ELSE greatest(0,(c->>'budget')::numeric-used_budget) END);
END $$;
-- Preserve the existing checkout RPC implementation, including preorders/tips.
ALTER FUNCTION public.create_checkout_attempt(uuid,uuid,text,text,jsonb) RENAME TO create_checkout_attempt_before_welcome;
CREATE FUNCTION public.create_checkout_attempt(p_customer_id uuid,p_attempt_id uuid,p_fingerprint text,p_kind text,p_args jsonb)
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
  eligibility:=welcome_delivery_status(p_customer_id,(w->>'sessionId')::uuid);
  IF eligibility->>'status'<>'eligible' OR (c->>'version')::integer<>(w->>'version')::integer
    OR coalesce((p_args->>'p_delivery_fee')::numeric,-1)<>0 OR coalesce((w->>'waived')::numeric,0)<=0
    OR (p_args->>'p_item_total')::numeric<(c->>'minCartValue')::numeric
    OR (w->>'distanceKm') IS NULL OR (w->>'distanceKm')::numeric>(c->>'maxDistanceKm')::numeric THEN
   RAISE EXCEPTION 'Welcome eligibility changed' USING ERRCODE='P0420'; END IF;
  spent:=0;
  IF c->>'budget' IS NOT NULL THEN
   SELECT coalesce(sum(waived),0) INTO spent FROM welcome_delivery_redemptions WHERE state<>'released';
  END IF;
  IF (c->>'budget') IS NOT NULL AND spent+(w->>'waived')::numeric>(c->>'budget')::numeric THEN
   RAISE EXCEPTION 'Welcome budget changed' USING ERRCODE='P0420'; END IF;
  SELECT device_id INTO dev FROM welcome_delivery_sessions WHERE id=(w->>'sessionId')::uuid AND customer_id=p_customer_id;
  mh:=welcome_mobile_hash(p_customer_id);
 END IF;
 v_result:=create_checkout_attempt_before_welcome(p_customer_id,p_attempt_id,p_fingerprint,p_kind,p_args);
 IF w IS NOT NULL AND w<>'null'::jsonb AND NOT (v_result->>'replayed')::boolean THEN
  INSERT INTO welcome_delivery_redemptions(customer_id,attempt_id,kind,target_id,mobile_hash,device_id,waived,config_version,failed_policy,snapshot)
   VALUES(p_customer_id,p_attempt_id,p_kind,(v_result->'result'->>'id')::uuid,mh,dev,(w->>'waived')::numeric,(c->>'version')::integer,c->>'failedDeliveryPolicy',(w-'sessionId')||jsonb_build_object('terms',c,'handlingFee',p_args->'p_handling_fee','total',p_args->'p_total','itemTotal',p_args->'p_item_total'));
  INSERT INTO welcome_delivery_sync(device_id) VALUES(dev) ON CONFLICT(device_id) DO UPDATE
   SET revision=welcome_delivery_sync.revision+1,updated_at=now();
 END IF;
 RETURN v_result;
END $$;
CREATE FUNCTION public.welcome_delivery_resolve() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
 INSERT INTO welcome_delivery_sync(device_id) VALUES(r.device_id) ON CONFLICT(device_id) DO UPDATE SET revision=welcome_delivery_sync.revision+1,updated_at=now();
 RETURN NEW;
END $$;
CREATE TRIGGER welcome_order_resolve AFTER UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.welcome_delivery_resolve();
CREATE TRIGGER welcome_trip_resolve AFTER UPDATE OF status ON public.trips FOR EACH ROW EXECUTE FUNCTION public.welcome_delivery_resolve();
-- Private promotion state never inherits the project's broad default grants.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['welcome_delivery_private','welcome_delivery_devices','welcome_delivery_sessions','welcome_delivery_mobile','welcome_delivery_redemptions','welcome_delivery_audit','welcome_delivery_sync'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.welcome_mobile_hash(uuid),public.welcome_delivery_status(uuid,uuid),public.create_checkout_attempt(uuid,uuid,text,text,jsonb),public.create_checkout_attempt_before_welcome(uuid,uuid,text,text,jsonb),public.welcome_delivery_resolve() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.welcome_delivery_status(uuid,uuid),public.create_checkout_attempt(uuid,uuid,text,text,jsonb) TO service_role;
CREATE FUNCTION public.save_welcome_delivery_offer(p_actor text,p_reason text,p_expected_version integer,p_config jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old_config jsonb; new_config jsonb;
BEGIN
 IF length(trim(p_reason))<8 OR length(p_reason)>500 THEN RAISE EXCEPTION 'A correction reason is required'; END IF;
 IF jsonb_typeof(p_config)<>'object' OR (p_config->>'limit')::integer NOT BETWEEN 1 AND 3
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
CREATE FUNCTION public.correct_welcome_delivery(p_actor text,p_reason text,p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r welcome_delivery_redemptions;
BEGIN
 IF length(trim(p_reason))<8 OR length(p_reason)>500 THEN RAISE EXCEPTION 'A correction reason is required'; END IF;
 SELECT * INTO r FROM welcome_delivery_redemptions WHERE id=p_id FOR UPDATE;
 -- Pending orders cannot be restored by hand: that would allow an order and
 -- a replacement reward simultaneously. Use order cancellation instead.
 IF r.state<>'consumed' OR r.id IS NULL THEN RAISE EXCEPTION 'Only consumed rewards can be corrected'; END IF;
 UPDATE welcome_delivery_redemptions SET state='released',resolved_at=now() WHERE id=p_id;
 INSERT INTO welcome_delivery_sync(device_id) VALUES(r.device_id) ON CONFLICT(device_id) DO UPDATE SET revision=welcome_delivery_sync.revision+1,updated_at=now();
 INSERT INTO welcome_delivery_audit(actor,action,reason,detail) VALUES(p_actor,'correction',p_reason,jsonb_build_object('redemptionId',p_id,'from','consumed','to','released'));
END $$;
CREATE FUNCTION public.welcome_delivery_metrics() RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('reserved',count(*) FILTER(WHERE state='reserved'),'consumed',count(*) FILTER(WHERE state='consumed'),
 'released',count(*) FILTER(WHERE state='released'),'waived',coalesce(sum(waived) FILTER(WHERE state='consumed'),0),
 'reservedBudget',coalesce(sum(waived) FILTER(WHERE state='reserved'),0),
 'pendingSync',(SELECT count(*) FROM welcome_delivery_sync WHERE revision>synced_revision)) FROM welcome_delivery_redemptions
$$;
REVOKE ALL ON FUNCTION public.save_welcome_delivery_offer(text,text,integer,jsonb),public.correct_welcome_delivery(text,text,uuid),public.welcome_delivery_metrics() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_welcome_delivery_offer(text,text,integer,jsonb),public.correct_welcome_delivery(text,text,uuid),public.welcome_delivery_metrics() TO service_role;

COMMIT;
NOTIFY pgrst,'reload schema';
