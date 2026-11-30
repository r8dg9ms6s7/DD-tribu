-- DD Tribu Supabase schema
-- Run in Supabase SQL Editor. The service role is used only by Cloudflare Pages Functions.

create extension if not exists "pgcrypto";

do $$ begin
  create type public.member_role as enum ('free', 'vip', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role public.member_role not null default 'free',
  credits integer not null default 0 check (credits >= 0),
  force_password_change boolean not null default false,
  ads_hidden boolean generated always as (role in ('vip', 'admin')) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  destination text not null default '',
  plan jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.topup_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  package_code text not null check (package_code in ('starter', 'value')),
  amount numeric(12,2) not null check (amount >= 0),
  credits integer not null check (credits > 0),
  currency text not null default 'TWD',
  reference_last5 text not null check (reference_last5 ~ '^[A-Za-z0-9-]{3,32}$'),
  status public.order_status not null default 'pending',
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);

create table if not exists public.ad_slots (
  slot_key text primary key,
  enabled boolean not null default false,
  slot_id text not null default '',
  placeholder_mode boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.feature_rules (
  feature_key text primary key,
  enabled boolean not null default true,
  cost integer not null default 0 check (cost >= 0),
  daily_limit integer not null default 0 check (daily_limit >= 0),
  cooldown_seconds integer not null default 180 check (cooldown_seconds >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists trips_user_updated_idx on public.trips(user_id, updated_at desc);
create index if not exists orders_status_created_idx on public.topup_orders(status, created_at desc);

create table if not exists public.feature_consumptions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  feature_key text not null,
  idempotency_key text not null,
  cost integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, feature_key, idempotency_key)
);

create or replace function public.consume_credits(p_user_id uuid, p_cost integer)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_cost <= 0 then return true; end if;
  update public.profiles set credits = credits - p_cost, updated_at = now()
  where id = p_user_id and credits >= p_cost;
  return found;
end;
$$;

create or replace function public.consume_credits_once(p_user_id uuid, p_feature_key text, p_cost integer, p_idempotency_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare existing public.feature_consumptions%rowtype; remaining integer;
begin
  select * into existing from public.feature_consumptions where user_id = p_user_id and feature_key = p_feature_key and idempotency_key = p_idempotency_key;
  if found then select credits into remaining from public.profiles where id = p_user_id; return jsonb_build_object('ok', true, 'charged', false, 'credits', remaining); end if;
  update public.profiles set credits = credits - p_cost, updated_at = now() where id = p_user_id and credits >= p_cost;
  if not found then return jsonb_build_object('ok', false, 'charged', false); end if;
  insert into public.feature_consumptions(user_id, feature_key, idempotency_key, cost) values (p_user_id, p_feature_key, p_idempotency_key, p_cost);
  select credits into remaining from public.profiles where id = p_user_id;
  return jsonb_build_object('ok', true, 'charged', true, 'credits', remaining);
end;
$$;

create or replace function public.approve_topup_order(p_order_id uuid, p_admin text, p_approved boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare order_row public.topup_orders%rowtype; profile_row public.profiles%rowtype; revenue_total numeric;
begin
  select * into order_row from public.topup_orders where id = p_order_id and status = 'pending' for update;
  if not found then raise exception 'order_already_reviewed'; end if;
  update public.topup_orders set status = case when p_approved then 'approved'::public.order_status else 'rejected'::public.order_status end, reviewed_by = p_admin, reviewed_at = now() where id = p_order_id;
  if p_approved then
    select * into profile_row from public.profiles where id = order_row.user_id for update;
    update public.profiles set credits = credits + order_row.credits, role = case when role = 'admin' then 'admin'::public.member_role else 'vip'::public.member_role end, updated_at = now() where id = order_row.user_id;
    select coalesce((value->>'total')::numeric, 0) into revenue_total from public.app_settings where key = 'revenue' for update;
    update public.app_settings set value = jsonb_build_object('total', revenue_total + order_row.amount, 'currency', 'TWD'), updated_at = now(), updated_by = p_admin where key = 'revenue';
  end if;
  return jsonb_build_object('ok', true, 'status', case when p_approved then 'approved' else 'rejected' end);
end;
$$;

revoke all on function public.consume_credits(uuid, integer) from anon, authenticated;
revoke all on function public.consume_credits_once(uuid, text, integer, text) from anon, authenticated;
revoke all on function public.approve_topup_order(uuid, text, boolean) from anon, authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email, ''), '@', 1)))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.topup_orders enable row level security;
alter table public.app_settings enable row level security;
alter table public.ad_slots enable row level security;
alter table public.feature_rules enable row level security;
alter table public.feature_consumptions enable row level security;

drop policy if exists "profiles own read" on public.profiles;
create policy "profiles own read" on public.profiles for select to authenticated using (auth.uid() = id);
drop policy if exists "trips own read" on public.trips;
create policy "trips own read" on public.trips for select to authenticated using (auth.uid() = user_id);
drop policy if exists "trips own insert" on public.trips;
create policy "trips own insert" on public.trips for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "trips own update" on public.trips;
create policy "trips own update" on public.trips for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "trips own delete" on public.trips;
create policy "trips own delete" on public.trips for delete to authenticated using (auth.uid() = user_id);
drop policy if exists "orders own read" on public.topup_orders;
create policy "orders own read" on public.topup_orders for select to authenticated using (auth.uid() = user_id);
drop policy if exists "orders own insert" on public.topup_orders;
create policy "orders own insert" on public.topup_orders for insert to authenticated with check (auth.uid() = user_id and status = 'pending');

-- Admin-only tables are intentionally not exposed to client roles. Functions use service_role.
revoke all on table public.app_settings from anon, authenticated;
revoke all on table public.ad_slots from anon, authenticated;
revoke all on table public.feature_rules from anon, authenticated;
revoke all on table public.feature_consumptions from anon, authenticated;
revoke update, delete on table public.profiles from anon, authenticated;

insert into public.app_settings(key, value) values
  ('maintenance', '{"enabled":false,"notice":""}'),
  ('anti_debug', '{"enabled":false}'),
  ('admin_password', '{"hash":""}'),
  ('revenue', '{"total":0,"currency":"TWD"}')
on conflict (key) do nothing;

insert into public.ad_slots(slot_key, enabled, placeholder_mode) values
  ('topBanner', false, true), ('formBottom', false, true), ('dayBreak', false, true), ('sidebar', false, true), ('download', false, true)
on conflict (slot_key) do nothing;

insert into public.feature_rules(feature_key, cost, daily_limit, cooldown_seconds) values
  ('flagship', 1, 0, 180), ('posterPremium', 1, 0, 0), ('tweak', 1, 0, 180)
on conflict (feature_key) do nothing;
