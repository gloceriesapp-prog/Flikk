-- Fish delivery slots (2026-12-08). Fish booked for a time use their own
-- hourly windows, 9-10 AM through 5-6 PM, separate from the bulk pre-order /
-- morning slots (7-9 AM, 12-2 PM, 6-8 PM), which are unchanged.
--   preorder_slots.kind: 'preorder' (existing rows) or 'fish'.
-- The backend offers kind 'fish' to fish carts and kind 'preorder' to bulk
-- pre-order and morning-slot carts. Pre-order-only fish are booked from
-- tomorrow; "now or schedule" fish from today (2 h ahead) - lib/preorders.ts.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.preorder_slots ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'preorder';
ALTER TABLE public.preorder_slots DROP CONSTRAINT IF EXISTS preorder_slots_kind_check;
ALTER TABLE public.preorder_slots ADD CONSTRAINT preorder_slots_kind_check CHECK (kind IN ('preorder', 'fish'));

INSERT INTO public.preorder_slots (label, starts_minute, ends_minute, sort_order, is_active, kind)
SELECT label, starts, starts + 60, 100 + n, true, 'fish'
  FROM (VALUES (1, '9 – 10 AM', 540), (2, '10 – 11 AM', 600), (3, '11 AM – 12 PM', 660), (4, '12 – 1 PM', 720),
               (5, '1 – 2 PM', 780), (6, '2 – 3 PM', 840), (7, '3 – 4 PM', 900), (8, '4 – 5 PM', 960), (9, '5 – 6 PM', 1020)) AS s(n, label, starts)
 WHERE NOT EXISTS (SELECT 1 FROM public.preorder_slots WHERE kind = 'fish');
COMMIT;
NOTIFY pgrst, 'reload schema';
