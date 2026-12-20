-- Hard Graft platform, migration 9: the game spends from the wallet (platform stage 6, docs/PLATFORM.md, The game
-- and your account). Only the server's game API calls this (service role): it takes cash or lives away, never adds,
-- only for an account with access to the game, at most once per key, and never below zero (wallet_apply).

create or replace function public.game_spend(
  p_user uuid, p_currency text, p_amount bigint, p_reason text, p_key text
) returns public.wallet_transactions
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if p_amount is null or p_amount >= 0 then raise exception 'spend_only' using errcode = '22023'; end if;
  if p_key is null or p_key !~ '^game:[A-Za-z0-9_.:-]{8,80}$' then raise exception 'bad_key' using errcode = '22023'; end if;
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  if not public.has_game_access(p_user) then raise exception 'no_game_access' using errcode = '42501'; end if;
  return public.wallet_apply(p_user, p_currency, p_amount, 'game_spend', left(btrim(p_reason), 120), 'game', p_key, p_user);
end $$;

revoke execute on function public.game_spend(uuid, text, bigint, text, text) from public, anon, authenticated;
grant execute on function public.game_spend(uuid, text, bigint, text, text), public.has_game_access(uuid) to service_role;
