# Widżety Namiotu Spotkania

Status — PWA zawiera podglądy, dostęp do danych i linki do ekranów. Natywne rozszerzenia trzeba zbudować w projektach iOS i Android. Safari nie instaluje widżetów aplikacji.

## Kontrakt danych

Podgląd w Profil → Widżety czyta lokalne dane przez lib/widgets.ts. Funkcja widgets przyjmuje dane, datę w Polsce, identyfikator użytkownika i wybranego znajomego. Dostępne są trzy rozmiary. Konfigurację zapisuje widget_preferences. Pierwszy podgląd może używać pierwszego aktywnego pasa. Dla wersji natywnej wymagaj wyboru osoby i zgody na pokazywanie informacji na ekranie systemowym.

Po migracji 007 jeden endpoint Supabase RPC obsługuje cztery rodzaje danych. Żądanie POST do /rest/v1/rpc/widget_data wymaga nagłówków apikey z kluczem publicznym, Authorization z Bearer JWT użytkownika i Content-Type application/json. Przykład wywołania w kliencie zalogowanym przez Supabase Auth

```ts
const {data, error} = await supabase.rpc("widget_data", {kind: "regularity"})
```

| kind | Dane | Link |
| --- | --- | --- |
| word | text i ref tylko dla słowa z pozwoleniem na udostępnianie. Przy null pokaż skrót bez cytatu. | /?screen=word |
| regularity | series, week od najstarszej daty do dziś. Ostatni element jest stanem dzisiejszym. | /?screen=calendar |
| prayer | url i readings | /?screen=prayer oraz /?screen=readings |
| pair | name, avatar, series, done wybranego zaakceptowanego pasa. Przy braku wyboru lub aktywnej relacji wynik null. | /?screen=friends |

Adresy rozwiązuj względem https://namiot-spotkania.online. Działa również /?screen=plans. Zdjęcie to ścieżka w prywatnym buckecie images. Pobierz plik z autoryzacją lub krótkotrwałym podpisem. Nie zapisuj podpisanych URL ani tokenów w konfiguracji widżetu. Nie udostępniaj całego IndexedDB. RPC korzysta z uprawnień użytkownika. Nie wysyła notatek, prywatnych zdjęć spotkań, intencji ani listy dni drugiej osoby.

## iOS

1. Dodaj do projektu w Xcode rozszerzenie Widget Extension. Zdefiniuj widoki SwiftUI i rodziny systemSmall, systemMedium, systemLarge. Przenieś logo do katalogu zasobów.
2. W aplikacji macierzystej po logowaniu i zmianie danych pobierz dozwolony zestaw. Trzymaj tylko ostatnią migawkę w kontenerze App Group współdzielonym z rozszerzeniem. Usuń ją po wylogowaniu, cofnięciu zgody i zakończeniu relacji.
3. W TimelineProvider przygotuj placeholder, podgląd i wpisy na osi czasu. Zaplanuj odświeżenie na zmianę dnia w Europe/Warsaw. Po zapisie poproś WidgetCenter o odświeżenie. Dostarczenie w konkretnej sekundzie nie jest gwarantowane.
4. Kieruj dotknięcia przez widgetURL lub Link i skonfiguruj Universal Links dla domeny. Przed dostępem sprawdź sesję. Zachowaj blokadę dziennika. Przetestuj zmianę konta, rozmiary tekstu i ukrywanie poufnych treści.

Dokumentacja producenta — [WidgetKit](https://developer.apple.com/documentation/widgetkit).

## Android

1. Dodaj AppWidgetProvider lub GlanceAppWidget i odbiornik GlanceAppWidgetReceiver. W metadanych określ zakresy rozmiarów i obsłuż zmianę wielkości. Powiąż konfigurację osoby z konkretnym identyfikatorem instancji.
2. Zasilaj widok minimalną migawką w prywatnym magazynie aplikacji. Odśwież po zmianie stanu i przez WorkManager. Po zerwaniu relacji ukryj nazwę i zdjęcie także w pamięci podręcznej.
3. Skonfiguruj Android App Links dla domeny, akcje otwierające powyższe ścieżki i testy przy wygasłej sesji. Zadbaj o neutralny widok przed zgodą użytkownika.

Dokumentacja producenta — [App widgets](https://developer.android.com/develop/ui/views/appwidgets/overview) i [Jetpack Glance](https://developer.android.com/develop/ui/compose/glance).
