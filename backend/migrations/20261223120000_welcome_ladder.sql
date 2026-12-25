-- Welcome Ladder: an ordered set of one-time rewards for new customers.
-- See backend/src/welcome-delivery/README.md for the rules.
--
-- Extends the v1 welcome-delivery ledger; it is not a second discount system:
--   * identity is still welcome_mobile_hash (HMAC of the OTP-verified phone);
--   * every reward is still one welcome_delivery_redemptions row, resolved by
--     the existing welcome_order_resolve / welcome_trip_resolve triggers;
--   * v1 settings (delivery_settings.welcome_offer), rows and functions are kept.
-- The offer is created switched OFF. Apply this before deploying the backend
-- that reads orders.welcome_reward. A v1 backend keeps working against it.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- ── Settings (starting values; Admin edits all of them) ─────────────────────
ALTER TABLE public.delivery_settings ADD COLUMN welcome_ladder jsonb NOT NULL DEFAULT '{
  "schema":2,"enabled":false,"ladderValidDays":60,"budget":null,"startsAt":null,"endsAt":null,
  "deviceRule":true,"failedDeliveryPolicy":"consume","version":1,
  "slots":[
    {"step":1,"type":"flat_off","amount":50,"giftItem":null,"minCart":199,"validDays":14},
    {"step":2,"type":"flat_off","amount":30,"giftItem":null,"minCart":249,"validDays":14},
    {"step":3,"type":"free_delivery","amount":null,"giftItem":null,"minCart":249,"validDays":14}]}';

-- ── Reservations: which step and reward each one used ───────────────────────
ALTER TABLE public.welcome_delivery_redemptions
  ADD COLUMN step integer CHECK (step BETWEEN 1 AND 6),
  ADD COLUMN reward_type text CHECK (reward_type IN ('flat_off', 'free_delivery', 'gift')),
  ADD COLUMN reward_amount numeric(12,2),
  ADD COLUMN gift_item text,
  ADD COLUMN device_hashes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN unverified_device boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT welcome_redemption_step_type CHECK ((step IS NULL) = (reward_type IS NULL));
-- A gift, or free delivery on an order that already had it, costs ₹0. v1 rows
-- (no step) keep the original rule.
DO $$ DECLARE name text; BEGIN
  FOR name IN SELECT conname FROM pg_constraint WHERE conrelid = 'public.welcome_delivery_redemptions'::regclass
    AND contype = 'c' AND pg_get_constraintdef(oid) ~ '\(waived >' LOOP
    EXECUTE format('ALTER TABLE public.welcome_delivery_redemptions DROP CONSTRAINT %I', name);
  END LOOP;
END $$;
ALTER TABLE public.welcome_delivery_redemptions ADD CONSTRAINT welcome_redemption_waived
  CHECK (waived > 0 OR (step IS NOT NULL AND waived = 0));
-- The database itself refuses a second live use of the same step.
CREATE UNIQUE INDEX welcome_step_once ON public.welcome_delivery_redemptions(mobile_hash, step)
  WHERE step IS NOT NULL AND state <> 'released';
CREATE INDEX welcome_redemption_devices ON public.welcome_delivery_redemptions USING gin (device_hashes)
  WHERE step IS NOT NULL AND state <> 'released';

-- What the shop, rider and customer see on the order. Server-written only
-- (clients have no privileges on these tables, migration 20261205091000).
ALTER TABLE public.orders ADD COLUMN welcome_reward jsonb;
ALTER TABLE public.trips ADD COLUMN welcome_reward jsonb;

-- ── Ladder state, one row per verified phone (never stores the phone) ───────
CREATE TABLE public.welcome_ladder (
  mobile_hash text PRIMARY KEY,
  customer_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  signed_up_at timestamptz NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  history_used integer NOT NULL DEFAULT 0 CHECK (history_used >= 0),
  -- Set once the ladder is over. completed = its last step was delivered.
  outcome text CHECK (outcome IN ('completed', 'expired', 'not_eligible')),
  finished_at timestamptz,
  completion_seen_at timestamptz,
  device_blocked_at timestamptz,
  device_override_at timestamptz,
  CHECK ((outcome IS NULL) = (finished_at IS NULL))
);
CREATE INDEX welcome_ladder_customer ON public.welcome_ladder(customer_id);
-- A row exists once a step is unlocked (or was used before the ladder began).
-- expires_at is fixed when the step unlocks: later Admin edits to valid days
-- apply to steps that unlock afterwards.
CREATE TABLE public.welcome_ladder_steps (
  mobile_hash text NOT NULL REFERENCES public.welcome_ladder(mobile_hash) ON DELETE CASCADE,
  step integer NOT NULL CHECK (step BETWEEN 1 AND 6),
  unlocked_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  reserved_redemption uuid REFERENCES public.welcome_delivery_redemptions(id),
  consumed_at timestamptz,
  expired_at timestamptz,
  from_history boolean NOT NULL DEFAULT false,
  PRIMARY KEY (mobile_hash, step),
  CHECK (consumed_at IS NULL OR expired_at IS NULL)
);
-- Which phones a device has been seen with. Fraud signal, never identity.
CREATE TABLE public.welcome_device_links (
  device_hash text NOT NULL,
  mobile_hash text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('install', 'android')),
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_hash, mobile_hash)
);
CREATE INDEX welcome_device_links_phone ON public.welcome_device_links(mobile_hash);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['welcome_ladder', 'welcome_ladder_steps', 'welcome_device_links'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- ── Helpers ─────────────────────────────────────────────────────────────────
-- Device key "<install uuid>[.<android id>]" -> HMACs, install first. Anything
-- else (old app, error, tampering) gives no hashes: phone-only eligibility.
-- Extension point: a verified attestation (Play Integrity / App Attest) would
-- be checked in the backend and passed here as a third, stronger hash.
CREATE FUNCTION public.welcome_device_hashes(p_key text) RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE k bytea; android text; result text[];
BEGIN
  IF p_key IS NULL OR lower(p_key) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[0-9a-f]{8,16})?$' THEN RETURN '{}'; END IF;
  SELECT digest_key INTO k FROM welcome_delivery_private WHERE singleton;
  result := ARRAY[encode(hmac(convert_to('welcome-device:install:v1:' || left(lower(p_key), 36), 'UTF8'), k, 'sha256'), 'hex')];
  android := nullif(split_part(lower(p_key), '.', 2), '');
  -- 9774d56d682e549c is a known bug value shared by many devices.
  IF android IS NOT NULL AND android <> '9774d56d682e549c' THEN
    result := result || encode(hmac(convert_to('welcome-device:android:v1:' || android, 'UTF8'), k, 'sha256'), 'hex');
  END IF;
  RETURN result;
END $$;

CREATE FUNCTION public.welcome_ladder_spent() RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(sum(waived), 0) FROM welcome_delivery_redemptions WHERE step IS NOT NULL AND state <> 'released';
$$;

-- Switched on, inside its dates and with budget left.
CREATE FUNCTION public.welcome_ladder_live(c jsonb) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((c->>'schema')::integer = 2 AND (c->>'enabled')::boolean, false)
    AND coalesce((c->>'startsAt')::timestamptz <= now(), true)
    AND coalesce((c->>'endsAt')::timestamptz > now(), true)
    AND coalesce(welcome_ladder_spent() < (c->>'budget')::numeric, true);
$$;

-- Applies everything time and deliveries have already decided: expires the open
-- step, unlocks the next one from that moment, and closes a finished ladder.
-- Idempotent; the row lock makes concurrent callers take turns.
CREATE FUNCTION public.welcome_ladder_advance(p_mobile text, c jsonb) RETURNS public.welcome_ladder
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l welcome_ladder; s welcome_ladder_steps; n integer := jsonb_array_length(c->'slots'); k integer; v_from timestamptz; v_last welcome_ladder_steps;
BEGIN
  SELECT * INTO l FROM welcome_ladder WHERE mobile_hash = p_mobile FOR UPDATE;
  IF l.mobile_hash IS NULL OR l.outcome IS NOT NULL THEN RETURN l; END IF;
  LOOP
    SELECT * INTO s FROM welcome_ladder_steps WHERE mobile_hash = p_mobile AND consumed_at IS NULL AND expired_at IS NULL ORDER BY step LIMIT 1;
    IF s.step IS NOT NULL THEN
      -- An order is on its way with this step: nothing moves until it settles.
      IF s.reserved_redemption IS NOT NULL THEN RETURN l; END IF;
      IF s.step > n THEN -- Admin removed the step before it was used.
        DELETE FROM welcome_ladder_steps WHERE mobile_hash = p_mobile AND step = s.step;
      ELSIF s.expires_at <= now() THEN
        UPDATE welcome_ladder_steps SET expired_at = s.expires_at WHERE mobile_hash = p_mobile AND step = s.step;
      ELSE RETURN l; END IF;
      CONTINUE;
    END IF;
    SELECT min(i) INTO k FROM generate_series(1, n) i
      WHERE NOT EXISTS (SELECT 1 FROM welcome_ladder_steps x WHERE x.mobile_hash = p_mobile AND x.step = i);
    IF k IS NULL OR l.expires_at <= now() THEN
      SELECT * INTO v_last FROM welcome_ladder_steps WHERE mobile_hash = p_mobile ORDER BY step DESC LIMIT 1;
      UPDATE welcome_ladder SET finished_at = now(), outcome = CASE
          WHEN k IS NULL AND v_last.from_history THEN 'not_eligible'
          WHEN k IS NULL AND v_last.consumed_at IS NOT NULL THEN 'completed'
          ELSE 'expired' END
        WHERE mobile_hash = p_mobile RETURNING * INTO l;
      RETURN l;
    END IF;
    SELECT coalesce(max(coalesce(consumed_at, expired_at)), l.started_at) INTO v_from FROM welcome_ladder_steps WHERE mobile_hash = p_mobile;
    INSERT INTO welcome_ladder_steps(mobile_hash, step, unlocked_at, expires_at)
      VALUES (p_mobile, k, v_from, least(l.expires_at, v_from + make_interval(days => (c->'slots'->(k - 1)->>'validDays')::integer)));
  END LOOP;
END $$;

-- ── Status: the one place that decides what a customer has ──────────────────
CREATE FUNCTION public.welcome_ladder_status(p_customer uuid, p_device text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c jsonb; mh text; l welcome_ladder; hashes text[]; live boolean; v_status text; v_created timestamptz; hist integer; v_started boolean; v_steps jsonb; v_current jsonb;
BEGIN
  SELECT welcome_ladder INTO c FROM delivery_settings LIMIT 1;
  live := welcome_ladder_live(c);
  mh := welcome_mobile_hash(p_customer);
  IF mh IS NOT NULL THEN
    SELECT * INTO l FROM welcome_ladder WHERE mobile_hash = mh;
    -- The ladder begins the first time a verified customer is seen while the
    -- offer is live. Deliveries before that count as used steps.
    IF l.mobile_hash IS NULL AND live THEN
      PERFORM welcome_delivery_enroll_mobile(p_customer);
      SELECT m.historical_used + (SELECT count(*) FROM welcome_delivery_redemptions r WHERE r.mobile_hash = mh AND r.state = 'consumed')
        INTO hist FROM welcome_delivery_mobile m WHERE m.mobile_hash = mh;
      -- The phone's first known date, so a recreated account is not "new".
      SELECT least(u.created_at, m.enrolled_at) INTO v_created FROM users u, welcome_delivery_mobile m WHERE u.id = p_customer AND m.mobile_hash = mh;
      INSERT INTO welcome_ladder(mobile_hash, customer_id, signed_up_at, expires_at, history_used)
        VALUES (mh, p_customer, v_created, v_created + make_interval(days => (c->>'ladderValidDays')::integer), hist)
        ON CONFLICT DO NOTHING;
      IF FOUND THEN
        INSERT INTO welcome_ladder_steps(mobile_hash, step, unlocked_at, expires_at, consumed_at, from_history)
          SELECT mh, i, now(), now(), now(), true FROM generate_series(1, least(hist, jsonb_array_length(c->'slots'))) i;
      END IF;
    END IF;
    UPDATE welcome_ladder SET customer_id = p_customer WHERE mobile_hash = mh AND customer_id IS DISTINCT FROM p_customer;
    l := welcome_ladder_advance(mh, c);
  END IF;
  hashes := welcome_device_hashes(p_device);

  IF l.mobile_hash IS NOT NULL THEN
    INSERT INTO welcome_device_links(device_hash, mobile_hash, kind)
      SELECT h, mh, CASE i WHEN 1 THEN 'install' ELSE 'android' END FROM unnest(hashes) WITH ORDINALITY x(h, i)
      ON CONFLICT (device_hash, mobile_hash) DO UPDATE SET last_seen_at = now()
      WHERE welcome_device_links.last_seen_at < now() - interval '1 day';
    -- A phone that already used or holds a step carries on, on any device.
    v_started := EXISTS (SELECT 1 FROM welcome_ladder_steps WHERE mobile_hash = mh AND (consumed_at IS NOT NULL OR reserved_redemption IS NOT NULL));
  END IF;

  v_status := CASE
    WHEN mh IS NULL THEN 'not_eligible'
    WHEN l.outcome IS NOT NULL THEN l.outcome
    WHEN NOT live OR l.mobile_hash IS NULL THEN 'inactive'
    WHEN (c->>'deviceRule')::boolean AND l.device_override_at IS NULL AND NOT v_started AND EXISTS (
      SELECT 1 FROM welcome_delivery_redemptions r WHERE r.step IS NOT NULL AND r.state <> 'released'
        AND r.device_hashes && hashes AND r.mobile_hash <> mh) THEN 'device_used'
    ELSE 'active' END;
  IF v_status = 'device_used' AND l.device_blocked_at IS NULL THEN
    UPDATE welcome_ladder SET device_blocked_at = now() WHERE mobile_hash = mh;
  END IF;

  SELECT jsonb_agg(slot || jsonb_build_object('state', CASE
        WHEN s.consumed_at IS NOT NULL THEN 'done' WHEN s.expired_at IS NOT NULL THEN 'expired'
        WHEN s.step IS NOT NULL THEN 'current' ELSE 'locked' END,
      'unlockedAt', s.unlocked_at, 'expiresAt', s.expires_at, 'reserved', s.reserved_redemption IS NOT NULL AND s.consumed_at IS NULL)
      ORDER BY (slot->>'step')::integer)
    INTO v_steps FROM jsonb_array_elements(c->'slots') slot
    LEFT JOIN welcome_ladder_steps s ON s.mobile_hash = mh AND s.step = (slot->>'step')::integer;
  IF v_status = 'active' THEN
    SELECT x INTO v_current FROM jsonb_array_elements(v_steps) x WHERE x->>'state' = 'current' LIMIT 1;
  END IF;
  RETURN jsonb_build_object('status', v_status, 'version', (c->>'version')::integer, 'steps', v_steps, 'current', v_current,
    'ladderExpiresAt', l.expires_at,
    'showCompletion', coalesce(l.outcome = 'completed' AND l.completion_seen_at IS NULL, false),
    -- greatest() ignores NULL, so "no budget" needs its own branch.
    'budgetLeft', CASE WHEN c->>'budget' IS NOT NULL THEN greatest(0, (c->>'budget')::numeric - welcome_ladder_spent()) END);
END $$;

CREATE FUNCTION public.mark_welcome_completion_seen(p_customer uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE welcome_ladder SET completion_seen_at = now()
    WHERE mobile_hash = welcome_mobile_hash(p_customer) AND outcome = 'completed' AND completion_seen_at IS NULL;
$$;

-- Public step list for the website and logged-out screens: no customer data.
CREATE FUNCTION public.welcome_ladder_public() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('active', welcome_ladder_live(welcome_ladder), 'ladderValidDays', welcome_ladder->'ladderValidDays',
    'steps', CASE WHEN welcome_ladder_live(welcome_ladder) THEN (SELECT jsonb_agg(CASE WHEN slot->>'type' = 'gift' THEN slot - 'amount' ELSE slot END
      ORDER BY (slot->>'step')::integer) FROM jsonb_array_elements(welcome_ladder->'slots') slot) ELSE '[]'::jsonb END)
  FROM delivery_settings LIMIT 1;
$$;

-- ── Checkout reservation ────────────────────────────────────────────────────
-- The v1 wrapper stays, renamed, so a v1 backend's waiver still works while
-- the new backend rolls out.
ALTER FUNCTION public.create_checkout_attempt(uuid, uuid, text, text, jsonb) RENAME TO create_checkout_attempt_free_deliveries;

CREATE FUNCTION public.create_checkout_attempt(p_customer_id uuid, p_attempt_id uuid, p_fingerprint text, p_kind text, p_args jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c jsonb; w jsonb := p_args->'p_welcome'; st jsonb; cur jsonb; v_type text; v_value numeric; v_free_handling numeric; v_result jsonb;
  mh text; hashes text[]; v_redemption uuid; v_target uuid; v_reward jsonb;
BEGIN
  IF w IS NULL OR w = 'null'::jsonb OR NOT w ? 'step' THEN
    RETURN create_checkout_attempt_free_deliveries(p_customer_id, p_attempt_id, p_fingerprint, p_kind, p_args);
  END IF;
  -- One row lock serialises settings, budget and step allocation for every
  -- phone and device. Only local SQL runs while it is held.
  SELECT welcome_ladder, free_delivery_handling_fee INTO c, v_free_handling FROM delivery_settings LIMIT 1 FOR UPDATE;
  -- A replayed attempt returns its original order; the offer is not re-checked.
  IF EXISTS (SELECT 1 FROM checkout_attempts WHERE customer_id = p_customer_id AND attempt_id = p_attempt_id AND result IS NOT NULL) THEN
    RETURN create_checkout_attempt_before_welcome(p_customer_id, p_attempt_id, p_fingerprint, p_kind, p_args);
  END IF;
  st := welcome_ladder_status(p_customer_id, p_args->>'p_welcome_device');
  cur := st->'current'; v_type := cur->>'type'; v_value := (w->>'value')::numeric;
  -- Any NULL here means "not proven", so it refuses too.
  IF (st->>'status' = 'active' AND NOT (cur->>'reserved')::boolean
      AND (w->>'version')::integer = (c->>'version')::integer AND w->'step' = cur->'step' AND w->>'type' = v_type
      AND (p_args->>'p_item_total')::numeric >= (cur->>'minCart')::numeric
      AND p_args->>'p_promo_code_id' IS NULL -- never stacks with a coupon
      AND CASE v_type
        WHEN 'flat_off' THEN v_value = (cur->>'amount')::numeric AND (p_args->>'p_discount_amount')::numeric = v_value
        WHEN 'free_delivery' THEN v_value >= 0 AND (p_args->>'p_delivery_fee')::numeric = 0
          AND (p_args->>'p_handling_fee')::numeric = v_free_handling AND coalesce((p_args->>'p_discount_amount')::numeric, 0) = 0
        WHEN 'gift' THEN v_value = coalesce((cur->>'amount')::numeric, 0) AND coalesce((p_args->>'p_discount_amount')::numeric, 0) = 0
        ELSE false END
      AND coalesce(v_value <= (st->>'budgetLeft')::numeric, true)) IS NOT TRUE THEN
    RAISE EXCEPTION 'Welcome offer changed' USING ERRCODE = 'P0420';
  END IF;

  v_result := create_checkout_attempt_before_welcome(p_customer_id, p_attempt_id, p_fingerprint, p_kind, p_args);
  IF (v_result->>'replayed')::boolean THEN RETURN v_result; END IF;

  mh := welcome_mobile_hash(p_customer_id);
  hashes := welcome_device_hashes(p_args->>'p_welcome_device');
  v_target := (v_result->'result'->>'id')::uuid;
  INSERT INTO welcome_delivery_redemptions(customer_id, attempt_id, kind, target_id, mobile_hash, waived, config_version, failed_policy,
      snapshot, step, reward_type, reward_amount, gift_item, device_hashes, unverified_device)
    VALUES (p_customer_id, p_attempt_id, p_kind, v_target, mh, v_value, (c->>'version')::integer, c->>'failedDeliveryPolicy',
      jsonb_build_object('reward', w, 'terms', c, 'itemTotal', p_args->'p_item_total', 'handlingFee', p_args->'p_handling_fee', 'total', p_args->'p_total'),
      (cur->>'step')::integer, v_type, (cur->>'amount')::numeric, cur->>'giftItem', hashes, cardinality(hashes) = 0)
    RETURNING id INTO v_redemption;
  UPDATE welcome_ladder_steps SET reserved_redemption = v_redemption WHERE mobile_hash = mh AND step = (cur->>'step')::integer;

  -- amount is what the customer saved; a gift's cost stays private.
  v_reward := jsonb_build_object('step', cur->'step', 'type', v_type, 'giftItem', cur->'giftItem',
    'amount', CASE WHEN v_type = 'gift' THEN 0 ELSE v_value END);
  IF p_kind = 'order' THEN
    UPDATE orders SET welcome_reward = v_reward WHERE id = v_target;
  ELSE
    UPDATE trips SET welcome_reward = v_reward WHERE id = v_target;
    -- Exactly one shop packs the gift: the first pickup.
    -- ponytail: if only that shop cancels, support moves the gift by hand.
    IF v_type = 'gift' THEN
      UPDATE orders SET welcome_reward = v_reward WHERE id = (SELECT id FROM orders WHERE trip_id = v_target ORDER BY placed_at, id LIMIT 1);
    END IF;
  END IF;
  RETURN v_result;
END $$;

-- ── Lifecycle: the existing order/trip triggers settle the reservation, and
-- this moves the ladder with it.
CREATE FUNCTION public.welcome_ladder_settle() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c jsonb;
BEGIN
  SELECT welcome_ladder INTO c FROM delivery_settings LIMIT 1;
  PERFORM 1 FROM welcome_ladder WHERE mobile_hash = NEW.mobile_hash FOR UPDATE;
  IF NEW.state = 'consumed' THEN
    UPDATE welcome_ladder_steps SET consumed_at = now() WHERE mobile_hash = NEW.mobile_hash AND step = NEW.step AND reserved_redemption = NEW.id;
  ELSIF OLD.state = 'reserved' THEN
    UPDATE welcome_ladder_steps SET reserved_redemption = NULL WHERE mobile_hash = NEW.mobile_hash AND step = NEW.step AND reserved_redemption = NEW.id;
  ELSE
    -- Support restored a used step (correct_welcome_delivery). It becomes the
    -- current step again for a full window; a later unused step locks again.
    IF EXISTS (SELECT 1 FROM welcome_ladder_steps WHERE mobile_hash = NEW.mobile_hash AND consumed_at IS NULL AND reserved_redemption IS NOT NULL) THEN
      RAISE EXCEPTION 'A welcome reward is in use on an open order';
    END IF;
    DELETE FROM welcome_ladder_steps WHERE mobile_hash = NEW.mobile_hash AND consumed_at IS NULL AND expired_at IS NULL;
    UPDATE welcome_ladder_steps SET consumed_at = NULL, reserved_redemption = NULL, unlocked_at = now(),
        expires_at = now() + make_interval(days => coalesce((c->'slots'->(NEW.step - 1)->>'validDays')::integer, 14))
      WHERE mobile_hash = NEW.mobile_hash AND step = NEW.step;
    -- The device override keeps the device rule from blocking the restored step.
    UPDATE welcome_ladder w SET outcome = NULL, finished_at = NULL, device_override_at = coalesce(w.device_override_at, now()),
        expires_at = greatest(w.expires_at, (SELECT s.expires_at FROM welcome_ladder_steps s WHERE s.mobile_hash = w.mobile_hash AND s.step = NEW.step))
      WHERE w.mobile_hash = NEW.mobile_hash;
  END IF;
  PERFORM welcome_ladder_advance(NEW.mobile_hash, c);
  RETURN NEW;
END $$;
CREATE TRIGGER welcome_ladder_settle AFTER UPDATE OF state ON public.welcome_delivery_redemptions
  FOR EACH ROW WHEN (NEW.step IS NOT NULL AND OLD.state IS DISTINCT FROM NEW.state) EXECUTE FUNCTION public.welcome_ladder_settle();

-- ── Admin ───────────────────────────────────────────────────────────────────
-- packages/welcome-delivery/config.cjs is the full validator; these are the
-- limits the functions above rely on.
CREATE FUNCTION public.save_welcome_ladder(p_actor text, p_reason text, p_expected_version integer, p_config jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE old_config jsonb; new_config jsonb;
BEGIN
  IF length(btrim(coalesce(p_reason, ''))) < 8 OR length(p_reason) > 500 THEN RAISE EXCEPTION 'A reason is required'; END IF;
  IF ((p_config->>'schema')::integer = 2 AND jsonb_typeof(p_config->'enabled') = 'boolean' AND jsonb_typeof(p_config->'deviceRule') = 'boolean'
      AND jsonb_array_length(p_config->'slots') BETWEEN 1 AND 6 AND (p_config->>'ladderValidDays')::integer BETWEEN 1 AND 365
      AND p_config->>'failedDeliveryPolicy' IN ('consume', 'restore') AND coalesce((p_config->>'budget')::numeric >= 0, true)
      AND coalesce((p_config->>'startsAt')::timestamptz < (p_config->>'endsAt')::timestamptz, true)
      AND (SELECT bool_and((slot->>'step')::integer = i AND (slot->>'minCart')::numeric >= 0 AND (slot->>'validDays')::integer BETWEEN 1 AND 365
        AND CASE slot->>'type' WHEN 'flat_off' THEN (slot->>'amount')::numeric > 0 AND (slot->>'amount')::numeric <= (slot->>'minCart')::numeric
          WHEN 'free_delivery' THEN slot->>'amount' IS NULL
          WHEN 'gift' THEN length(slot->>'giftItem') BETWEEN 1 AND 60 AND coalesce((slot->>'amount')::numeric, 0) >= 0
          ELSE false END) FROM jsonb_array_elements(p_config->'slots') WITH ORDINALITY x(slot, i))) IS NOT TRUE THEN
    RAISE EXCEPTION 'Invalid welcome offer settings';
  END IF;
  SELECT welcome_ladder INTO old_config FROM delivery_settings LIMIT 1 FOR UPDATE;
  IF (old_config->>'version')::integer <> p_expected_version THEN
    RAISE EXCEPTION 'Settings changed; reload before saving' USING ERRCODE = 'P0421';
  END IF;
  new_config := p_config || jsonb_build_object('version', p_expected_version + 1);
  UPDATE delivery_settings SET welcome_ladder = new_config;
  INSERT INTO welcome_delivery_audit(actor, action, reason, detail)
    VALUES (p_actor, 'ladder_configuration', btrim(p_reason), jsonb_build_object('from', old_config, 'to', new_config));
  RETURN new_config;
END $$;

CREATE FUNCTION public.allow_welcome_device(p_actor text, p_reason text, p_customer uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF length(btrim(coalesce(p_reason, ''))) < 8 OR length(p_reason) > 500 THEN RAISE EXCEPTION 'A reason is required'; END IF;
  UPDATE welcome_ladder SET device_override_at = now()
    WHERE mobile_hash = welcome_mobile_hash(p_customer) AND device_override_at IS NULL AND outcome IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Nothing to allow for this customer'; END IF;
  INSERT INTO welcome_delivery_audit(actor, action, reason, detail)
    VALUES (p_actor, 'device_allowed', btrim(p_reason), jsonb_build_object('customerId', p_customer));
END $$;

CREATE FUNCTION public.welcome_ladder_report() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH r AS (SELECT * FROM welcome_delivery_redemptions WHERE step IS NOT NULL AND state <> 'released'),
  shared AS (
    SELECT device_hash, min(kind) kind, count(*) phones, max(last_seen_at) last_seen,
      (SELECT count(*) FROM r WHERE r.device_hashes @> ARRAY[d.device_hash]) rewards
    FROM welcome_device_links d GROUP BY device_hash HAVING count(*) >= 2 ORDER BY count(*) DESC, max(last_seen_at) DESC LIMIT 50)
  SELECT jsonb_build_object(
    'steps', (SELECT coalesce(jsonb_agg(x ORDER BY x.step), '[]') FROM (
      SELECT step, count(*) unlocked, count(consumed_at) used, count(expired_at) expired,
        count(*) FILTER (WHERE consumed_at IS NULL AND reserved_redemption IS NOT NULL) reserved
      FROM welcome_ladder_steps WHERE NOT from_history GROUP BY step) x),
    'spent', welcome_ladder_spent(),
    'budget', (SELECT welcome_ladder->'budget' FROM delivery_settings LIMIT 1),
    -- A new customer = a phone with at least one delivered ladder order.
    'newCustomers', (SELECT count(DISTINCT mobile_hash) FROM r WHERE state = 'consumed'),
    'costPerNewCustomer', (SELECT round(sum(waived) / nullif(count(DISTINCT mobile_hash), 0), 2) FROM r WHERE state = 'consumed'),
    'deviceBlocked', (SELECT count(*) FROM welcome_ladder WHERE device_blocked_at IS NOT NULL),
    'unverifiedOrders', (SELECT count(*) FROM r WHERE unverified_device),
    -- Short, irreversible device references only.
    'sharedDevices', (SELECT coalesce(jsonb_agg(jsonb_build_object('device', left(device_hash, 10), 'kind', kind, 'phones', phones,
      'rewards', rewards, 'lastSeenAt', last_seen) ORDER BY phones DESC), '[]') FROM shared));
$$;

-- Read-only: looking a customer up never starts or changes their ladder.
CREATE FUNCTION public.welcome_ladder_lookup(p_customer uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH m AS (SELECT welcome_mobile_hash(p_customer) mh)
  SELECT jsonb_build_object(
    'ladder', (SELECT to_jsonb(l) - 'mobile_hash' - 'customer_id' FROM welcome_ladder l, m WHERE l.mobile_hash = m.mh),
    'steps', (SELECT coalesce(jsonb_agg(to_jsonb(s) - 'mobile_hash' ORDER BY s.step), '[]') FROM welcome_ladder_steps s, m WHERE s.mobile_hash = m.mh),
    'devices', (SELECT coalesce(jsonb_agg(jsonb_build_object('device', left(d.device_hash, 10), 'kind', d.kind, 'firstSeenAt', d.first_seen_at,
      'lastSeenAt', d.last_seen_at, 'phones', (SELECT count(*) FROM welcome_device_links o WHERE o.device_hash = d.device_hash)) ORDER BY d.last_seen_at DESC), '[]')
      FROM welcome_device_links d, m WHERE d.mobile_hash = m.mh),
    'history', (SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h.created_at DESC), '[]') FROM (
      SELECT r.id, r.step, r.reward_type, r.gift_item, r.waived, r.state, r.kind, r.target_id, r.unverified_device, r.created_at, r.resolved_at
      FROM welcome_delivery_redemptions r, m WHERE r.mobile_hash = m.mh ORDER BY r.created_at DESC LIMIT 50) h));
$$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['welcome_device_hashes(text)', 'welcome_ladder_spent()', 'welcome_ladder_live(jsonb)', 'welcome_ladder_advance(text,jsonb)',
    'welcome_ladder_settle()', 'create_checkout_attempt_free_deliveries(uuid,uuid,text,text,jsonb)',
    'welcome_ladder_status(uuid,text)', 'mark_welcome_completion_seen(uuid)', 'welcome_ladder_public()',
    'create_checkout_attempt(uuid,uuid,text,text,jsonb)', 'save_welcome_ladder(text,text,integer,jsonb)', 'allow_welcome_device(text,text,uuid)',
    'welcome_ladder_report()', 'welcome_ladder_lookup(uuid)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated, service_role', f);
  END LOOP;
  FOREACH f IN ARRAY ARRAY['welcome_ladder_status(uuid,text)', 'mark_welcome_completion_seen(uuid)', 'welcome_ladder_public()',
    'create_checkout_attempt(uuid,uuid,text,text,jsonb)', 'save_welcome_ladder(text,text,integer,jsonb)', 'allow_welcome_device(text,text,uuid)',
    'welcome_ladder_report()', 'welcome_ladder_lookup(uuid)'] LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END $$;
COMMIT;
NOTIFY pgrst, 'reload schema';
