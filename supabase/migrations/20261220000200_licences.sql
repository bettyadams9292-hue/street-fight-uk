-- Hard Graft platform, migration 2: game licences.
--
-- A licence is a permanent, account-bound entitlement to the full game. Codes look like HG-XXXX-XXXX-XXXX-XXXX:
-- 16 characters from Crockford's base 32 (no I, L, O or U), 80 bits from gen_random_bytes. Only the SHA-256 of a
-- code and its last four characters are kept; the full code is returned once, to the admin who made it.
--
--   available -> reserved -> redeemed -> revoked
--   available -> redeemed            available/reserved -> cancelled
--   reserved  -> available (a signup reservation that lapsed; it was never redeemed)
--
-- A redeemed licence never goes back to available and never changes owner. An account holds at most one
-- redeemed licence. license_redemptions keeps every step for good.

create table public.game_licenses (
  id uuid primary key default gen_random_uuid(),
  code_hash bytea not null unique,
  code_hint text not null check (code_hint ~ '^[0-9A-Z]{4}$'),
  status text not null default 'available'
    check (status in ('available', 'reserved', 'redeemed', 'revoked', 'cancelled')),
  source text not null check (source in ('purchase', 'complimentary', 'test', 'migration')),
  owner_id uuid references public.profiles (id),
  reserved_for uuid references public.profiles (id),
  reserved_until timestamptz,
  batch_id uuid,
  issued_by uuid references public.profiles (id),
  order_id uuid,
  note text,
  created_at timestamptz not null default now(),
  activated_at timestamptz,
  revoked_at timestamptz,
  revoke_reason text,
  constraint redeemed_has_owner check (status not in ('redeemed') or (owner_id is not null and activated_at is not null)),
  constraint reserved_has_user check (status <> 'reserved' or (reserved_for is not null and reserved_until is not null)),
  constraint available_is_unowned check (status <> 'available' or (owner_id is null and reserved_for is null))
);
-- One licence per account, enforced by the database.
create unique index one_licence_per_account on public.game_licenses (owner_id) where status = 'redeemed';
create unique index one_reservation_per_account on public.game_licenses (reserved_for) where status = 'reserved';
create index game_licenses_status on public.game_licenses (status, created_at desc);
create index game_licenses_batch on public.game_licenses (batch_id);
alter table public.game_licenses enable row level security;

-- Status changes allowed, and the owner fixed once set, whoever is writing (even the service role).
create or replace function public.guard_licence() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'licences are never deleted' using errcode = '42501';
  end if;
  if old.owner_id is not null and new.owner_id is distinct from old.owner_id then
    raise exception 'a licence never changes owner' using errcode = '42501';
  end if;
  if new.code_hash <> old.code_hash then
    raise exception 'a licence code never changes' using errcode = '42501';
  end if;
  if new.status <> old.status and not (
       (old.status = 'available' and new.status in ('reserved', 'redeemed', 'cancelled', 'revoked'))
    or (old.status = 'reserved'  and new.status in ('redeemed', 'available', 'cancelled', 'revoked'))
    or (old.status = 'redeemed'  and new.status = 'revoked')
  ) then
    raise exception 'licence cannot go from % to %', old.status, new.status using errcode = '42501';
  end if;
  return new;
end $$;
create trigger game_licenses_guard before update or delete on public.game_licenses
  for each row execute function public.guard_licence();

create table public.license_redemptions (
  id bigint generated always as identity primary key,
  license_id uuid not null references public.game_licenses (id),
  user_id uuid references public.profiles (id),
  action text not null check (action in ('created', 'reserved', 'released', 'redeemed', 'revoked', 'cancelled')),
  actor_id uuid,
  detail text,
  created_at timestamptz not null default now()
);
create index license_redemptions_licence on public.license_redemptions (license_id, created_at);
create index license_redemptions_user on public.license_redemptions (user_id, created_at);
alter table public.license_redemptions enable row level security;
create trigger license_redemptions_append_only before update or delete on public.license_redemptions
  for each row execute function public.forbid_change();

-- Every code typed in (licences and promo codes), for rate limiting. No codes stored.
create table public.code_attempts (
  id bigint generated always as identity primary key,
  user_id uuid,
  kind text not null check (kind in ('licence', 'promo')),
  ok boolean not null,
  created_at timestamptz not null default now()
);
create index code_attempts_recent on public.code_attempts (user_id, kind, created_at desc);
alter table public.code_attempts enable row level security;

-- ---------------------------------------------------------------------------------------------------------------
-- Codes
-- ---------------------------------------------------------------------------------------------------------------
-- The 16 characters after HG-, or null if it can't be a code. Forgiving about case, spaces, dashes and the
-- look-alikes Crockford's alphabet leaves out (I and L read as 1, O as 0).
create or replace function public.licence_body(code text) returns text
language sql immutable as $$
  select case when b ~ '^[0-9A-HJKMNP-TV-Z]{16}$' then b end
  from (select translate(regexp_replace(regexp_replace(upper(coalesce(code, '')), '[^0-9A-Z]', '', 'g'), '^HG', ''),
                         'ILO', '110') as b) s
$$;

create or replace function public.licence_hash(body text) returns bytea
language sql immutable as $$ select sha256(convert_to('hardgraft-licence:' || body, 'UTF8')) $$;

create or replace function public.new_licence_body() returns text
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  bytes bytea := extensions.gen_random_bytes(10);
  bits bigint;
  res text := '';
  i int;
begin
  -- 10 bytes = 80 bits = 16 characters of 5 bits each, taken as two 40-bit halves.
  for half in 0..1 loop
    bits := 0;
    for i in 0..4 loop
      bits := (bits << 8) | get_byte(bytes, half * 5 + i);
    end loop;
    for i in reverse 7..0 loop
      res := res || substr(alphabet, ((bits >> (i * 5)) & 31)::int + 1, 1);
    end loop;
  end loop;
  return res;
end $$;

create or replace function public.format_licence(body text) returns text
language sql immutable as $$
  select 'HG-' || substr(body, 1, 4) || '-' || substr(body, 5, 4) || '-' || substr(body, 9, 4) || '-' || substr(body, 13, 4)
$$;

-- Makes `qty` licences and returns their full codes. Internal: the admin and order functions call it.
create or replace function public.make_licences(
  qty int, p_source text, p_issuer uuid, p_note text, p_order uuid default null
) returns table (license_id uuid, code text)
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  batch uuid := gen_random_uuid();
  body text;
  new_id uuid;
begin
  for n in 1..qty loop
    loop
      body := public.new_licence_body();
      begin
        insert into public.game_licenses (code_hash, code_hint, source, batch_id, issued_by, note, order_id)
        values (public.licence_hash(body), right(body, 4), p_source, batch, p_issuer, p_note, p_order)
        returning id into new_id;
        exit;
      exception when unique_violation then
        -- 1 in 2^80; try again rather than fail.
      end;
    end loop;
    insert into public.license_redemptions (license_id, action, actor_id, detail)
    values (new_id, 'created', p_issuer, p_source);
    license_id := new_id;
    code := public.format_licence(body);
    return next;
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Rate limiting: 10 failed codes an hour per account and kind.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.too_many_attempts(uid uuid, p_kind text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select count(*) >= 10 from public.code_attempts
  where user_id = uid and kind = p_kind and not ok and created_at > now() - interval '1 hour'
$$;

create or replace function public.note_attempt(uid uuid, p_kind text, p_ok boolean) returns void
language sql volatile security definer set search_path = public, pg_temp as $$
  insert into public.code_attempts (user_id, kind, ok) values (uid, p_kind, p_ok)
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Ownership
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.owns_game(uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select uid is not null and exists (select 1 from public.game_licenses where owner_id = uid and status = 'redeemed')
$$;

-- Full game access: an active account with a redeemed licence. The game and /play check this.
create or replace function public.has_game_access(uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.is_active(uid) and public.owns_game(uid)
$$;

-- The caller's own access (the browser, the game, policies). The form above is internal.
create or replace function public.has_game_access() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$ select public.has_game_access(auth.uid()) $$;

-- What the signed-in user owns, for the Account and Activate pages and the game.
create or replace function public.my_entitlement() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'user_id', auth.uid(),
    'status', (select status from public.profiles where id = auth.uid()),
    'owns_game', public.owns_game(auth.uid()),
    'game_access', public.has_game_access(auth.uid()),
    'activated_at', (select activated_at from public.game_licenses where owner_id = auth.uid() and status = 'redeemed'),
    'licence_hint', (select code_hint from public.game_licenses where owner_id = auth.uid() and status = 'redeemed'),
    'reserved', exists (select 1 from public.game_licenses
                        where reserved_for = auth.uid() and status = 'reserved' and reserved_until > now())
  )
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Redemption (signed in). One statement claims the licence: a second person racing for the same code waits on
-- the row lock, then finds it no longer available.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.redeem_licence(code text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  body text := public.licence_body(code);
  lic public.game_licenses;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.is_active(uid) then return jsonb_build_object('ok', false, 'error', 'account_restricted'); end if;
  if not public.email_verified(uid) then return jsonb_build_object('ok', false, 'error', 'email_not_verified'); end if;
  if public.owns_game(uid) then return jsonb_build_object('ok', false, 'error', 'already_owned'); end if;
  if public.too_many_attempts(uid, 'licence') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  if body is not null then
    select * into lic from public.game_licenses where code_hash = public.licence_hash(body) for update;
  end if;

  if lic.id is null then
    perform public.note_attempt(uid, 'licence', false);
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  -- A reservation for someone else that's run out counts as available again; one for this user is theirs.
  if lic.status = 'reserved' and (lic.reserved_for = uid or lic.reserved_until <= now()) then
    null;
  elsif lic.status <> 'available' then
    perform public.note_attempt(uid, 'licence', false);
    return jsonb_build_object('ok', false, 'error',
      case lic.status when 'redeemed' then 'already_redeemed' when 'reserved' then 'already_redeemed'
                      when 'revoked' then 'revoked' else 'unavailable' end);
  end if;

  update public.game_licenses
     set status = 'redeemed', owner_id = uid, activated_at = now(), reserved_for = null, reserved_until = null
   where id = lic.id;
  insert into public.license_redemptions (license_id, user_id, action, actor_id) values (lic.id, uid, 'redeemed', uid);
  perform public.note_attempt(uid, 'licence', true);
  return jsonb_build_object('ok', true, 'activated_at', now());
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- A licence typed in at sign-up. The account isn't confirmed until its email is, so the code is held for the new
-- user for 24 hours and becomes theirs when they verify (on_email_verified below). If they never verify, the hold
-- runs out and the licence was never redeemed, so nothing is lost. Called by the server (service role) straight
-- after auth.signUp, never from the browser.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.reserve_licence_for_signup(p_user uuid, code text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  body text := public.licence_body(code);
  lic public.game_licenses;
begin
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    return jsonb_build_object('ok', false, 'error', 'no_account');
  end if;
  if public.owns_game(p_user) then return jsonb_build_object('ok', false, 'error', 'already_owned'); end if;
  if public.too_many_attempts(p_user, 'licence') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if body is not null then
    select * into lic from public.game_licenses where code_hash = public.licence_hash(body) for update;
  end if;
  if lic.id is null then
    perform public.note_attempt(p_user, 'licence', false);
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if not (lic.status = 'available' or (lic.status = 'reserved' and lic.reserved_until <= now())) then
    perform public.note_attempt(p_user, 'licence', false);
    return jsonb_build_object('ok', false, 'error',
      case lic.status when 'revoked' then 'revoked' when 'cancelled' then 'unavailable' else 'already_redeemed' end);
  end if;

  -- Already verified (rare: an admin-made account): redeem straight away.
  if public.email_verified(p_user) then
    update public.game_licenses
       set status = 'redeemed', owner_id = p_user, activated_at = now(), reserved_for = null, reserved_until = null
     where id = lic.id;
    insert into public.license_redemptions (license_id, user_id, action, detail) values (lic.id, p_user, 'redeemed', 'signup');
    return jsonb_build_object('ok', true, 'redeemed', true);
  end if;

  if lic.status = 'reserved' then
    insert into public.license_redemptions (license_id, user_id, action, detail)
    values (lic.id, lic.reserved_for, 'released', 'reservation lapsed');
  end if;
  update public.game_licenses set status = 'reserved', reserved_for = p_user, reserved_until = now() + interval '24 hours'
   where id = lic.id;
  insert into public.license_redemptions (license_id, user_id, action, detail) values (lic.id, p_user, 'reserved', 'signup');
  perform public.note_attempt(p_user, 'licence', true);
  return jsonb_build_object('ok', true, 'redeemed', false, 'reserved_until', now() + interval '24 hours');
end $$;

-- Lapsed signup holds back to available. Safe to run any time (a Supabase cron job, or by hand).
create or replace function public.release_lapsed_reservations() returns int
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  n int := 0;
  r record;
begin
  for r in select id, reserved_for from public.game_licenses
           where status = 'reserved' and reserved_until <= now() for update skip locked loop
    update public.game_licenses set status = 'available', reserved_for = null, reserved_until = null where id = r.id;
    insert into public.license_redemptions (license_id, user_id, action, detail) values (r.id, r.reserved_for, 'released', 'lapsed');
    n := n + 1;
  end loop;
  return n;
end $$;

-- Email verified: finish the signup reservation, then the admin bootstrap from migration 1.
create or replace function public.confirm_reservation(uid uuid) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  lic_id uuid;
begin
  if public.owns_game(uid) then return; end if;
  select id into lic_id from public.game_licenses
   where reserved_for = uid and status = 'reserved' and reserved_until > now() for update;
  if lic_id is not null then
    update public.game_licenses
       set status = 'redeemed', owner_id = uid, activated_at = now(), reserved_for = null, reserved_until = null
     where id = lic_id;
    insert into public.license_redemptions (license_id, user_id, action, detail) values (lic_id, uid, 'redeemed', 'email verified');
  end if;
end $$;

create or replace function public.on_email_verified(uid uuid, user_email text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  grant_row public.admin_allowlist;
begin
  perform public.confirm_reservation(uid);
  select * into grant_row from public.admin_allowlist where email = lower(user_email);
  if found and not public.has_role(uid, grant_row.role) then
    insert into public.user_roles (user_id, role) values (uid, grant_row.role) on conflict do nothing;
    insert into public.audit_logs (actor_id, actor_username, target_user_id, action, after, reason)
    values (null, 'system', uid, 'role.bootstrap', jsonb_build_object('role', grant_row.role), 'verified allow-listed email');
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Administration
-- ---------------------------------------------------------------------------------------------------------------
-- Generate 1 to 1,000 licences. The codes are in the result and nowhere else: copy them out then.
create or replace function public.admin_generate_licences(qty int, p_source text, p_note text default null)
returns table (license_id uuid, code text)
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_admin();
begin
  if qty is null or qty < 1 or qty > 1000 then raise exception 'quantity must be 1 to 1000' using errcode = '22023'; end if;
  if p_source not in ('complimentary', 'test') then
    -- Paid licences come only from verified orders (fulfil_order).
    raise exception 'admins can make complimentary or test licences' using errcode = '22023';
  end if;
  perform public.write_audit('licence.generate', null, null,
    jsonb_build_object('quantity', qty, 'source', p_source), p_note);
  return query select * from public.make_licences(qty, p_source, who, p_note);
end $$;

-- Give an account the game (a legitimate existing player, a tester, a prize). Returns only the last four.
create or replace function public.admin_issue_licence(p_user uuid, p_source text, reason text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_admin();
  made record;
begin
  perform public.require_reason(reason);
  if p_source not in ('complimentary', 'test', 'migration') then
    raise exception 'source must be complimentary, test or migration' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'no such account' using errcode = '22023';
  end if;
  if public.owns_game(p_user) then return jsonb_build_object('ok', false, 'error', 'already_owned'); end if;
  select * into made from public.make_licences(1, p_source, who, reason);
  update public.game_licenses set status = 'redeemed', owner_id = p_user, activated_at = now() where id = made.license_id;
  insert into public.license_redemptions (license_id, user_id, action, actor_id, detail)
  values (made.license_id, p_user, 'redeemed', who, 'issued by admin');
  perform public.write_audit('licence.issue', p_user, null,
    jsonb_build_object('license_id', made.license_id, 'source', p_source), reason);
  return jsonb_build_object('ok', true, 'license_id', made.license_id, 'hint', right(made.code, 4));
end $$;

create or replace function public.admin_revoke_licence(p_licence uuid, reason text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_admin();
  lic public.game_licenses;
begin
  perform public.require_reason(reason);
  select * into lic from public.game_licenses where id = p_licence for update;
  if lic.id is null then raise exception 'no such licence' using errcode = '22023'; end if;
  if lic.status in ('revoked', 'cancelled') then return jsonb_build_object('ok', false, 'error', 'already_' || lic.status); end if;
  update public.game_licenses set status = 'revoked', revoked_at = now(), revoke_reason = reason where id = lic.id;
  insert into public.license_redemptions (license_id, user_id, action, actor_id, detail)
  values (lic.id, coalesce(lic.owner_id, lic.reserved_for), 'revoked', who, reason);
  perform public.write_audit('licence.revoke', coalesce(lic.owner_id, lic.reserved_for),
    jsonb_build_object('license_id', lic.id, 'status', lic.status), jsonb_build_object('status', 'revoked'), reason);
  return jsonb_build_object('ok', true);
end $$;

-- Find licences by the last four characters, a whole code, an owner or status. Never returns codes or hashes.
create or replace function public.admin_find_licences(
  p_query text default null, p_status text default null, p_limit int default 50, p_offset int default 0
) returns table (
  id uuid, code_hint text, status text, source text, owner_id uuid, owner_username text, batch_id uuid,
  order_id uuid, created_at timestamptz, activated_at timestamptz, revoked_at timestamptz, note text
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  body text := public.licence_body(p_query);
  q text := upper(btrim(coalesce(p_query, '')));
begin
  perform public.require_admin();
  return query
    select l.id, l.code_hint, l.status, l.source, l.owner_id, p.username, l.batch_id, l.order_id,
           l.created_at, l.activated_at, l.revoked_at, l.note
      from public.game_licenses l left join public.profiles p on p.id = l.owner_id
     where (p_status is null or l.status = p_status)
       and (q = '' or (body is not null and l.code_hash = public.licence_hash(body))
                   or l.code_hint = right(q, 4) or p.username_norm = lower(q) or l.id::text = lower(q))
     order by l.created_at desc
     limit least(greatest(p_limit, 1), 500) offset greatest(p_offset, 0);
end $$;

create or replace function public.admin_licence_history(p_licence uuid) returns setof public.license_redemptions
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.require_admin();
  return query select * from public.license_redemptions where license_id = p_licence order by created_at, id;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Policies and grants. Users see their own licence row only through my_entitlement(); admins read everything
-- through the admin_* functions. The table itself is closed to the API.
-- ---------------------------------------------------------------------------------------------------------------
create policy redemptions_own on public.license_redemptions for select to authenticated using (user_id = auth.uid());
revoke all on public.game_licenses, public.license_redemptions, public.code_attempts from anon, authenticated;
grant select on public.license_redemptions to authenticated;

grant execute on function
  public.has_game_access(), public.my_entitlement(), public.redeem_licence(text),
  public.admin_generate_licences(int, text, text), public.admin_issue_licence(uuid, text, text),
  public.admin_revoke_licence(uuid, text), public.admin_find_licences(text, text, int, int),
  public.admin_licence_history(uuid)
to authenticated;
grant execute on function public.reserve_licence_for_signup(uuid, text), public.release_lapsed_reservations() to service_role;
