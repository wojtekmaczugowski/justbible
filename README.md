# JustBible (Namiot Spotkania)

> Publiczne repozytorium kodu źródłowego. Pliki tekstowe testowego wydania Biblii Tysiąclecia (`public/bt-test/*.json`) nie są publikowane w tym repozytorium; użyj ich lokalnie tylko z odpowiednimi prawami. Bez legalnie dostarczonych tekstów nie działa wbudowany testowy przekład. Możesz nadal korzystać z pozostałych modułów oraz importu uprawnionych treści.

**Aktualizacja dla testów iPhone’a** — po migracji 008 wymagana jest także 009. Dla wysyłki przez Supabase stosuj [konfigurację Edge Functions i Cron](supabase/PUSH.md). Zastępuje ona opisany poniżej harmonogram Node oraz ręczne ustawianie kluczy VAPID.


Polska aplikacja PWA do modlitwy osobistej i prowadzenia dziennika. Wersja do testów. Nie używaj rzeczywistych danych wrażliwych w środowisku testowym.

## Moments · wersja 3

Zobacz [ustawienia serwera, testy i zasady prywatności](MOMENTS.md). Na istniejącej wersji 2 po migracji 007 zastosuj wyłącznie 008.sql i wdróż funkcję moment-image. W dolnym pasku aparat otwiera się od razu. Modlitwę rozpoczniesz na ekranie Dzisiaj, a znajomych i grupy znajdziesz w Moments.

## Rozszerzenie istniejącej instalacji

Aktualizacja zachowuje pięć zakładek i ten sam klucz IndexedDB. Nie kasuj bazy ani pamięci przeglądarki. Użyj tego samego adresu witryny i profilu przeglądarki. Przed migracją wykonaj kopię serwera. Na serwerze z pierwszą wersją uruchom jednorazowo **tylko 003.sql, 004.sql, 005.sql, 006.sql, 007.sql i 008.sql w tej kolejności** z katalogu supabase. Dla nowego projektu wykonaj kolejno wszystkie pliki 001–008. Po wdrożeniu schematu opublikuj nową kompilację i zachowaj harmonogram workera co minutę. Opublikowany podgląd bez kluczy działa lokalnie. Prawdziwe powiadomienia i wymiana między kontami wymagają skonfigurowanego serwera.

- **Dzisiaj** — pod głównymi kartami znajdziesz aktywne plany, intencje, wspomnienia i deklaracje od znajomych, gdy istnieją odpowiednie dane. „Dostosuj ekran” zmienia kolejność i widoczność sześciu sekcji. Słowo dnia i rozpoczęcie modlitwy zostają na górze.
- **Namiot** — w sekcji intencji zaznacz te, za które chcesz się modlić. Identyfikatory zapisują się po zakończeniu wraz ze spotkaniem. Możesz wybrać przyjaciela lub wylosować osobę. Otrzymane deklaracje i odpowiedzi znajdziesz również w historii w zakładce Znajomi.
- **Intencje** — nowa intencja jest prywatna. Wybierz osoby lub grupy dopiero po sprawdzeniu opisu i zdjęcia. Udostępnienie obejmuje aktywną intencję. Odznaczenie odbiorców, archiwizacja lub oznaczenie jako wysłuchanej kończy dostęp. Podziękowanie ma osobną politykę prywatności. Przypomnienia przypadają na godzinę z ustawień lub 08.00 czasu polskiego.
- **Moments → Grupy** — kod, QR i link działają dla grup dopuszczających kod. W drugim trybie potrzebne jest bezpośrednie zaproszenie. Właściciel przypisuje administratorów. Udział w serii jest dobrowolny. Próg procentowy zaokrąglamy w górę, przy braku uczestników dzień nie jest zaliczany. Dane dnia pochodzą z agregatu w PostgreSQL. Zmiany składu aktualizują bieżący dzień, bez przeliczania zamkniętych dni. Zadanie o północy zakłada agregaty na nowy dzień. Spóźniona synchronizacja starszej modlitwy zmienia własny dziennik, ale nie otwiera ponownie wyniku zamkniętego dnia grupy. Grupę lokalną można wypróbować indywidualnie. Do dołączania kodem potrzebny jest wspólny serwer.
- **Biblia → Plany** — 13 gotowych harmonogramów odwołuje się do rozdziałów bez dołączania tekstów. Plany sezonowe mają stałe długości i datę startu wybieraną ręcznie. Wspólny start udostępnia plan i datę. Każdy zachowuje prywatne tempo i notatki. W planie użyj ustawień, by włączyć przypomnienie, wstrzymać lekturę lub zaprosić inne osoby. W /admin/ otwórz „Zarządzaj planami czytania”. Rozdziały podawaj według skrótów z lib/core.ts i oddzielaj średnikiem, np. J 1; J 2. Administrator może zmieniać i publikować własne pozycje. 13 szablonów wbudowanych jest dostarczanych z aplikacją.
- **Kalendarz** — pod listą wpisów znajdziesz wspomnienia, ważne momenty i podsumowania wybranego roku oraz miesiąca. Odpowiedź tworzy oddzielny wpis powiązany z sesją. Nie zwiększa serii. Karta na głównej wykorzystuje dokładne rocznice, bez przesuwania nieistniejących dat. Wyłączenie kart pozostawia dostęp do historii. Blokada PIN chroni także przejście ze strony głównej i profilu.
- **Twój rok z Bogiem** — dotknij boków planszy, przytrzymaj, aby zatrzymać odliczanie, lub przejdź do końca. Przy ograniczonym ruchu plansze przełączasz ręcznie. Dane pochodzą z zapisanych spotkań, historii lektur, deklaracji i dostępnych pasów. Usunięta historia nie jest odtwarzana. Wybierz liczby przed eksportem PNG 1080 × 1920. Udostępnianie pliku jest dostępne, jeśli system obsługuje Web Share dla plików. Prywatne zdjęcia i treści nie wchodzą do grafiki.
- **Profil → Widżety** — cztery wizualne podglądy w trzech rozmiarach oraz [dokumentacja WidgetKit i Android App Widgets](WIDGETS.md). Wersja natywna jest przyszłym etapem.

Dodatkowe testy uruchom poleceniem `TEST_URL=http://localhost:3000/ npm run test:modules`. Zmienne WIDTH i HEIGHT ustawiają rozmiar okna. Test wykorzystuje wyłącznie izolowane dane demonstracyjne. Test bazy obejmuje siedem migracji, uprawnienia trzech kont, grupy, intencje i widżety. Nie podłączono produkcyjnego Supabase. Przed udostępnieniem projektu sprawdź w środowisku testowym rzeczywistą wymianę zaproszeń, zmiany uprawnień w dwóch sesjach, działanie Storage i dostawę push. Urządzenie offline może przechowywać poprzednio pobrane udostępnione dane do czasu ponownej synchronizacji.

## Pierwsze uruchomienie

Użyj Node.js 24 i npm. W katalogu zawierającym package.json wykonaj

```sh
npm ci
npm run dev
```

Otwórz [aplikację](http://localhost:3000), [demo](http://localhost:3000/?demo) albo [panel testowy](http://localhost:3000/admin/?demo). Demo działa tylko w kompilacji deweloperskiej, bez sesji Supabase. Przechowuje stan pod oddzielnym kluczem IndexedDB. Do powtarzalnych testów użyj nowego profilu przeglądarki. Demo pozwala sprawdzić interfejs społecznościowy na fikcyjnych danych. Do weryfikacji wymiany między prawdziwymi użytkownikami potrzebujesz dwóch kont testowych Supabase.

Bez kluczy działa profil lokalny. Możesz pominąć wprowadzenie, wejść do Namiotu, wyrazić zgodę i wybrać tryb prowadzony, swobodny lub szybki wpis. Zapisy pozostają w tej przeglądarce. Nie przenoszą się automatycznie po zalogowaniu. Zrób eksport przed skasowaniem danych przeglądarki.

## Zakres i architektura

- Next.js i TypeScript, statyczny eksport, React, Motion, Lucide, własny system CSS. Tło #050505, powierzchnie #111111 i #191919, szampan #E8D5B5. Inter i Lora są lokalne. Ikony i grafika znajdują się w public.
- app/page.tsx łączy onboarding, Dzisiaj, nawigację, profil i widoki. app/shared.tsx zawiera elementy interfejsu. app/journal.tsx obsługuje siedem etapów, stoper, limit, zdjęcia, notatki, postanowienia, miesiąc, rok i listę. app/social.tsx zawiera zaproszenia, QR, wspólne serie, reakcje i udostępnianie. app/word.tsx odpowiada za księgi, wyszukiwanie, czytania, zaznaczenia całych wersetów i panel. app/account.tsx obsługuje konto, zgody, PIN, eksport i push.
- lib/core.ts zawiera 73 księgi, liczbę rozdziałów, etapy, obliczenia dat i statystyk. Modlitwy są przypisane do dat cywilnych w Polsce. Każda data daje najwyżej jeden dzień serii. Niezakończony dziś dzień pozostawia wczorajszą serię do północy. Zmiana wpisu przelicza podsumowania. Pary używają Europe/Warsaw od dnia przyjęcia zaproszenia.
- lib/data.ts zapisuje lokalnie i kolejkuje zmiany dla zalogowanych. Połączenie jest sprawdzane po powrocie sieci i co minutę. Konflikty tego samego rekordu rozstrzyga ostatni zapis. Błąd synchronizacji pozostawia kolejkę na urządzeniu. Nie wylogowuj się przed jej opróżnieniem. Za duży plik lub konflikt nazwy może wymagać interwencji. Nie ma scalania równoległych edycji ani synchronizacji w tle przy zamkniętej aplikacji.
- offline.mjs buduje po kompilacji service workera z listą zasobów. Bez internetu działa powłoka, dziennik i modlitwa. Zdalne teksty, logowanie, relacje i zdjęcia dostępne tylko przez podpisany URL wymagają połączenia. Pierwsze otwarcie musi być online.

## Supabase

1. Załóż oddzielny projekt testowy. Uruchom w SQL Editor wszystkie pliki od supabase/001.sql do supabase/008.sql, po jednym razie w nowym projekcie. Migracje zakładają standardowe schematy auth i storage oraz role Supabase. Zakładają prywatny bucket images. Widoki security_invoker wyprowadzają z tabel między innymi zdjęcia, notatki, statystyki, odbiorców, rozdziały i dni liturgiczne. Część danych zagnieżdżona jest w rekordzie sesji albo dnia.
2. Skopiuj .env.example do .env.local. Uzupełnij NEXT_PUBLIC_SUPABASE_URL i NEXT_PUBLIC_SUPABASE_ANON_KEY kluczem publicznym. Po zmianie przebuduj aplikację. Klucze administracyjne i prywatny VAPID przechowuj wyłącznie w sekretach oddzielnego procesu serwerowego.
3. W Auth skonfiguruj adres witryny https://namiot-spotkania.online i dozwolone przekierowania do / oraz localhost w projekcie testowym. Włącz e-mail z linkiem jednorazowym, skonfiguruj SMTP, dostawców Apple i Google oraz ich dane OAuth. U dostawców wpisz callback wyświetlony w Supabase Auth. Przetestuj pełny powrót z każdego dostawcy.
4. Administratorowi ustaw app_metadata.role na admin wyłącznie przez zaufane API administratora. Odśwież jego sesję i otwórz /admin/. Uprawnienia do treści egzekwują polityki SQL. Administrator w panelu widzi identyfikatory kont, zagregowane liczby i opisy zgłoszeń. Panel umożliwia blokowanie kont i usuwanie zgłoszonych postów. Nie udostępnia prywatnego dziennika. Moderacja zdjęć i pełna obsługa odwołań wymagają dalszej pracy.
5. Użyj dwóch sesji testowych i sprawdź zaproszenie po nazwie, akceptację, PAS, widoczność wpisu, cofnięcie, blokadę i usuwanie konta z plikami. Zweryfikuj RLS również w docelowym Storage. W starszym module Znajomi adres zdjęcia wygasa po 600 sekundach. Opublikowane kopie usuwa się osobno w zakładce Znajomi.

## Treści i powiadomienia

Nie dołączono pełnego przekładu ani lekcjonarza. Karta główna korzysta z rotacji czterech oznaczonych parafraz, gdy brak słowa dnia. Aby dostarczyć tekst, przygotuj JSON według supabase/bible.example.json. Pole book musi odpowiadać siglom w lib/core.ts. Panel przyjmuje JSON i pozwala usuwać przekłady. Po imporcie dostępne są numerowane wersety, wyszukiwanie w treści i notatki. Bez tekstu numer wersetu jest podawany ręcznie. Pole share włączaj wyłącznie zgodnie z licencją.

Dni liturgiczne wprowadza się w edytorze JSON w /admin/ lub przez zaufany endpoint zwracający tablicę według supabase/readings.example.json. Drugie czytanie jest opcjonalne. Podaj READINGS_URL w procesie serwerowym i wykonaj poniższe polecenie po potwierdzeniu praw. Import nadpisuje wskazane dni.

```sh
node supabase/worker.mjs --readings
```

Wygeneruj parę VAPID poleceniem `npx web-push generate-vapid-keys`. Publiczną część ustaw jako NEXT_PUBLIC_VAPID_KEY przed kompilacją. Serwerowy worker wymaga NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_VAPID_KEY, VAPID_PRIVATE_KEY i VAPID_SUBJECT w formie mailto. Uruchamiaj `node supabase/worker.mjs` co minutę w pojedynczym harmonogramie. Włącz push z profilu na urządzeniu. Domyślna treść jest dyskretna. Wysyłka obejmuje przypomnienia, zaproszenia, serie, posty, osiągnięcia i reakcje. Wyłączenie kategorii dotyczy wysyłki push. Przed produkcją zweryfikuj dostarczalność, ponowienia i obsługę wygasłych subskrypcji na urządzeniach.

## Wdrożenie na namiot-spotkania.online

1. Na hostingu statycznym z HTTPS skonfiguruj wersję Node.js 24, publiczne zmienne kompilacji i polecenie `npm ci && npm run build`. Publikuj tylko zawartość out. Serwer musi obsłużyć indeksy katalogów / i /admin/ oraz /sw.js z typem JavaScript i Cache-Control: no-cache. Nie przepisuj żądań zasobów na HTML.
2. Dodaj namiot-spotkania.online w ustawieniach domen hostingu. U operatora DNS wprowadź rekordy dla domeny głównej wskazane przez ten hosting. Nie usuwaj istniejących rekordów pocztowych. Po weryfikacji certyfikatu wymuś HTTPS. Sprawdź manifest, powrót z OAuth, działanie offline i aktualizację po ponownej kompilacji.
3. Worker i import uruchamiaj oddzielnie. Hosting statyczny nie wykonuje skryptów serwerowych. Prywatny podgląd bez zmiennych działa w trybie lokalnym.

## iPhone i przygotowanie sklepów

Na iPhonie otwórz docelowy adres HTTPS w Safari. W menu Udostępnij wybierz Dodaj do ekranu początkowego, włącz otwieranie jako aplikację, jeśli taka opcja się pojawia, i zatwierdź. Uruchom ikonę Namiot. Dopiero wtedy włącz push w profilu. Na Androidzie użyj opcji instalacji w przeglądarce.

Dla przyszłego wydania natywnego przygotuj oddzielną konfigurację Capacitor z webDir ustawionym na out i własnym identyfikatorem pakietu. Po kompilacji dodaj platformy iOS i Android i zsynchronizuj zasoby. Zastąp Web Push integracją natywną, skonfiguruj powroty OAuth, bezpieczny magazyn kluczy i opisy uprawnień aparatu oraz galerii. W Xcode i Android Studio przygotuj podpisywanie, ikony startowe, testy na urządzeniach i kompilacje do TestFlight oraz testów wewnętrznych Google Play. Projekt nie zawiera gotowych binariów sklepowych.

## Testy i granice wersji

- `npm test` uruchamia test dat i migracji na PostgreSQL w PGlite z lokalnymi odpowiednikami auth oraz storage. Sprawdza RLS, zakaz zapisu na cudze konto, pary, blokadę, powtórne przypomnienie i odbiorców.
- Po uruchomieniu dev wykonaj `TEST_URL=http://localhost:3000/ npm run test:ui` oraz `TEST_URL=http://localhost:3000/ npm run test:features`. Używają lokalnego Chrome i świeżych profili. Rozmiary testowe to 375 × 812, 390 × 844, 393 × 852, 430 × 932 i 1440 × 1000.
- Po `npm run build` uruchom `npm run test:offline`. Test korzysta z lokalnego serwera i odłącza sieć w przeglądarce.
- Nie wykonano testów na fizycznym iPhonie lub Androidzie ani z produkcyjnym Supabase, dostawcami OAuth i VAPID. Brak pomiaru stałych 60 FPS. Testy mobilne w Chrome nie zastępują Safari.
- Przed przyjęciem rzeczywistych danych przeprowadź niezależny przegląd prywatności i bezpieczeństwa, w tym zgód osób niepełnoletnich, retencji, kopii zapasowych, ograniczeń nadużyć i usuwania zdjęć osieroconych przy zmianie wpisu. Uzupełnij informacje o administratorze i dokumenty prywatności. PIN ogranicza dostęp w interfejsie, nie szyfruje IndexedDB. Eksport JSON zawiera notatki i odwołania do zdjęć w chmurze, nie pobiera ich jako osobnego archiwum. Zdjęcia są ponownie kodowane do JPEG bez oryginalnego EXIF. Nie ma szyfrowania od końca do końca.
