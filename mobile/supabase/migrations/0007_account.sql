-- Konto Polka: wspólne dla strony i aplikacji. Nazwa jest w profiles, tu tylko ustawienia.
create table public.account_settings (
  user_id uuid primary key references auth.users on delete cascade,
  dot_color text not null default '#e8003d' check (dot_color ~ '^#[0-9a-f]{6}$'),
  likes text[] not null default '{}' check (octet_length(array_to_string(likes, '')) <= 100000),
  -- null = użytkownik jeszcze nie wybierał kategorii
  enabled_cats text[] check (octet_length(array_to_string(enabled_cats, '')) <= 2000)
);

alter table public.account_settings enable row level security;
create policy "own settings read" on public.account_settings for select to authenticated using (user_id = auth.uid());
create policy "own settings insert" on public.account_settings for insert to authenticated with check (user_id = auth.uid());
create policy "own settings update" on public.account_settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.account_settings from anon, authenticated;
grant select, insert, update on public.account_settings to authenticated;

-- Wszystko, co mamy o użytkowniku, w jednym pliku. Nowa tabela z danymi użytkownika = nowy wpis tutaj.
create function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'NOT_SIGNED_IN'; end if;
  return jsonb_build_object(
    'konto', (select jsonb_build_object('id', u.id, 'email', u.email, 'utworzone', u.created_at) from auth.users u where u.id = v_me),
    'profil', (select to_jsonb(p) - 'user_id' from public.profiles p where p.user_id = v_me),
    'ustawienia', (select to_jsonb(s) - 'user_id' from public.account_settings s where s.user_id = v_me),
    'odwiedziny', (select coalesce(jsonb_agg(to_jsonb(c) - 'user_id' order by c.id), '[]') from public.checkins c where c.user_id = v_me),
    'wizyty_w_lokalach', (select coalesce(jsonb_agg(jsonb_build_object('lokal', m.name, 'kiedy', v.created_at) order by v.id), '[]')
      from public.visits v join public.merchants m on m.id = v.merchant_id where v.user_id = v_me),
    'punkty_w_lokalach', (select coalesce(jsonb_agg(jsonb_build_object('lokal', m.name, 'portfel', l.wallet, 'punkty', l.amount, 'kiedy', l.created_at) order by l.id), '[]')
      from public.points_ledger l join public.merchants m on m.id = l.merchant_id where l.user_id = v_me),
    'praca_w_lokalach', (select coalesce(jsonb_agg(m.name order by m.name), '[]')
      from public.merchant_staff s join public.merchants m on m.id = s.merchant_id where s.user_id = v_me),
    'skrzynka', (select coalesce(jsonb_agg(to_jsonb(m) - 'user_id' order by m.id), '[]') from public.messages m where m.user_id = v_me),
    'czat', (select to_jsonb(u) - 'user_id' from public.chat_users u where u.user_id = v_me),
    'czat_kontakty', (select coalesce(jsonb_agg(jsonb_build_object('numer', u.number, 'przyjety', k.accepted, 'kiedy', k.created_at) order by k.created_at), '[]')
      from public.chat_contacts k join public.chat_users u on u.user_id = case when k.requester = v_me then k.addressee else k.requester end
      where v_me in (k.requester, k.addressee)),
    'czat_zablokowani', (select coalesce(jsonb_agg(u.number order by u.number), '[]')
      from public.chat_blocks b join public.chat_users u on u.user_id = b.blocked where b.blocker = v_me),
    'czat_wiadomosci', (select coalesce(jsonb_agg(jsonb_build_object('moja', m.sender = v_me, 'numer', u.number, 'tresc', m.body, 'kiedy', m.created_at) order by m.id), '[]')
      from public.chat_messages m left join public.chat_users u on u.user_id = case when m.sender = v_me then m.recipient else m.sender end
      where v_me in (m.sender, m.recipient)),
    'czat_zgloszenia', (select coalesce(jsonb_agg(jsonb_build_object('numer', r.reported_number, 'powod', r.reason, 'kiedy', r.created_at) order by r.id), '[]')
      from public.chat_reports r where r.reporter = v_me));
end $$;
revoke execute on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
