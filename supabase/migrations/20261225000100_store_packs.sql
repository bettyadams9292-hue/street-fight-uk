-- Hard Graft platform, migration 14: the Store's packs match Leeko's pack art (25 Dec 2026).
--
-- New: £25,000, £100,000 and £250,000 cash, and three lives. Each is switched on or off the same as the £10,000 pack
-- (or the one-life pack) is now, so this doesn't open or close the Store. The £150,000 and £500,000 packs come off
-- sale but stay in the table: past orders point at them. cash_amount includes the extra shown on the card, as before
-- (website/src/data/store.ts). Safe to run twice.

insert into public.products (id, kind, name, price_pence, cash_amount, lives_amount, needs_account, active, sort) values
  ('cash-25k', 'cash', 'Launderette money', 199, 25000, 0, true, coalesce((select active from public.products where id = 'cash-10k'), false), 11),
  ('cash-100k', 'cash', 'High Street money', 699, 115000, 0, true, coalesce((select active from public.products where id = 'cash-10k'), false), 13),
  ('cash-250k', 'cash', 'Own the lot', 1499, 300000, 0, true, coalesce((select active from public.products where id = 'cash-10k'), false), 14),
  ('lives-3', 'lives', 'Best of three', 129, 0, 3, true, coalesce((select active from public.products where id = 'lives-1'), false), 21)
on conflict (id) do nothing;

-- The names on the Store page.
update public.products set name = 'Head start' where id = 'cash-10k';
update public.products set name = 'Chippy money', sort = 12 where id = 'cash-50k';
update public.products set name = 'Boss fight', sort = 22 where id = 'lives-5';
update public.products set name = 'Big night out', sort = 23 where id = 'lives-12';
update public.products set active = false, sort = 90, updated_at = now() where id in ('cash-150k', 'cash-500k');
