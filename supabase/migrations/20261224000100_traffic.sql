-- Hard Graft platform, migration 13: how busy the site and the game are, for the control centre's Traffic page
-- (docs/PLATFORM.md, Traffic).
--
-- The browser calls traffic_ping when a page opens and every 45 seconds while it's showing. Kept: the page's path, the
-- name of the site that linked here, phone / tablet / computer, and whether the visitor was logged in (yes or no).
-- Never kept: who they are, their account, IP address or browser. The visit id is a random number that lives only in
-- the open page's memory (no cookie, nothing stored on the device), so nobody can be followed from one visit to the
-- next. Everything is deleted after 90 days. Staff aren't counted.
--
-- Anyone can call traffic_ping, as with any visitor counter, so the numbers are a guide, not accounts: it only takes
-- well-formed values, and hourly limits stop it being used to fill the database.

create table public.traffic_visits (
  id uuid primary key,
  started_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  path text not null,                         -- the page they're on now
  source text,                                -- the site that linked here; null: typed in, a bookmark or an app
  device text not null check (device in ('phone', 'tablet', 'computer')),
  member boolean not null default false,      -- logged in at any point in the visit
  game boolean not null default false,        -- the game at /play, not the website
  continued boolean not null default false,   -- a reload, or back from the game: the same person carrying on
  views int not null default 1
);
create index traffic_visits_started on public.traffic_visits (started_at);
create index traffic_visits_seen on public.traffic_visits (last_seen);

create table public.traffic_views (
  id bigint generated always as identity primary key,
  visit_id uuid not null references public.traffic_visits (id) on delete cascade,
  at timestamptz not null default now(),
  path text not null
);
create index traffic_views_at on public.traffic_views (at);
create index traffic_views_visit on public.traffic_views (visit_id);

alter table public.traffic_visits enable row level security;
alter table public.traffic_views enable row level security;
revoke all on public.traffic_visits, public.traffic_views from anon, authenticated;

-- One call from an open page. p_view: a page was opened (false: still here). Anything odd is ignored quietly: a
-- visitor should never see an error because of the counter.
create or replace function public.traffic_ping(
  p_visit uuid, p_path text, p_view boolean, p_device text, p_source text, p_continued boolean
) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  in_game boolean := p_path = '/play';
  made int;
begin
  if p_visit is null or p_path is null or p_path !~ '^/[A-Za-z0-9/_.-]{0,119}$' or p_path ~ '^/admin(/|$)'
     or p_device is null or p_device not in ('phone', 'tablet', 'computer') or public.is_staff() then
    return;
  end if;

  update public.traffic_visits
     set last_seen = now(), path = p_path, member = member or auth.uid() is not null,
         views = views + case when p_view and views < 300 then 1 else 0 end
   where id = p_visit and game = in_game and started_at > now() - interval '24 hours';
  get diagnostics made = row_count;

  if made = 0 then
    if p_view is not true then return; end if;
    if (select count(*) from public.traffic_visits where started_at > now() - interval '1 hour') >= 3000 then return; end if;
    insert into public.traffic_visits (id, path, source, device, member, game, continued)
    values (p_visit, p_path, case when lower(p_source) ~ '^[a-z0-9.-]{1,80}$' then lower(p_source) end, p_device,
            auth.uid() is not null, in_game, coalesce(p_continued, false))
    on conflict do nothing;
    get diagnostics made = row_count;
    if made = 0 then return; end if;
    -- Now and then a new visit also clears out what's past its 90 days.
    if random() < 0.02 then
      delete from public.traffic_visits where started_at < now() - interval '90 days';
    end if;
  end if;

  if p_view and not in_game
     and (select count(*) from public.traffic_views where visit_id = p_visit) < 300
     and (select count(*) from public.traffic_views where at > now() - interval '1 hour') < 20000 then
    insert into public.traffic_views (visit_id, path) values (p_visit, p_path);
  end if;
end $$;

-- Everything the Traffic page shows, for the last 24 hours, 7 days or 30 days. Days are London days. The "before"
-- numbers are the same length of time just before, so a part-finished day is never set against a whole one.
create or replace function public.admin_traffic(p_range text default '24h') returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  tz constant text := 'Europe/London';
  hourly boolean := p_range = '24h';
  n int;
  since timestamptz;
  before timestamptz;
  live timestamptz := now() - interval '2 minutes';
begin
  perform public.require_admin();
  n := case p_range when '24h' then 24 when '7d' then 7 when '30d' then 30 end;
  if n is null then raise exception 'unknown range' using errcode = '22023'; end if;
  since := case when hourly then date_trunc('hour', now()) - interval '23 hours'
                else (date_trunc('day', now() at time zone tz) - make_interval(days => n - 1)) at time zone tz end;
  before := since - (now() - since);

  return jsonb_build_object(
    'range', p_range,
    'since', since,
    'counting_since', (select min(started_at) from public.traffic_visits),
    'comparable', coalesce((select min(started_at) from public.traffic_visits) <= before, false),
    'now', (select jsonb_build_object(
        'site', count(*) filter (where not game), 'game', count(*) filter (where game), 'members', count(*) filter (where member))
      from public.traffic_visits where last_seen > live),
    'now_pages', coalesce((select jsonb_agg(x) from (select path as name, count(*) as n from public.traffic_visits
      where last_seen > live group by path order by n desc, path limit 8) x), '[]'::jsonb),
    'visits', (select count(*) from public.traffic_visits where started_at >= since and not game and not continued),
    'visits_before', (select count(*) from public.traffic_visits where started_at >= before and started_at < since and not game and not continued),
    'games', (select count(*) from public.traffic_visits where started_at >= since and game and not continued),
    'games_before', (select count(*) from public.traffic_visits where started_at >= before and started_at < since and game and not continued),
    'views', (select count(*) from public.traffic_views where at >= since),
    'views_before', (select count(*) from public.traffic_views where at >= before and at < since),
    'series', (
      with slots as (
        select g as at, g + interval '1 hour' as until
          from generate_series(since, date_trunc('hour', now()), interval '1 hour') g where hourly
        union all
        select d at time zone tz, (d + interval '1 day') at time zone tz
          from generate_series(since at time zone tz, date_trunc('day', now() at time zone tz), interval '1 day') d where not hourly
      )
      select jsonb_agg(jsonb_build_object('at', s.at,
        'visits', (select count(*) from public.traffic_visits v where v.started_at >= s.at and v.started_at < s.until and not v.game and not v.continued),
        'games', (select count(*) from public.traffic_visits v where v.started_at >= s.at and v.started_at < s.until and v.game and not v.continued),
        'views', (select count(*) from public.traffic_views w where w.at >= s.at and w.at < s.until)) order by s.at)
      from slots s),
    'pages', coalesce((select jsonb_agg(x) from (select path as name, count(*) as n from public.traffic_views
      where at >= since group by path order by n desc, path limit 10) x), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(x) from (select source as name, count(*) as n from public.traffic_visits
      where started_at >= since and not game and not continued group by source order by n desc, source limit 8) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(x) from (select device as name, count(*) as n from public.traffic_visits
      where started_at >= since and not game and not continued group by device order by n desc, device) x), '[]'::jsonb)
  );
end $$;

revoke execute on function public.traffic_ping(uuid, text, boolean, text, text, boolean), public.admin_traffic(text) from public, anon, authenticated;
grant execute on function public.traffic_ping(uuid, text, boolean, text, text, boolean) to anon, authenticated;
grant execute on function public.admin_traffic(text) to authenticated;
