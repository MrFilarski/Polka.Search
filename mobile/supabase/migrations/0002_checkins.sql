-- Punkty za odwiedzanie miejsc, bez udziału lokali.
-- GPS w telefonie da się oszukać, dlatego tych punktów NIE można wymieniać na nagrody:
-- są trzymane osobno od points_ledger.

create table public.checkins (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  osm_id text not null check (osm_id ~ '^(node|way|relation)/[0-9]{1,15}$'),
  place_name text not null check (char_length(place_name) between 1 and 200),
  points int not null default 5 check (points > 0),
  day date not null default (now() at time zone 'Europe/Warsaw')::date,
  created_at timestamptz not null default now(),
  unique (user_id, osm_id, day)
);
create index on public.checkins (user_id, day);

alter table public.checkins enable row level security;
create policy "own checkins" on public.checkins for select to authenticated using (user_id = auth.uid());

-- Pozycja telefonu służy tylko do sprawdzenia odległości i nie jest zapisywana
create function public.check_in(
  p_osm_id text, p_name text, p_lat float8, p_lon float8, p_user_lat float8, p_user_lon float8
) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'Europe/Warsaw')::date;
  v_dist float8;
  v_points int;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  v_dist := 2 * 6371000 * asin(sqrt(least(1,
    power(sin(radians(p_user_lat - p_lat) / 2), 2)
    + cos(radians(p_lat)) * cos(radians(p_user_lat)) * power(sin(radians(p_user_lon - p_lon) / 2), 2))));
  if v_dist is null or v_dist > 150 then raise exception 'TOO_FAR'; end if;

  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  if exists (select 1 from public.checkins where user_id = auth.uid() and osm_id = p_osm_id and day = v_day) then
    raise exception 'ALREADY_TODAY';
  end if;
  if (select count(*) from public.checkins where user_id = auth.uid() and day = v_day) >= 5 then
    raise exception 'DAILY_LIMIT';
  end if;
  insert into public.checkins (user_id, osm_id, place_name) values (auth.uid(), p_osm_id, p_name)
    returning points into v_points;
  return v_points;
end $$;

create function public.my_points() returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(points), 0)::int from public.checkins where user_id = auth.uid();
$$;

create or replace function public.my_badges() returns table (code text, name text, progress int, goal int)
language sql stable security definer set search_path = '' as $$
  with a as (
    select osm_id as place from public.checkins where user_id = auth.uid()
    union all select merchant_id::text from public.visits where user_id = auth.uid()
  ), v as (select count(*)::int n, count(distinct place)::int places from a)
  select b.code, b.name, least(b.val, b.goal), b.goal from v, lateral (values
    ('first', 'Pierwsza wizyta', v.n, 1),
    ('regular', 'Stały bywalec: 25 wizyt', v.n, 25),
    ('explorer', 'Odkrywca: 5 miejsc', v.places, 5),
    ('local_hero', 'Bohater okolicy: 20 miejsc', v.places, 20)) b(code, name, val, goal);
$$;

create or replace function public.monthly_ranking() returns table (place bigint, display_name text, visits bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with a as (
    select user_id, created_at from public.checkins
    union all select user_id, created_at from public.visits
  )
  select rank() over (order by count(*) desc), p.display_name, count(*), p.user_id = auth.uid()
  from a join public.profiles p on p.user_id = a.user_id
  where p.show_in_ranking and a.created_at >= date_trunc('month', now() at time zone 'Europe/Warsaw') at time zone 'Europe/Warsaw'
  group by p.user_id, p.display_name order by 1, 2 limit 50;
$$;

revoke execute on function public.check_in(text, text, float8, float8, float8, float8), public.my_points() from public, anon;
grant execute on function public.check_in(text, text, float8, float8, float8, float8), public.my_points() to authenticated;
