-- Hard Graft platform, migration 7: pin search_path on the small helpers (Supabase advisor 0011).
--
-- The security definer functions already pin theirs. These eight run as the caller and only use built-ins, but a
-- fixed search_path means nobody can change what a name inside them resolves to.

alter function public.normalise_username(text) set search_path = pg_catalog, pg_temp;
alter function public.forbid_change() set search_path = pg_catalog, pg_temp;
alter function public.require_reason(text) set search_path = pg_catalog, pg_temp;
alter function public.guard_licence() set search_path = pg_catalog, pg_temp;
alter function public.licence_body(text) set search_path = pg_catalog, pg_temp;
alter function public.licence_hash(text) set search_path = pg_catalog, pg_temp;
alter function public.format_licence(text) set search_path = pg_catalog, pg_temp;
alter function public.guard_order() set search_path = pg_catalog, pg_temp;
