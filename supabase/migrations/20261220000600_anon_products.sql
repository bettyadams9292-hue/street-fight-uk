-- Hard Graft platform, migration 6: visitors can read the store.
--
-- products_public (migration 4) lets anyone see active products, or every product if they're an admin. Visitors
-- (anon) couldn't run is_admin(), so reading the catalogue errored as soon as a row was inactive. is_admin() only
-- ever answers about the caller, and for a visitor that's always false, so it's safe to let them run it.

grant execute on function public.is_admin() to anon;
