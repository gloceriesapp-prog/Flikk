-- Admin Payments page: keep Razorpay's method, fee and refund total for each
-- captured payment, and sum who paid what in the database.
-- No card, UPI ID, phone or webhook payload is stored.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE public.payment_capture_inbox
  ADD COLUMN method text CHECK (method ~ '^[a-z_]{2,20}$'),
  ADD COLUMN fee_paise bigint CHECK (fee_paise >= 0),        -- includes GST
  ADD COLUMN tax_paise bigint CHECK (tax_paise >= 0),        -- the GST inside fee_paise
  ADD COLUMN refunded_paise bigint CHECK (refunded_paise >= 0),
  ADD COLUMN captured_at timestamptz;

ALTER TABLE public.admin_control_audit DROP CONSTRAINT admin_control_audit_action_check;
ALTER TABLE public.admin_control_audit ADD CONSTRAINT admin_control_audit_action_check CHECK (action IN (
  'customer_profile_update','checkout_settings_update','notification_template_update','admin_push_send',
  'admin_push_retry','admin_fleet_push_send','payment_incident_resolved','store_payout_recorded',
  'store_ledger_adjustment','money_settings_update','payout_account_revealed','feature_flag_update',
  'payment_sync_requested'));

-- One row per thing a customer pays for (a single-shop order, or a multi-shop
-- trip), plus Razorpay captures that no order holds.
CREATE FUNCTION public.admin_payment_rows(p_from timestamptz, p_to timestamptz)
RETURNS TABLE (
  kind text, target_id uuid, reference text, customer_id uuid, paid_at timestamptz, method text,
  order_status text, online_paise bigint, cash_paise bigint, cash_pending_paise bigint,
  refunded_paise bigint, fee_paise bigint, tax_paise bigint, payment_id text, synced boolean, review boolean)
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  WITH units AS (
    SELECT 'order'::text AS kind, o.id AS target_id, o.order_number::text AS reference, o.customer_id,
           o.placed_at AS at, o.payment_method AS pay_method, o.status AS order_status,
           round(o.total * 100)::bigint AS total_paise, o.provider_payment_id AS payment_id,
           CASE WHEN o.status = 'delivered' THEN round(o.total * 100)::bigint ELSE 0 END AS delivered_paise,
           CASE WHEN o.status NOT IN ('delivered','cancelled') THEN round(o.total * 100)::bigint ELSE 0 END AS open_paise
    FROM orders o WHERE o.trip_id IS NULL
    UNION ALL
    SELECT 'trip', t.id, 'Multi-shop order', t.customer_id, t.created_at,
           coalesce(max(o.payment_method) FILTER (WHERE o.payment_method = 'cod'), 'online'), t.status,
           round(t.total * 100)::bigint, t.provider_payment_id,
           coalesce(sum(round(o.total * 100)) FILTER (WHERE o.status = 'delivered'), 0)::bigint,
           coalesce(sum(round(o.total * 100)) FILTER (WHERE o.status NOT IN ('delivered','cancelled')), 0)::bigint
    FROM trips t LEFT JOIN orders o ON o.trip_id = t.id GROUP BY t.id
  ),
  refunds AS (
    SELECT h.kind, h.target_id, round(sum(h.amount) * 100)::bigint AS paise
    FROM customer_refund_history h WHERE h.status = 'completed' GROUP BY 1, 2
  )
  SELECT u.kind, u.target_id, u.reference, u.customer_id, u.at,
         CASE WHEN u.pay_method = 'cod' THEN 'cod' ELSE coalesce(c.method, 'online') END,
         u.order_status,
         CASE WHEN u.pay_method <> 'cod' AND u.payment_id IS NOT NULL THEN u.total_paise ELSE 0 END,
         CASE WHEN u.pay_method = 'cod' THEN u.delivered_paise ELSE 0 END,
         CASE WHEN u.pay_method = 'cod' THEN u.open_paise ELSE 0 END,
         greatest(coalesce(r.paise, 0), coalesce(c.refunded_paise, 0)),
         c.fee_paise, c.tax_paise, u.payment_id,
         c.fee_paise IS NOT NULL,
         coalesce(c.state IN ('unmatched','review'), false)
  FROM units u
  LEFT JOIN payment_capture_inbox c ON c.payment_id = u.payment_id
  LEFT JOIN refunds r ON r.kind = u.kind AND r.target_id = u.target_id
  WHERE (u.payment_id IS NOT NULL OR u.pay_method = 'cod')
    AND (p_from IS NULL OR u.at >= p_from) AND (p_to IS NULL OR u.at < p_to)
  UNION ALL
  SELECT 'unattached', c.target_id, NULL, NULL, coalesce(c.captured_at, c.created_at), coalesce(c.method, 'online'),
         NULL, c.amount_paise, 0, 0, coalesce(c.refunded_paise, 0), c.fee_paise, c.tax_paise, c.payment_id,
         c.fee_paise IS NOT NULL, c.state IN ('unmatched','review')
  FROM payment_capture_inbox c
  WHERE c.currency = 'INR'
    AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.provider_payment_id = c.payment_id)
    AND NOT EXISTS (SELECT 1 FROM trips t WHERE t.provider_payment_id = c.payment_id)
    AND (p_from IS NULL OR coalesce(c.captured_at, c.created_at) >= p_from)
    AND (p_to IS NULL OR coalesce(c.captured_at, c.created_at) < p_to)
$$;

CREATE FUNCTION public.admin_payment_overview(p_from timestamptz DEFAULT NULL, p_to timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'onlinePaise', coalesce(sum(online_paise), 0),
    'onlineCount', count(*) FILTER (WHERE online_paise > 0),
    'cashPaise', coalesce(sum(cash_paise), 0),
    'cashPendingPaise', coalesce(sum(cash_pending_paise), 0),
    'refundedPaise', coalesce(sum(refunded_paise), 0),
    'feePaise', coalesce(sum(fee_paise) FILTER (WHERE online_paise > 0), 0),
    'taxPaise', coalesce(sum(tax_paise) FILTER (WHERE online_paise > 0), 0),
    -- Only payments whose fee is known; the rest are reported, never guessed.
    'expectedPaise', coalesce(sum(online_paise - refunded_paise - fee_paise) FILTER (WHERE online_paise > 0 AND synced), 0),
    'unsyncedCount', count(*) FILTER (WHERE online_paise > 0 AND NOT synced),
    'unsyncedPaise', coalesce(sum(online_paise) FILTER (WHERE online_paise > 0 AND NOT synced), 0),
    'reviewCount', (SELECT count(*) FROM payment_capture_inbox WHERE state IN ('unmatched','review')),
    'lastSyncedAt', (SELECT last_success_at FROM payment_reconciliation_cursor WHERE id),
    'syncDueAt', (SELECT next_run_at FROM scheduled_work WHERE name = 'paymentReconciliation'))
  FROM admin_payment_rows(p_from, p_to)
$$;

CREATE FUNCTION public.admin_customer_payments(
  p_from timestamptz DEFAULT NULL, p_to timestamptz DEFAULT NULL, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH per AS (
    SELECT customer_id, count(*) AS orders, sum(online_paise) AS online, sum(cash_paise) AS cash,
           sum(refunded_paise) AS refunded, sum(online_paise + cash_paise - refunded_paise) AS net, max(paid_at) AS last_at
    FROM admin_payment_rows(p_from, p_to)
    WHERE customer_id IS NOT NULL AND (online_paise > 0 OR cash_paise > 0)
    GROUP BY customer_id
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM per),
    'rows', coalesce((SELECT jsonb_agg(x ORDER BY x."netPaise" DESC, x."customerId") FROM (
      SELECT p.customer_id AS "customerId", u.name, u.phone, p.orders, p.online AS "onlinePaise", p.cash AS "cashPaise",
             p.refunded AS "refundedPaise", p.net AS "netPaise", p.last_at AS "lastAt"
      FROM per p LEFT JOIN users u ON u.id = p.customer_id
      ORDER BY p.net DESC, p.customer_id
      LIMIT least(greatest(p_limit, 1), 1000) OFFSET greatest(p_offset, 0)) x), '[]'::jsonb))
$$;

CREATE FUNCTION public.admin_payment_transactions(
  p_from timestamptz DEFAULT NULL, p_to timestamptz DEFAULT NULL, p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0, p_customer uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH all_rows AS (
    SELECT * FROM admin_payment_rows(p_from, p_to) WHERE p_customer IS NULL OR customer_id = p_customer
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM all_rows),
    'rows', coalesce((SELECT jsonb_agg(x ORDER BY x."at" DESC, x."paymentId", x."reference") FROM (
      SELECT a.kind, a.reference, a.customer_id AS "customerId", u.name, u.phone, a.paid_at AS "at", a.method,
             a.order_status AS "status", a.online_paise AS "onlinePaise", a.cash_paise AS "cashPaise",
             a.cash_pending_paise AS "cashPendingPaise", a.refunded_paise AS "refundedPaise",
             a.fee_paise AS "feePaise", a.payment_id AS "paymentId", a.synced, a.review
      FROM all_rows a LEFT JOIN users u ON u.id = a.customer_id
      ORDER BY a.paid_at DESC, a.payment_id, a.reference
      LIMIT least(greatest(p_limit, 1), 1000) OFFSET greatest(p_offset, 0)) x), '[]'::jsonb))
$$;

-- Marks the existing reconciliation job due now. The worker does the work.
CREATE FUNCTION public.request_payment_sync(p_admin_email text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM record_admin_control('payment_sync_requested', 'paymentReconciliation', '{}'::jsonb, p_admin_email);
  UPDATE scheduled_work SET next_run_at = now() WHERE name = 'paymentReconciliation';
END $$;

REVOKE ALL ON FUNCTION public.admin_payment_rows(timestamptz, timestamptz),
  public.admin_payment_overview(timestamptz, timestamptz),
  public.admin_customer_payments(timestamptz, timestamptz, integer, integer),
  public.admin_payment_transactions(timestamptz, timestamptz, integer, integer, uuid),
  public.request_payment_sync(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_payment_rows(timestamptz, timestamptz),
  public.admin_payment_overview(timestamptz, timestamptz),
  public.admin_customer_payments(timestamptz, timestamptz, integer, integer),
  public.admin_payment_transactions(timestamptz, timestamptz, integer, integer, uuid),
  public.request_payment_sync(text) TO service_role;
COMMIT;
