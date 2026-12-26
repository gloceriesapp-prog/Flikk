-- Read-only. Orders switched to cash that the shop never saw (before migration
-- 20261227090000). Run it yourself; decide each one with the customer.
SELECT order_number, store_id, total, placed_at FROM public.orders
 WHERE status = 'placed' AND payment_method = 'cod' AND store_visible_at IS NULL
 ORDER BY placed_at;

-- Cash orders whose shop earning was taken back after a late online refund.
SELECT l.store_id, l.reference AS order_number, l.amount_paise, l.created_at
  FROM public.store_ledger_entries l JOIN public.orders o ON o.id = l.order_id
 WHERE l.type = 'REFUND_REVERSAL' AND o.payment_method = 'cod'
 ORDER BY l.created_at;
