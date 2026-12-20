-- Hard Graft platform, migration 1: accounts, roles, admins and the audit log.
--
-- Security model (docs/PLATFORM.md): Row Level Security on every table; users read their own rows and change
-- nothing that matters directly. Every sensitive change goes through a SECURITY DEFINER function that checks
-- auth.uid(), the caller's role and account status, does the work in one transaction and writes the audit log.
-- Functions are revoked from PUBLIC and granted one by one.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- Supabase gives anon and authenticated every privilege on new tables and functions in public by default. From
-- here on nothing is reachable through the API unless a migration grants it by name. (service_role keeps its
-- defaults: it's the server's key and never leaves the server.)
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
-- Postgres itself lets PUBLIC run every new function, and that default can only be taken away globally, not per
-- schema (Supabase's guide to securing functions does the same).
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------------------------------------------------------
-- Settings the database itself enforces (payments stay off here as well as in the server's env).
-- ---------------------------------------------------------------------------------------------------------------
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (key, value) values ('payments_enabled', 'false'::jsonb);
alter table public.app_settings enable row level security;

-- ---------------------------------------------------------------------------------------------------------------
-- Usernames
-- ---------------------------------------------------------------------------------------------------------------
create table public.reserved_usernames (
  username_norm text primary key
);
insert into public.reserved_usernames (username_norm) values
  ('admin'), ('administrator'), ('mod'), ('moderator'), ('staff'), ('support'), ('help'), ('official'),
  ('hardgraft'), ('hard_graft'), ('calilabs'), ('cali_labs'), ('system'), ('root'), ('owner'), ('team'),
  ('decca'), ('leeko'), ('kilowatt'), ('anonymous'), ('deleted'), ('null'), ('undefined');
alter table public.reserved_usernames enable row level security;

-- Lower case, so "Leeko" and "leeko" are the same name.
create or replace function public.normalise_username(name text) returns text
language sql immutable as $$ select lower(btrim(name)) $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Profiles: one per auth user, made by the trigger below. No email here (that stays in auth.users).
-- ---------------------------------------------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  username_norm text not null generated always as (lower(username)) stored,
  status text not null default 'active' check (status in ('active', 'suspended')),
  status_reason text,
  avatar_url text check (avatar_url is null or avatar_url ~ '^https://'),
  created_at timestamptz not null default now(),
  last_login_at timestamptz,
  constraint username_shape check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  constraint username_unique unique (username_norm)
);
alter table public.profiles enable row level security;

-- ---------------------------------------------------------------------------------------------------------------
-- Roles. No row means an ordinary member. Only the functions below write here.
-- ---------------------------------------------------------------------------------------------------------------
create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('admin', 'moderator')),
  granted_at timestamptz not null default now(),
  granted_by uuid references public.profiles (id),
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;

-- The exact identities allowed to become administrators (Decca and leeko). Filled by the project owner in the
-- Supabase SQL editor (docs/PLATFORM.md, Administrators). Nobody can
-- read or write it through the API.
create table public.admin_allowlist (
  email text primary key check (email = lower(email)),
  username text check (username is null or username ~ '^[A-Za-z0-9_]{3,20}$'),
  role text not null default 'admin' check (role in ('admin', 'moderator')),
  added_at timestamptz not null default now()
);
alter table public.admin_allowlist enable row level security;

-- ---------------------------------------------------------------------------------------------------------------
-- Audit log: insert-only, written by the functions, read by admins.
-- ---------------------------------------------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_username text,
  target_user_id uuid,
  action text not null,
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz not null default now()
);
create index audit_logs_target on public.audit_logs (target_user_id, created_at desc);
create index audit_logs_created on public.audit_logs (created_at desc);
alter table public.audit_logs enable row level security;

create or replace function public.forbid_change() returns trigger
language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end $$;
create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function public.forbid_change();

-- ---------------------------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.has_role(uid uuid, wanted text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.user_roles where user_id = uid and role = wanted)
$$;

create or replace function public.is_admin(uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select uid is not null and public.has_role(uid, 'admin')
$$;

create or replace function public.is_staff(uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select uid is not null and exists (select 1 from public.user_roles where user_id = uid)
$$;

create or replace function public.is_active(uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select uid is not null and exists (select 1 from public.profiles where id = uid and status = 'active')
$$;

-- The same three about the caller only: what policies and the browser use. The forms above take any account's
-- id and are internal, so nobody can ask whether someone else is suspended.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$ select public.is_admin(auth.uid()) $$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$ select public.is_staff(auth.uid()) $$;
create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$ select public.is_active(auth.uid()) $$;

create or replace function public.email_verified(uid uuid) returns boolean
language sql stable security definer set search_path = public, auth, pg_temp as $$
  select exists (select 1 from auth.users where id = uid and email_confirmed_at is not null)
$$;

create or replace function public.write_audit(
  p_action text, p_target uuid, p_before jsonb, p_after jsonb, p_reason text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  who uuid := auth.uid();
begin
  insert into public.audit_logs (actor_id, actor_username, target_user_id, action, before, after, reason)
  values (who, (select username from public.profiles where id = who), p_target, p_action, p_before, p_after, p_reason);
end $$;

-- Raises unless the caller is an active administrator. Every admin_* function starts with this.
create or replace function public.require_admin() returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  who uuid := auth.uid();
begin
  if who is null or not public.is_admin(who) or not public.is_active(who) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return who;
end $$;

create or replace function public.require_reason(reason text) returns void
language plpgsql immutable as $$
begin
  if reason is null or length(btrim(reason)) < 3 then
    raise exception 'a reason is required' using errcode = '22023';
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- New users. Supabase Auth inserts into auth.users; this makes the profile (and, in later migrations, the wallet).
-- The username comes from the sign-up metadata and is checked here, so a direct API sign-up can't skip the rules.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.username_problem(name text, for_email text) returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  norm text := public.normalise_username(name);
begin
  if name is null or name !~ '^[A-Za-z0-9_]{3,20}$' then return 'username_invalid'; end if;
  if exists (select 1 from public.profiles where username_norm = norm) then return 'username_taken'; end if;
  if exists (select 1 from public.reserved_usernames where username_norm = norm)
     and not exists (select 1 from public.admin_allowlist a
                     where a.email = lower(coalesce(for_email, '')) and lower(a.username) = norm) then
    return 'username_reserved';
  end if;
  return null;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  wanted text := new.raw_user_meta_data ->> 'username';
  problem text := public.username_problem(wanted, new.email);
begin
  if problem is not null then
    raise exception '%', problem using errcode = '23514';
  end if;
  insert into public.profiles (id, username) values (new.id, btrim(wanted));
  perform public.on_profile_created(new.id);
  if new.email_confirmed_at is not null then
    perform public.on_email_verified(new.id, new.email);
  end if;
  return new;
end $$;

-- Hooks the later migrations replace (wallet creation, licence confirmation). Kept small and separate so each
-- migration owns its own part.
create or replace function public.on_profile_created(uid uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$ begin end $$;

create or replace function public.on_email_verified(uid uuid, user_email text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  grant_row public.admin_allowlist;
begin
  -- Administrator bootstrap: only the exact allow-listed email, and only once it's verified.
  select * into grant_row from public.admin_allowlist where email = lower(user_email);
  if found and not public.has_role(uid, grant_row.role) then
    insert into public.user_roles (user_id, role) values (uid, grant_row.role) on conflict do nothing;
    insert into public.audit_logs (actor_id, actor_username, target_user_id, action, after, reason)
    values (null, 'system', uid, 'role.bootstrap', jsonb_build_object('role', grant_row.role), 'verified allow-listed email');
  end if;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_updated() returns trigger
language plpgsql security definer set search_path = public, auth, pg_temp as $$
begin
  if new.email_confirmed_at is not null and old.email_confirmed_at is null then
    perform public.on_email_verified(new.id, new.email);
  end if;
  if new.last_sign_in_at is distinct from old.last_sign_in_at then
    update public.profiles set last_login_at = new.last_sign_in_at where id = new.id;
  end if;
  return new;
end $$;

create trigger on_auth_user_updated after update on auth.users
  for each row execute function public.handle_user_updated();

-- Before sign-up: is this name free? (No account needed; says nothing about who has it.)
create or replace function public.check_username(name text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(public.username_problem(name, null), 'ok')
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- What anyone may see of a profile (forum names, avatars). No status, no reasons, no login times.
-- ---------------------------------------------------------------------------------------------------------------
create view public.profile_cards as
  select p.id, p.username, p.avatar_url, p.created_at,
         case when public.has_role(p.id, 'admin') then 'admin'
              when public.has_role(p.id, 'moderator') then 'moderator'
              else 'member' end as role
  from public.profiles p;

-- ---------------------------------------------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------------------------------------------
create policy profiles_own on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_avatar on public.profiles for update to authenticated
  using (id = auth.uid() and public.is_active()) with check (id = auth.uid());
create policy roles_own on public.user_roles for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy audit_admin on public.audit_logs for select to authenticated using (public.is_admin());
create policy settings_read on public.app_settings for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------------------------------------------
-- Grants. Supabase grants everything on new tables to anon and authenticated by default; take it back and give
-- only what the policies above need.
-- ---------------------------------------------------------------------------------------------------------------
revoke all on public.app_settings, public.reserved_usernames, public.profiles, public.user_roles,
  public.admin_allowlist, public.audit_logs from anon, authenticated;
grant select on public.app_settings to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (avatar_url) on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select on public.audit_logs to authenticated;
revoke all on public.profile_cards from anon, authenticated;
grant select on public.profile_cards to anon, authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.check_username(text), public.has_role(uuid, text) to anon, authenticated;
grant execute on function public.is_admin(), public.is_staff(), public.is_active() to authenticated;
grant execute on function public.is_staff() to anon;
