@AGENTS.md

# Polka.Search — projekt

## Stack
- **Next.js 16.5.3** App Router, TypeScript strict, Tailwind CSS v4
- **Port lokalny:** 3000
- **Deploy:** Vercel (`mrfilarskis-projects/polka-search`)
- **Live:** https://polka-search.vercel.app
- **Admin:** https://polka-search.vercel.app/admin (env: `ADMIN_PASSWORD`)
- **Własny serwer:** `deploy/` (Docker + Caddy), instrukcja w `deploy/README.md`
- **Branch roboczy:** `develop` → PR → `main`

## Struktura stylów
- `app/globals.css` — wszystkie style głównej apki + CSS custom properties
- `app/admin.css` — style panelu admina
- **Nigdy nie hardcoduj kolorów** — zawsze `var(--accent)`, `var(--bg)`, `var(--text)` itd.
- Font UI: `var(--font-inter)` | Font monospace (liczby, metryki, timestamps): `var(--font-mono)` (JetBrains Mono)
- Dark mode domyślny; light mode przez klasę `.light-theme` na `<html>`, pozostałe motywy przez `data-theme`

## Jedna rodzina aplikacji
- Motywy: `lib/themes.ts`, lista aplikacji: `lib/apps.ts`. Z obu korzysta strona i telefon, więc nowy motyw lub aplikację dodaj tam
- Każda strona ma `AppHeader` (nazwa `Polka.Xxx`, wybór motywu, menu aplikacji) i `PolkaDots`; w telefonie to samo daje `mobile/src/components/AppMenu.tsx` i `Dots`
- Kształt przycisków i kart bierz z `--control-radius`, `--card-radius`, `--line`, `--line-style`, `--button-bg`, krój nagłówków z `--font-heading`
- Ikony: znaki w `lib/app-icons.ts` (menu strony i telefonu), pliki PNG i SVG rysuje z nich `node scripts/icons.ts`. Po zmianie plików podnieś `CACHE` w `public/sw.js`
- `applyStoredTheme` trafia do `<head>` jako tekst, więc nie może używać importów
- Admin zawsze dark + `--accent: #e8003d` (nadpisane lokalnie w `.admin-shell`)

## CSS variables — kluczowe tokeny
```
--bg, --bg2, --bg3       tła
--text, --text2          tekst
--accent, --accent2      kolor akcentu (biały w dark, czerwony #e8003d w light i admin)
--border                 obramowania
--glass-bg, --glass-border, --glass-blur   glass morphism
--card-radius: 12px
--nav-h: 52px
--brand, --brand-dots    pasek aplikacji (biały tekst)
--font-inter, --font-mono
```

## Admin panel
- Ścieżka: `/admin/*` (analytics, places, users, system)
- Auth: `sessionStorage.getItem('admin_authed') === '1'` + `sessionStorage.getItem('admin_pw')`
- API: `/api/admin/stats` wymaga nagłówka `x-admin-password`
- `components/admin/adminFetch.ts` — helper który dodaje nagłówek automatycznie

## Auth użytkowników
- Konto Polka: Supabase, logowanie kodem z e-maila, wspólne z `mobile/`. Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_KEY`; bez nich strona działa bez kont
- `lib/account.ts` (cały dostęp do konta), `AuthModal.tsx` (logowanie), `UserMenu.tsx` (avatar, pobranie danych, usunięcie konta)
- Schemat bazy: `mobile/supabase/migrations/`. Nowa tabela z danymi użytkownika musi trafić do `export_my_data`

## Prywatne aplikacje: Polka.Notes (`/notes`), Polka.Calendar (`/calendar`) i Polka.Drive (`/drive`)
- Szyfrowanie: `lib/vault.ts` (test: `npm test`), zapis szyfrogramów w IndexedDB: `lib/private-store.ts`, ekrany: `components/private/`
- `VaultProvider.tsx` trzyma klucz w pamięci i blokuje po 5 minutach; dane czytaj i zapisuj przez `useItems('notes' | 'events' | 'drive')`; lista ścieżek: `lib/private-apps.ts`
- Daty kalendarza to lokalne napisy `RRRR-MM-DD` i `GG:MM` (`lib/calendar.ts`), nie `Date`
- Dysk: `lib/drive.ts` (szyfrowanie kawałków, drzewo folderów, format kopii) i `lib/drive-store.ts`. Osobna baza `polka-drive`; opis pliku zapisuj po treści, a zapis treści zawsze w `whileWriting`, bo `removeOrphans` kasuje kawałki bez opisu
- Format sejfu i kopii ma `v: 1`. Zmiana formatu lub `additionalData` bez migracji odcina ludzi od ich notatek
- Z publicznych stron linkuj do nich zwykłym `<a>`, nie `<Link>`: inaczej nie zadziała CSP z `next.config.ts`

## Notatki i kalendarz w telefonie (`mobile/`)
- `mobile/src/lib/vault.ts` zapisuje kopie w tym samym formacie co strona; zgodność pilnuje `mobile/tests/vault.test.mjs`. Zmieniasz jedno, zmień drugie
- `mobile/src/lib/private.tsx`: klucz w SecureStore, szyfrogramy w AsyncStorage. Gdy są dane, a nie ma klucza, nie twórz nowego po cichu
- Logika kalendarza jest wspólna: `lib/calendar.ts`, importowana z `mobile/` dzięki `mobile/metro.config.js`
- Treść powiadomienia widzi system, więc nazwa wydarzenia tylko za zgodą

## Polka.Chat (`mobile/`)
- Treść szyfruje `mobile/src/lib/chat-crypto.ts` (test: `npm test` w `mobile/`), klucze i zaufanie do nich: `chat.tsx`. Do bazy trafiają tylko szyfrogramy
- Zmiana klucza rozmówcy zawsze wymaga zgody w aplikacji; nie przyjmuj nowego klucza po cichu
- Wspólne wyjścia (`mobile/src/lib/outings-plan.ts`) to wiadomości czatu z ustaloną treścią. Pochodzą od innych ludzi, więc każde nowe pole sprawdzaj w `parse`

## Prywatność
- `/prywatnosc` opisuje, dokąd trafiają dane. Nowe połączenie z zewnętrznym serwisem = zmiana na tej stronie
- Położenie z GPS zaokrąglaj do 3 miejsc, pogoda dostaje 2

## Dostępność (WCAG 2.1 AA)
- Karta z `onClick` musi mieć w środku prawdziwy przycisk (`.card-open`), a przycisk z samą ikoną `aria-label`
- Okna modalne przez `lib/useDialog.ts` (fokus, Escape, powrót)

## Częste pułapki
- **`.next` cache** — po zmianie CSS czasem trzeba `rm -rf .next` i restart serwera; stary chunk CSS jest serwowany mimo zmian w pliku
- **Hydratacja** — nigdy `useState(new Date())` ani `useState(Math.random())` — różnica SSR/client powoduje podwójny render. Inicjalizuj jako `null`, ustaw w `useEffect`
- **`redirect()` w Server Component** — powoduje błąd Performance API w Next.js 16. Używaj `useRouter().replace()` w client component
- **Recharts** wymaga `react-is` jako peer dep — jeśli brakuje: `npm install react-is --legacy-peer-deps`

## Testy
- `npm test`: logika z `lib/`. `npm run build && npm run test:ui`: klikanie po stronie w przeglądarce (`tests/klikanie.test.mjs`), z miejscami z `tests/fake-net.mjs` zamiast OpenStreetMap
- Zmieniasz działanie strony, dopisz lub popraw test klikania

## Konwencje
- Komentarze tylko gdy WHY jest nieoczywisty — nie opisuj co kod robi
- Brak error handling dla scenariuszy które nie mogą zajść
- CSS klasy w `globals.css` lub `admin.css`, nie CSS modules
- Tailwind tylko do jednorazowych spacingów/layoutów — złożone komponenty w CSS
