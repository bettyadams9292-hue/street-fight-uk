-- Hard Graft platform, migration 8: a licence code typed at sign-up, and quicker policies.
--
-- 1. claim_licence_at_signup. With Confirm email on, a new account has no session until its email is verified, so
--    the sign-up page can't call redeem_licence. This holds the code for that account (reserve_licence_for_signup,
--    migration 2) and lets the sign-up page call it with only the public key, but only for an account made in the
--    last 30 minutes whose email isn't verified yet. It never redeems for someone else: the hold turns into
--    ownership only when that account's owner clicks their verification link. Wrong codes count against that
--    account's 10 an hour, as everywhere else.
-- 2. The ten "own rows" policies read auth.uid() once per query instead of once per row (Supabase advisor 0003).
--    Same rules, same results.

create or replace function public.claim_licence_at_signup(p_user uuid, code text) returns jsonb
language plpgsql volatile security definer set search_path = public, auth, pg_temp as $$
begin
  if not exists (select 1 from auth.users u join public.profiles p on p.id = u.id
                 where u.id = p_user and u.email_confirmed_at is null and p.created_at > now() - interval '30 minutes') then
    return jsonb_build_object('ok', false, 'error', 'too_late');
  end if;
  return public.reserve_licence_for_signup(p_user, code);
end $$;

grant execute on function public.claim_licence_at_signup(uuid, text) to anon, authenticated;

drop policy profiles_own on public.profiles;
create policy profiles_own on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
drop policy profiles_avatar on public.profiles;
create policy profiles_avatar on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select public.is_active())) with check (id = (select auth.uid()));
drop policy roles_own on public.user_roles;
create policy roles_own on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy redemptions_own on public.license_redemptions;
create policy redemptions_own on public.license_redemptions for select to authenticated
  using (user_id = (select auth.uid()));
drop policy wallets_own on public.wallets;
create policy wallets_own on public.wallets for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy wallet_tx_own on public.wallet_transactions;
create policy wallet_tx_own on public.wallet_transactions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy rewards_own on public.account_rewards;
create policy rewards_own on public.account_rewards for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy promo_red_own on public.promotional_code_redemptions;
create policy promo_red_own on public.promotional_code_redemptions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy orders_own on public.orders;
create policy orders_own on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy store_tx_own on public.store_transactions;
create policy store_tx_own on public.store_transactions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
