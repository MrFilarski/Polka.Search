-- Polka.chat szyfrowany end-to-end: serwer zna tylko klucze publiczne i szyfrogramy.
-- Jeśli w chat_messages są już jawne wiadomości, ta migracja zatrzyma się na `not null` i niczego nie zmieni.
alter table public.chat_users add column public_key text check (public_key ~ '^[A-Za-z0-9+/]{43}=$');
alter table public.chat_messages
  add column sender_key text not null,
  add column recipient_key text not null,
  drop constraint chat_messages_body_check,
  -- 24 bajty nonce + 16 bajtów znacznika + treść, w base64
  add constraint chat_messages_body_check check (body ~ '^[A-Za-z0-9+/]+={0,2}$' and char_length(body) between 56 and 4100);

drop function public.chat_me();
create function public.chat_me() returns table (number int, status text, description text, public_key text)
language sql stable security definer set search_path = '' as $$
  select number, status, description, public_key from public.chat_users where user_id = auth.uid();
$$;

create function public.chat_set_key(p_key text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.chat_users set public_key = p_key where user_id = public.chat_uid();
end $$;

drop function public.chat_list();
create function public.chat_list() returns table (number int, name text, title text, incoming boolean, status text, description text, public_key text, unread int,
  last_mine boolean, last_body text, last_sender_key text, last_recipient_key text, last_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid();
begin
  update public.chat_users u set last_seen = now() where u.user_id = v_me;
  return query
  select u.number, coalesce(p.display_name, 'Użytkownik'), p.title, not k.accepted,
    case when not k.accepted or u.status = 'invisible' or u.last_seen < now() - interval '2 minutes' then 'offline' else u.status end,
    case when k.accepted then u.description else '' end,
    case when k.accepted then u.public_key end,
    (select count(*)::int from public.chat_messages m where m.recipient = v_me and m.sender = u.user_id and m.read_at is null),
    l.sender = v_me, l.body, l.sender_key, l.recipient_key, l.created_at
  from public.chat_contacts k
  join public.chat_users u on u.user_id = case when k.requester = v_me then k.addressee else k.requester end
  left join public.profiles p on p.user_id = u.user_id
  left join lateral (select m.* from public.chat_messages m
    where k.accepted and ((m.sender = v_me and m.recipient = u.user_id) or (m.sender = u.user_id and m.recipient = v_me)) order by m.id desc limit 1) l on true
  where k.addressee = v_me or (k.requester = v_me and k.accepted)
  order by k.accepted, l.created_at desc nulls last, 2;
end $$;

drop function public.chat_thread(int);
create function public.chat_thread(p_number int) returns table (id bigint, mine boolean, body text, sender_key text, recipient_key text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid(); v_other uuid := public.chat_friend(p_number);
begin
  update public.chat_messages m set read_at = now() where m.recipient = v_me and m.sender = v_other and m.read_at is null;
  return query select m.id, m.sender = v_me, m.body, m.sender_key, m.recipient_key, m.created_at from public.chat_messages m
    where (m.sender = v_me and m.recipient = v_other) or (m.sender = v_other and m.recipient = v_me)
    order by m.id desc limit 100;
end $$;

-- Klucze muszą być aktualne, inaczej druga strona dostałaby wiadomość, której nie otworzy
drop function public.chat_send(int, text);
create function public.chat_send(p_number int, p_body text, p_sender_key text, p_recipient_key text) returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid(); v_other uuid := public.chat_friend(p_number);
begin
  perform pg_advisory_xact_lock(hashtextextended('chat' || v_me::text, 0));
  if not exists (select 1 from public.chat_users where user_id = v_me and public_key = p_sender_key)
    or not exists (select 1 from public.chat_users where user_id = v_other and public_key = p_recipient_key) then raise exception 'KEY_CHANGED'; end if;
  if (select count(*) from public.chat_messages where sender = v_me and created_at > now() - interval '1 minute') >= 20 then raise exception 'TOO_FAST'; end if;
  insert into public.chat_messages (sender, recipient, body, sender_key, recipient_key) values (v_me, v_other, p_body, p_sender_key, p_recipient_key);
end $$;

-- Serwer nie zna treści, więc odszyfrowane wiadomości dołącza osoba zgłaszająca. To jej słowa, a nie dowód.
drop function public.chat_block(int, text);
create function public.chat_block(p_number int, p_reason text default null, p_messages jsonb default '[]') returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.chat_uid(); v_other uuid;
begin
  select u.user_id into v_other from public.chat_users u join public.chat_contacts k
    on (k.requester = v_me and k.addressee = u.user_id and k.accepted) or (k.addressee = v_me and k.requester = u.user_id) where u.number = p_number;
  if v_other is null then raise exception 'NOT_A_CONTACT'; end if;
  if p_reason is not null then
    if jsonb_typeof(p_messages) is distinct from 'array' or octet_length(p_messages::text) > 200000 then raise exception 'BAD_REPORT'; end if;
    insert into public.chat_reports (reporter, reported, reported_number, reason, last_messages) values (v_me, v_other, p_number, p_reason, p_messages);
  end if;
  insert into public.chat_blocks values (v_me, v_other) on conflict do nothing;
  perform public.chat_remove(p_number);
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('chat_me', 'chat_set_key', 'chat_list', 'chat_thread', 'chat_send', 'chat_block') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
