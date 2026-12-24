-- A product type (product_options: a flavour, or a cut such as "Steaks") can
-- have its own sizes. They are ordinary product_variants rows that name the
-- type in option_id, so price, MRP, our extra, counted stock, reservations and
-- order lines follow the product's own rules. option_id NULL = the product's
-- own size. A type without rows keeps sharing the product's sizes, so existing
-- flavours do not change. Apply before deploying the backend.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS option_id uuid REFERENCES public.product_options(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS product_variants_option_size_idx ON public.product_variants(option_id, unit_type, quantity) WHERE option_id IS NOT NULL;

-- Same as 20261114030000, plus "packs": a list replaces the type's own sizes
-- (matched by id, then by size, so counted stock and order history survive),
-- [] goes back to the product's sizes, absent leaves them alone.
CREATE OR REPLACE FUNCTION public.save_product_options(p_product uuid,p_options jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE item jsonb; pack jsonb; packs jsonb; keep_ids uuid[]; pack_ids uuid[]; hit uuid; i integer; counted integer;
 existing public.product_options; option_uuid uuid;
BEGIN
 IF jsonb_typeof(p_options) IS DISTINCT FROM 'array' OR jsonb_array_length(p_options)>20 THEN
  RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Invalid flavour list'; END IF;
 PERFORM 1 FROM public.products WHERE id=p_product FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='Product no longer exists'; END IF;
 SELECT coalesce(array_agg((value->>'id')::uuid) FILTER(WHERE value->>'id' IS NOT NULL),'{}') INTO keep_ids FROM jsonb_array_elements(p_options);
 IF EXISTS(SELECT 1 FROM unnest(keep_ids) AS selected(id) WHERE NOT EXISTS(SELECT 1 FROM public.product_options o WHERE o.id=selected.id AND o.product_id=p_product)) THEN
  RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='A flavour changed. Reload the product before saving.'; END IF;
 IF cardinality(keep_ids)<>(SELECT count(DISTINCT id) FROM unnest(keep_ids) AS selected(id)) THEN RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Duplicate flavour IDs'; END IF;
 PERFORM 1 FROM public.product_variants WHERE product_id=p_product ORDER BY id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.product_variants v JOIN public.inventory_reservations r ON r.variant_id=v.id AND r.state IN('held','committed')
  WHERE v.product_id=p_product AND v.option_id IS NOT NULL AND NOT(v.option_id=ANY(keep_ids))) THEN
  RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='A type you removed is in an active order. Complete or cancel that order first.'; END IF;
 -- Sizes first, so past order lines let go of each row in turn.
 DELETE FROM public.product_variants WHERE product_id=p_product AND option_id IS NOT NULL AND NOT(option_id=ANY(keep_ids));
 DELETE FROM public.product_options WHERE product_id=p_product AND NOT(id=ANY(keep_ids));
 UPDATE public.product_options SET name='~'||id::text WHERE product_id=p_product AND id=ANY(keep_ids);
 FOR item IN SELECT * FROM jsonb_array_elements(p_options) LOOP
  option_uuid:=(item->>'id')::uuid;
  SELECT * INTO existing FROM public.product_options WHERE id=option_uuid AND product_id=p_product;
  INSERT INTO public.product_options(id,product_id,name,image_url,extra_image_urls,price_overrides,stock_quantity,is_available,sort_order)
  VALUES(coalesce(option_uuid,gen_random_uuid()),p_product,item->>'name',CASE WHEN item ? 'image_url' THEN item->>'image_url' ELSE existing.image_url END,
   CASE WHEN item ? 'extra_image_urls' THEN ARRAY(SELECT jsonb_array_elements_text(item->'extra_image_urls')) ELSE coalesce(existing.extra_image_urls,'{}') END,
   CASE WHEN item ? 'price_overrides' THEN item->'price_overrides' ELSE coalesce(existing.price_overrides,'{}'::jsonb) END,
   CASE WHEN item ? 'stock_quantity' THEN (item->>'stock_quantity')::integer ELSE existing.stock_quantity END,
   coalesce((item->>'is_available')::boolean,true),coalesce((item->>'sort_order')::integer,0))
  ON CONFLICT(id) DO UPDATE SET name=excluded.name,image_url=excluded.image_url,extra_image_urls=excluded.extra_image_urls,
   price_overrides=excluded.price_overrides,stock_quantity=excluded.stock_quantity,is_available=excluded.is_available,sort_order=excluded.sort_order
  RETURNING id INTO option_uuid;
  CONTINUE WHEN NOT item ? 'packs';
  packs:=item->'packs';
  IF jsonb_typeof(packs) IS DISTINCT FROM 'array' OR jsonb_array_length(packs)>20 THEN RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Invalid type sizes'; END IF;
  FOR pack IN SELECT * FROM jsonb_array_elements(packs) LOOP
   IF jsonb_typeof(pack)<>'object' OR coalesce(pack->>'unit_type','') NOT IN('g','kg','ml','l','pc')
   OR coalesce(jsonb_typeof(pack->'quantity'),'')<>'number' OR (pack->>'quantity')::numeric<=0
   OR coalesce(jsonb_typeof(pack->'price'),'')<>'number' OR (pack->>'price')::numeric<=0
   OR coalesce(jsonb_typeof(pack->'stock_quantity'),'')<>'number' OR (pack->>'stock_quantity')::numeric<0
   OR (pack->>'stock_quantity')::numeric<>trunc((pack->>'stock_quantity')::numeric) THEN
    RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Invalid type size, price or stock count'; END IF;
  END LOOP;
  IF (SELECT count(*)<>count(DISTINCT (e->>'unit_type',(e->>'quantity')::numeric)) FROM jsonb_array_elements(packs) e) THEN
   RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Each type size can only be listed once'; END IF;
  pack_ids:=array_fill(NULL::uuid,ARRAY[jsonb_array_length(packs)]);
  FOR i IN 1..jsonb_array_length(packs) LOOP
   SELECT v.id INTO hit FROM public.product_variants v WHERE v.id::text=lower(packs->(i-1)->>'id') AND v.option_id=option_uuid AND NOT v.id=ANY(array_remove(pack_ids,NULL));
   pack_ids[i]:=hit;
  END LOOP;
  FOR i IN 1..jsonb_array_length(packs) LOOP
   CONTINUE WHEN pack_ids[i] IS NOT NULL;
   SELECT v.id INTO hit FROM public.product_variants v WHERE v.option_id=option_uuid AND v.unit_type=packs->(i-1)->>'unit_type'
    AND v.quantity=(packs->(i-1)->>'quantity')::numeric AND NOT v.id=ANY(array_remove(pack_ids,NULL));
   pack_ids[i]:=hit;
  END LOOP;
  IF EXISTS(SELECT 1 FROM public.product_variants v JOIN public.inventory_reservations r ON r.variant_id=v.id AND r.state IN('held','committed')
   WHERE v.option_id=option_uuid AND NOT v.id=ANY(array_remove(pack_ids,NULL))) THEN
   RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='A size of '||(item->>'name')||' is in an active order and cannot be removed'; END IF;
  DELETE FROM public.product_variants v WHERE v.option_id=option_uuid AND NOT v.id=ANY(array_remove(pack_ids,NULL));
  -- Two sizes may swap; park kept rows on unique sizes before writing.
  FOR i IN 1..jsonb_array_length(packs) LOOP
   UPDATE public.product_variants SET quantity=1000000000+i WHERE id=pack_ids[i];
  END LOOP;
  FOR i IN 1..jsonb_array_length(packs) LOOP
   pack:=packs->(i-1);
   IF pack_ids[i] IS NOT NULL THEN
    UPDATE public.product_variants SET unit_type=pack->>'unit_type',quantity=(pack->>'quantity')::numeric,price=(pack->>'price')::numeric,
     original_price=(pack->>'original_price')::numeric,platform_markup=coalesce((pack->>'platform_markup')::numeric,platform_markup),
     stock_quantity=(pack->>'stock_quantity')::integer,is_default=(i=1) WHERE id=pack_ids[i];
   ELSE
    INSERT INTO public.product_variants(product_id,option_id,unit_type,quantity,price,original_price,platform_markup,stock_quantity,is_default)
    VALUES(p_product,option_uuid,pack->>'unit_type',(pack->>'quantity')::numeric,(pack->>'price')::numeric,(pack->>'original_price')::numeric,
     coalesce((pack->>'platform_markup')::numeric,0),(pack->>'stock_quantity')::integer,i=1);
   END IF;
  END LOOP;
  -- The type's own sizes now hold its prices and stock.
  IF jsonb_array_length(packs)>0 THEN UPDATE public.product_options SET price_overrides='{}',stock_quantity=NULL WHERE id=option_uuid; END IF;
 END LOOP;
 -- Same rollup as save_catalogue_product: counted packs are the product's stock.
 IF EXISTS(SELECT 1 FROM public.product_variants WHERE product_id=p_product AND stock_quantity IS NOT NULL) THEN
  SELECT coalesce(sum(stock_quantity),0)::integer INTO counted FROM public.product_variants WHERE product_id=p_product;
  UPDATE public.products SET stock_tracking_enabled=true,stock_quantity=counted,is_in_stock=counted>0,
   stock_status=CASE WHEN counted=0 THEN 'out_of_stock' WHEN counted<=10 THEN 'low_stock' ELSE 'in_stock' END WHERE id=p_product;
 END IF;
END $$;

-- Same as 111 (latest: 20261104160000), but a product save only ever matches,
-- changes and removes the product's own sizes. The stock rollup counts all.
CREATE OR REPLACE FUNCTION public.save_catalogue_product(p_product uuid, p_store uuid, p_fields jsonb, p_variants jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
 pid uuid:=p_product; f jsonb:=coalesce(p_fields,'{}'::jsonb); k text; item jsonb; n integer; i integer; j integer;
 ids uuid[]; hit uuid; reserved text; counted integer; next_status text;
 cur products; live boolean:=false; pend jsonb; queued jsonb; queue_packs boolean:=false; first jsonb;
 allowed constant text[]:=ARRAY['store_id','name','unit','price','original_price','category','stock_status','image_url','pending_image_url',
  'bg_color','local_name','is_veg','freshness_tag','description','sub_category_id','approval_status','stock_quantity','stock_tracking_enabled','brand_name'];
BEGIN
 IF jsonb_typeof(f)<>'object' THEN RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Product fields must be an object'; END IF;
 FOR k IN SELECT jsonb_object_keys(f) LOOP
  IF NOT k=ANY(allowed) THEN RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Unknown product field '||k; END IF;
 END LOOP;
 IF p_store IS NOT NULL AND f ? 'store_id' AND (f->>'store_id')::uuid IS DISTINCT FROM p_store THEN
  RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Product not found'; END IF;
 IF p_variants IS NOT NULL THEN
  IF jsonb_typeof(p_variants)<>'array' OR jsonb_array_length(p_variants)=0 THEN
   RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='At least one size is required'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_variants) LOOP
   IF jsonb_typeof(item)<>'object' OR coalesce(item->>'unit_type','') NOT IN('g','kg','ml','l','pc')
   OR jsonb_typeof(item->'quantity')<>'number' OR (item->>'quantity')::numeric<=0
   OR jsonb_typeof(item->'price')<>'number' OR (item->>'price')::numeric<0
   OR (item ? 'stock_quantity' AND jsonb_typeof(item->'stock_quantity') NOT IN('null','number'))
   OR (jsonb_typeof(item->'stock_quantity')='number' AND ((item->>'stock_quantity')::numeric<0 OR (item->>'stock_quantity')::numeric<>trunc((item->>'stock_quantity')::numeric))) THEN
    RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Invalid pack size, price or stock count'; END IF;
  END LOOP;
  IF (SELECT count(*)<>count(DISTINCT (e->>'unit_type',(e->>'quantity')::numeric)) FROM jsonb_array_elements(p_variants) e) THEN
   RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Each pack size can only be listed once'; END IF;
 ELSIF pid IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='At least one size is required';
 END IF;

 -- A partner never approves its own listing.
 IF p_store IS NOT NULL THEN f:=f-'approval_status'; END IF;

 IF pid IS NULL THEN
  IF p_store IS NOT NULL THEN f:=f||'{"approval_status":"pending"}'; END IF;
  INSERT INTO products(store_id,name,unit,price,category) VALUES(coalesce(p_store,(f->>'store_id')::uuid),f->>'name',f->>'unit',(f->>'price')::numeric,f->>'category')
  RETURNING id INTO pid;
 ELSE
  SELECT * INTO cur FROM products WHERE id=pid AND (p_store IS NULL OR store_id=p_store) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Product not found'; END IF;
  IF p_store IS NOT NULL THEN
   -- A rejected product the partner fixes goes back into the review queue.
   IF cur.approval_status='rejected' THEN f:=f||'{"approval_status":"pending"}'; END IF;
   live:=cur.approval_status='approved';
  END IF;
 END IF;

 -- Live product, partner edit: hold a new name (and, below, new prices) for review.
 IF live THEN
  pend:=coalesce(cur.pending_changes,'{}'::jsonb);
  IF f ? 'name' THEN
   IF f->>'name' IS DISTINCT FROM cur.name THEN pend:=pend||jsonb_build_object('name',f->>'name'); END IF;
   f:=f-'name';
  END IF;
  IF p_variants IS NULL AND f ?| ARRAY['price','original_price','unit'] THEN
   IF (f ? 'price' AND (f->>'price')::numeric IS DISTINCT FROM cur.price)
   OR (f ? 'original_price' AND (f->>'original_price')::numeric IS DISTINCT FROM cur.original_price)
   OR (f ? 'unit' AND f->>'unit' IS DISTINCT FROM cur.unit) THEN
    pend:=pend||(SELECT jsonb_object_agg(e.key,e.value) FROM jsonb_each(f) e WHERE e.key IN('price','original_price','unit'));
   END IF;
   f:=f-'price'-'original_price'-'unit';
  END IF;
 END IF;

 UPDATE products SET
  store_id=CASE WHEN f ? 'store_id' THEN (f->>'store_id')::uuid ELSE store_id END,
  name=CASE WHEN f ? 'name' THEN f->>'name' ELSE name END,
  unit=CASE WHEN f ? 'unit' THEN f->>'unit' ELSE unit END,
  price=CASE WHEN f ? 'price' THEN (f->>'price')::numeric ELSE price END,
  original_price=CASE WHEN f ? 'original_price' THEN (f->>'original_price')::numeric ELSE original_price END,
  category=CASE WHEN f ? 'category' THEN f->>'category' ELSE category END,
  stock_status=CASE WHEN f ? 'stock_status' THEN f->>'stock_status' ELSE stock_status END,
  image_url=CASE WHEN f ? 'image_url' THEN f->>'image_url' ELSE image_url END,
  pending_image_url=CASE WHEN f ? 'pending_image_url' THEN f->>'pending_image_url' ELSE pending_image_url END,
  bg_color=CASE WHEN f ? 'bg_color' THEN f->>'bg_color' ELSE bg_color END,
  local_name=CASE WHEN f ? 'local_name' THEN f->>'local_name' ELSE local_name END,
  is_veg=CASE WHEN f ? 'is_veg' THEN (f->>'is_veg')::boolean ELSE is_veg END,
  freshness_tag=CASE WHEN f ? 'freshness_tag' THEN f->>'freshness_tag' ELSE freshness_tag END,
  description=CASE WHEN f ? 'description' THEN f->>'description' ELSE description END,
  sub_category_id=CASE WHEN f ? 'sub_category_id' THEN (f->>'sub_category_id')::uuid ELSE sub_category_id END,
  approval_status=CASE WHEN f ? 'approval_status' THEN f->>'approval_status' ELSE approval_status END,
  brand_name=CASE WHEN f ? 'brand_name' THEN f->>'brand_name' ELSE brand_name END,
  stock_quantity=CASE WHEN f ? 'stock_quantity' THEN (f->>'stock_quantity')::integer ELSE stock_quantity END,
  stock_tracking_enabled=CASE WHEN f ? 'stock_tracking_enabled' THEN (f->>'stock_tracking_enabled')::boolean ELSE stock_tracking_enabled END
 WHERE id=pid;

 IF p_variants IS NOT NULL THEN
  PERFORM 1 FROM product_variants WHERE product_id=pid ORDER BY id FOR UPDATE;
  n:=jsonb_array_length(p_variants);
  ids:=array_fill(NULL::uuid,ARRAY[n]);
  -- Pass 1: explicit ids that really belong to this product.
  FOR i IN 1..n LOOP
   item:=p_variants->(i-1);
   IF coalesce(item->>'id','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    SELECT v.id INTO hit FROM product_variants v WHERE v.id=(item->>'id')::uuid AND v.product_id=pid AND v.option_id IS NULL AND NOT v.id=ANY(array_remove(ids,NULL));
    ids[i]:=hit;
   END IF;
  END LOOP;
  -- Pass 2: the remaining items match an unclaimed pack of the same size.
  FOR i IN 1..n LOOP
   CONTINUE WHEN ids[i] IS NOT NULL;
   item:=p_variants->(i-1);
   SELECT v.id INTO hit FROM product_variants v WHERE v.product_id=pid AND v.option_id IS NULL AND v.unit_type=item->>'unit_type' AND v.quantity=(item->>'quantity')::numeric
    AND NOT v.id=ANY(array_remove(ids,NULL)) ORDER BY v.is_default DESC,v.created_at,v.id LIMIT 1;
   ids[i]:=hit;
  END LOOP;

  -- Live product, partner edit: any new pack or changed price/MRP/size is reviewed.
  IF live THEN
   FOR i IN 1..n LOOP
    item:=p_variants->(i-1);
    IF ids[i] IS NULL OR EXISTS(SELECT 1 FROM product_variants v WHERE v.id=ids[i] AND (
      v.price IS DISTINCT FROM (item->>'price')::numeric OR v.original_price IS DISTINCT FROM (item->>'original_price')::numeric
      OR v.unit_type IS DISTINCT FROM item->>'unit_type' OR v.quantity IS DISTINCT FROM (item->>'quantity')::numeric)) THEN
     queue_packs:=true; END IF;
   END LOOP;
  END IF;

  IF queue_packs THEN
   -- Queue the whole list; matched packs carry their id and no count (their
   -- count applies live just below), new packs keep the count they came with.
   SELECT jsonb_agg(CASE WHEN ids[x.o] IS NULL THEN x.e ELSE (x.e-'stock_quantity'-'id')||jsonb_build_object('id',ids[x.o]) END ORDER BY x.o)
    INTO queued FROM jsonb_array_elements(p_variants) WITH ORDINALITY x(e,o);
   first:=p_variants->0;
   pend:=pend||jsonb_build_object('variants',queued,
    'price',coalesce(f->'price',first->'price'),
    'original_price',coalesce(f->'original_price',first->'original_price','null'::jsonb),
    'unit',coalesce(f->'unit',to_jsonb(trim_scale((first->>'quantity')::numeric)::text||' '||CASE WHEN first->>'unit_type'='l' THEN 'L' ELSE first->>'unit_type' END)));
   -- The live row keeps its approved price/unit (the UPDATE above wrote them
   -- from f, so put them back) and every pack keeps its approved price.
   UPDATE products SET price=cur.price,original_price=cur.original_price,unit=cur.unit WHERE id=pid;
   FOR i IN 1..n LOOP
    item:=p_variants->(i-1);
    IF ids[i] IS NOT NULL AND jsonb_typeof(item->'stock_quantity')='number' THEN
     UPDATE product_variants SET stock_quantity=(item->>'stock_quantity')::integer WHERE id=ids[i]; END IF;
   END LOOP;
  ELSE
   SELECT trim_scale(v.quantity)::text||' '||CASE WHEN v.unit_type='l' THEN 'L' ELSE v.unit_type END INTO reserved
    FROM product_variants v WHERE v.product_id=pid AND v.option_id IS NULL AND NOT v.id=ANY(array_remove(ids,NULL))
    AND EXISTS(SELECT 1 FROM inventory_reservations r WHERE r.variant_id=v.id AND r.state IN('held','committed')) LIMIT 1;
   IF reserved IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='The '||reserved||' pack is reserved by an active order and cannot be removed'; END IF;
   DELETE FROM product_variants v WHERE v.product_id=pid AND v.option_id IS NULL AND NOT v.id=ANY(array_remove(ids,NULL));
   FOR i IN 1..n LOOP
    item:=p_variants->(i-1);
    IF ids[i] IS NOT NULL THEN
     UPDATE product_variants SET unit_type=item->>'unit_type',quantity=(item->>'quantity')::numeric,price=(item->>'price')::numeric,
      original_price=(item->>'original_price')::numeric,is_default=(i=1),
      stock_quantity=CASE WHEN jsonb_typeof(item->'stock_quantity')='number' THEN (item->>'stock_quantity')::integer ELSE stock_quantity END
     WHERE id=ids[i];
    ELSE
     INSERT INTO product_variants(product_id,unit_type,quantity,price,original_price,is_default,stock_quantity)
     VALUES(pid,item->>'unit_type',(item->>'quantity')::numeric,(item->>'price')::numeric,(item->>'original_price')::numeric,i=1,
      CASE WHEN jsonb_typeof(item->'stock_quantity')='number' THEN (item->>'stock_quantity')::integer END);
    END IF;
   END LOOP;
  END IF;
 END IF;

 IF live AND pend IS DISTINCT FROM coalesce(cur.pending_changes,'{}'::jsonb) THEN
  UPDATE products SET pending_changes=nullif(pend,'{}'::jsonb),pending_changes_at=now() WHERE id=pid;
 END IF;

 -- Same rollup as set_product_pack_stock: counted packs are the product's stock.
 IF EXISTS(SELECT 1 FROM product_variants WHERE product_id=pid AND stock_quantity IS NOT NULL) THEN
  SELECT coalesce(sum(stock_quantity),0)::integer INTO counted FROM product_variants WHERE product_id=pid;
  IF counted=0 THEN next_status:='out_of_stock'; ELSIF counted<=10 THEN next_status:='low_stock'; ELSE next_status:='in_stock'; END IF;
  UPDATE products SET stock_tracking_enabled=true,stock_quantity=counted,stock_status=next_status,is_in_stock=counted>0 WHERE id=pid;
 END IF;
 RETURN pid;
EXCEPTION
 WHEN invalid_text_representation OR not_null_violation OR check_violation OR foreign_key_violation OR numeric_value_out_of_range THEN
  RAISE EXCEPTION USING ERRCODE='P0400',MESSAGE='Invalid product: '||SQLERRM;
END $function$;

-- Same as the current order-line check, plus: the size must belong to the type.
CREATE OR REPLACE FUNCTION public.snapshot_order_item_variant()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  product public.products;
  variant public.product_variants;
  store_price numeric;
  price numeric;
  mrp numeric;
  pack text;
  seller uuid;
  opt public.product_options;
  override jsonb;
  pack_key text;
  base_mrp numeric;
begin
  select * into product from public.products where id = new.product_id for update;
  if not found or not product.is_in_stock or product.stock_status='out_of_stock' or product.approval_status is distinct from 'approved' then
    raise exception 'Product unavailable';
  end if;
  select store_id into seller from public.orders where id = new.order_id;
  if seller is distinct from product.store_id then raise exception 'Product does not belong to the order store'; end if;
  if new.variant_id is not null then
    select * into variant from public.product_variants
      where id = new.variant_id and product_id = new.product_id for share;
    if not found then raise exception 'Variant unavailable'; end if;
    store_price := variant.price;
    price := public.customer_unit_price(variant.price, variant.platform_markup, variant.original_price);
    mrp := greatest(price, coalesce(variant.original_price, price));
    pack := trim_scale(variant.quantity::numeric)::text || ' ' || case when variant.unit_type = 'l' then 'L' else variant.unit_type::text end;
  else
    -- Products without packs carry no markup.
    store_price := product.price;
    price := product.price;
    mrp := greatest(price, coalesce(product.original_price, price));
    pack := coalesce(product.unit, '');
  end if;
  -- Added flavours must belong to this product and be in stock.
  -- A null option_id is the original product, not a missing selection.
  if new.option_id is not null then
    select * into opt from public.product_options where id = new.option_id and product_id = new.product_id for share;
    if not found or not opt.is_available then
      raise exception using errcode = '40001', message = 'Flavour unavailable';
    end if;
    pack_key := case when new.variant_id is null then 'base' else variant.unit_type::text || ':' || trim_scale(variant.quantity::numeric)::text end;
    override := opt.price_overrides -> pack_key;
    if override is not null then
      store_price := (override->>'price')::numeric;
      base_mrp := coalesce((override->>'original_price')::numeric, case when new.variant_id is null then product.original_price else variant.original_price end);
      price := case when new.variant_id is null then store_price else public.customer_unit_price(store_price, variant.platform_markup, base_mrp) end;
      mrp := greatest(price, coalesce(base_mrp, price));
    end if;
    new.option_name_at_order := opt.name;
  else
    new.option_name_at_order := null;
  end if;
  -- A type's own size sells only as that type, and a type with its own sizes
  -- sells only in those.
  if variant.option_id is distinct from (select v.option_id from public.product_variants v where v.option_id = new.option_id limit 1) then
    raise exception using errcode = '40001', message = 'Pack is not sold for this type';
  end if;
  if new.unit_price_at_order is distinct from price
     or (new.unit_at_order is not null and new.unit_at_order is distinct from pack) then
    raise exception using errcode = '40001', message = 'Pack changed during checkout';
  end if;
  -- Serving: one offered = applied; two offered = customer must pick one.
  if coalesce(cardinality(product.serving_options), 0) = 0 then
    if new.serving is not null then
      raise exception using errcode = '40001', message = 'Serving option unavailable';
    end if;
  elsif new.serving is null and cardinality(product.serving_options) = 1 then
    new.serving := product.serving_options[1];
  elsif new.serving is null then
    raise exception using errcode = '40001', message = 'Choose chilled or room temperature';
  elsif not (new.serving = any(product.serving_options)) then
    raise exception using errcode = '40001', message = 'Serving option unavailable';
  end if;
  new.unit_price_at_order := price;
  new.store_unit_price_at_order := store_price;
  new.unit_at_order := pack;
  new.variant_mrp_at_order := mrp;
  return new;
end $function$;

-- Same as 20261213120000, plus types' own sizes.
CREATE OR REPLACE FUNCTION public.copy_product_to_stores(p_product uuid, p_stores uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  src products; s uuid; new_id uuid; cols text;
  created jsonb := '[]'; skipped jsonb := '[]';
BEGIN
  SELECT * INTO src FROM products WHERE id = p_product;
  IF NOT FOUND THEN RAISE EXCEPTION USING errcode = 'P0404', message = 'Product not found'; END IF;
  IF p_stores IS NULL OR cardinality(p_stores) NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION USING errcode = 'P0400', message = 'Choose 1 to 50 stores'; END IF;

  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position) INTO cols
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'products' AND is_generated = 'NEVER'
    AND column_name NOT IN ('id', 'store_id', 'created_at', 'updated_at', 'stock_quantity', 'is_in_stock',
                            'pending_image_url', 'pending_changes', 'pending_changes_at');

  FOREACH s IN ARRAY (SELECT array_agg(DISTINCT x) FROM unnest(p_stores) x) LOOP
    IF s = src.store_id THEN
      skipped := skipped || jsonb_build_array(jsonb_build_object('store_id', s, 'reason', 'already_here'));
      CONTINUE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM stores WHERE id = s) THEN
      skipped := skipped || jsonb_build_array(jsonb_build_object('store_id', s, 'reason', 'store_not_found'));
      CONTINUE;
    END IF;
    IF EXISTS (SELECT 1 FROM products WHERE store_id = s AND lower(btrim(name)) = lower(btrim(src.name))) THEN
      skipped := skipped || jsonb_build_array(jsonb_build_object('store_id', s, 'reason', 'same_name_exists'));
      CONTINUE;
    END IF;

    EXECUTE format('INSERT INTO products (store_id, stock_quantity, %1$s) SELECT $1, 0, %1$s FROM products WHERE id = $2 RETURNING id', cols)
      INTO new_id USING s, p_product;
    INSERT INTO product_options (product_id, name, image_url, sort_order, is_available, extra_image_urls, price_overrides, stock_quantity)
      SELECT new_id, name, image_url, sort_order, is_available, extra_image_urls, price_overrides,
        CASE WHEN EXISTS (SELECT 1 FROM product_variants v WHERE v.option_id = o.id) THEN NULL ELSE 0 END
      FROM product_options o WHERE product_id = p_product;
    -- A type's own sizes follow it by name (unique per product).
    INSERT INTO product_variants (product_id, option_id, unit_type, quantity, price, original_price, is_default, stock_quantity, platform_markup)
      SELECT new_id, copied.id, v.unit_type, v.quantity, v.price, v.original_price, v.is_default, 0, v.platform_markup
      FROM product_variants v
      LEFT JOIN product_options o ON o.id = v.option_id
      LEFT JOIN product_options copied ON copied.product_id = new_id AND copied.name = o.name
      WHERE v.product_id = p_product;
    INSERT INTO localization_search_terms (product_id, locale, term, source_name)
      SELECT new_id, locale, term, source_name FROM localization_search_terms WHERE product_id = p_product
      ON CONFLICT DO NOTHING;
    created := created || jsonb_build_array(jsonb_build_object('store_id', s, 'product_id', new_id));
  END LOOP;
  RETURN jsonb_build_object('created', created, 'skipped', skipped);
END $function$;
COMMIT;
NOTIFY pgrst, 'reload schema';
