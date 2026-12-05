-- Store money ledger (payments audit 2026-12-05, F2 / F3 / F4 / F5 / F11).
--
-- Every rupee a store is owed lives in ONE append-only table, in integer
-- paise. Earnings, reversals, adjustments and payouts are rows; a balance is
-- a sum; nothing is ever updated or deleted.
--
-- Money rules (one place, used everywhere):
--   * Amounts are bigint paise. A percentage is basis points (bps, 1% = 100).
--   * money_bps(amount, bps) = round half up of amount * bps / 10000.
--   * Per order line, frozen when the order is delivered (order_line_money):
--       gross      = store unit price x qty (the store's price, never the
--                    customer's: the platform markup and platform coupons
--                    are platform money and never touch the store)
--       commission = the order's commission (fixed at checkout from the
--                    category / store rate and cap) split across its lines
--                    by gross, largest remainder, so lines sum exactly
--       gst        = money_bps(commission, gst_on_commission_bps)
--       tcs, tds   = money_bps(gross, tcs_bps / tds_bps)
--       net        = gross - commission - gst - tcs - tds
--     Tax rates come from money_settings and default to 0 until the CA
--     confirms them (no deduction the platform does not remit).
--   * Daily payouts (decided 2026-12-05): an earning becomes payable at the
--     store's next closing time after delivery; the payout is due within
--     money_settings.payout_due_minutes_after_close (90) of that.
--   * A failed delivery is refunded to the customer and earns the store
--     nothing. A refund completed after delivery reverses the earning.
--   * Payouts are recorded by one admin with a unique UTR and a required
--     payment screenshot (private bucket payout-proofs), never more than the
--     payable balance, idempotent per request key.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.money_bps(p_amount bigint, p_bps integer) RETURNS bigint
LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog AS $$
  SELECT CASE WHEN p_amount >= 0 THEN (p_amount * p_bps + 5000) / 10000
              ELSE -((-p_amount * p_bps + 5000) / 10000) END;
$$;

-- ── Settings (append-only history; the row in force = latest effective_from <= now)
CREATE TABLE public.money_settings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  gst_on_commission_bps integer NOT NULL DEFAULT 0 CHECK (gst_on_commission_bps BETWEEN 0 AND 5000),
  tcs_bps integer NOT NULL DEFAULT 0 CHECK (tcs_bps BETWEEN 0 AND 1000),
  tds_bps integer NOT NULL DEFAULT 0 CHECK (tds_bps BETWEEN 0 AND 1000),
  payout_due_minutes_after_close integer NOT NULL DEFAULT 90 CHECK (payout_due_minutes_after_close BETWEEN 0 AND 1440),
  effective_from timestamptz NOT NULL DEFAULT now(),
  created_by text NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 8 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.money_settings(created_by, reason)
VALUES ('migration', 'Initial: tax rates 0 until the CA confirms; daily payout due 90 minutes after close');

CREATE OR REPLACE FUNCTION public.current_money_settings() RETURNS public.money_settings
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT * FROM money_settings WHERE effective_from <= now() ORDER BY effective_from DESC, id DESC LIMIT 1;
$$;

-- ── Per-line money, frozen once at delivery
CREATE TABLE public.order_line_money (
  order_item_id uuid PRIMARY KEY REFERENCES public.order_items(id),
  order_id uuid NOT NULL REFERENCES public.orders(id),
  store_id uuid NOT NULL REFERENCES public.stores(id),
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price_paise bigint NOT NULL CHECK (unit_price_paise >= 0),
  gross_paise bigint NOT NULL CHECK (gross_paise >= 0),
  store_discount_paise bigint NOT NULL DEFAULT 0 CHECK (store_discount_paise >= 0),
  commission_rate_bps integer NOT NULL CHECK (commission_rate_bps BETWEEN 0 AND 10000),
  commission_paise bigint NOT NULL CHECK (commission_paise >= 0),
  gst_on_commission_bps integer NOT NULL,
  gst_on_commission_paise bigint NOT NULL CHECK (gst_on_commission_paise >= 0),
  tcs_bps integer NOT NULL,
  tcs_paise bigint NOT NULL CHECK (tcs_paise >= 0),
  tds_bps integer NOT NULL,
  tds_paise bigint NOT NULL CHECK (tds_paise >= 0),
  net_paise bigint NOT NULL,
  legacy boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (net_paise = gross_paise - store_discount_paise - commission_paise - gst_on_commission_paise - tcs_paise - tds_paise)
);
CREATE INDEX order_line_money_order ON public.order_line_money(order_id);

-- ── The ledger
CREATE TABLE public.store_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id),
  order_id uuid REFERENCES public.orders(id),
  payout_id uuid,
  type text NOT NULL CHECK (type IN ('ORDER_EARNING','REFUND_REVERSAL','CANCELLATION_REVERSAL','ADJUSTMENT','PAYOUT')),
  amount_paise bigint NOT NULL CHECK (amount_paise <> 0),
  payable_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by text NOT NULL,
  reference text,
  idempotency_key text NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 4 AND 200),
  notes text CHECK (notes IS NULL OR length(notes) <= 500),
  CHECK (CASE type WHEN 'ORDER_EARNING' THEN amount_paise > 0 AND order_id IS NOT NULL
                   WHEN 'REFUND_REVERSAL' THEN amount_paise < 0 AND order_id IS NOT NULL
                   WHEN 'CANCELLATION_REVERSAL' THEN amount_paise < 0 AND order_id IS NOT NULL
                   WHEN 'PAYOUT' THEN amount_paise < 0 AND payout_id IS NOT NULL
                   ELSE length(btrim(coalesce(notes, ''))) >= 8 END)
);
CREATE INDEX store_ledger_store_time ON public.store_ledger_entries(store_id, payable_at);
CREATE UNIQUE INDEX store_ledger_one_earning ON public.store_ledger_entries(order_id) WHERE type = 'ORDER_EARNING';

-- ── Recorded payouts
CREATE TABLE public.store_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id),
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  mode text NOT NULL CHECK (mode IN ('upi','neft','imps','bank_transfer')),
  utr text NOT NULL UNIQUE CHECK (utr ~ '^[A-Z0-9]{6,35}$'),
  paid_at timestamptz NOT NULL,
  covers_until timestamptz NOT NULL,
  proof_path text NOT NULL CHECK (proof_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  note text CHECK (note IS NULL OR length(note) <= 500),
  recorded_by text NOT NULL,
  idempotency_key text NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 8 AND 200),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX store_payouts_store ON public.store_payouts(store_id, covers_until DESC);
ALTER TABLE public.store_ledger_entries
  ADD CONSTRAINT store_ledger_payout_fk FOREIGN KEY (payout_id) REFERENCES public.store_payouts(id);

-- ── Append-only: no UPDATE, DELETE or TRUNCATE, for anyone
CREATE OR REPLACE FUNCTION public.refuse_money_rewrite() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION USING ERRCODE = 'P0430', MESSAGE = format('%s is append-only; record a correcting entry instead', TG_TABLE_NAME);
END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['money_settings','order_line_money','store_ledger_entries','store_payouts'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.refuse_money_rewrite()', t || '_append_only', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.refuse_money_rewrite()', t || '_no_truncate', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated, service_role', t);
    -- The API reads; only the SECURITY DEFINER functions below write.
    EXECUTE format('GRANT SELECT ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- ── Closing time: the first occurrence of the store's close_time (IST) after a moment
CREATE OR REPLACE FUNCTION public.store_close_after(p_store uuid, p_at timestamptz) RETURNS timestamptz
LANGUAGE plpgsql STABLE SET search_path = public, pg_temp AS $$
DECLARE raw text; t time; day date; candidate timestamptz;
BEGIN
  SELECT close_time INTO raw FROM stores WHERE id = p_store;
  t := CASE WHEN raw ~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' THEN raw::time ELSE time '23:59' END;
  day := (p_at AT TIME ZONE 'Asia/Kolkata')::date;
  candidate := (day + t) AT TIME ZONE 'Asia/Kolkata';
  IF candidate <= p_at THEN candidate := ((day + 1) + t) AT TIME ZONE 'Asia/Kolkata'; END IF;
  RETURN candidate;
END $$;

-- ── Freeze one delivered order's line money (idempotent)
CREATE OR REPLACE FUNCTION public.snapshot_order_money(p_order uuid, p_legacy boolean DEFAULT false) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE o orders; s money_settings; commission bigint; total_gross bigint; net bigint;
BEGIN
  SELECT * INTO o FROM orders WHERE id = p_order;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'P0404', MESSAGE = 'Order not found'; END IF;
  IF EXISTS (SELECT 1 FROM order_line_money WHERE order_id = p_order) THEN
    RETURN (SELECT sum(net_paise) FROM order_line_money WHERE order_id = p_order);
  END IF;
  s := current_money_settings();
  IF p_legacy THEN s.gst_on_commission_bps := 0; s.tcs_bps := 0; s.tds_bps := 0; END IF;
  commission := round(coalesce(o.commission_amount, 0) * 100)::bigint;

  SELECT coalesce(sum(round(coalesce(store_unit_price_at_order, unit_price_at_order) * 100)::bigint * quantity), 0)
    INTO total_gross FROM order_items WHERE order_id = p_order;
  -- Never block a delivery over bookkeeping: an order that can't be priced
  -- here gets no earning and shows up in the money reconciliation instead.
  IF total_gross = 0 OR commission > total_gross THEN RETURN NULL; END IF;

  -- Commission split by gross, largest remainder: floor shares, then one
  -- more paisa to the lines with the biggest fractions (ties by item id),
  -- so the lines always sum to the order's commission exactly.
  INSERT INTO order_line_money(order_item_id, order_id, store_id, quantity, unit_price_paise, gross_paise,
    commission_rate_bps, commission_paise, gst_on_commission_bps, gst_on_commission_paise,
    tcs_bps, tcs_paise, tds_bps, tds_paise, net_paise, legacy)
  WITH lines AS (
    SELECT i.id item, i.quantity qty, round(coalesce(i.store_unit_price_at_order, i.unit_price_at_order) * 100)::bigint unit
    FROM order_items i WHERE i.order_id = p_order
  ), shares AS (
    SELECT item, qty, unit, unit * qty gross, (commission * unit * qty) / total_gross floor_share,
           (commission * unit * qty) % total_gross rem
    FROM lines
  ), ranked AS (
    SELECT *, row_number() OVER (ORDER BY rem DESC, item) rn,
           commission - sum(floor_share) OVER () spread
    FROM shares
  ), final AS (
    SELECT item, qty, unit, gross, floor_share + CASE WHEN rn <= spread THEN 1 ELSE 0 END share FROM ranked
  )
  SELECT item, o.id, o.store_id, qty, unit, gross,
    CASE WHEN gross = 0 THEN 0 ELSE least(10000, round(share * 10000.0 / gross))::int END, share,
    s.gst_on_commission_bps, money_bps(share, s.gst_on_commission_bps),
    s.tcs_bps, money_bps(gross, s.tcs_bps), s.tds_bps, money_bps(gross, s.tds_bps),
    gross - share - money_bps(share, s.gst_on_commission_bps) - money_bps(gross, s.tcs_bps) - money_bps(gross, s.tds_bps),
    p_legacy
  FROM final;
  SELECT sum(net_paise) INTO net FROM order_line_money WHERE order_id = p_order;
  RETURN net;
END $$;

-- ── Earning on delivery (idempotent; one per order)
CREATE OR REPLACE FUNCTION public.post_order_earning(p_order uuid, p_legacy boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE o orders; net bigint;
BEGIN
  SELECT * INTO o FROM orders WHERE id = p_order;
  IF NOT FOUND OR o.status <> 'delivered' OR o.store_id IS NULL THEN RETURN; END IF;
  net := snapshot_order_money(p_order, p_legacy);
  IF net IS NULL OR net <= 0 THEN RETURN; END IF;
  INSERT INTO store_ledger_entries(store_id, order_id, type, amount_paise, payable_at, created_by, reference, idempotency_key)
  VALUES (o.store_id, o.id, 'ORDER_EARNING', net,
          CASE WHEN p_legacy THEN now() ELSE store_close_after(o.store_id, coalesce(o.delivered_at, now())) END,
          'system', o.order_number, 'earning:' || o.id)
  ON CONFLICT (idempotency_key) DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.orders_store_money() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE earned bigint;
BEGIN
  IF NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM 'delivered' THEN
    PERFORM post_order_earning(NEW.id);
  END IF;
  -- A refund completed after an earning takes it back in full; the shortfall,
  -- if the store was already paid, comes off its next payout.
  IF NEW.refund_status = 'completed' AND OLD.refund_status IS DISTINCT FROM 'completed' THEN
    SELECT amount_paise INTO earned FROM store_ledger_entries WHERE order_id = NEW.id AND type = 'ORDER_EARNING';
    IF FOUND THEN
      INSERT INTO store_ledger_entries(store_id, order_id, type, amount_paise, payable_at, created_by, reference, idempotency_key, notes)
      VALUES (NEW.store_id, NEW.id, 'REFUND_REVERSAL', -earned, now(), 'system', NEW.order_number, 'refund:' || NEW.id, 'Customer refunded after delivery')
      ON CONFLICT (idempotency_key) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER orders_store_money AFTER UPDATE OF status, refund_status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_store_money();

-- ── Balances
CREATE OR REPLACE FUNCTION public.store_money_summary(p_store uuid DEFAULT NULL)
RETURNS TABLE(store_id uuid, earned_paise bigint, pending_paise bigint, payable_paise bigint, paid_paise bigint,
              balance_paise bigint, next_payable_at timestamptz, due_by timestamptz, last_paid_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH e AS (
    SELECT l.store_id,
      coalesce(sum(amount_paise) FILTER (WHERE type = 'ORDER_EARNING'), 0)::bigint earned,
      coalesce(sum(amount_paise) FILTER (WHERE payable_at > now()), 0)::bigint pending,
      coalesce(sum(amount_paise) FILTER (WHERE payable_at <= now()), 0)::bigint payable,
      coalesce(-sum(amount_paise) FILTER (WHERE type = 'PAYOUT'), 0)::bigint paid,
      coalesce(sum(amount_paise), 0)::bigint balance,
      min(payable_at) FILTER (WHERE payable_at > now()) next_payable
    FROM store_ledger_entries l WHERE p_store IS NULL OR l.store_id = p_store GROUP BY l.store_id
  ), last AS (
    SELECT DISTINCT ON (p.store_id) p.store_id, p.paid_at, p.covers_until FROM store_payouts p
    WHERE p_store IS NULL OR p.store_id = p_store ORDER BY p.store_id, p.covers_until DESC
  ), owed_since AS (
    -- When the money now payable first became payable: the payout is due
    -- payout_due_minutes_after_close after that.
    SELECT l.store_id, min(l.payable_at) first_unpaid FROM store_ledger_entries l
    LEFT JOIN last ON last.store_id = l.store_id
    WHERE (p_store IS NULL OR l.store_id = p_store) AND l.type = 'ORDER_EARNING' AND l.payable_at <= now()
      AND l.payable_at > coalesce(last.covers_until, '-infinity')
    GROUP BY l.store_id
  )
  SELECT e.store_id, e.earned, e.pending, greatest(e.payable, 0), e.paid, e.balance, e.next_payable,
    CASE WHEN e.payable > 0 THEN coalesce(o.first_unpaid, now())
      + make_interval(mins => (current_money_settings()).payout_due_minutes_after_close) END,
    last.paid_at
  FROM e LEFT JOIN last ON last.store_id = e.store_id LEFT JOIN owed_since o ON o.store_id = e.store_id;
$$;

-- ── Record a payout: one admin, unique UTR, screenshot, never above payable
CREATE OR REPLACE FUNCTION public.record_store_payout(p_store uuid, p_amount_paise bigint, p_mode text, p_utr text,
  p_paid_at timestamptz, p_proof_path text, p_note text, p_admin_email text, p_idempotency_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE prior store_payouts; v_utr text := upper(btrim(coalesce(p_utr, ''))); payable bigint; p store_payouts;
BEGIN
  IF p_admin_email IS NULL OR length(p_admin_email) < 3 THEN RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'Admin required'; END IF;
  SELECT * INTO prior FROM store_payouts WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF prior.store_id <> p_store OR prior.amount_paise <> p_amount_paise OR prior.utr <> v_utr THEN
      RAISE EXCEPTION USING ERRCODE = 'P0409', MESSAGE = 'PAYOUT_KEY_REUSED';
    END IF;
    RETURN to_jsonb(prior) || jsonb_build_object('replayed', true);
  END IF;
  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'NOTHING_TO_PAY'; END IF;
  IF v_utr !~ '^[A-Z0-9]{6,35}$' THEN RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'INVALID_UTR'; END IF;
  IF p_mode NOT IN ('upi','neft','imps','bank_transfer') THEN RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'INVALID_MODE'; END IF;
  IF p_proof_path IS NULL OR p_proof_path !~ ('^' || p_store::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'PROOF_REQUIRED';
  END IF;
  IF p_paid_at IS NULL OR p_paid_at > now() + interval '5 minutes' OR p_paid_at < now() - interval '30 days' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'INVALID_PAID_AT';
  END IF;
  -- One payout at a time per store: the balance can't be spent twice.
  PERFORM 1 FROM stores WHERE id = p_store FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'P0404', MESSAGE = 'Store not found'; END IF;
  IF EXISTS (SELECT 1 FROM store_payouts WHERE utr = v_utr) THEN RAISE EXCEPTION USING ERRCODE = 'P0409', MESSAGE = 'UTR_ALREADY_USED'; END IF;
  SELECT coalesce(sum(amount_paise), 0) INTO payable FROM store_ledger_entries WHERE store_id = p_store AND payable_at <= now();
  IF p_amount_paise > payable THEN
    RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'AMOUNT_ABOVE_PAYABLE', DETAIL = greatest(payable, 0)::text;
  END IF;
  INSERT INTO store_payouts(store_id, amount_paise, mode, utr, paid_at, covers_until, proof_path, note, recorded_by, idempotency_key)
  VALUES (p_store, p_amount_paise, p_mode, v_utr, p_paid_at, now(), p_proof_path, nullif(btrim(coalesce(p_note, '')), ''), p_admin_email, p_idempotency_key)
  RETURNING * INTO p;
  INSERT INTO store_ledger_entries(store_id, payout_id, type, amount_paise, payable_at, created_by, reference, idempotency_key)
  VALUES (p_store, p.id, 'PAYOUT', -p_amount_paise, now(), p_admin_email, v_utr, 'payout:' || p.id);
  PERFORM record_admin_control('store_payout_recorded', p.id::text,
    jsonb_build_object('store', p_store, 'amount_paise', p_amount_paise, 'mode', p_mode, 'utr_last4', right(v_utr, 4)), p_admin_email);
  RETURN to_jsonb(p) || jsonb_build_object('replayed', false);
END $$;

-- ── Admin adjustment (+ or -), reason required
CREATE OR REPLACE FUNCTION public.post_store_adjustment(p_store uuid, p_amount_paise bigint, p_reason text, p_order uuid,
  p_admin_email text, p_idempotency_key text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE e store_ledger_entries;
BEGIN
  IF p_amount_paise IS NULL OR p_amount_paise = 0 OR abs(p_amount_paise) > 10000000 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'INVALID_AMOUNT'; END IF;
  IF length(btrim(coalesce(p_reason, ''))) < 8 THEN RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'REASON_REQUIRED'; END IF;
  IF p_order IS NOT NULL AND NOT EXISTS (SELECT 1 FROM orders WHERE id = p_order AND store_id = p_store) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'ORDER_NOT_THIS_STORE'; END IF;
  PERFORM 1 FROM stores WHERE id = p_store FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'P0404', MESSAGE = 'Store not found'; END IF;
  INSERT INTO store_ledger_entries(store_id, order_id, type, amount_paise, payable_at, created_by, idempotency_key, notes)
  VALUES (p_store, p_order, 'ADJUSTMENT', p_amount_paise, now(), p_admin_email, 'adjust:' || p_idempotency_key, btrim(p_reason))
  ON CONFLICT (idempotency_key) DO NOTHING RETURNING * INTO e;
  IF e.id IS NULL THEN
    SELECT * INTO e FROM store_ledger_entries WHERE idempotency_key = 'adjust:' || p_idempotency_key;
    RETURN to_jsonb(e) || jsonb_build_object('replayed', true);
  END IF;
  PERFORM record_admin_control('store_ledger_adjustment', e.id::text,
    jsonb_build_object('store', p_store, 'amount_paise', p_amount_paise, 'reason', btrim(p_reason)), p_admin_email);
  RETURN to_jsonb(e) || jsonb_build_object('replayed', false);
END $$;

-- ── Settings change (append-only, audited)
CREATE OR REPLACE FUNCTION public.update_money_settings(p_gst_bps integer, p_tcs_bps integer, p_tds_bps integer,
  p_due_minutes integer, p_reason text, p_admin_email text) RETURNS public.money_settings
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE s money_settings;
BEGIN
  INSERT INTO money_settings(gst_on_commission_bps, tcs_bps, tds_bps, payout_due_minutes_after_close, created_by, reason)
  VALUES (p_gst_bps, p_tcs_bps, p_tds_bps, p_due_minutes, p_admin_email, p_reason) RETURNING * INTO s;
  PERFORM record_admin_control('money_settings_update', s.id::text, to_jsonb(s) - 'created_at', p_admin_email);
  RETURN s;
END $$;

ALTER TABLE public.admin_control_audit DROP CONSTRAINT IF EXISTS admin_control_audit_action_check;
ALTER TABLE public.admin_control_audit ADD CONSTRAINT admin_control_audit_action_check CHECK (action = ANY (ARRAY[
  'customer_profile_update','checkout_settings_update','notification_template_update','admin_push_send',
  'admin_push_retry','admin_fleet_push_send','payment_incident_resolved',
  'store_payout_recorded','store_ledger_adjustment','money_settings_update']));

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['money_bps(bigint,integer)','current_money_settings()','store_close_after(uuid,timestamptz)',
    'snapshot_order_money(uuid,boolean)','post_order_earning(uuid,boolean)','orders_store_money()',
    'store_money_summary(uuid)','record_store_payout(uuid,bigint,text,text,timestamptz,text,text,text,text)',
    'post_store_adjustment(uuid,bigint,text,uuid,text,text)','update_money_settings(integer,integer,integer,integer,text,text)',
    'refuse_money_rewrite()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
  END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.store_money_summary(uuid), public.record_store_payout(uuid,bigint,text,text,timestamptz,text,text,text,text),
  public.post_store_adjustment(uuid,bigint,text,uuid,text,text), public.update_money_settings(integer,integer,integer,integer,text,text),
  public.current_money_settings(), public.money_bps(bigint,integer) TO service_role;

-- ── Store payouts now come from the ledger: the weekly rows can't be paid.
CREATE OR REPLACE FUNCTION public.refuse_weekly_store_payout() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.status = 'paid' AND OLD.status IS DISTINCT FROM 'paid' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0430', MESSAGE = 'Store payouts are recorded from the store ledger now (Store payouts page)';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER payouts_weekly_retired BEFORE UPDATE OF status ON public.payouts
  FOR EACH ROW EXECUTE FUNCTION public.refuse_weekly_store_payout();
DELETE FROM public.scheduled_work WHERE name = 'weeklyPayouts';

-- ── Private bucket for payment screenshots (absent in a bare test database)
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('payout-proofs', 'payout-proofs', false, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

-- ── Opening balances: orders delivered before the ledger, never paid out
-- (no weekly store payout was ever marked paid), earn at their recorded
-- commission with no tax deduction, payable now.
DO $$ DECLARE r record; BEGIN
  IF EXISTS (SELECT 1 FROM payouts WHERE status = 'paid') THEN
    RAISE EXCEPTION 'A weekly store payout was already paid: reconcile it into the ledger by hand first';
  END IF;
  FOR r IN SELECT id FROM orders WHERE status = 'delivered' AND store_id IS NOT NULL
             AND coalesce(refund_status, 'none') <> 'completed' ORDER BY delivered_at, id LOOP
    PERFORM post_order_earning(r.id, true);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
