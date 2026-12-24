-- Affiliate links (marketing). Admin creates an affiliate (rider, promoter,
-- shop) and gets a unique short link https://www.gloceries.com/r/<CODE> plus a
-- QR code. The website logs clicks, collects the visitor's phone number
-- (a "lead"), and the backend links that phone to the affiliate when it signs
-- up for the first time in the customer app. Admin sees clicks, signups and
-- DELIVERED order totals per affiliate. Rewards/payouts are out of scope here.
--
-- Server-only tables: RLS on with no policies, and no grants to anon or
-- authenticated. Only the service role (backend + admin) reads or writes.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

create table public.affiliates (
  id uuid primary key default gen_random_uuid(),
  -- 6 chars from an alphabet without 0/O/1/I so codes are easy to read off a sticker.
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  kind text not null default 'promoter' check (kind in ('rider', 'promoter', 'shop', 'other')),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  -- Canonical +91XXXXXXXXXX. One affiliate link per person.
  phone text not null unique check (phone ~ '^\+91[0-9]{10}$'),
  -- Set when the phone already belongs to a Gloceries account (e.g. a rider).
  user_id uuid references public.users(id) on delete set null,
  area text check (area is null or char_length(area) <= 80),
  notes text check (notes is null or char_length(notes) <= 500),
  status text not null default 'active' check (status in ('active', 'paused')),
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per counted visit. Repeat visits from the same browser within 30
-- minutes and link-preview bots are dropped before they get here.
create table public.affiliate_clicks (
  id bigint generated always as identity primary key,
  affiliate_id uuid not null references public.affiliates(id) on delete cascade,
  source text not null default 'link' check (source in ('link', 'qr')),
  platform text not null default 'other' check (platform in ('android', 'ios', 'other')),
  -- SHA-256 of a random first-party cookie id. Never an IP or a phone.
  visitor_hash text check (visitor_hash is null or visitor_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
create index affiliate_clicks_affiliate_created on public.affiliate_clicks (affiliate_id, created_at desc);
create index affiliate_clicks_visitor on public.affiliate_clicks (affiliate_id, visitor_hash, created_at desc);

-- A phone number a visitor typed on the affiliate's page. It becomes an
-- attribution only when that phone signs up as a NEW customer within 30 days.
create table public.affiliate_leads (
  id uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references public.affiliates(id) on delete cascade,
  phone text not null check (phone ~ '^\+91[0-9]{10}$'),
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
create index affiliate_leads_phone_created on public.affiliate_leads (phone, created_at desc);
create index affiliate_leads_affiliate on public.affiliate_leads (affiliate_id, created_at desc);

-- Who brought this customer. One affiliate per customer, forever: the first
-- valid lead wins and is never changed.
create table public.affiliate_attributions (
  user_id uuid primary key references public.users(id) on delete cascade,
  affiliate_id uuid not null references public.affiliates(id) on delete restrict,
  lead_id uuid references public.affiliate_leads(id) on delete set null,
  method text not null default 'landing_phone' check (method in ('landing_phone', 'install_referrer', 'invite_code', 'admin')),
  created_at timestamptz not null default now()
);
create index affiliate_attributions_affiliate on public.affiliate_attributions (affiliate_id, created_at desc);

-- Generic admin audit trail. Used here for every "reveal phone number".
create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_log_created on public.admin_audit_log (created_at desc);

-- Per-affiliate totals. Orders count only when DELIVERED and placed after the
-- customer was attributed. Amount is the order total as delivered.
create view public.affiliate_stats with (security_invoker = true) as
select
  a.id as affiliate_id,
  coalesce(c.clicks, 0) as clicks,
  coalesce(c.unique_visitors, 0) as unique_visitors,
  coalesce(l.leads, 0) as leads,
  coalesce(t.signups, 0) as signups,
  coalesce(o.ordered_customers, 0) as ordered_customers,
  coalesce(o.delivered_orders, 0) as delivered_orders,
  coalesce(o.delivered_amount, 0)::numeric as delivered_amount
from public.affiliates a
left join lateral (
  select count(*)::int as clicks, count(distinct visitor_hash)::int as unique_visitors
  from public.affiliate_clicks where affiliate_id = a.id
) c on true
left join lateral (
  select count(*)::int as leads from public.affiliate_leads where affiliate_id = a.id
) l on true
left join lateral (
  select count(*)::int as signups from public.affiliate_attributions where affiliate_id = a.id
) t on true
left join lateral (
  select count(distinct ord.customer_id)::int as ordered_customers,
         count(*)::int as delivered_orders,
         sum(ord.total) as delivered_amount
  from public.affiliate_attributions att
  join public.orders ord on ord.customer_id = att.user_id
  where att.affiliate_id = a.id
    and ord.status = 'delivered'
    and ord.placed_at >= att.created_at
) o on true;

alter table public.affiliates enable row level security;
alter table public.affiliate_clicks enable row level security;
alter table public.affiliate_leads enable row level security;
alter table public.affiliate_attributions enable row level security;
alter table public.admin_audit_log enable row level security;

revoke all on table public.affiliates, public.affiliate_clicks, public.affiliate_leads,
  public.affiliate_attributions, public.admin_audit_log, public.affiliate_stats
  from anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
