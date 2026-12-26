-- Two SQL functions without a fixed search_path, and every foreign key that had
-- no covering index (deletes and joins on the referenced side scanned the whole
-- table). Tables are small today, so plain CREATE INDEX holds writes only briefly.
-- tests/sql/schema-hygiene.sql keeps both lists empty.
BEGIN;
SET LOCAL lock_timeout='5s';

ALTER FUNCTION public.sla_cancellable(public.orders) SET search_path = public, pg_temp;
ALTER FUNCTION public.sla_clock_start(public.orders) SET search_path = public, pg_temp;

CREATE INDEX IF NOT EXISTS affiliate_attributions_lead_id_fk ON public.affiliate_attributions (lead_id);
CREATE INDEX IF NOT EXISTS affiliates_user_id_fk ON public.affiliates (user_id);
CREATE INDEX IF NOT EXISTS area_upvotes_customer_id_fk ON public.area_upvotes (customer_id);
CREATE INDEX IF NOT EXISTS categories_section_id_fk ON public.categories (section_id);
CREATE INDEX IF NOT EXISTS customer_deletion_requests_customer_id_fk ON public.customer_deletion_requests (customer_id);
CREATE INDEX IF NOT EXISTS customer_notifications_admin_message_id_fk ON public.customer_notifications (admin_message_id);
CREATE INDEX IF NOT EXISTS customer_notifications_cart_reminder_id_fk ON public.customer_notifications (cart_reminder_id);
CREATE INDEX IF NOT EXISTS deal_zone_section_products_product_id_fk ON public.deal_zone_section_products (product_id);
CREATE INDEX IF NOT EXISTS home_sections_source_category_id_fk ON public.home_sections (source_category_id);
CREATE INDEX IF NOT EXISTS home_tab_tiles_home_tab_id_fk ON public.home_tab_tiles (home_tab_id);
CREATE INDEX IF NOT EXISTS inventory_reservations_option_id_fk ON public.inventory_reservations (option_id);
CREATE INDEX IF NOT EXISTS media_assets_uploaded_by_fk ON public.media_assets (uploaded_by);
CREATE INDEX IF NOT EXISTS order_items_variant_id_fk ON public.order_items (variant_id);
CREATE INDEX IF NOT EXISTS order_line_money_store_id_fk ON public.order_line_money (store_id);
CREATE INDEX IF NOT EXISTS product_image_jobs_product_id_fk ON public.product_image_jobs (product_id);
CREATE INDEX IF NOT EXISTS product_variants_option_id_fk ON public.product_variants (option_id);
CREATE INDEX IF NOT EXISTS product_variants_product_id_fk ON public.product_variants (product_id);
CREATE INDEX IF NOT EXISTS products_brand_id_fk ON public.products (brand_id);
CREATE INDEX IF NOT EXISTS products_catalogue_item_id_fk ON public.products (catalogue_item_id);
CREATE INDEX IF NOT EXISTS rider_cash_collections_order_id_fk ON public.rider_cash_collections (order_id);
CREATE INDEX IF NOT EXISTS rider_cash_collections_rider_id_fk ON public.rider_cash_collections (rider_id);
CREATE INDEX IF NOT EXISTS rider_cash_collections_trip_id_fk ON public.rider_cash_collections (trip_id);
CREATE INDEX IF NOT EXISTS rider_earnings_trip_id_fk ON public.rider_earnings (trip_id);
CREATE INDEX IF NOT EXISTS store_ledger_entries_order_id_fk ON public.store_ledger_entries (order_id);
CREATE INDEX IF NOT EXISTS store_ledger_entries_payout_id_fk ON public.store_ledger_entries (payout_id);
CREATE INDEX IF NOT EXISTS store_memberships_store_id_fk ON public.store_memberships (store_id);
CREATE INDEX IF NOT EXISTS store_payout_push_outbox_store_id_fk ON public.store_payout_push_outbox (store_id);
CREATE INDEX IF NOT EXISTS store_payout_push_outbox_user_id_fk ON public.store_payout_push_outbox (user_id);
CREATE INDEX IF NOT EXISTS sub_categories_category_id_fk ON public.sub_categories (category_id);
CREATE INDEX IF NOT EXISTS today_grid_state_published_version_id_fk ON public.today_grid_state (published_version_id);
CREATE INDEX IF NOT EXISTS today_grid_versions_restored_from_fk ON public.today_grid_versions (restored_from);
CREATE INDEX IF NOT EXISTS welcome_delivery_redemptions_device_id_fk ON public.welcome_delivery_redemptions (device_id);
CREATE INDEX IF NOT EXISTS welcome_delivery_redemptions_mobile_hash_fk ON public.welcome_delivery_redemptions (mobile_hash);
CREATE INDEX IF NOT EXISTS welcome_delivery_sessions_customer_id_fk ON public.welcome_delivery_sessions (customer_id);
CREATE INDEX IF NOT EXISTS welcome_delivery_sessions_device_id_fk ON public.welcome_delivery_sessions (device_id);
CREATE INDEX IF NOT EXISTS welcome_ladder_steps_reserved_redemption_fk ON public.welcome_ladder_steps (reserved_redemption);

COMMIT;
