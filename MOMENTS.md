# Namiot Spotkania · Moments

**Aktualizacja dla testów iPhone’a** — po migracji 008 wymagana jest także 009. Dla wysyłki przez Supabase stosuj [konfigurację Edge Functions i Cron](supabase/PUSH.md). Zastępuje ona opisany poniżej harmonogram Node oraz ręczne ustawianie kluczy VAPID.


## Jak wypróbować

Na ekranie Dzisiaj dotknij „Twój Moment” lub środkowego aparatu. Pierwsze otwarcie może wymagać zgody na dostęp do kamery. Przy odmowie pozostaje galeria. Tryb „Dwa aparaty” wykonuje dwa kolejne ujęcia i łączy je w jeden JPEG. Lampa jest dostępna po wykryciu obsługi przez kamerę.

Zdjęcie jest domyślnie prywatne. „Zapisz prywatnie” dodaje je do kalendarza bez zmiany serii. Powiązanie ze spotkaniem zachowuje prywatną kopię. „Podziel się swoim Momentem” w podsumowaniu zapisuje modlitwę i otwiera edycję zdjęcia. Publikacja następuje dopiero po wyborze odbiorców i zatwierdzeniu. Formularz wysyła zdjęcie, podpis, sigla oraz wybór odbiorców i osób do oznaczenia. Przed wysłaniem sprawdź, czy w kadrze nie widać prywatnych notatek.

Dotknij zdjęcia, aby otworzyć je na pełnym ekranie. Kolejne dotknięcie ukrywa elementy sterujące. Dwa szybkie dotknięcia wysyłają serce. Opcje wpisu pozwalają cofnąć publikację, zablokować osobę lub zgłosić zdjęcie. Wspólne Story wymaga wspólnego dnia modlitwy, dwóch wzajemnie dostępnych zdjęć z tego dnia i przyjęcia zaproszenia. PNG 1080 × 1920 można pobrać lub przekazać przez systemowy arkusz udostępniania. Wybór Instagrama zależy od urządzenia. Publikacja zdjęć nie zmienia serii.

## Uruchomienie serwera

1. Zachowaj istniejący projekt Supabase, adres aplikacji i pamięć przeglądarki. Wykonaj kopię bazy. Po migracji 007 uruchom raz supabase/008.sql w SQL Editor. Dla świeżej instalacji zastosuj pliki od 001 do 008 w kolejności. Skrypt dodaje tabele, reguły dostępu i prywatny zasobnik moments. Zachowaj zasobnik images dla dziennika.
2. Z katalogu projektu wdróż funkcję poleceniem `supabase functions deploy moment-image --project-ref ID_PROJEKTU`. Zastąp ID_PROJEKTU identyfikatorem projektu. Funkcja wymaga środowiskowych SUPABASE_URL, SUPABASE_ANON_KEY i SUPABASE_SERVICE_ROLE_KEY. Klucz serwisowy pozostaje wyłącznie na serwerze.
3. Ustaw NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY i NEXT_PUBLIC_VAPID_KEY przed kompilacją. Skonfiguruj uwierzytelnianie oraz adresy powrotu zgodnie z README. Wykonaj `npm ci` i `npm run build`. Umieść zawartość out w głównym katalogu hostingu HTTPS. Bez kluczy podgląd działa lokalnie i nie wymienia zdjęć między urządzeniami.
4. Ustaw po stronie serwera zmienne workera opisane w README. Uruchamiaj `node supabase/worker.mjs` co minutę w pojedynczym harmonogramie. Worker obsługuje przypomnienia oraz sprzątanie wpisów i plików. Godziny dotyczą strefy Europe/Warsaw. Przypomnienia są domyślnie wyłączone. W profilu włącz push, w Moments wybierz godzinę i ekran docelowy. Tryb wspólny wymaga przyjęcia zaproszenia. W grupie zarządzający ustawia godzinę, a członkowie mogą wyciszyć grupę. Dyskretna treść ukrywa temat na ekranie blokady.
5. Sprawdź na dwóch kontach testowych publikację, reakcję, blokadę, cofnięcie, zgodę na Story i usunięcie konta. Dla trzeciego konta spoza odbiorców żądanie moment-image powinno zwrócić 403. Sprawdź również rzeczywiste powiadomienia iPhone’a z aplikacji dodanej do ekranu początkowego, obrót urządzenia, powrót z tła, lampę oraz zmianę obiektywu.

## Granice dostępu

Baza sprawdza uprawnienia przy odczycie. Pliki nie mają publicznych adresów. Funkcja sprawdza dostęp przed pobraniem i przed wydaniem pliku. Zasady dostępu obowiązują przez 24 godziny od publikacji niezależnie od działania workera. Odebranie dostępu zatrzymuje kolejne pobrania. Już wyświetlone zdjęcie może pozostać na ekranie do odświeżenia. Nie da się wycofać wykonanych wcześniej zrzutów ekranu ani wyeksportowanych plików. Osierocone pliki starsze niż dziesięć minut usuwa worker. Archiwum autora i wcześniej zapisane zdjęcia z modlitwy usuwa się osobno. Starsze udostępnienia w zakładce Znajomi zachowują poprzednie zasady.

## Testy

- `npm test` sprawdza migracje i uprawnienia w PGlite z testowymi schematami auth i storage.
- Uruchom `npm run dev -- --hostname 127.0.0.1 --port 3217`. W innym terminalu wykonaj `npm run test:moments`, `npm run test:webkit`, `npm run test:ui`, `npm run test:features` i `npm run test:modules`. Wymagane są Chrome oraz WebKit z `npx playwright install webkit`. Lokalne dane przykładowe dostępne są wyłącznie w trybie deweloperskim pod /?demo.
- Po kompilacji wykonaj `npm run test:offline` i `npm run test:push`. Testy wykorzystują symulowane kamery i zdarzenia powiadomień. Dostarczenie push, wdrożona funkcja Edge i sprzęt iPhone’a wymagają oddzielnej próby.
