-- Dla powiadomień w tle. W odróżnieniu od chat_list nie zmienia last_seen, więc nikt nie wygląda na dostępnego, gdy telefon leży w kieszeni.
create function public.chat_waiting() returns table (last_message bigint, last_invite timestamptz)
language sql stable security definer set search_path = '' as $$
  select
    (select max(m.id) from public.chat_messages m where m.recipient = auth.uid() and m.read_at is null and exists (
      select 1 from public.chat_contacts k where k.accepted and ((k.requester = m.sender and k.addressee = m.recipient) or (k.requester = m.recipient and k.addressee = m.sender)))),
    (select max(k.created_at) from public.chat_contacts k where k.addressee = auth.uid() and not k.accepted);
$$;
revoke execute on function public.chat_waiting() from public, anon;
grant execute on function public.chat_waiting() to authenticated;
