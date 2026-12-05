BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.orders ADD COLUMN seller_snapshot jsonb;
REVOKE INSERT(seller_snapshot),UPDATE(seller_snapshot) ON public.orders FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.snapshot_order_seller() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE seller jsonb;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.seller_snapshot IS DISTINCT FROM OLD.seller_snapshot THEN RAISE EXCEPTION 'Seller receipt snapshot is immutable'; END IF;
  RETURN NEW;
 END IF;
 SELECT to_jsonb(s) INTO seller FROM public.stores s WHERE s.id=NEW.store_id;
 IF seller IS NULL THEN RAISE EXCEPTION 'Receipt seller is missing'; END IF;
 NEW.seller_snapshot:=jsonb_build_object('name',seller->>'name',
  'address',concat_ws(', ',nullif(coalesce(seller->>'manual_address',seller->>'address_line'),''),nullif(seller->>'city',''),nullif(seller->>'district',''),nullif(seller->>'state','')),
  'fssaiNumber',CASE WHEN seller->>'fssai_number' ~ '^\d{14}$' THEN seller->>'fssai_number' ELSE NULL END,
  'gstin',CASE WHEN upper(seller->>'gst_number') ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' THEN upper(seller->>'gst_number') ELSE NULL END);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.snapshot_order_seller() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER orders_seller_snapshot BEFORE INSERT OR UPDATE OF seller_snapshot ON public.orders FOR EACH ROW EXECUTE FUNCTION public.snapshot_order_seller();
-- Historical seller identities are deliberately not invented from today's data.

create or replace function public.admin_overview_stats(p_now timestamptz default now()) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with confirmed_orders as (select * from orders where (payment_method='cod' or provider_payment_id is not null) and not coalesce(checkout_payment_rejected,false)), bounds as (
    select (date_trunc('day', p_now at time zone 'Asia/Kolkata')) at time zone 'Asia/Kolkata' as today,
           (date_trunc('day', p_now at time zone 'Asia/Kolkata') - interval '1 day') at time zone 'Asia/Kolkata' as yesterday,
           (date_trunc('day', p_now at time zone 'Asia/Kolkata') - interval '7 days') at time zone 'Asia/Kolkata' as week
  ), week_orders as (
    select o.status, o.placed_at, o.delivered_at from confirmed_orders o, bounds b where o.placed_at >= b.week
  ), per_store as (
    select o.store_id, count(*) as total_orders, count(*) filter (where o.placed_at >= b.today) as daily_orders
    from confirmed_orders o, bounds b where o.store_id is not null group by o.store_id
  ), top_stores as (
    select p.store_id, p.total_orders, p.daily_orders, s.name, s.district, s.rating
    from per_store p left join stores s on s.id = p.store_id
    order by p.total_orders desc, p.store_id limit 5
  )
  select jsonb_build_object(
    'totalOrdersToday', (select count(*) from confirmed_orders o, bounds b where o.placed_at >= b.today),
    'ordersYesterday', (select count(*) from confirmed_orders o, bounds b where o.placed_at >= b.yesterday and o.placed_at < b.today),
    'pendingOrders', (select count(*) from confirmed_orders where status in ('placed','packed')),
    'activeStores', (select count(*) from stores where is_active),
    'activeRiders', (select count(*) from riders where is_active),
    'weekDelivered', (select count(*) from week_orders where status = 'delivered'),
    'weekCancelled', (select count(*) from week_orders where status = 'cancelled'),
    'avgDeliveryMinutes', coalesce((select round(avg(extract(epoch from (delivered_at - placed_at)) / 60))
      from week_orders where status = 'delivered' and delivered_at is not null), 0),
    'topStores', coalesce((select jsonb_agg(jsonb_build_object(
        'storeId', store_id, 'name', coalesce(name, 'Unknown store'), 'district', coalesce(district, ''),
        'rating', rating, 'dailyOrders', daily_orders, 'totalOrders', total_orders) order by total_orders desc, store_id)
      from top_stores), '[]'::jsonb)
  );
$$;
REVOKE ALL ON FUNCTION public.admin_overview_stats(timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_overview_stats(timestamptz) TO service_role;

COMMIT;
