-- Polka.Search: konta, punkty i kody QR.
-- Klient nigdy nie zapisuje punktów sam: robią to wyłącznie funkcje poniżej,
-- a one sprawdzają, czy wywołuje je pracownik lokalu.

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 30),
  show_in_ranking boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.merchants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  active boolean not null default true,
  local_points int not null default 10 check (local_points between 0 and 1000),
  shared_points int not null default 1 check (shared_points between 0 and 1000),
  -- Lokal sam decyduje, czy wydaje nagrody za punkty wspólne, i sam pokrywa ich koszt
  accepts_shared boolean not null default false,
  cooldown_minutes int not null default 60 check (cooldown_minutes >= 1),
  created_at timestamptz not null default now()
);

create table public.merchant_staff (
  merchant_id uuid references public.merchants on delete cascade,
  user_id uuid references auth.users on delete cascade,
  primary key (merchant_id, user_id)
);

-- merchant_id = null oznacza nagrodę za punkty wspólne
create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid references public.merchants on delete cascade,
  name text not null,
  cost int not null check (cost > 0),
  active boolean not null default true
);

create table public.qr_tokens (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  expires_at timestamptz not null default now() + interval '2 minutes'
);
create index on public.qr_tokens (user_id);

-- Historia jest dopisywana, nigdy zmieniana. Saldo = suma.
-- wallet = 'local' (w danym lokalu) albo 'shared' (wspólne)
create table public.points_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  merchant_id uuid not null references public.merchants,
  wallet text not null check (wallet in ('local', 'shared')),
  amount int not null check (amount <> 0),
  reward_id uuid references public.rewards,
  staff_id uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index on public.points_ledger (user_id, merchant_id, created_at desc);

create table public.visits (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  merchant_id uuid not null references public.merchants,
  created_at timestamptz not null default now()
);
create index on public.visits (user_id, merchant_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.merchants enable row level security;
alter table public.merchant_staff enable row level security;
alter table public.rewards enable row level security;
alter table public.qr_tokens enable row level security;
alter table public.points_ledger enable row level security;
alter table public.visits enable row level security;

create policy "own profile read" on public.profiles for select to authenticated using (user_id = auth.uid());
create policy "own profile insert" on public.profiles for insert to authenticated with check (user_id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "active merchants" on public.merchants for select to authenticated using (active);
create policy "own staff rows" on public.merchant_staff for select to authenticated using (user_id = auth.uid());
create policy "active rewards" on public.rewards for select to authenticated using (active);
create policy "own ledger" on public.points_ledger for select to authenticated using (user_id = auth.uid());
create policy "own visits" on public.visits for select to authenticated using (user_id = auth.uid());
-- qr_tokens: celowo bez zasad, dostęp tylko przez funkcje

create function public.is_staff(p_merchant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.merchant_staff s join public.merchants m on m.id = s.merchant_id
    where s.merchant_id = p_merchant and s.user_id = auth.uid() and m.active);
$$;

create function public.balance_of(p_user uuid, p_wallet text, p_merchant uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(amount), 0)::int from public.points_ledger
  where user_id = p_user and wallet = p_wallet
    and (p_wallet = 'shared' or merchant_id = p_merchant);
$$;

-- Klient: jednorazowy kod ważny 2 minuty. Nowy unieważnia poprzedni.
create function public.create_qr_token() returns table (token uuid, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  delete from public.qr_tokens q where q.user_id = auth.uid();
  return query insert into public.qr_tokens as q (user_id) values (auth.uid())
    returning q.token, q.expires_at;
end $$;

create function public.my_balances() returns table (merchant_id uuid, merchant_name text, wallet text, balance int)
language sql stable security definer set search_path = '' as $$
  select null::uuid, null::text, 'shared', public.balance_of(auth.uid(), 'shared', null)
  union all
  select m.id, m.name, 'local', sum(l.amount)::int
  from public.points_ledger l join public.merchants m on m.id = l.merchant_id
  where l.user_id = auth.uid() and l.wallet = 'local'
  group by m.id, m.name;
$$;

-- Personel: podgląd po zeskanowaniu, nie zużywa kodu
create function public.scan_customer(p_token uuid, p_merchant uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not public.is_staff(p_merchant) then raise exception 'NOT_STAFF'; end if;
  select user_id into v_user from public.qr_tokens where token = p_token and expires_at > now();
  if v_user is null then raise exception 'QR_INVALID'; end if;
  return jsonb_build_object(
    'name', coalesce((select display_name from public.profiles where user_id = v_user), 'Klient'),
    'local', public.balance_of(v_user, 'local', p_merchant),
    'shared', public.balance_of(v_user, 'shared', null),
    'rewards', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'cost', r.cost,
        'wallet', case when r.merchant_id is null then 'shared' else 'local' end) order by r.cost)
      from public.rewards r where r.active and (r.merchant_id = p_merchant or (r.merchant_id is null
        and (select accepts_shared from public.merchants where id = p_merchant)))), '[]'::jsonb));
end $$;

create function public.consume_token(p_token uuid, p_merchant uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not public.is_staff(p_merchant) then raise exception 'NOT_STAFF'; end if;
  delete from public.qr_tokens where token = p_token and expires_at > now() returning user_id into v_user;
  if v_user is null then raise exception 'QR_INVALID'; end if;
  if v_user = auth.uid() then raise exception 'OWN_CODE'; end if;
  -- Jedna operacja na klienta naraz, żeby nie wydać tych samych punktów dwa razy
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  return v_user;
end $$;

create function public.award_visit(p_token uuid, p_merchant uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; m public.merchants;
begin
  v_user := public.consume_token(p_token, p_merchant);
  select * into m from public.merchants where id = p_merchant;
  if exists (select 1 from public.visits where user_id = v_user and merchant_id = p_merchant
             and created_at > now() - make_interval(mins => m.cooldown_minutes)) then
    raise exception 'TOO_SOON';
  end if;
  insert into public.visits (user_id, merchant_id) values (v_user, p_merchant);
  insert into public.points_ledger (user_id, merchant_id, wallet, amount, staff_id)
    select v_user, p_merchant, w, a, auth.uid()
    from (values ('local', m.local_points), ('shared', m.shared_points)) t(w, a) where a > 0;
  return jsonb_build_object('local', m.local_points, 'shared', m.shared_points);
end $$;

create function public.redeem_reward(p_token uuid, p_merchant uuid, p_reward uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; r public.rewards; v_wallet text;
begin
  v_user := public.consume_token(p_token, p_merchant);
  select * into r from public.rewards
    where id = p_reward and active and (merchant_id = p_merchant or (merchant_id is null
      and (select accepts_shared from public.merchants where id = p_merchant)));
  if r.id is null then raise exception 'REWARD_INVALID'; end if;
  v_wallet := case when r.merchant_id is null then 'shared' else 'local' end;
  if public.balance_of(v_user, v_wallet, p_merchant) < r.cost then raise exception 'NOT_ENOUGH_POINTS'; end if;
  insert into public.points_ledger (user_id, merchant_id, wallet, amount, reward_id, staff_id)
    values (v_user, p_merchant, v_wallet, -r.cost, r.id, auth.uid());
  return jsonb_build_object('reward', r.name, 'cost', r.cost);
end $$;

-- Odznaki liczone z wizyt, bez osobnej tabeli
create function public.my_badges() returns table (code text, name text, progress int, goal int)
language sql stable security definer set search_path = '' as $$
  with v as (select count(*)::int n, count(distinct merchant_id)::int places from public.visits where user_id = auth.uid())
  select b.code, b.name, least(b.val, b.goal), b.goal from v, lateral (values
    ('first', 'Pierwsza wizyta', v.n, 1),
    ('regular', 'Stały bywalec', v.n, 25),
    ('explorer', 'Odkrywca: 5 lokali', v.places, 5),
    ('local_hero', 'Bohater okolicy: 20 lokali', v.places, 20)) b(code, name, val, goal);
$$;

-- Ranking miesiąca: tylko osoby, które same włączyły widoczność
create function public.monthly_ranking() returns table (place bigint, display_name text, visits bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select rank() over (order by count(*) desc), p.display_name, count(*), p.user_id = auth.uid()
  from public.visits v join public.profiles p on p.user_id = v.user_id
  where p.show_in_ranking and v.created_at >= date_trunc('month', now() at time zone 'Europe/Warsaw') at time zone 'Europe/Warsaw'
  group by p.user_id, p.display_name order by 1, 2 limit 50;
$$;

revoke execute on all functions in schema public from public, anon;
revoke execute on function public.balance_of(uuid, text, uuid), public.consume_token(uuid, uuid), public.is_staff(uuid) from authenticated;
grant execute on function public.create_qr_token(), public.my_balances(), public.scan_customer(uuid, uuid),
  public.award_visit(uuid, uuid), public.redeem_reward(uuid, uuid, uuid), public.my_badges(), public.monthly_ranking() to authenticated;
