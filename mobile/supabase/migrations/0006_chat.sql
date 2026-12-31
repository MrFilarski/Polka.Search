-- Polka.chat: rozmowy 1:1 po numerze. Pisać można tylko po przyjęciu zaproszenia.
-- Wszystko idzie przez funkcje; bezpośrednio z tabel klient czyta tylko własne wiadomości (dla Realtime).

create table public.chat_users (
  user_id uuid primary key references auth.users on delete cascade,
  number int not null unique check (number between 100000 and 9999999),
  status text not null default 'available' check (status in ('available', 'away', 'invisible')),
  description text not null default '' check (char_length(description) <= 70),
  last_seen timestamptz not null default now()
);
create table public.chat_contacts (
  requester uuid not null references auth.users on delete cascade,
  addressee uuid not null references auth.users on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (requester, addressee), check (requester <> addressee)
);
create unique index chat_contacts_pair on public.chat_contacts (least(requester, addressee), greatest(requester, addressee));
create table public.chat_blocks (
  blocker uuid not null references auth.users on delete cascade,
  blocked uuid not null references auth.users on delete cascade,
  primary key (blocker, blocked)
);
create table public.chat_messages (
  id bigint generated always as identity primary key,
  sender uuid not null references auth.users on delete cascade,
  recipient uuid not null references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.chat_messages (recipient, sender, id desc);
create index on public.chat_messages (sender, id desc);
-- Zgłoszenia czyta właściciel aplikacji w panelu Supabase
create table public.chat_reports (
  id bigint generated always as identity primary key,
  reporter uuid references auth.users on delete set null,
  reported uuid references auth.users on delete set null,
  reported_number int not null,
  reason text not null check (char_length(reason) between 1 and 500),
  last_messages jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.chat_users enable row level security;
alter table public.chat_contacts enable row level security;
alter table public.chat_blocks enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_reports enable row level security;
revoke all on public.chat_users, public.chat_contacts, public.chat_blocks, public.chat_messages, public.chat_reports from anon, authenticated;
grant select on public.chat_messages to authenticated;
create policy "own chat messages" on public.chat_messages for select to authenticated using (auth.uid() in (sender, recipient));

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;

-- Pomocnicze, niedostępne dla klientów
create function public.chat_uid() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.chat_users where user_id = auth.uid()) then raise exception 'CHAT_NOT_JOINED'; end if;
  return auth.uid();
end $$;
create function public.chat_friend(p_number int) returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid(); v_other uuid;
begin
  select u.user_id into v_other from public.chat_users u join public.chat_contacts k
    on k.accepted and ((k.requester = v_me and k.addressee = u.user_id) or (k.addressee = v_me and k.requester = u.user_id))
    where u.number = p_number;
  if v_other is null then raise exception 'NOT_A_CONTACT'; end if;
  return v_other;
end $$;

create function public.chat_join(p_is_16 boolean) returns int language plpgsql security definer set search_path = '' as $$
declare v_number int;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  if p_is_16 is not true then raise exception 'TOO_YOUNG'; end if;
  if not exists (select 1 from public.profiles where user_id = auth.uid()) then raise exception 'NO_PROFILE'; end if;
  select number into v_number from public.chat_users where user_id = auth.uid();
  while v_number is null loop
    insert into public.chat_users (user_id, number) values (auth.uid(), 100000 + floor(random() * 9900000)::int)
      on conflict do nothing returning number into v_number;
    if v_number is null then select number into v_number from public.chat_users where user_id = auth.uid(); end if;
  end loop;
  return v_number;
end $$;

create function public.chat_me() returns table (number int, status text, description text)
language sql stable security definer set search_path = '' as $$
  select number, status, description from public.chat_users where user_id = auth.uid();
$$;

create function public.chat_set_status(p_status text, p_description text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.chat_users set status = p_status, description = btrim(p_description), last_seen = now() where user_id = public.chat_uid();
end $$;

-- Zawsze odpowiada tak samo, żeby nie dało się sprawdzać, które numery istnieją
create function public.chat_invite(p_number int) returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid(); v_other uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('chat' || v_me::text, 0));
  select user_id into v_other from public.chat_users where number = p_number;
  if v_other = v_me then raise exception 'OWN_NUMBER'; end if;
  if (select count(*) from public.chat_contacts where requester = v_me and not accepted) >= 20 then raise exception 'TOO_MANY_INVITES'; end if;
  if v_other is null or exists (select 1 from public.chat_blocks
    where (blocker = v_other and blocked = v_me) or (blocker = v_me and blocked = v_other)) then return; end if;
  update public.chat_contacts set accepted = true where requester = v_other and addressee = v_me;
  if not found then insert into public.chat_contacts (requester, addressee) values (v_me, v_other) on conflict do nothing; end if;
end $$;

create function public.chat_respond(p_number int, p_accept boolean) returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid();
begin
  if p_accept then
    update public.chat_contacts set accepted = true where addressee = v_me and requester = (select user_id from public.chat_users where number = p_number);
  else
    delete from public.chat_contacts where addressee = v_me and not accepted and requester = (select user_id from public.chat_users where number = p_number);
  end if;
end $$;

create function public.chat_list() returns table (number int, name text, title text, incoming boolean, status text, description text, unread int, last_body text, last_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid();
begin
  update public.chat_users u set last_seen = now() where u.user_id = v_me;
  return query
  select u.number, coalesce(p.display_name, 'Użytkownik'), p.title, not k.accepted,
    case when not k.accepted or u.status = 'invisible' or u.last_seen < now() - interval '2 minutes' then 'offline' else u.status end,
    case when k.accepted then u.description else '' end,
    (select count(*)::int from public.chat_messages m where m.recipient = v_me and m.sender = u.user_id and m.read_at is null),
    l.body, l.created_at
  from public.chat_contacts k
  join public.chat_users u on u.user_id = case when k.requester = v_me then k.addressee else k.requester end
  left join public.profiles p on p.user_id = u.user_id
  left join lateral (select m.body, m.created_at from public.chat_messages m
    where k.accepted and ((m.sender = v_me and m.recipient = u.user_id) or (m.sender = u.user_id and m.recipient = v_me)) order by m.id desc limit 1) l on true
  where k.addressee = v_me or (k.requester = v_me and k.accepted)
  order by k.accepted, l.created_at desc nulls last, 2;
end $$;

create function public.chat_thread(p_number int) returns table (id bigint, mine boolean, body text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid(); v_other uuid := public.chat_friend(p_number);
begin
  update public.chat_messages m set read_at = now() where m.recipient = v_me and m.sender = v_other and m.read_at is null;
  return query select m.id, m.sender = v_me, m.body, m.created_at from public.chat_messages m
    where (m.sender = v_me and m.recipient = v_other) or (m.sender = v_other and m.recipient = v_me)
    order by m.id desc limit 100;
end $$;

create function public.chat_send(p_number int, p_body text) returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid(); v_other uuid := public.chat_friend(p_number);
begin
  perform pg_advisory_xact_lock(hashtextextended('chat' || v_me::text, 0));
  if (select count(*) from public.chat_messages where sender = v_me and created_at > now() - interval '1 minute') >= 20 then raise exception 'TOO_FAST'; end if;
  insert into public.chat_messages (sender, recipient, body) values (v_me, v_other, btrim(p_body));
end $$;

create function public.chat_remove(p_number int) returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid(); v_other uuid;
begin
  select user_id into v_other from public.chat_users where number = p_number;
  delete from public.chat_contacts where (requester = v_me and addressee = v_other) or (requester = v_other and addressee = v_me);
end $$;

-- Blokować i zgłaszać można tylko kogoś z listy lub z zaproszeń
create function public.chat_block(p_number int, p_reason text default null) returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid(); v_other uuid;
begin
  select u.user_id into v_other from public.chat_users u join public.chat_contacts k
    on (k.requester = v_me and k.addressee = u.user_id and k.accepted) or (k.addressee = v_me and k.requester = u.user_id) where u.number = p_number;
  if v_other is null then raise exception 'NOT_A_CONTACT'; end if;
  if p_reason is not null then
    insert into public.chat_reports (reporter, reported, reported_number, reason, last_messages)
    select v_me, v_other, p_number, p_reason, coalesce(jsonb_agg(jsonb_build_object('from_reported', x.sender = v_other, 'body', x.body, 'at', x.created_at) order by x.id), '[]'::jsonb)
    from (select * from public.chat_messages m where (m.sender = v_me and m.recipient = v_other) or (m.sender = v_other and m.recipient = v_me) order by m.id desc limit 30) x;
  end if;
  insert into public.chat_blocks values (v_me, v_other) on conflict do nothing;
  perform public.chat_remove(p_number);
end $$;

create function public.chat_blocked() returns table (number int, name text) language sql stable security definer set search_path = '' as $$
  select u.number, coalesce(p.display_name, 'Użytkownik') from public.chat_blocks b join public.chat_users u on u.user_id = b.blocked
  left join public.profiles p on p.user_id = b.blocked where b.blocker = auth.uid() order by 2;
$$;
create function public.chat_unblock(p_number int) returns void language sql security definer set search_path = '' as $$
  delete from public.chat_blocks where blocker = auth.uid() and blocked = (select user_id from public.chat_users where number = p_number);
$$;

revoke execute on function public.chat_uid(), public.chat_friend(int) from public, anon, authenticated;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'chat\_%' and p.proname not in ('chat_uid', 'chat_friend') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
