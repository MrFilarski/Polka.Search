# Polka.Search na własnym serwerze z Linuxem

Strona działa w Dockerze, a Caddy sam pobiera i odnawia certyfikat HTTPS.

## Czego potrzebujesz
- Serwer z Ubuntu 24.04 lub Debianem 13, najlepiej 2 GB pamięci (sama strona zużywa około 100 MB, reszta jest potrzebna przy budowaniu) i 20 GB dysku.
- Domena z rekordem A (i AAAA, jeśli serwer ma IPv6) wskazującym na serwer.
- Otwarte porty 80 i 443.

## Pierwsze uruchomienie
1. Zainstaluj Dockera według https://docs.docker.com/engine/install/
2. Pobierz kod i wpisz ustawienia:
   ```bash
   git clone https://github.com/MrFilarski/Polka.Search.git
   cd Polka.Search/deploy
   cp .env.example .env
   chmod 600 .env
   nano .env        # DOMAIN i ADMIN_PASSWORD są obowiązkowe
   ```
3. Uruchom:
   ```bash
   docker compose up -d --build
   ```

Po chwili strona działa pod adresem `https://DOMAIN`. Po restarcie serwera wstanie sama.

## Codzienne sprawy
| Co | Polecenie (w katalogu `deploy`) |
| --- | --- |
| Aktualizacja | `git pull && docker compose up -d --build` |
| Czy działa | `docker compose ps` |
| Błędy | `docker compose logs --tail 100 web` |
| Zatrzymanie | `docker compose down` |
| Sprzątanie starych wersji | `docker image prune` |

## Bezpieczeństwo serwera
- Loguj się kluczem SSH, a logowanie hasłem wyłącz.
- Włącz automatyczne aktualizacje: `sudo apt install unattended-upgrades`.
- W zaporze zostaw tylko porty 22, 80 i 443. Docker omija `ufw`, dlatego sama strona nie ma otwartego portu, tylko Caddy.

## Co trzeba wiedzieć
- Bazy tu nie ma. Konta, punkty i czat korzystają z Supabase, którego adres i klucz publiczny wpisujesz w `.env`. Supabase też da się postawić na Linuxie, ale to osobny, większy krok: wymaga mocniejszego serwera, własnej skrzynki do wysyłania kodów logowania i codziennych kopii bazy.
- Notatki, kalendarz i pliki z dysku są zapisane w przeglądarce dla konkretnego adresu. Przed zmianą domeny każdy musi zrobić kopię (dysk ma osobną) i wczytać ją pod nowym adresem.
- Aplikacja mobilna łączy się domyślnie z polka-search.vercel.app. Nowy adres podaj przy jej budowaniu w `EXPO_PUBLIC_API_URL`.
