-- Hard Graft platform, migration 5: the forum on the central accounts, and the admin account tools.
--
-- Forum: anyone reads the public boards; signed-in, active members post where the board allows; the Owners'
-- Lounge is read and written only by accounts that own the game; staff-only boards take threads from staff;
-- moderators and admins pin, lock and remove. Suspended accounts read but can't post. All writes go through the
-- forum_* functions, which apply those rules and a rate limit.

create table public.forum_categories (
  id text primary key check (id ~ '^[a-z0-9-]{2,32}$'),
  name text not null,
  about text,
  group_name text not null,
  sort int not null default 0,
  staff_only boolean not null default false,
  owners_only boolean not null default false
);
alter table public.forum_categories enable row level security;

-- The boards in website/src/community/store.ts (GROUPS), plus the Owners' Lounge.
insert into public.forum_categories (id, name, group_name, sort, staff_only, owners_only) values
  ('general', 'General Discussion', 'General', 10, false, false),
  ('introductions', 'Introductions', 'General', 11, false, false),
  ('chat', 'Community Chat', 'General', 12, false, false),
  ('owners', 'Owners'' Lounge', 'General', 13, false, true),
  ('gameplay', 'Gameplay Discussion', 'Game Discussion', 20, false, false),
  ('tips', 'Tips & Tricks', 'Game Discussion', 21, false, false),
  ('progression', 'Characters & Progression', 'Game Discussion', 22, false, false),
  ('locations', 'Locations & Exploration', 'Game Discussion', 23, false, false),
  ('suggestions', 'Suggestions & Ideas', 'Feedback', 30, false, false),
  ('features', 'Feature Requests', 'Feedback', 31, false, false),
  ('bugs', 'Bug Reports', 'Feedback', 32, false, false),
  ('improvements', 'Improvements', 'Feedback', 33, false, false),
  ('multiplayer', 'Multiplayer Discussion', 'Hard Graft Online', 40, false, false),
  ('server-news', 'Server News', 'Hard Graft Online', 41, true, false),
  ('battles', 'Player Battles', 'Hard Graft Online', 42, false, false),
  ('crews', 'Crews & Rivalries', 'Hard Graft Online', 43, false, false),
  ('announcements', 'Official Announcements', 'Announcements', 50, true, false),
  ('dev-updates', 'Development Updates', 'Announcements', 51, true, false),
  ('patch-notes', 'Patch Notes', 'Announcements', 52, true, false),
  ('events', 'Events', 'Announcements', 53, true, false);

create table public.forum_threads (
  id uuid primary key default gen_random_uuid(),
  category_id text not null references public.forum_categories (id),
  author_id uuid not null references public.profiles (id),
  title text not null check (length(btrim(title)) between 3 and 120),
  pinned boolean not null default false,
  locked boolean not null default false,
  removed boolean not null default false,
  created_at timestamptz not null default now(),
  last_post_at timestamptz not null default now(),
  reply_count int not null default 0
);
create index forum_threads_category on public.forum_threads (category_id, pinned desc, last_post_at desc);
alter table public.forum_threads enable row level security;

create table public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.forum_threads (id),
  author_id uuid not null references public.profiles (id),
  body text not null check (length(btrim(body)) between 1 and 10000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted boolean not null default false,
  removed boolean not null default false,
  removed_by uuid references public.profiles (id)
);
create index forum_posts_thread on public.forum_posts (thread_id, created_at);
create index forum_posts_author on public.forum_posts (author_id, created_at desc);
alter table public.forum_posts enable row level security;

create table public.forum_reactions (
  post_id uuid not null references public.forum_posts (id),
  user_id uuid not null references public.profiles (id) on delete cascade,
  reaction text not null check (reaction in ('respect', 'laugh', 'fire')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, reaction)
);
alter table public.forum_reactions enable row level security;

create table public.forum_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.forum_posts (id),
  reporter_id uuid not null references public.profiles (id),
  reason text not null check (length(btrim(reason)) between 3 and 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id),
  constraint one_report_each unique (post_id, reporter_id)
);
alter table public.forum_reports enable row level security;

create or replace function public.can_read_category(cat text, uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.forum_categories c where c.id = cat
                 and (not c.owners_only or public.has_game_access(uid) or public.is_staff(uid)))
$$;

-- Can the caller read this board? (Policies use this; the form above is internal.)
create or replace function public.can_read_category(cat text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$ select public.can_read_category(cat, auth.uid()) $$;

create or replace function public.forum_can_write(uid uuid) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not public.is_active(uid) then raise exception 'account_restricted' using errcode = '42501'; end if;
  if not public.email_verified(uid) then raise exception 'email_not_verified' using errcode = '42501'; end if;
  if not public.is_staff(uid) and (select count(*) from public.forum_posts
      where author_id = uid and created_at > now() - interval '10 minutes') >= 10 then
    raise exception 'rate_limited' using errcode = '42501';
  end if;
end $$;

create or replace function public.forum_create_thread(p_category text, p_title text, p_body text) returns uuid
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  cat public.forum_categories;
  t uuid;
begin
  perform public.forum_can_write(uid);
  select * into cat from public.forum_categories where id = p_category;
  if cat.id is null or not public.can_read_category(cat.id, uid) then raise exception 'no_such_board' using errcode = '42501'; end if;
  if cat.staff_only and not public.is_staff(uid) then raise exception 'staff_only' using errcode = '42501'; end if;
  insert into public.forum_threads (category_id, author_id, title) values (cat.id, uid, btrim(p_title)) returning id into t;
  insert into public.forum_posts (thread_id, author_id, body) values (t, uid, p_body);
  return t;
end $$;

create or replace function public.forum_reply(p_thread uuid, p_body text) returns uuid
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  th public.forum_threads;
  p uuid;
begin
  perform public.forum_can_write(uid);
  select * into th from public.forum_threads where id = p_thread for update;
  if th.id is null or th.removed or not public.can_read_category(th.category_id, uid) then
    raise exception 'no_such_thread' using errcode = '42501';
  end if;
  if th.locked and not public.is_staff(uid) then raise exception 'thread_locked' using errcode = '42501'; end if;
  insert into public.forum_posts (thread_id, author_id, body) values (th.id, uid, p_body) returning id into p;
  update public.forum_threads set reply_count = reply_count + 1, last_post_at = now() where id = th.id;
  return p;
end $$;

create or replace function public.forum_edit_post(p_post uuid, p_body text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
begin
  perform public.forum_can_write(uid);
  update public.forum_posts set body = p_body, edited_at = now()
   where id = p_post and author_id = uid and not removed and not deleted;
  if not found then raise exception 'not_your_post' using errcode = '42501'; end if;
end $$;

create or replace function public.forum_delete_post(p_post uuid) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null or not public.is_active(uid) then raise exception 'account_restricted' using errcode = '42501'; end if;
  update public.forum_posts set deleted = true, edited_at = now() where id = p_post and author_id = uid and not deleted;
  if not found then raise exception 'not_your_post' using errcode = '42501'; end if;
end $$;

-- Toggles: reacting again takes it back. Returns whether it's now on.
create or replace function public.forum_react(p_post uuid, p_reaction text) returns boolean
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  cat text;
begin
  if uid is null or not public.is_active(uid) then raise exception 'account_restricted' using errcode = '42501'; end if;
  select t.category_id into cat from public.forum_posts p join public.forum_threads t on t.id = p.thread_id
   where p.id = p_post and not p.removed and not t.removed;
  if cat is null or not public.can_read_category(cat, uid) then raise exception 'no_such_post' using errcode = '42501'; end if;
  delete from public.forum_reactions where post_id = p_post and user_id = uid and reaction = p_reaction;
  if found then return false; end if;
  insert into public.forum_reactions (post_id, user_id, reaction) values (p_post, uid, p_reaction);
  return true;
end $$;

create or replace function public.forum_report(p_post uuid, p_reason text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null or not public.is_active(uid) then raise exception 'account_restricted' using errcode = '42501'; end if;
  insert into public.forum_reports (post_id, reporter_id, reason) values (p_post, uid, btrim(p_reason))
  on conflict (post_id, reporter_id) do nothing;
end $$;

-- Moderation (moderators and admins), each logged.
create or replace function public.require_staff() returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  who uuid := auth.uid();
begin
  if who is null or not public.is_staff(who) or not public.is_active(who) then raise exception 'not allowed' using errcode = '42501'; end if;
  return who;
end $$;

create or replace function public.mod_thread(p_thread uuid, p_pinned boolean, p_locked boolean, p_removed boolean, reason text default null)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_staff();
  th public.forum_threads;
begin
  select * into th from public.forum_threads where id = p_thread for update;
  if th.id is null then raise exception 'no_such_thread' using errcode = '22023'; end if;
  update public.forum_threads set pinned = coalesce(p_pinned, pinned), locked = coalesce(p_locked, locked),
    removed = coalesce(p_removed, removed) where id = th.id;
  perform public.write_audit('forum.thread', th.author_id,
    jsonb_build_object('thread', th.id, 'pinned', th.pinned, 'locked', th.locked, 'removed', th.removed),
    jsonb_build_object('thread', th.id, 'pinned', coalesce(p_pinned, th.pinned), 'locked', coalesce(p_locked, th.locked),
                       'removed', coalesce(p_removed, th.removed)), reason);
end $$;

create or replace function public.mod_remove_post(p_post uuid, p_removed boolean, reason text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_staff();
  author uuid;
begin
  perform public.require_reason(reason);
  update public.forum_posts set removed = p_removed, removed_by = case when p_removed then who end
   where id = p_post returning author_id into author;
  if author is null then raise exception 'no_such_post' using errcode = '22023'; end if;
  update public.forum_reports set resolved_at = now(), resolved_by = who where post_id = p_post and resolved_at is null;
  perform public.write_audit(case when p_removed then 'forum.remove' else 'forum.restore' end, author,
    null, jsonb_build_object('post', p_post), reason);
end $$;

-- What readers see: their own deleted and removed posts' text is blanked for everyone but staff.
-- The view runs as its owner (so it can read body, which isn't granted), so it repeats the read rule itself.
create view public.forum_post_view as
  select p.id, p.thread_id, p.author_id, p.created_at, p.edited_at, p.deleted, p.removed,
         case when (p.deleted or p.removed) and not public.is_staff() then null else p.body end as body
  from public.forum_posts p
  join public.forum_threads t on t.id = p.thread_id
  where (not t.removed or public.is_staff()) and public.can_read_category(t.category_id);

create policy forum_categories_read on public.forum_categories for select to anon, authenticated using (true);
create policy forum_threads_read on public.forum_threads for select to anon, authenticated
  using ((not removed or public.is_staff()) and public.can_read_category(category_id));
create policy forum_posts_read on public.forum_posts for select to anon, authenticated
  using (exists (select 1 from public.forum_threads t where t.id = thread_id
                 and (not t.removed or public.is_staff()) and public.can_read_category(t.category_id)));
create policy forum_reactions_read on public.forum_reactions for select to anon, authenticated
  using (exists (select 1 from public.forum_posts p join public.forum_threads t on t.id = p.thread_id
                 where p.id = post_id and public.can_read_category(t.category_id)));
create policy forum_reports_staff on public.forum_reports for select to authenticated using (public.is_staff());

revoke all on public.forum_categories, public.forum_threads, public.forum_posts, public.forum_reactions,
  public.forum_reports from anon, authenticated;
grant select on public.forum_categories, public.forum_threads, public.forum_reactions to anon, authenticated;
-- Posts are read through forum_post_view, which blanks deleted and removed text; the body column isn't granted.
grant select (id, thread_id, author_id, created_at, edited_at, deleted, removed) on public.forum_posts to anon, authenticated;
grant select on public.forum_reports to authenticated;
revoke all on public.forum_post_view from anon, authenticated;
grant select on public.forum_post_view to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Admin: accounts
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.admin_search_users(p_query text default null, p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, username text, email text, email_verified boolean, status text, roles text[], owns_game boolean,
  cash bigint, lives int, created_at timestamptz, last_login_at timestamptz
)
language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare
  q text := lower(btrim(coalesce(p_query, '')));
begin
  perform public.require_admin();
  return query
    select p.id, p.username, u.email::text, u.email_confirmed_at is not null, p.status,
           coalesce((select array_agg(r.role order by r.role) from public.user_roles r where r.user_id = p.id), '{}'),
           public.owns_game(p.id), coalesce(w.cash, 0), coalesce(w.lives, 0), p.created_at, p.last_login_at
      from public.profiles p
      join auth.users u on u.id = p.id
      left join public.wallets w on w.user_id = p.id
     where q = '' or p.username_norm like '%' || q || '%' or lower(u.email) like '%' || q || '%' or p.id::text = q
     order by p.created_at desc
     limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

create or replace function public.admin_user_detail(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
begin
  perform public.require_admin();
  return (
    select jsonb_build_object(
      'profile', to_jsonb(p),
      'email', u.email,
      'email_verified', u.email_confirmed_at is not null,
      'roles', coalesce((select jsonb_agg(r.role) from public.user_roles r where r.user_id = p.id), '[]'::jsonb),
      'wallet', (select to_jsonb(w) from public.wallets w where w.user_id = p.id),
      'licence', (select jsonb_build_object('id', l.id, 'hint', l.code_hint, 'status', l.status, 'source', l.source,
                    'activated_at', l.activated_at, 'order_id', l.order_id)
                  from public.game_licenses l where l.owner_id = p.id order by l.activated_at desc nulls last limit 1),
      'transactions', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at desc)
                       from (select * from public.wallet_transactions where user_id = p.id order by created_at desc limit 100) t), '[]'::jsonb),
      'orders', coalesce((select jsonb_agg(to_jsonb(o) order by o.created_at desc)
                 from (select * from public.orders where user_id = p.id order by created_at desc limit 100) o), '[]'::jsonb),
      'promos', coalesce((select jsonb_agg(jsonb_build_object('code', c.code, 'at', r.created_at, 'cash', r.cash, 'lives', r.lives))
                 from public.promotional_code_redemptions r join public.promotional_codes c on c.id = r.code_id
                 where r.user_id = p.id), '[]'::jsonb),
      'audit', coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc)
                from (select * from public.audit_logs where target_user_id = p.id order by created_at desc limit 100) a), '[]'::jsonb)
    )
    from public.profiles p join auth.users u on u.id = p.id where p.id = p_user
  );
end $$;

create or replace function public.admin_set_account_status(p_user uuid, p_status text, reason text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_admin();
  was text;
begin
  perform public.require_reason(reason);
  if p_status not in ('active', 'suspended') then raise exception 'status must be active or suspended' using errcode = '22023'; end if;
  if p_user = who then raise exception 'you can''t change your own status' using errcode = '42501'; end if;
  select status into was from public.profiles where id = p_user for update;
  if not found then raise exception 'no such account' using errcode = '22023'; end if;
  update public.profiles set status = p_status, status_reason = case when p_status = 'suspended' then reason end where id = p_user;
  perform public.write_audit('account.status', p_user, jsonb_build_object('status', was), jsonb_build_object('status', p_status), reason);
end $$;

create or replace function public.admin_set_role(p_user uuid, p_role text, p_grant boolean, reason text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  who uuid := public.require_admin();
begin
  perform public.require_reason(reason);
  if p_role not in ('admin', 'moderator') then raise exception 'role must be admin or moderator' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'no such account' using errcode = '22023'; end if;
  if p_grant then
    insert into public.user_roles (user_id, role, granted_by) values (p_user, p_role, who) on conflict do nothing;
  else
    if p_user = who and p_role = 'admin' then raise exception 'you can''t remove your own admin role' using errcode = '42501'; end if;
    delete from public.user_roles where user_id = p_user and role = p_role;
  end if;
  perform public.write_audit(case when p_grant then 'role.grant' else 'role.remove' end, p_user, null,
    jsonb_build_object('role', p_role), reason);
end $$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'verified', (select count(*) from auth.users u join public.profiles p on p.id = u.id where u.email_confirmed_at is not null),
    'active', (select count(*) from public.profiles where status = 'active'),
    'suspended', (select count(*) from public.profiles where status = 'suspended'),
    'licensed', (select count(*) from public.game_licenses where status = 'redeemed'),
    'unlicensed', (select count(*) from public.profiles p where not public.owns_game(p.id)),
    'licences_available', (select count(*) from public.game_licenses where status = 'available'),
    'licences_reserved', (select count(*) from public.game_licenses where status = 'reserved'),
    'licences_redeemed', (select count(*) from public.game_licenses where status = 'redeemed'),
    'licences_revoked', (select count(*) from public.game_licenses where status = 'revoked'),
    'licences_paid', (select count(*) from public.game_licenses where source = 'purchase'),
    'licences_complimentary', (select count(*) from public.game_licenses where source = 'complimentary'),
    'licences_test', (select count(*) from public.game_licenses where source = 'test'),
    'cash_in_circulation', (select coalesce(sum(cash), 0) from public.wallets),
    'lives_in_circulation', (select coalesce(sum(lives), 0) from public.wallets),
    'payments_enabled', public.payments_enabled(),
    'recent_users', coalesce((select jsonb_agg(x) from (select id, username, created_at from public.profiles
                     order by created_at desc limit 10) x), '[]'::jsonb),
    'recent_orders', coalesce((select jsonb_agg(x) from (select id, product_id, status, amount_pence, created_at from public.orders
                      order by created_at desc limit 10) x), '[]'::jsonb),
    'recent_redemptions', coalesce((select jsonb_agg(x) from (select r.license_id, p.username, r.created_at
                           from public.license_redemptions r left join public.profiles p on p.id = r.user_id
                           where r.action = 'redeemed' order by r.created_at desc limit 10) x), '[]'::jsonb),
    'recent_wallet', coalesce((select jsonb_agg(x) from (select t.id, p.username, t.currency, t.amount, t.kind, t.reason, t.created_at
                      from public.wallet_transactions t join public.profiles p on p.id = t.user_id
                      order by t.created_at desc limit 10) x), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_audit(p_limit int default 100, p_offset int default 0, p_action text default null)
returns setof public.audit_logs
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.require_admin();
  return query select * from public.audit_logs where p_action is null or action like p_action || '%'
    order by created_at desc limit least(greatest(p_limit, 1), 500) offset greatest(p_offset, 0);
end $$;

grant execute on function
  public.can_read_category(text), public.forum_create_thread(text, text, text), public.forum_reply(uuid, text),
  public.forum_edit_post(uuid, text), public.forum_delete_post(uuid), public.forum_react(uuid, text),
  public.forum_report(uuid, text), public.mod_thread(uuid, boolean, boolean, boolean, text),
  public.mod_remove_post(uuid, boolean, text),
  public.admin_search_users(text, int, int), public.admin_user_detail(uuid), public.admin_set_account_status(uuid, text, text),
  public.admin_set_role(uuid, text, boolean, text), public.admin_overview(), public.admin_audit(int, int, text)
to authenticated;
grant execute on function public.can_read_category(text), public.has_game_access() to anon;
