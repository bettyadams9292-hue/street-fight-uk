-- Hard Graft platform, migration 3: the wallet (cash and lives), promotional codes and account rewards.
--
-- Cash and lives aren't connected to gameplay yet (game saves still live in the browser). This is the server
-- side the game will read and write through, ready now: balances only ever move through wallet_apply, in one
-- transaction with its ledger row, never below zero, and at most once per idempotency key.
-- Promo codes are separate from licences: no promo reward gives the game.

create table public.wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  cash bigint not null default 0 check (cash >= 0),
  lives int not null default 0 check (lives >= 0),
  updated_at timestamptz not null default now()
);
alter table public.wallets enable row level security;

create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  currency text not null check (currency in ('cash', 'lives')),
  amount bigint not null check (amount <> 0),
  balance_before bigint not null,
  balance_after bigint not null check (balance_after >= 0),
  kind text not null check (kind in ('admin_adjust', 'promo', 'purchase', 'refund', 'game_reward', 'game_spend', 'reward')),
  reason text not null,
  source text not null,
  idempotency_key text not null,
  actor_id uuid,
  created_at timestamptz not null default now(),
  constraint balance_adds_up check (balance_after = balance_before + amount),
  constraint one_per_key unique (user_id, idempotency_key)
);
create index wallet_transactions_user on public.wallet_transactions (user_id, created_at desc);
alter table public.wallet_transactions enable row level security;
create trigger wallet_transactions_append_only before update or delete on public.wallet_transactions
  for each row execute function public.forbid_change();

-- Every new account gets a wallet (replaces migration 1's empty hook).
create or replace function public.on_profile_created(uid uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.wallets (user_id) values (uid) on conflict do nothing;
end $$;

-- The only way a balance changes. Internal: no API role may call it. Returns the transaction (the earlier one if
-- this key has been used, so a retried request changes nothing).
create or replace function public.wallet_apply(
  p_user uuid, p_currency text, p_amount bigint, p_kind text, p_reason text, p_source text, p_key text, p_actor uuid
) returns public.wallet_transactions
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  w public.wallets;
  before_bal bigint;
  tx public.wallet_transactions;
begin
  if p_key is null or length(p_key) < 1 then raise exception 'an idempotency key is required' using errcode = '22023'; end if;
  if p_amount is null or p_amount = 0 then raise exception 'amount must not be zero' using errcode = '22023'; end if;
  insert into public.wallets (user_id) values (p_user) on conflict do nothing;
  select * into w from public.wallets where user_id = p_user for update;
  if w.user_id is null then raise exception 'no such account' using errcode = '22023'; end if;

  select * into tx from public.wallet_transactions where user_id = p_user and idempotency_key = p_key;
  if found then return tx; end if;

  before_bal := case p_currency when 'cash' then w.cash when 'lives' then w.lives end;
  if before_bal is null then raise exception 'unknown currency' using errcode = '22023'; end if;
  if before_bal + p_amount < 0 then raise exception 'insufficient %', p_currency using errcode = '23514'; end if;

  if p_currency = 'cash' then
    update public.wallets set cash = cash + p_amount, updated_at = now() where user_id = p_user;
  else
    update public.wallets set lives = lives + p_amount, updated_at = now() where user_id = p_user;
  end if;
  insert into public.wallet_transactions
    (user_id, currency, amount, balance_before, balance_after, kind, reason, source, idempotency_key, actor_id)
  values (p_user, p_currency, p_amount, before_bal, before_bal + p_amount, p_kind, p_reason, p_source, p_key, p_actor)
  returning * into tx;
  return tx;
end $$;

-- An admin adds or removes cash or lives. The reason is required and goes in the ledger and the audit log.
create or replace function public.admin_adjust_wallet(
  p_user uuid, p_currency text, p_amount bigint, reason text, p_key text default null
) returns public.wallet_transactions
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_admin();
  tx public.wallet_transactions;
begin
  perform public.require_reason(reason);
  if abs(p_amount) > 100000000 then raise exception 'amount too large' using errcode = '22023'; end if;
  tx := public.wallet_apply(p_user, p_currency, p_amount, 'admin_adjust', reason, 'admin',
                            coalesce(p_key, 'admin:' || gen_random_uuid()), who);
  perform public.write_audit('wallet.adjust', p_user,
    jsonb_build_object(p_currency, tx.balance_before), jsonb_build_object(p_currency, tx.balance_after), reason);
  return tx;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Account rewards: unlocks and one-off grants that aren't cash or lives.
-- ---------------------------------------------------------------------------------------------------------------
create table public.account_rewards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward_key text not null check (reward_key ~ '^[a-z0-9_.:-]{2,64}$'),
  source text not null,
  granted_at timestamptz not null default now(),
  constraint one_reward_each unique (user_id, reward_key)
);
alter table public.account_rewards enable row level security;

-- ---------------------------------------------------------------------------------------------------------------
-- Promotional codes. Codes are short words people type (DECCA100), so they're stored as written, upper case.
-- New codes start inactive: an admin switches each on.
-- ---------------------------------------------------------------------------------------------------------------
create table public.promotional_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{3,24}$'),
  description text,
  reward_cash bigint not null default 0 check (reward_cash >= 0),
  reward_lives int not null default 0 check (reward_lives >= 0),
  discount_percent int not null default 0 check (discount_percent between 0 and 90),
  reward_key text check (reward_key is null or reward_key ~ '^[a-z0-9_.:-]{2,64}$'),
  starts_at timestamptz,
  expires_at timestamptz,
  max_redemptions int check (max_redemptions is null or max_redemptions > 0),
  per_user_limit int not null default 1 check (per_user_limit > 0),
  redemption_count int not null default 0,
  active boolean not null default false,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gives_something check (reward_cash > 0 or reward_lives > 0 or discount_percent > 0 or reward_key is not null)
);
alter table public.promotional_codes enable row level security;

create table public.promotional_code_redemptions (
  id uuid primary key default gen_random_uuid(),
  code_id uuid not null references public.promotional_codes (id),
  user_id uuid not null references public.profiles (id) on delete cascade,
  cash bigint not null default 0,
  lives int not null default 0,
  reward_key text,
  created_at timestamptz not null default now()
);
create index promo_redemptions_user on public.promotional_code_redemptions (user_id, code_id);
alter table public.promotional_code_redemptions enable row level security;
create trigger promo_redemptions_append_only before update or delete on public.promotional_code_redemptions
  for each row execute function public.forbid_change();

create or replace function public.redeem_promo(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  pc public.promotional_codes;
  used int;
  red_id uuid;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.is_active(uid) then return jsonb_build_object('ok', false, 'error', 'account_restricted'); end if;
  if not public.email_verified(uid) then return jsonb_build_object('ok', false, 'error', 'email_not_verified'); end if;
  if public.too_many_attempts(uid, 'promo') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- Locks the code row, so its total and this user's count can't be raced.
  select * into pc from public.promotional_codes
   where code = upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')) for update;
  if pc.id is null or not pc.active then
    perform public.note_attempt(uid, 'promo', false);
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if (pc.starts_at is not null and now() < pc.starts_at) or (pc.expires_at is not null and now() >= pc.expires_at) then
    perform public.note_attempt(uid, 'promo', false);
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;
  if pc.max_redemptions is not null and pc.redemption_count >= pc.max_redemptions then
    perform public.note_attempt(uid, 'promo', false);
    return jsonb_build_object('ok', false, 'error', 'used_up');
  end if;
  select count(*) into used from public.promotional_code_redemptions where code_id = pc.id and user_id = uid;
  if used >= pc.per_user_limit then
    return jsonb_build_object('ok', false, 'error', 'already_used');
  end if;

  insert into public.promotional_code_redemptions (code_id, user_id, cash, lives, reward_key)
  values (pc.id, uid, pc.reward_cash, pc.reward_lives, pc.reward_key) returning id into red_id;
  update public.promotional_codes set redemption_count = redemption_count + 1 where id = pc.id;
  if pc.reward_cash > 0 then
    perform public.wallet_apply(uid, 'cash', pc.reward_cash, 'promo', 'Promo code ' || pc.code, 'promo', 'promo:' || red_id || ':cash', null);
  end if;
  if pc.reward_lives > 0 then
    perform public.wallet_apply(uid, 'lives', pc.reward_lives, 'promo', 'Promo code ' || pc.code, 'promo', 'promo:' || red_id || ':lives', null);
  end if;
  if pc.reward_key is not null then
    insert into public.account_rewards (user_id, reward_key, source) values (uid, pc.reward_key, 'promo:' || pc.code)
    on conflict do nothing;
  end if;
  perform public.note_attempt(uid, 'promo', true);
  return jsonb_build_object('ok', true, 'cash', pc.reward_cash, 'lives', pc.reward_lives,
                            'discount_percent', pc.discount_percent, 'reward_key', pc.reward_key);
end $$;

-- Create or change a code. Pass p_id null to create (it starts inactive unless p_active says otherwise).
create or replace function public.admin_save_promo(
  p_id uuid, p_code text, p_description text, p_cash bigint, p_lives int, p_discount int, p_reward_key text,
  p_starts timestamptz, p_expires timestamptz, p_max int, p_per_user int, p_active boolean
) returns public.promotional_codes
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_admin();
  old_row public.promotional_codes;
  pc public.promotional_codes;
begin
  if p_id is null then
    insert into public.promotional_codes (code, description, reward_cash, reward_lives, discount_percent, reward_key,
      starts_at, expires_at, max_redemptions, per_user_limit, active, created_by)
    values (upper(btrim(p_code)), p_description, coalesce(p_cash, 0), coalesce(p_lives, 0), coalesce(p_discount, 0),
      p_reward_key, p_starts, p_expires, p_max, coalesce(p_per_user, 1), coalesce(p_active, false), who)
    returning * into pc;
    perform public.write_audit('promo.create', null, null, to_jsonb(pc), null);
  else
    select * into old_row from public.promotional_codes where id = p_id for update;
    if old_row.id is null then raise exception 'no such code' using errcode = '22023'; end if;
    update public.promotional_codes set code = upper(btrim(p_code)), description = p_description,
      reward_cash = coalesce(p_cash, 0), reward_lives = coalesce(p_lives, 0), discount_percent = coalesce(p_discount, 0),
      reward_key = p_reward_key, starts_at = p_starts, expires_at = p_expires, max_redemptions = p_max,
      per_user_limit = coalesce(p_per_user, 1), active = coalesce(p_active, false), updated_at = now()
    where id = p_id returning * into pc;
    perform public.write_audit('promo.update', null, to_jsonb(old_row), to_jsonb(pc), null);
  end if;
  return pc;
end $$;

-- Switch a code on or off at once.
create or replace function public.admin_set_promo_active(p_id uuid, p_active boolean, reason text default null) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_admin();
  was boolean;
begin
  select active into was from public.promotional_codes where id = p_id for update;
  if not found then raise exception 'no such code' using errcode = '22023'; end if;
  update public.promotional_codes set active = p_active, updated_at = now() where id = p_id;
  perform public.write_audit(case when p_active then 'promo.activate' else 'promo.deactivate' end, null,
    jsonb_build_object('id', p_id, 'active', was), jsonb_build_object('id', p_id, 'active', p_active), reason);
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Policies and grants
-- ---------------------------------------------------------------------------------------------------------------
create policy wallets_own on public.wallets for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy wallet_tx_own on public.wallet_transactions for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy rewards_own on public.account_rewards for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy promo_admin on public.promotional_codes for select to authenticated using (public.is_admin());
create policy promo_red_own on public.promotional_code_redemptions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke all on public.wallets, public.wallet_transactions, public.account_rewards, public.promotional_codes,
  public.promotional_code_redemptions from anon, authenticated;
grant select on public.wallets, public.wallet_transactions, public.account_rewards, public.promotional_codes,
  public.promotional_code_redemptions to authenticated;

grant execute on function
  public.redeem_promo(text), public.admin_adjust_wallet(uuid, text, bigint, text, text),
  public.admin_save_promo(uuid, text, text, bigint, int, int, text, timestamptz, timestamptz, int, int, boolean),
  public.admin_set_promo_active(uuid, boolean, text)
to authenticated;
