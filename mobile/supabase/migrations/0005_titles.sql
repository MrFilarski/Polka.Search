-- Tytuły zamiast odznak: zdobywa się je wizytami, a jeden można pokazać na profilu i w rankingu
alter table public.profiles add column title text;

-- Tytuł ustawia tylko funkcja set_title, bo ona sprawdza, czy został zdobyty
revoke insert, update on public.profiles from anon, authenticated;
grant insert (user_id, display_name, show_in_ranking), update (user_id, display_name, show_in_ranking) on public.profiles to authenticated;

create function public.titles_of(p_user uuid) returns table (code text, name text, hint text, progress int, goal int)
language sql stable security definer set search_path = '' as $$
  with a as (
    select osm_id as place, created_at at time zone 'Europe/Warsaw' as t from public.checkins where user_id = p_user
    union all select merchant_id::text, created_at at time zone 'Europe/Warsaw' from public.visits where user_id = p_user
  ), v as (
    select count(*)::int n, count(distinct place)::int places,
      count(*) filter (where extract(hour from t) between 4 and 8)::int early,
      count(*) filter (where extract(isodow from t) >= 6)::int weekend,
      coalesce((select max(c) from (select count(*)::int c from a group by place) x), 0) same
    from a)
  select b.code, b.name, b.hint, least(b.val, b.goal), b.goal from v, lateral (values
    (1, 'neighbour', 'Nowy sąsiad', 'pierwsza wizyta', v.n, 1),
    (2, 'explorer', 'Odkrywca', '5 różnych miejsc', v.places, 5),
    (3, 'early', 'Ranny ptaszek', '5 wizyt przed 9:00', v.early, 5),
    (4, 'weekend', 'Weekendowicz', '10 wizyt w weekend', v.weekend, 10),
    (5, 'loyal', 'Wierny gość', '10 wizyt w jednym miejscu', v.same, 10),
    (6, 'regular', 'Stały bywalec', '25 wizyt', v.n, 25),
    (7, 'hero', 'Bohater okolicy', '20 różnych miejsc', v.places, 20),
    (8, 'legend', 'Legenda Polki', '100 wizyt', v.n, 100)) b(pos, code, name, hint, val, goal)
  order by b.pos;
$$;

create function public.my_titles() returns table (code text, name text, hint text, progress int, goal int)
language sql stable security definer set search_path = '' as $$ select * from public.titles_of(auth.uid()); $$;

-- null zdejmuje tytuł
create function public.set_title(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  if p_code is not null then
    select t.name into v_name from public.titles_of(auth.uid()) t where t.code = p_code and t.progress >= t.goal;
    if v_name is null then raise exception 'TITLE_LOCKED'; end if;
  end if;
  update public.profiles set title = v_name where user_id = auth.uid();
  if not found then raise exception 'NO_PROFILE'; end if;
end $$;

drop function public.my_badges();
drop function public.monthly_ranking();
create function public.monthly_ranking() returns table (place bigint, display_name text, title text, visits bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with a as (
    select user_id, created_at from public.checkins
    union all select user_id, created_at from public.visits
  )
  select rank() over (order by count(*) desc), p.display_name, p.title, count(*), p.user_id = auth.uid()
  from a join public.profiles p on p.user_id = a.user_id
  where p.show_in_ranking and a.created_at >= date_trunc('month', now() at time zone 'Europe/Warsaw') at time zone 'Europe/Warsaw'
  group by p.user_id, p.display_name, p.title order by 1, 2 limit 50;
$$;

revoke execute on function public.titles_of(uuid) from public, anon, authenticated;
revoke execute on function public.my_titles(), public.set_title(text), public.monthly_ranking() from public, anon;
grant execute on function public.my_titles(), public.set_title(text), public.monthly_ranking() to authenticated;
