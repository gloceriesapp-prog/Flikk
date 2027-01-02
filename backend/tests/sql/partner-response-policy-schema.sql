CREATE TABLE public.users(id uuid PRIMARY KEY, role text, is_approved boolean DEFAULT true, partner_suspended boolean DEFAULT false);
CREATE TABLE public.stores(id uuid PRIMARY KEY, owner_user_id uuid, is_active boolean DEFAULT true, admin_suspended boolean DEFAULT false, avg_prep_minutes integer);
CREATE TABLE public.store_memberships(store_id uuid, user_id uuid, is_active boolean);
CREATE TABLE public.delivery_settings(store_response_timeout_minutes integer, bulk_response_timeout_minutes integer);
INSERT INTO public.delivery_settings VALUES(10,30);
CREATE TABLE public.orders(id uuid PRIMARY KEY,store_id uuid,customer_id uuid,trip_id uuid,status text DEFAULT 'placed',
 payment_method text DEFAULT 'cod',provider_payment_id text,checkout_payment_rejected boolean DEFAULT false,
 is_bulk boolean DEFAULT false,deliver_from timestamptz,store_visible_at timestamptz,accepted_at timestamptz,
 acceptance_deadline_at timestamptz,preparation_deadline_at timestamptz,cancel_reason text,cancelled_by text);
CREATE TABLE public.products(id uuid PRIMARY KEY);
CREATE TABLE public.inventory_reservations(order_id uuid,product_id uuid,state text);
CREATE TABLE public.merchant_order_push_outbox(order_id uuid,store_id uuid,user_id uuid,kind text,UNIQUE(order_id,user_id,kind));
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_order_push_outbox ENABLE ROW LEVEL SECURITY;
-- Ordinary orders are exercised below; trip cancellation implementation is unchanged.
CREATE FUNCTION public.cancel_trip_from_leg(uuid,text,text) RETURNS jsonb LANGUAGE sql SET search_path='' AS $$ SELECT '{"outcome":"cancelled"}'::jsonb $$;
CREATE FUNCTION public.stamp_store_visible_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
CREATE TRIGGER orders_store_visible_at BEFORE INSERT OR UPDATE OF status,provider_payment_id ON public.orders
 FOR EACH ROW EXECUTE FUNCTION public.stamp_store_visible_at();
