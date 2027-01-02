# Mapa Łowisk

Prywatna aplikacja do zapisywania łowisk i oznaczania miejsc połowu, punktów wywózki zanęty, dojazdu oraz przeszkód. Projekt zawiera wersję webową/PWA oraz natywną aplikację Android. Po zalogowaniu obie wersje synchronizują łowiska, pinezki i wyprawy przez Firebase.

## Uruchomienie na komputerze

1. W Google Cloud utwórz projekt, włącz **Maps JavaScript API** i utwórz klucz API.
2. Ogranicz klucz do Maps JavaScript API. Do testu lokalnego dodaj do ograniczeń HTTP referrer `http://localhost:8000/*`.
3. W folderze aplikacji uruchom prosty serwer HTTP, np. `python -m http.server 8000`.
4. Otwórz `http://localhost:8000`, wybierz ustawienia i wklej klucz. Klucz nie jest częścią plików projektu ani kopii pinezek.

Google Maps Platform wymaga aktywnego rozliczania projektu. Dynamic Maps ma obecnie osobny miesięczny bezpłatny limit; po jego przekroczeniu naliczana jest opłata zależna od użycia. Zobacz aktualny [cennik Google Maps Platform](https://developers.google.com/maps/billing-and-pricing/pricing).

## Używanie

- Przy pierwszym uruchomieniu lista łowisk zostanie uzupełniona o 33 jeziora, starorzecza, zbiorniki i inne wody z wykazu PZW Chełm; rzeki są pominięte.
- Wybierz pozycję z dopiskiem **wskaż punkt**, a potem kliknij **Ustaw na mapie** i kliknij właściwe miejsce na mapie Google.
- Kliknij **＋ Dodaj łowisko**, a potem punkt na mapie; wpisz nazwę łowiska i zapisz.
- Wybierz łowisko z rozwijanej listy. Możesz je edytować z przycisku pod listą lub klikając jego znacznik na mapie.
- Kliknij **Dodaj pinezkę**, wskaż punkt i przypisz go do łowiska; zapisz typ, głębokość, przynętę oraz notatkę.
- Użyj filtrów, aby pokazać tylko wybrane rodzaje miejsc.
- W zakładce **Dziennik wypraw** dodaj wyprawę, przypisz łowisko i opcjonalną pinezkę, a potem dopisuj ryby, wagę, długość, przynętę, godzinę, warunki i notatki. Zdjęcia są zmniejszane przed zapisaniem.
- Statystyki pokazują liczbę ryb i łączną wagę według zapisanej przynęty; można je filtrować po łowisku.
- **Kopia danych** pobiera plik JSON z łowiskami, pinezkami, wyprawami, rybami i zdjęciami, a **Wczytaj kopię** zastępuje zapisane dane zawartością pliku.
- Przycisk **Nawiguj** otwiera punkt w Google Maps.

## Wspólne konto i synchronizacja

Do synchronizacji potrzebny jest projekt Firebase:

1. Utwórz projekt w Firebase i dodaj aplikację Web oraz aplikację Android o identyfikatorze `pl.karpmode.mapalowisk`.
2. W Authentication włącz logowanie e-mailem i hasłem.
3. Utwórz bazę Firestore w trybie produkcyjnym i wgraj reguły z [`firebase/firestore.rules`](firebase/firestore.rules).
4. Dla aplikacji Web pobierz konfigurację i skopiuj [`firebase-config.example.json`](firebase-config.example.json) do `firebase-config.json`. Wstaw wartości `apiKey`, `authDomain`, `projectId` i `appId` z ustawień aplikacji Web.
5. Dla Androida pobierz `google-services.json` i umieść go w `android-native/app/google-services.json`.

Konfiguracja Firebase Web zawiera publiczne identyfikatory projektu, nie hasło ani klucz administracyjny. Domena strony musi być dodana do dozwolonych domen w Firebase Authentication. Logowanie, tworzenie konta i reset hasła działają z Firebase Authentication; hasło nie jest przechowywane w kodzie aplikacji. Każde konto ma dostęp wyłącznie do swoich dokumentów Firestore.

Łowiska, pinezki i wyprawy synchronizują się między webem i Androidem. Zdjęcia ryb pozostają lokalne na danym urządzeniu. Reguły Firestore ograniczają zapis do dokumentów `fisheries`, `pins` i `trips` w ścieżce przypisanej do zalogowanego użytkownika.

## Prywatność i instalacja

Dane mają lokalną kopię na urządzeniu i po zalogowaniu synchronizują się z Firestore. Wyczyszczenie danych przeglądarki nie usuwa kopii z chmury. Zdjęcia ryb nie są synchronizowane.

Aplikacja ma manifest, ikony Androida i service worker. Instalacja na telefonie lub tablecie wymaga udostępnienia aplikacji pod adresem HTTPS. Otwórz ją w Chrome na Androidzie i wybierz **Zainstaluj aplikację** (przycisk w menu aplikacji, jeśli Chrome go pokaże, albo menu przeglądarki ⋮). Na telefonie mapa jest nad panelem, a pinezki i dziennik przełączysz kartami; tablet w pionie pokazuje mapę i panel jeden pod drugim.

Przy wdrożeniu ogranicz klucz API do dokładnego adresu strony i Maps JavaScript API. Plik `firebase-config.json` musi być dostępny w katalogu aplikacji po wdrożeniu na GitHub Pages. Sam Google Maps wymaga internetu.
sd

## Wersja natywna na Androida

Projekt Android w Kotlinie znajduje się w folderze [`android-native`](android-native/README.md). Używa natywnego Google Maps SDK, wspólnego konta Firebase i może też wczytać kopię JSON.
asd
ss
