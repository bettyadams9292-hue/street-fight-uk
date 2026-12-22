-- Hard Graft platform, migration 12: one order per purchase, and a payment that can never be lost.
--
-- Why (22 Dec 2026, the first test purchase showed several purchases for one licence): /api/checkout made a new
-- pending order on every click of Buy, before Stripe was asked for a checkout page. A click that failed to open the
-- checkout (every click, before #235's tax code) or a checkout left and opened again left one more pending order,
-- and Your account listed every order, pending ones too. Now:
--   * the checkout sends you back to the checkout you already have open, or closes the old one (Stripe's expire)
--     and cancels its order (pending_orders_for, cancel_order); a checkout that won't open cancels its order;
--   * Your account and the control centre list only orders that were paid (or refunded);
--   * Stripe's word that a session was paid always wins: an order cancelled here but paid on Stripe in a tab left
--     open is still fulfilled, never stuck (guard_order, fulfil_order);
--   * a second licence for an account that already owns the game isn't made into a code nobody can see: the order
--     is marked refund due and the webhook gives the money back (fulfil_order's refund_due);
--   * an event that was refused for a reason that a fix can cure (an amount Stripe reported differently, an order
--     we hadn't got yet) is tried again when Stripe sends it again, instead of being ignored as a repeat;
--   * no two orders can claim the same Stripe payment (orders_payment_ref_once);
--   * a partial refund changes nothing by itself but is noted against its order for an admin (note_payment_event).
-- Nothing here deletes a row. The code works with or without this migration (checkout.js treats the new functions
-- as optional), so it can be applied after the deploy.

-- ---------------------------------------------------------------------------------------------------------------
-- Status: a payment Stripe confirms may settle an order we'd cancelled (a checkout left open in another tab).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.guard_order() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then raise exception 'orders are never deleted' using errcode = '42501'; end if;
  if new.status <> old.status and not (
       (old.status = 'pending' and new.status in ('paid', 'failed', 'cancelled'))
    or (old.status in ('cancelled', 'failed') and new.status = 'paid')
    or (old.status = 'paid' and new.status = 'refunded')
  ) then
    raise exception 'order cannot go from % to %', old.status, new.status using errcode = '42501';
  end if;
  if new.status = 'paid' and new.paid_at is null then
    raise exception 'a paid order needs paid_at' using errcode = '23514';
  end if;
  return new;
end $$;

-- One Stripe payment, one order.
create unique index if not exists orders_payment_ref_once on public.orders (provider_payment_ref)
  where provider_payment_ref is not null;

-- ---------------------------------------------------------------------------------------------------------------
-- Server-only: the checkout's housekeeping.
-- ---------------------------------------------------------------------------------------------------------------
-- The buyer's orders for this product still waiting for payment, newest first (the checkout reuses or closes them).
create or replace function public.pending_orders_for(p_user uuid, p_product text) returns setof public.orders
language sql stable security definer set search_path = public, pg_temp as $$
  select * from public.orders
   where user_id = p_user and product_id = p_product and status = 'pending'
   order by created_at desc limit 20
$$;

-- A pending order nobody will pay: its checkout never opened, or a newer one replaced it. True if it was cancelled.
create or replace function public.cancel_order(p_order uuid, p_reason text) returns boolean
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  update public.orders set status = 'cancelled', failure_reason = left(coalesce(p_reason, 'cancelled'), 200)
   where id = p_order and status = 'pending';
  return found;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- fulfil_order, again: the same signature and the same deliveries as migration 4, plus the four rules above.
-- ---------------------------------------------------------------------------------------------------------------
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

-- A Stripe event that needs a person (a partial refund): kept with its order so the control centre shows it.
create or replace function public.note_payment_event(p_event_id text, p_event_type text, p_payment_ref text, p_note text) returns void
language sql volatile security definer set search_path = public, pg_temp as $$
  insert into public.payment_events (id, event_type, order_id, result)
  values (p_event_id, p_event_type, (select id from public.orders where provider_payment_ref = p_payment_ref limit 1), left(p_note, 200))
  on conflict (id) do nothing
$$;

revoke all on function public.pending_orders_for(uuid, text), public.cancel_order(uuid, text),
  public.note_payment_event(text, text, text, text) from public, anon, authenticated;
revoke all on function public.fulfil_order(text, text, uuid, int, text, jsonb) from public, anon, authenticated;
grant execute on function public.pending_orders_for(uuid, text), public.cancel_order(uuid, text), public.note_payment_event(text, text, text, text),
  public.fulfil_order(text, text, uuid, int, text, jsonb) to service_role;
