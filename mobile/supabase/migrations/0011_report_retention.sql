-- Zgłoszenia zawierają odszyfrowane wiadomości, więc nie mogą leżeć bez końca
create function public.chat_reports_cleanup() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.chat_reports where created_at < now() - interval '1 year';
  return null;
end $$;
revoke execute on function public.chat_reports_cleanup() from public, anon, authenticated;
create trigger chat_reports_cleanup after insert on public.chat_reports for each statement execute function public.chat_reports_cleanup();
