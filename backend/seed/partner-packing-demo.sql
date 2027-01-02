-- Local-only synthetic packing fixtures. Caller supplies guarded transaction.
DO $$
DECLARE shop public.stores; buyer uuid; address uuid; oid uuid; product uuid; variant uuid; line uuid;
 n integer; i integer; qty integer; price numeric; subtotal numeric; comm numeric; rate numeric; cap numeric;
 prices numeric[]:=ARRAY[120,80,60,40,30]; quantities integer[]:=ARRAY[1,2,1,1,3];
 names text[]:=ARRAY['LOCAL TEST Rice','LOCAL TEST Milk','LOCAL TEST Tomatoes','LOCAL TEST Salt','LOCAL TEST Bananas'];
BEGIN
 IF current_database()<>'postgres' THEN RAISE EXCEPTION 'Local application database only'; END IF;
 SELECT s.* INTO STRICT shop FROM public.stores s JOIN public.users u ON u.id=s.owner_user_id
 WHERE s.id='295046f9-abf7-402d-9503-3ce64b9c18a1' AND s.name='Local Test Kirana' AND s.store_code='BA-7285' AND u.phone='+919100000002' AND u.is_approved FOR UPDATE OF s;
 IF EXISTS(SELECT 1 FROM orders WHERE id::text LIKE '00000000-0000-4000-ba01-%') THEN RAISE EXCEPTION 'Packing demo already exists; preserve its progress'; END IF;
 SELECT coalesce(shop.commission_rate,c.commission_rate,p.commission_rate),p.commission_cap_per_order INTO rate,cap
 FROM platform_settings p LEFT JOIN category_commission_rates c ON lower(btrim(c.category))='grocery' LIMIT 1;
 FOR n IN 1..2 LOOP
  buyer:=('00000000-0000-4000-ba00-'||lpad(n::text,12,'0'))::uuid;
  address:=('00000000-0000-4000-ba09-'||lpad(n::text,12,'0'))::uuid;
  oid:=('00000000-0000-4000-ba01-'||lpad(n::text,12,'0'))::uuid;
  INSERT INTO users(id,phone,name,role,is_approved) VALUES(buyer,'+91009999100'||n,'LOCAL TEST Packing Customer '||n,'customer',true);
  INSERT INTO addresses(id,user_id,line1,zone_id,latitude,longitude,recipient_name,recipient_phone,map_address)
   VALUES(address,buyer,'LOCAL TEST ONLY - imaginary address',shop.zone_id,shop.lat,shop.lng,'LOCAL TEST Packing Customer '||n,'+91009999100'||n,'Synthetic local packing test');
  subtotal:=0;
  FOR i IN 1..5 LOOP subtotal:=subtotal+prices[i]*quantities[i]; END LOOP;
  comm:=round(subtotal*rate,2);IF cap IS NOT NULL THEN comm:=least(comm,cap);END IF;
  INSERT INTO orders(id,customer_id,store_id,address_id,item_total,store_item_total,delivery_fee,commission_amount,total,payment_method,discount_amount)
   VALUES(oid,buyer,shop.id,address,subtotal,0,0,comm,subtotal-CASE WHEN n=2 THEN 50 ELSE 0 END,CASE WHEN n=1 THEN 'cod' ELSE 'online' END,CASE WHEN n=2 THEN 50 ELSE 0 END);
  FOR i IN 1..5 LOOP
   product:=('00000000-0000-4000-ba10-'||lpad(((n-1)*5+i)::text,12,'0'))::uuid;
   variant:=('00000000-0000-4000-ba11-'||lpad(((n-1)*5+i)::text,12,'0'))::uuid;
   line:=('00000000-0000-4000-ba02-'||lpad(((n-1)*5+i)::text,12,'0'))::uuid;
   INSERT INTO products(id,store_id,name,price,unit,category,customer_visible,stock_tracking_enabled,stock_quantity,is_veg,image_url)
    VALUES(product,shop.id,CASE WHEN n=2 AND i=5 THEN 'LOCAL TEST Chicken' ELSE names[i] END,prices[i],'1 pack','Grocery',false,true,20,NOT(n=2 AND i=5),'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAIAAABt+uBvAAAClElEQVR4nO3cT0iTcRzH8e/zbOoifYx1WTXGstAgCIwIT4IQuxUEEdihQ4GHRDMYdTDoUBdB8U8QHgQxhHWJQghily526ZQQohI6Df8kaMFkD7JnLmLQQXSfQz+f58eez2uX7Xng4cd73z3PBuMxtu3vQoczy+wjBsI4QQADAQwEMBDAQAADAQwEMBDAQEBQjkB65a54JBF7rfaAhtofq2nv0hxRJrPy6ojSlZiVV0fteniSdiVQWrPxUbgqThDAQAADAQzkyjfprlRAtDT/5H+PwAkCGAhgIICBAAYCGMiVy/zL9oJUKE4QwEAAAwEMBDAQwEAAAwEMBDAQwEAAAwEMBDAQwEAAAwEMBDAQwEAAA+kXKLdTmOhb67k+t2/7oxv7t/g00KveH7HGkGGIf/8GXF7Hs6gVDk6Nbx64N/vbGUou338ara0PTA6s57KFk5Gqb192Bt41iU8myAof+q44TnHs+ertzsjpeM3b0Z9X2qzkcLy51dq198Qjep2k3wyvX71W39R8XEQWZnKXWy0RudRSa5qefSA1CuTki6uZ3aXZ3L+XpSd7Rfn78IhGgYJVxuORs1sb+ekPv0Tk3MVjM5+zIvJ1OutdH50CiYhhyL3e6MfUVmbOvvUg8un9dn9PZmXBrg6ZPrqKlQxOXZCDttSdCLyYPC8iE31r7d2RMw2hzLy9OGuL3wJBbTfDqZGN6hrTyRfvPDwlHtE3UKwxlByKe70Kzc5BGmIggIEABgIYCGAggIEABgIYCGAggIEABgIYCGAggIEABgIYCGAggIEABnIlUEL1ncP0WRUnyK1ACc2GSNV6VE5QQptGClei+DaBJbyPoo/wJA0wEMBAAAMBDAQwEMBAAAMBDAQwkJT3B0rPmtJ0hf8JAAAAAElFTkSuQmCC');
   INSERT INTO product_variants(id,product_id,unit_type,quantity,price,is_default,stock_quantity) VALUES(variant,product,'pc',1,prices[i],true,20);
   INSERT INTO order_items(id,order_id,product_id,variant_id,quantity,unit_price_at_order,store_unit_price_at_order)
    VALUES(line,oid,product,variant,quantities[i],prices[i],prices[i]);
  END LOOP;
  PERFORM freeze_fulfilment_pricing(oid);
  IF n=2 THEN UPDATE orders SET provider_payment_id='pay_MOCKLocalPackingOnly',payment_provider='razorpay' WHERE id=oid; END IF;
  PERFORM partner_accept_order(oid,shop.id,shop.owner_user_id);
 END LOOP;
 UPDATE merchant_order_push_outbox SET state='skipped',completed_at=now(),lease_token=NULL,lease_until=NULL,last_error='LOCAL TEST ONLY - suppressed'
  WHERE order_id::text LIKE '00000000-0000-4000-ba01-%';
 UPDATE customer_notifications SET attempts=6,lease_token=NULL,lease_until=NULL WHERE order_id::text LIKE '00000000-0000-4000-ba01-%';
END $$;
