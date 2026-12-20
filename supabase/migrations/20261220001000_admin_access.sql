-- Hard Graft platform, migration 10: admins get their rights however the order of events went, and moderators can
-- close a report without removing the post.
--
-- Until now an allow-listed email became an admin only at the moment it was verified. An account that was already
-- verified when its email was added to admin_allowlist (or verified before migration 1's hook existed) never got
-- the role, so /admin said "Not found" to it. Adding or changing an allow-list row now grants the role to an
-- account that's already verified, and this migration grants it to any that were missed.

create or replace function public.grant_allowlisted(p_email text) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  n int := 0;
  r record;
begin
  for r in
    select u.id, a.role from auth.users u
      join public.admin_allowlist a on a.email = lower(u.email)
      join public.profiles p on p.id = u.id
     where u.email_confirmed_at is not null and (p_email is null or a.email = lower(p_email))
       and not public.has_role(u.id, a.role)
  loop
    insert into public.user_roles (user_id, role) values (r.id, r.role) on conflict do nothing;
    insert into public.audit_logs (actor_id, actor_username, target_user_id, action, after, reason)
    values (null, 'system', r.id, 'role.bootstrap', jsonb_build_object('role', r.role), 'verified allow-listed email');
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.on_allowlist_change() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.grant_allowlisted(new.email);
  return new;
end $$;

drop trigger if exists allowlist_grants on public.admin_allowlist;
create trigger allowlist_grants after insert or update on public.admin_allowlist
  for each row execute function public.on_allowlist_change();

select public.grant_allowlisted(null);

-- Close a report as dealt with (the post stays). Staff only, logged.
create or replace function public.mod_resolve_report(p_report uuid, reason text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_staff();
  post uuid;
begin
  perform public.require_reason(reason);
  update public.forum_reports set resolved_at = now(), resolved_by = who
   where id = p_report and resolved_at is null returning post_id into post;
  if post is null then raise exception 'no_such_report' using errcode = '22023'; end if;
  perform public.write_audit('forum.report_closed', null, null, jsonb_build_object('post', post, 'report', p_report), reason);
end $$;

revoke execute on function public.grant_allowlisted(text), public.on_allowlist_change() from public, anon, authenticated;
revoke execute on function public.mod_resolve_report(uuid, text) from public, anon;
grant execute on function public.mod_resolve_report(uuid, text) to authenticated;
