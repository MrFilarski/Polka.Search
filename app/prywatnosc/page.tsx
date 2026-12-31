import type { Metadata } from 'next';
import AppHeader from '@/components/AppHeader';
import PolkaDotBackground from '@/components/PolkaDotBackground';

export const metadata: Metadata = { title: 'Prywatność w Polce', description: 'Jakie dane przetwarza Polka, dokąd trafiają i czego nie zbieramy.' };

export default function Page() {
  return (
    <>
    <PolkaDotBackground />
    <header className="top-nav"><AppHeader href="/" /></header>
    <main className="notes privacy">
      <h1>Prywatność</h1>
      <p>Polka nie ma reklam, nie używa narzędzi śledzących i nie sprzedaje danych. Poniżej jest napisane, co dzieje się z Twoimi danymi w każdej części.</p>
      <p className="auth-hint">To wersja robocza. Brakuje w niej jeszcze danych administratora i adresu kontaktowego, a całości nie sprawdził prawnik.</p>

      <section className="notes-section">
        <h2>Notatki, kalendarz i dysk</h2>
        <p>Szyfrują się na Twoim urządzeniu hasłem, którego nie znamy, i nie są nigdzie wysyłane. Nie możemy ich odczytać ani odzyskać. Jeśli stracisz hasło i kod odzyskiwania, nikt ich nie otworzy.</p>
        <p>Pliki w Polka.Drive szyfrują się razem z nazwami i folderami i zostają w tej przeglądarce. Plik, który pobierzesz z dysku, jest już zwykłym, niezaszyfrowanym plikiem.</p>
        <p>W aplikacji mobilnej zamiast hasła jest losowy klucz zapisany na telefonie, a dostępu pilnuje blokada ekranu. Bez kopii zapasowej wpisy znikną razem z telefonem. Przypomnienia planuje sam telefon i przechowuje ich godziny poza naszym szyfrowaniem. Nazwę wydarzenia pokażą tylko wtedy, gdy na to pozwolisz.</p>
        <p>Szyfrowania nie sprawdził jeszcze nikt niezależny.</p>
      </section>

      <section className="notes-section">
        <h2>Szukanie miejsc</h2>
        <p>Położenie z GPS pobieramy dopiero, gdy o to poprosisz, i od razu zaokrąglamy do około 100 metrów. Położenie i szukane hasło trafiają tam, skąd pochodzą wyniki:</p>
        <ul>
          <li><strong>Nominatim (OpenStreetMap)</strong> zamienia wpisany adres na miejsce na mapie i zaokrąglone położenie na nazwę okolicy. Łączy się z nim Twoja przeglądarka, więc widzi też adres IP.</li>
          <li><strong>Open-Meteo</strong> podaje pogodę. Dostaje położenie zaokrąglone do około kilometra oraz adres IP.</li>
          <li><strong>Overpass, Wikipedia, Ticketmaster, Google News i PIK Warszawa</strong> odpytuje nasz serwer. Mogą dostać położenie lub nazwę okolicy, ale nie Twój adres IP.</li>
          <li><strong>Overpass (OpenStreetMap)</strong> bywa niedostępny dla naszego serwera. Wtedy o miejsca pyta go bezpośrednio Twoja przeglądarka. Dostaje położenie zaokrąglone do około 200 metrów i widzi adres IP.</li>
          <li><strong>Zdjęcia</strong> wczytują się bezpośrednio z Wikimedia Commons, Unsplash i serwisów z biletami. Serwisy te widzą adres IP.</li>
          <li><strong>Mapa OpenStreetMap</strong> wczytuje się dopiero, gdy ją otworzysz.</li>
        </ul>
        <p>Linki do biletów, tras i opinii prowadzą na zewnętrzne strony, które mają własne zasady.</p>
      </section>

      <section className="notes-section">
        <h2>Konto Polka</h2>
        <p>Konto jest dobrowolne. Zapisuje adres e-mail, nazwę, polubione miejsca i ustawienia, a w aplikacji mobilnej także odwiedziny, punkty i rozmowy. Dane konta przechowuje dostawca bazy Supabase.</p>
        <p>Dane konta nie są szyfrowane end-to-end, więc technicznie mamy do nich dostęp.</p>
        <p>W menu konta możesz pobrać swoje dane albo usunąć konto.</p>
      </section>

      <section className="notes-section">
        <h2>Polka.Chat</h2>
        <p>Treść rozmów jest szyfrowana end-to-end i czytają ją tylko telefony rozmówców. Klucz jest zapisany na telefonie, więc po jego utracie starych wiadomości nie da się odzyskać.</p>
        <p>Wspólne wyjścia działają tak samo: propozycje i głosy to zaszyfrowane wiadomości. Głos widzi tylko osoba, która zaprasza.</p>
        <p>Gdy włączysz powiadomienia, telefon co jakiś czas sam pyta naszą bazę o nowe wiadomości. Nie korzystamy z powiadomień Google ani Apple.</p>
        <p>Widzimy natomiast, kto z kim i kiedy pisze, jak długie są wiadomości oraz Twój numer, status i opis. Gdy ktoś zgłosi rozmowę, jego telefon wysyła nam jej ostatnie wiadomości w czytelnej postaci. Zgłoszenia starsze niż rok są usuwane przy zapisie kolejnych.</p>
        <p>Czat jest dla osób, które mają co najmniej 16 lat.</p>
      </section>

      <section className="notes-section">
        <h2>Opinie</h2>
        <p>Opinia z formularza zapisuje się bez konta i adresu e-mail, dlatego nie możemy na nią odpisać. Opinie starsze niż rok są usuwane przy zapisie kolejnych.</p>
      </section>

      <section className="notes-section">
        <h2>Twoje prawa (RODO)</h2>
        <ul>
          <li><strong>Dostęp i przeniesienie:</strong> w menu konta pobierzesz swoje dane w pliku.</li>
          <li><strong>Usunięcie:</strong> tam też usuniesz konto razem z danymi, od razu i bez pytania o powód. Zostają tylko zgłoszenia rozmów z Twoim numerem czatu i zgłoszoną treścią, usuwane tak, jak opisano wyżej.</li>
          <li><strong>Poprawienie, ograniczenie i sprzeciw:</strong> możesz ich zażądać od administratora danych.</li>
          <li><strong>Skarga:</strong> możesz ją złożyć do Prezesa Urzędu Ochrony Danych Osobowych.</li>
        </ul>
        <p>Dane konta przetwarzamy, bo bez nich konto nie zadziała (umowa, art. 6 ust. 1 lit. b RODO), i trzymamy je do jego usunięcia. Położenie z GPS wymaga Twojej zgody (lit. a), którą cofniesz w ustawieniach przeglądarki lub telefonu. Opinie, zgłoszenia i ochronę serwera opieramy na uzasadnionym interesie (lit. f), którym jest działająca i bezpieczna usługa.</p>
        <p>Nie profilujemy i nie podejmujemy decyzji automatycznie.</p>
      </section>

      <section className="notes-section">
        <h2>Serwer i pamięć przeglądarki</h2>
        <p>Strona działa na serwerach Vercel, które jak każdy serwer widzą adres IP i adres otwieranej strony. Wyszukiwanie liczy się we Frankfurcie, ale Vercel to firma z USA, więc część danych technicznych może trafić poza Unię Europejską. Kroje pisma podajemy sami, bez łączenia z Google.</p>
        <p>W pamięci przeglądarki trzymamy motyw, wybrane kategorie, polubienia, logowanie i zaszyfrowane notatki, kalendarz i pliki z dysku. Znikną, gdy wyczyścisz dane strony.</p>
      </section>
    </main>
    </>
  );
}
