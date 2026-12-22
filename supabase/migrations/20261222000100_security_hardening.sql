-- Hard Graft platform, migration 11: close a small window the security review found (docs/SECURITY.md).
--
-- app_settings was readable straight from the API by anyone (it holds only payments_enabled). Nothing in the site
-- or the game reads the table: the store and the control centre ask payments_enabled(), which runs as its owner
-- and keeps working. So the table goes back to closed, like every other internal table.
-- (has_role(uuid, text) stays callable by visitors: the forum's profile_cards view calls it as the reader, and
-- it only says what the forum's role badges already show.)
--
-- Safe to apply at any time; safe to leave unapplied (nothing in the code depends on it).

drop policy if exists settings_read on public.app_settings;
revoke all on public.app_settings from anon, authenticated;
