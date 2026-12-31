-- Opinie z formularza na stronie. Celowo bez konta i adresu e-mail: nie wiadomo, kto napisał,
-- więc nie ma tu danych użytkownika do export_my_data.
create table public.feedback (
  id bigint generated always as identity primary key,
  category text not null check (char_length(category) between 1 and 60),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create function public.send_feedback(p_category text, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Bez konta nie da się liczyć na osobę, więc limit dzienny jest wspólny i chroni bazę przed zalaniem
  perform pg_advisory_xact_lock(hashtext('send_feedback'));
  if (select count(*) from public.feedback where created_at > now() - interval '1 day') >= 200 then raise exception 'DAILY_LIMIT'; end if;
  delete from public.feedback where created_at < now() - interval '1 year';
  insert into public.feedback(category, message) values (p_category, btrim(p_message));
end $$;
revoke execute on function public.send_feedback(text, text) from public;
grant execute on function public.send_feedback(text, text) to anon, authenticated;
