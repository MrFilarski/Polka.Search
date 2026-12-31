-- Skrzynka odbiorcza w aplikacji. Użytkownik czyta, oznacza i usuwa swoje wiadomości.
-- Wysyła tylko właściciel aplikacji (SQL Editor), klienci nie mają prawa dodawania.

create table public.messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  sender text not null default 'Polka.Search' check (char_length(sender) between 1 and 80),
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null check (char_length(body) between 1 and 10000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.messages (user_id, created_at desc);

alter table public.messages enable row level security;
create policy "own messages read" on public.messages for select to authenticated using (user_id = auth.uid());
create policy "own messages mark" on public.messages for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own messages delete" on public.messages for delete to authenticated using (user_id = auth.uid());

-- Można zmienić tylko „przeczytane”, a nie treść ani nadawcę
revoke insert, update, truncate on public.messages from anon, authenticated;
grant update (read_at) on public.messages to authenticated;

-- Wiadomość do wszystkich: select public.send_to_all('Temat', 'Treść');
create function public.send_to_all(p_subject text, p_body text) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.messages (user_id, subject, body) select id, p_subject, p_body from auth.users;
  get diagnostics n = row_count;
  return n;
end $$;

create function public.welcome_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.messages (user_id, subject, body) values (new.id, 'Witaj w Polka.Search!',
    'Na ekranie „Dziś” zobaczysz, co się dzieje w okolicy. Gdy odwiedzisz jakieś miejsce, otwórz je na liście i dotknij „Jestem tutaj”, żeby zdobyć punkty. W tej skrzynce znajdziesz wiadomości od nas.');
  return new;
end $$;
create trigger welcome_message after insert on auth.users for each row execute function public.welcome_message();

revoke execute on function public.send_to_all(text, text), public.welcome_message() from public, anon, authenticated;
