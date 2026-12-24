-- Catalogue editor site (apps/catalogue) sign-in, admin-style: opening the
-- login page emails a code to the primary editor (no email to type), and the
-- editor list lives here instead of an env var. Service role only.
--  - is_primary: the one inbox the login page sends the code to.
--  - is_active: false signs that editor out on their next request.
--  - last_login_at: set on each successful sign-in.

create table if not exists public.catalogue_editors (
  email text primary key check (email = lower(email) and length(email) <= 254),
  is_primary boolean not null default false,
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists catalogue_editors_one_primary on public.catalogue_editors (is_primary) where is_primary;
alter table public.catalogue_editors enable row level security;
revoke all on public.catalogue_editors from anon, authenticated;

insert into public.catalogue_editors (email, is_primary) values ('nishalpoojary66@gmail.com', true)
on conflict (email) do update set is_primary = true, is_active = true;

notify pgrst, 'reload schema';
