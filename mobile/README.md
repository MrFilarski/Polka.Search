# Polka.Search — aplikacja mobilna (Expo)

```bash
cd mobile
npm install
npx expo start        # podgląd
npm run typecheck
npm run test:db       # test punktów w lokalnej bazie, bez Supabase
```

## Punkty (Supabase)
1. Utwórz projekt w Supabase i uruchom w SQL Editor po kolei `0001_points.sql`, `0002_checkins.sql`, `0003_delete_account.sql`, `0004_inbox.sql`, `0005_titles.sql`, `0006_chat.sql`, `0007_account.sql`, `0008_feedback.sql`, `0009_chat_encryption.sql`, `0010_chat_waiting.sql` i `0011_report_retention.sql` z `supabase/migrations/`.
2. Skopiuj `.env.example` do `.env` i wpisz URL oraz klucz publiczny (anon / publishable).
3. Te same dane wpisz na stronie jako `NEXT_PUBLIC_SUPABASE_URL` i `NEXT_PUBLIC_SUPABASE_KEY` (Vercel → Settings → Environment Variables), a potem opublikuj ją ponownie. Konto jest wspólne dla strony i aplikacji.
4. Logowanie działa kodem z e-maila. W Authentication → Email Templates zmień treść szablonów **Confirm sign up** i **Magic link or OTP** na `Twój kod do Polki: {{ .Token }}` i usuń z nich link.
5. Wbudowana poczta Supabase wysyła tylko na adresy członków zespołu projektu, 2 wiadomości na godzinę. Dla innych osób trzeba ustawić własny SMTP w Authentication, a do niego własną domenę.
6. Później, gdy dołączą lokale: lokal, nagrody i pracowników dodaje na razie właściciel w tabelach `merchants`, `rewards`, `merchant_staff`.

Teraz: „Jestem tutaj” daje 5 punktów, gdy telefon jest do 150 m od miejsca (raz dziennie na miejsce, do 5 miejsc dziennie).
Tych punktów nie można wymieniać na nagrody, bo GPS da się oszukać. Kod QR pokaże się po dodaniu pierwszego lokalu.

Nagrody za punkty wspólne (`rewards.merchant_id = null`) wydają tylko lokale z `merchants.accepts_shared = true`.
Lokal włącza to dobrowolnie i sam pokrywa koszt nagrody.

Zasady: kod QR klienta jest jednorazowy i ważny 2 minuty. Punkty dopisuje tylko konto pracownika lokalu,
nie częściej niż co `cooldown_minutes`. Saldo to suma wpisów w `points_ledger`.

## Polka.chat (komunikator)
Rozmowy 1:1 po numerze, tylko po przyjęciu zaproszenia, od 16 lat. Zgłoszenia trafiają do tabeli `chat_reports` i ktoś musi je regularnie przeglądać.
Treść jest szyfrowana end-to-end, więc właściciel bazy jej nie odczyta. Widzi tylko, kto z kim i kiedy pisze.
Powiadomienia: telefon co jakiś czas pyta bazę o nowości (`src/lib/chat-alerts.ts`), bez usług push.

## Skrzynka odbiorcza
Nowe konto dostaje wiadomość powitalną. Wiadomość do wszystkich wysyłasz w SQL Editor:
```sql
select public.send_to_all('Temat', 'Treść wiadomości');
```
To wiadomości w aplikacji, a nie e-mail.

## APK na Androida
```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```
Zmienne `EXPO_PUBLIC_*` trzeba dodać także w ustawieniach projektu na expo.dev.
