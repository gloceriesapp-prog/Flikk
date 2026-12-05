-- Raw meat gets at least 45 minutes; fish/seafood and groceries retain
-- their existing category rules. Only new order items extend a promise.
BEGIN;
SET LOCAL lock_timeout='5s';
UPDATE public.category_delivery_windows SET min_minutes=greatest(min_minutes,45), max_minutes=greatest(max_minutes,45)
 WHERE lower(btrim(category))='meat';
INSERT INTO public.category_delivery_windows(category,min_minutes,max_minutes,note)
 VALUES('Meat',45,45,NULL) ON CONFLICT(category) DO NOTHING;
ALTER TABLE public.category_delivery_windows ADD CONSTRAINT meat_delivery_minimum
 CHECK(lower(btrim(category))<>'meat' OR min_minutes>=45);
CREATE FUNCTION public.is_meat_delivery_product(category text,name text) RETURNS boolean
 LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT coalesce(category ~* '(^|[^a-z])(chicken|mutton|goat|lamb|beef|pork|duck|turkey|poultry)([^a-z]|$)'
  OR btrim(category) ~* '^meat$'
  OR (btrim(category) ~* '^(non[[:space:]_-]*veg(etarian)?|meat[[:space:]]*(&|and)[[:space:]]*(fish|seafood))$'
   AND name ~* '(^|[^a-z])(chicken|mutton|goat|lamb|beef|pork|duck|turkey|poultry)([^a-z]|$)'),false);
$$;
CREATE OR REPLACE FUNCTION public.extend_delivery_estimate_for_item() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare
  window_max integer;
  order_trip uuid;
begin
  -- Scheduled/morning deliveries keep their booked delivery window.
  if exists(select 1 from public.orders where id=new.order_id and deliver_from is not null) then return null; end if;
  select greatest(
    coalesce((select max(w.max_minutes) from public.category_delivery_windows w where lower(btrim(w.category))=lower(btrim(p.category))),0),
    case when public.is_meat_delivery_product(p.category,p.name) then greatest(45,
      coalesce((select max(w.max_minutes) from public.category_delivery_windows w where lower(btrim(w.category))='meat'),45)) else 0 end
  ) into window_max from public.products p where p.id=new.product_id;
  if window_max is null then return null; end if;

  select trip_id into order_trip from public.orders where id = new.order_id;
  perform set_config('app.extend_delivery_estimate', 'on', true);
  if order_trip is not null then
    update public.trips set estimated_delivery_minutes = window_max,
      estimated_delivery_at = created_at + make_interval(mins => window_max)
    where id = order_trip and coalesce(estimated_delivery_minutes, 0) < window_max;
    update public.orders o set estimated_delivery_minutes = t.estimated_delivery_minutes, estimated_delivery_at = t.estimated_delivery_at
    from public.trips t
    where o.trip_id = order_trip and t.id = order_trip and coalesce(o.estimated_delivery_minutes, 0) < t.estimated_delivery_minutes;
  else
    update public.orders set estimated_delivery_minutes = window_max,
      estimated_delivery_at = placed_at + make_interval(mins => window_max)
    where id = new.order_id and coalesce(estimated_delivery_minutes, 0) < window_max;
  end if;
  perform set_config('app.extend_delivery_estimate', '', true);
  return null;
end;
$$;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime') AND
  NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='category_delivery_windows') THEN
   ALTER PUBLICATION supabase_realtime ADD TABLE public.category_delivery_windows;
 END IF;
END $$;
COMMIT;
NOTIFY pgrst,'reload schema';
