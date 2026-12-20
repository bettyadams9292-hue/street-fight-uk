-- Hard Graft platform, migration 4: products, orders and payment events.
--
-- Payments are off: app_settings.payments_enabled is false and create_order refuses while it is (the server's
-- PAYMENTS_ENABLED env is a second switch). Nothing is ever marked paid except by fulfil_order, which only the
-- server's verified Stripe webhook calls, and each Stripe event is processed once.
-- Licences, wallet credits and payment records stay in their own tables; store_transactions says which delivery
-- belongs to which order.

create table public.products (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  kind text not null check (kind in ('game_licence', 'cash', 'lives', 'unlock')),
  name text not null,
  description text,
  price_pence int not null check (price_pence >= 0),
  currency text not null default 'gbp' check (currency = 'gbp'),
  cash_amount bigint not null default 0 check (cash_amount >= 0),
  lives_amount int not null default 0 check (lives_amount >= 0),
  reward_key text,
  needs_account boolean not null default true,
  stripe_price_id text,
  active boolean not null default false,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.products enable row level security;

-- The catalogue as it stands in website/src/data/store.ts (placeholder prices), all inactive. The licence's price
-- is 0 until it's set; an inactive or unpriced product can't be ordered.
insert into public.products (id, kind, name, price_pence, cash_amount, lives_amount, needs_account, sort) values
  ('game-licence', 'game_licence', 'Hard Graft: the full game', 0, 0, 0, false, 0),
  ('cash-10k', 'cash', 'Pocket money', 99, 10000, 0, true, 10),
  ('cash-50k', 'cash', 'A good week', 399, 55000, 0, true, 11),
  ('cash-150k', 'cash', 'Cash in hand', 999, 175000, 0, true, 12),
  ('cash-500k', 'cash', 'The big earner', 2499, 600000, 0, true, 13),
  ('lives-1', 'lives', 'One more go', 49, 0, 1, true, 20),
  ('lives-5', 'lives', 'Five lives', 199, 0, 5, true, 21),
  ('lives-12', 'lives', 'Twelve lives', 399, 0, 12, true, 22);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id),
  email text,
  product_id text not null references public.products (id),
  quantity int not null default 1 check (quantity between 1 and 10),
  amount_pence int not null check (amount_pence >= 0),
  currency text not null default 'gbp',
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled', 'refunded')),
  provider text not null default 'stripe',
  provider_session_id text unique,
  provider_payment_ref text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_at timestamptz,
  failure_reason text,
  constraint guest_needs_email check (user_id is not null or email is not null)
);
create index orders_user on public.orders (user_id, created_at desc);
create index orders_status on public.orders (status, created_at desc);
alter table public.orders enable row level security;

-- Status only moves forward.
create or replace function public.guard_order() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'orders are never deleted' using errcode = '42501'; end if;
  if new.status <> old.status and not (
       (old.status = 'pending' and new.status in ('paid', 'failed', 'cancelled'))
    or (old.status = 'paid' and new.status = 'refunded')
  ) then
    raise exception 'order cannot go from % to %', old.status, new.status using errcode = '42501';
  end if;
  if new.status = 'paid' and new.paid_at is null then
    raise exception 'a paid order needs paid_at' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger orders_guard before update or delete on public.orders for each row execute function public.guard_order();

-- Every provider event received, keyed by the provider's own id, so a replayed webhook is a no-op.
create table public.payment_events (
  id text primary key,
  provider text not null default 'stripe',
  event_type text not null,
  order_id uuid references public.orders (id),
  payload jsonb,
  received_at timestamptz not null default now(),
  result text
);
alter table public.payment_events enable row level security;

create table public.store_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id),
  user_id uuid references public.profiles (id),
  kind text not null check (kind in ('licence', 'wallet', 'reward', 'licence_revoked', 'wallet_clawback')),
  license_id uuid references public.game_licenses (id),
  wallet_tx_id uuid references public.wallet_transactions (id),
  detail text,
  created_at timestamptz not null default now()
);
create index store_transactions_order on public.store_transactions (order_id);
alter table public.store_transactions enable row level security;
create trigger store_transactions_append_only before update or delete on public.store_transactions
  for each row execute function public.forbid_change();

create or replace function public.payments_enabled() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select value = 'true'::jsonb from public.app_settings where key = 'payments_enabled'), false)
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Server-only (service role): the checkout function makes the order, the webhook settles it.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.create_order(p_user uuid, p_email text, p_product text, p_quantity int default 1)
returns public.orders
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  prod public.products;
  o public.orders;
begin
  if not public.payments_enabled() then
    raise exception 'payments_disabled' using errcode = '55000';
  end if;
  select * into prod from public.products where id = p_product and active;
  if prod.id is null or prod.price_pence <= 0 then raise exception 'product_unavailable' using errcode = '22023'; end if;
  if prod.needs_account and p_user is null then raise exception 'account_required' using errcode = '22023'; end if;
  if p_user is not null and not public.is_active(p_user) then raise exception 'account_restricted' using errcode = '42501'; end if;
  if prod.kind = 'game_licence' then
    if p_quantity <> 1 then raise exception 'one licence per order' using errcode = '22023'; end if;
    if p_user is not null and public.owns_game(p_user) then raise exception 'already_owned' using errcode = '22023'; end if;
  end if;
  insert into public.orders (user_id, email, product_id, quantity, amount_pence)
  values (p_user, lower(p_email), prod.id, coalesce(p_quantity, 1), prod.price_pence * coalesce(p_quantity, 1))
  returning * into o;
  return o;
end $$;

create or replace function public.attach_checkout_session(p_order uuid, p_session text) returns void
language sql volatile security definer set search_path = public, pg_temp as $$
  update public.orders set provider_session_id = p_session where id = p_order and status = 'pending'
$$;

-- A verified "payment succeeded" event. Returns what was delivered; the licence code (for a guest purchase, to
-- email) is in the result once and never stored.
create or replace function public.fulfil_order(
  p_event_id text, p_event_type text, p_order uuid, p_amount_pence int, p_payment_ref text, p_payload jsonb default null
) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  o public.orders;
  prod public.products;
  made record;
  tx public.wallet_transactions;
  result jsonb := jsonb_build_object('ok', true);
begin
  insert into public.payment_events (id, event_type, order_id, payload) values (p_event_id, p_event_type, p_order, p_payload)
  on conflict (id) do nothing;
  if not found then return jsonb_build_object('ok', true, 'duplicate', true); end if;

  select * into o from public.orders where id = p_order for update;
  if o.id is null then
    update public.payment_events set result = 'unknown order' where id = p_event_id;
    return jsonb_build_object('ok', false, 'error', 'unknown_order');
  end if;
  if o.status = 'paid' then
    update public.payment_events set result = 'already paid' where id = p_event_id;
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  if o.status <> 'pending' then
    update public.payment_events set result = 'order ' || o.status where id = p_event_id;
    return jsonb_build_object('ok', false, 'error', 'order_' || o.status);
  end if;
  if p_amount_pence is distinct from o.amount_pence then
    update public.payment_events set result = 'amount mismatch' where id = p_event_id;
    return jsonb_build_object('ok', false, 'error', 'amount_mismatch');
  end if;

  update public.orders set status = 'paid', paid_at = now(), provider_payment_ref = p_payment_ref where id = o.id;
  select * into prod from public.products where id = o.product_id;

  if prod.kind = 'game_licence' then
    select * into made from public.make_licences(1, 'purchase', null, 'order ' || o.id, o.id);
    if o.user_id is not null and not public.owns_game(o.user_id) then
      update public.game_licenses set status = 'redeemed', owner_id = o.user_id, activated_at = now() where id = made.license_id;
      insert into public.license_redemptions (license_id, user_id, action, detail) values (made.license_id, o.user_id, 'redeemed', 'purchase');
      result := result || jsonb_build_object('licence', 'redeemed');
    else
      -- Bought before signing up (or for someone who already owns it): the code is emailed to redeem.
      result := result || jsonb_build_object('licence', 'issued', 'code', made.code, 'email', o.email);
    end if;
    insert into public.store_transactions (order_id, user_id, kind, license_id) values (o.id, o.user_id, 'licence', made.license_id);
  elsif prod.kind in ('cash', 'lives') then
    tx := public.wallet_apply(o.user_id, prod.kind,
      (case prod.kind when 'cash' then prod.cash_amount else prod.lives_amount end) * o.quantity,
      'purchase', prod.name, 'order', 'order:' || o.id, null);
    insert into public.store_transactions (order_id, user_id, kind, wallet_tx_id) values (o.id, o.user_id, 'wallet', tx.id);
  elsif prod.kind = 'unlock' then
    insert into public.account_rewards (user_id, reward_key, source) values (o.user_id, prod.reward_key, 'order:' || o.id)
    on conflict do nothing;
    insert into public.store_transactions (order_id, user_id, kind, detail) values (o.id, o.user_id, 'reward', prod.reward_key);
  end if;
  update public.payment_events set result = 'fulfilled' where id = p_event_id;
  return result;
end $$;

create or replace function public.fail_order(p_event_id text, p_event_type text, p_order uuid, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  insert into public.payment_events (id, event_type, order_id) values (p_event_id, p_event_type, p_order) on conflict (id) do nothing;
  if not found then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  update public.orders set status = case when p_event_type like '%expired%' then 'cancelled' else 'failed' end,
    failure_reason = p_reason where id = p_order and status = 'pending';
  update public.payment_events set result = 'marked ' || p_event_type where id = p_event_id;
  return jsonb_build_object('ok', true);
end $$;

-- A verified refund or lost chargeback: the licence is revoked (its history kept); cash and lives are taken back
-- as far as the balance allows, and any shortfall is recorded on the order's transactions.
create or replace function public.refund_order(p_event_id text, p_event_type text, p_order uuid) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  o public.orders;
  st record;
  orig public.wallet_transactions;
  have bigint;
  take bigint;
  tx public.wallet_transactions;
begin
  insert into public.payment_events (id, event_type, order_id) values (p_event_id, p_event_type, p_order) on conflict (id) do nothing;
  if not found then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  select * into o from public.orders where id = p_order for update;
  if o.id is null or o.status <> 'paid' then
    update public.payment_events set result = 'not refundable' where id = p_event_id;
    return jsonb_build_object('ok', false, 'error', 'not_paid');
  end if;
  update public.orders set status = 'refunded', refunded_at = now() where id = o.id;
  for st in select * from public.store_transactions where order_id = o.id and kind in ('licence', 'wallet') loop
    if st.kind = 'licence' then
      update public.game_licenses set status = 'revoked', revoked_at = now(), revoke_reason = 'order refunded'
       where id = st.license_id and status in ('available', 'reserved', 'redeemed');
      insert into public.license_redemptions (license_id, action, detail) values (st.license_id, 'revoked', 'order refunded');
      insert into public.store_transactions (order_id, user_id, kind, license_id) values (o.id, o.user_id, 'licence_revoked', st.license_id);
    else
      tx := null;
      select * into orig from public.wallet_transactions where id = st.wallet_tx_id;
      select case orig.currency when 'cash' then cash else lives end into have from public.wallets where user_id = orig.user_id;
      take := least(have, orig.amount);
      if take > 0 then
        tx := public.wallet_apply(orig.user_id, orig.currency, -take, 'refund', 'Order refunded', 'order', 'refund:' || o.id || ':' || orig.id, null);
      end if;
      insert into public.store_transactions (order_id, user_id, kind, wallet_tx_id, detail)
      values (o.id, o.user_id, 'wallet_clawback', tx.id, case when take < orig.amount then 'short by ' || (orig.amount - take) end);
    end if;
  end loop;
  update public.payment_events set result = 'refunded' where id = p_event_id;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Policies and grants
-- ---------------------------------------------------------------------------------------------------------------
create policy products_public on public.products for select to anon, authenticated using (active or public.is_admin());
create policy orders_own on public.orders for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy store_tx_own on public.store_transactions for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy payment_events_admin on public.payment_events for select to authenticated using (public.is_admin());

revoke all on public.products, public.orders, public.payment_events, public.store_transactions from anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.orders, public.store_transactions, public.payment_events to authenticated;
grant execute on function public.payments_enabled() to anon, authenticated;
grant execute on function
  public.create_order(uuid, text, text, int), public.attach_checkout_session(uuid, text),
  public.fulfil_order(text, text, uuid, int, text, jsonb), public.fail_order(text, text, uuid, text),
  public.refund_order(text, text, uuid)
to service_role;
