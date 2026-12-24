-- Catalogue editor website (apps/catalogue): a second, product-only admin.
-- Editors sign in with an emailed code, pick a store and add or edit that
-- store's products. Review rules (enforced in apps/catalogue/src/lib/products.ts):
--  - a new product is always approval_status='pending' (hidden from customers);
--  - on a live product, a new name goes to pending_changes (115) and a new
--    photo set goes to pending_image_url (cover) + pending_extra_image_urls
--    (below), both waiting in admin Approvals; price, MRP and pack size apply live.
--
-- 1. catalogue_otp_challenges: one open sign-in code per editor email, only the
--    HMAC stored, attempts capped. Same shape as admin_otp_challenges, keyed by
--    email because editors are not Supabase users. Service role only.
-- 2. claim_catalogue_otp_attempt: spends one attempt atomically before compare.
-- 3. products.pending_extra_image_urls: the photos after the cover in a queued
--    photo set. NULL = no queued extras. Admin's image-review approve copies it
--    to extra_image_urls; reject clears it together with pending_image_url.
-- 4. products.submitted_by: the editor email that added the product, for admin.

create table if not exists public.catalogue_otp_challenges (
  email text primary key check (email = lower(email) and length(email) <= 254),
  code_hash text not null check (length(code_hash) = 64),
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts >= 0),
  created_at timestamptz not null default now()
);
alter table public.catalogue_otp_challenges enable row level security;
revoke all on public.catalogue_otp_challenges from anon, authenticated;

create or replace function public.claim_catalogue_otp_attempt(p_email text, p_max integer)
returns table (code_hash text, expires_at timestamptz)
language sql security definer set search_path = public, pg_temp as $$
  update catalogue_otp_challenges
     set attempts = attempts + 1
   where email = lower(p_email) and attempts < p_max
  returning catalogue_otp_challenges.code_hash, catalogue_otp_challenges.expires_at;
$$;
revoke all on function public.claim_catalogue_otp_attempt(text, integer) from public, anon, authenticated;
grant execute on function public.claim_catalogue_otp_attempt(text, integer) to service_role;

alter table public.products add column if not exists pending_extra_image_urls text[];
alter table public.products drop constraint if exists products_pending_extra_image_urls_check;
alter table public.products add constraint products_pending_extra_image_urls_check
  check (pending_extra_image_urls is null or (cardinality(pending_extra_image_urls) <= 7 and array_position(pending_extra_image_urls, null) is null));
alter table public.products add column if not exists submitted_by text;

notify pgrst, 'reload schema';
