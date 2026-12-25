-- Hard Graft platform, migration 15: buy the game for a friend (Leeko, 25 Dec 2026).
--
-- A gift is a game licence nobody owns yet. The buyer pays (whether or not they own the game themselves) and gets its
-- code to pass on; the friend puts it in on the Activate page or at sign-up, like any other licence, and it's theirs.
--
-- Codes are normally kept only as a hash. A gift's code has to be there when the buyer comes back for it, so it is
-- kept in gift_codes, which nobody can read directly: my_gifts() shows a buyer their own, and the code is wiped the
-- moment the licence is used, refunded or cancelled. A refund cancels the licence, used or not (refund_order).

alter table public.products drop constraint if exists products_kind_check;
alter table public.products add constraint products_kind_check
  check (kind in ('game_licence', 'game_gift', 'cash', 'lives', 'unlock'));

create table if not exists public.gift_codes (
  license_id uuid primary key references public.game_licenses (id),
  order_id uuid not null unique references public.orders (id),
  buyer_id uuid not null references public.profiles (id),
  -- Null once the licence can't be used any more.
  code text,
  created_at timestamptz not null default now()
);
create index if not exists gift_codes_buyer on public.gift_codes (buyer_id, created_at desc);
alter table public.gift_codes enable row level security;
revoke all on public.gift_codes from public, anon, authenticated;

create or replace function public.wipe_gift_code() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status in ('redeemed', 'revoked', 'cancelled') and new.status is distinct from old.status then
    update public.gift_codes set code = null where license_id = new.id;
  end if;
  return new;
end $$;
revoke all on function public.wipe_gift_code() from public, anon, authenticated;
drop trigger if exists game_licenses_wipe_gift on public.game_licenses;
create trigger game_licenses_wipe_gift after update on public.game_licenses
  for each row execute function public.wipe_gift_code();

-- The gifts the caller has bought, newest first: the code while it can still be used, and what became of it. Never
-- who used it.
create or replace function public.my_gifts() returns table (order_id uuid, bought_at timestamptz, status text, code text)
language sql stable security definer set search_path = public, pg_temp as $$
  select g.order_id, g.created_at,
         case l.status when 'redeemed' then 'used' when 'reserved' then 'held' when 'available' then 'ready' else 'cancelled' end,
         case when l.status in ('available', 'reserved') then g.code end
    from public.gift_codes g join public.game_licenses l on l.id = g.license_id
   where g.buyer_id = auth.uid()
   order by g.created_at desc limit 50
$$;
revoke all on function public.my_gifts() from public, anon;
grant execute on function public.my_gifts() to authenticated;

-- The same price as the game, and on sale if the game is.
insert into public.products (id, kind, name, price_pence, needs_account, active, sort)
select 'game-gift', 'game_gift', 'Hard Graft for a friend', price_pence, true, active, 1 from public.products where id = 'game-licence'
on conflict (id) do nothing;

-- fulfil_order as migration 12 has it, plus the gift.
create or replace function public.fulfil_order(
  p_event_id text, p_event_type text, p_order uuid, p_amount_pence int, p_payment_ref text, p_payload jsonb default null
) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  o public.orders;
  prod public.products;
  made record;
  tx public.wallet_transactions;
  seen text;
  outcome jsonb := jsonb_build_object('ok', true);
begin
  insert into public.payment_events (id, event_type, order_id, payload) values (p_event_id, p_event_type, p_order, p_payload)
  on conflict (id) do nothing;
  if not found then
    -- A repeat. Only an event that was refused for a curable reason is looked at again.
    select pe.result into seen from public.payment_events pe where pe.id = p_event_id for update;
    if seen is not null and seen not in ('amount mismatch', 'unknown order') and seen not like 'order %' then
      select * into o from public.orders where id = p_order;
      if o.status = 'paid' and o.failure_reason like 'refund_due%' then
        return jsonb_build_object('ok', true, 'duplicate', true, 'refund_due', true, 'payment_ref', o.provider_payment_ref);
      end if;
      return jsonb_build_object('ok', true, 'duplicate', true);
    end if;
    update public.payment_events set payload = coalesce(p_payload, payload), result = null where id = p_event_id;
  end if;

  select * into o from public.orders where id = p_order for update;
  if o.id is null then
    update public.payment_events set result = 'unknown order' where id = p_event_id;
    return jsonb_build_object('ok', false, 'error', 'unknown_order');
  end if;
  if o.status in ('paid', 'refunded') then
    update public.payment_events set result = 'already ' || o.status where id = p_event_id;
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  if p_amount_pence is distinct from o.amount_pence then
    update public.payment_events set result = 'amount mismatch' where id = p_event_id;
    return jsonb_build_object('ok', false, 'error', 'amount_mismatch');
  end if;
  if exists (select 1 from public.orders where provider_payment_ref = p_payment_ref and id <> o.id) then
    update public.payment_events set result = 'payment already used' where id = p_event_id;
    return jsonb_build_object('ok', false, 'error', 'payment_already_used');
  end if;

  select * into prod from public.products where id = o.product_id;

  -- Paid twice for the game (two checkouts open at once): no second licence, the money goes back.
  if prod.kind = 'game_licence' and o.user_id is not null and public.owns_game(o.user_id) then
    update public.orders set status = 'paid', paid_at = now(), provider_payment_ref = p_payment_ref,
      failure_reason = 'refund_due: already owns the game' where id = o.id;
    update public.payment_events set result = 'refund due: already owned' where id = p_event_id;
    return jsonb_build_object('ok', true, 'refund_due', true, 'payment_ref', p_payment_ref);
  end if;

  update public.orders set status = 'paid', paid_at = now(), provider_payment_ref = p_payment_ref,
    failure_reason = case when o.status = 'pending' then o.failure_reason else 'paid after ' || o.status end
   where id = o.id;

  if prod.kind = 'game_licence' then
    select * into made from public.make_licences(1, 'purchase', null, 'order ' || o.id, o.id);
    if o.user_id is not null then
      update public.game_licenses set status = 'redeemed', owner_id = o.user_id, activated_at = now() where id = made.license_id;
      insert into public.license_redemptions (license_id, user_id, action, detail) values (made.license_id, o.user_id, 'redeemed', 'purchase');
      outcome := outcome || jsonb_build_object('licence', 'redeemed');
    else
      -- Bought before signing up: the code is emailed to redeem.
      outcome := outcome || jsonb_build_object('licence', 'issued', 'code', made.code, 'email', o.email);
    end if;
    insert into public.store_transactions (order_id, user_id, kind, license_id) values (o.id, o.user_id, 'licence', made.license_id);
  elsif prod.kind = 'game_gift' then
    -- A gift: a licence nobody owns yet, its code kept for the buyer to pass on (my_gifts).
    select * into made from public.make_licences(1, 'purchase', null, 'gift, order ' || o.id, o.id);
    insert into public.gift_codes (license_id, order_id, buyer_id, code) values (made.license_id, o.id, o.user_id, made.code);
    insert into public.store_transactions (order_id, user_id, kind, license_id) values (o.id, o.user_id, 'licence', made.license_id);
    outcome := outcome || jsonb_build_object('licence', 'gift');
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
  return outcome;
end $$;
revoke all on function public.fulfil_order(text, text, uuid, int, text, jsonb) from public, anon, authenticated;
grant execute on function public.fulfil_order(text, text, uuid, int, text, jsonb) to service_role;
