-- Fish delivery types (2026-12-07). Each product gets products.slot_delivery:
--   'none'     quick delivery only (default; fish uses its category window,
--              e.g. "within 90 min", from category_delivery_windows)
--   'optional' "Now or later": quick delivery, or booked into a slot
--   'required' "Pre-order only": must be booked into a slot
-- A cart with any 'required' item is delivered in the chosen slot (today if
-- 2 h+ ahead, or the next 4 days, preorder_slots); groceries in the same cart
-- come with it, one order, one delivery. A cart with 'optional' items may be
-- booked the same way. Booked carts come from one shop (trips have no slot).
-- Bulk pre-order products (preorder_enabled) keep their own checkout.
--
-- create_checkout_attempt_before_welcome: the live definition, with the
-- delivery-window check widened for these products. Nothing else changes.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS slot_delivery text NOT NULL DEFAULT 'none';
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_slot_delivery_check;
ALTER TABLE public.products ADD CONSTRAINT products_slot_delivery_check
  CHECK (slot_delivery IN ('none', 'optional', 'required') AND NOT (slot_delivery <> 'none' AND preorder_enabled));

CREATE OR REPLACE FUNCTION public.create_checkout_attempt_before_welcome(p_customer_id uuid, p_attempt_id uuid, p_fingerprint text, p_kind text, p_args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a checkout_attempts; v_result jsonb; v_from timestamptz := (p_args->>'p_deliver_from')::timestamptz; v_tip numeric := coalesce((p_args->>'p_tip_amount')::numeric,0);
  v_all_booked boolean; v_any_preorder boolean; v_any_slot boolean; v_any_required boolean;
begin
  insert into checkout_attempts(customer_id,attempt_id,fingerprint,kind)
    values(p_customer_id,p_attempt_id,p_fingerprint,p_kind) on conflict do nothing;
  select * into a from checkout_attempts where customer_id=p_customer_id and attempt_id=p_attempt_id for update;
  if a.fingerprint<>p_fingerprint or a.kind<>p_kind then raise exception 'Attempt conflict' using errcode='P0409'; end if;
  if a.abandoned then raise exception 'Attempt closed' using errcode='P0410'; end if;
  if a.result is not null then return jsonb_build_object('result',a.result,'replayed',true); end if;
  if p_kind='order' then
    select to_jsonb(o) into v_result from create_order(p_customer_id,(p_args->>'p_store_id')::uuid,
      (p_args->>'p_address_id')::uuid,(p_args->>'p_item_total')::numeric,(p_args->>'p_delivery_fee')::numeric,
      (p_args->>'p_commission_amount')::numeric,(p_args->>'p_total')::numeric,p_args->'p_items',
      (p_args->>'p_promo_code_id')::uuid,(p_args->>'p_discount_amount')::numeric,p_args->>'p_payment_method',
      (p_args->>'p_handling_fee')::numeric) o;
    -- Without a slot: no bulk pre-order and no pre-order-only fish.
    -- With a slot: all bulk pre-order/morning-slot items, or (no bulk
    -- pre-order and) at least one slot-delivery item, groceries riding along.
    select coalesce(bool_and(p.preorder_enabled or p.morning_slot),false), coalesce(bool_or(p.preorder_enabled),false),
           coalesce(bool_or(p.slot_delivery<>'none'),false), coalesce(bool_or(p.slot_delivery='required'),false)
      into v_all_booked, v_any_preorder, v_any_slot, v_any_required
      from order_items i join products p on p.id=i.product_id where i.order_id=(v_result->>'id')::uuid;
    if v_from is null and v_any_preorder then
      raise exception using errcode='40001', message='Pre-order items need their own checkout';
    end if;
    if v_from is null and v_any_required then
      raise exception using errcode='40001', message='Choose a delivery time for pre-order items';
    end if;
    if v_from is not null and not (v_all_booked or (v_any_slot and not v_any_preorder)) then
      raise exception using errcode='40001', message='Pre-order items need their own checkout';
    end if;
    if v_from is not null then
      -- Same pre-order window stamp_store_visible_at gives an online order once paid.
      update orders set deliver_from=v_from, deliver_until=(p_args->>'p_deliver_until')::timestamptz,
        acceptance_deadline_at=case when store_visible_at is not null then least(store_visible_at+interval '3 hours',v_from) end
        where id=(v_result->>'id')::uuid;
      select to_jsonb(o) into v_result from orders o where o.id=(v_result->>'id')::uuid;
    end if;
  elsif p_kind='trip' then
    if v_from is not null then raise exception using errcode='40001', message='Pre-orders come from one shop'; end if;
    select to_jsonb(t) into v_result from create_trip_orders(p_customer_id,(p_args->>'p_address_id')::uuid,
      (p_args->>'p_delivery_fee')::numeric,(p_args->>'p_item_total')::numeric,(p_args->>'p_total')::numeric,
      p_args->'p_legs',(p_args->>'p_promo_code_id')::uuid,(p_args->>'p_discount_amount')::numeric,
      p_args->>'p_payment_method',(p_args->>'p_handling_fee')::numeric) t;
    if exists(select 1 from orders o join order_items i on i.order_id=o.id join products p on p.id=i.product_id
              where o.trip_id=(v_result->>'id')::uuid and (p.preorder_enabled or p.slot_delivery='required')) then
      raise exception using errcode='40001', message='Pre-order items need their own checkout';
    end if;
  else raise exception 'Invalid checkout kind'; end if;
  -- Rider tip (whole order or trip): already inside p_total; stored here so
  -- record_atomic_rider_earning can pay it to the rider in full.
  if v_tip<>0 then
    if p_kind='order' then
      update orders set tip_amount=v_tip where id=(v_result->>'id')::uuid;
      select to_jsonb(o) into v_result from orders o where o.id=(v_result->>'id')::uuid;
    else
      update trips set tip_amount=v_tip where id=(v_result->>'id')::uuid;
      select to_jsonb(t) into v_result from trips t where t.id=(v_result->>'id')::uuid;
    end if;
  end if;
  update checkout_attempts set result=v_result where customer_id=p_customer_id and attempt_id=p_attempt_id;
  return jsonb_build_object('result',v_result,'replayed',false);
end $function$;
COMMIT;
NOTIFY pgrst, 'reload schema';
