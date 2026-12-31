# Mapa Łowisk — Android

To jest natywna aplikacja Android napisana w Kotlinie i Jetpack Compose. Mapa korzysta z Google Maps SDK. Łowiska, pinezki i wyprawy są przechowywane lokalnie i synchronizowane przez Firebase z wersją webową oraz innymi urządzeniami.

## Otworzenie i uruchomienie

1. Zainstaluj aktualne Android Studio i otwórz folder `android-native` jako projekt.
2. W Google Cloud włącz **Maps SDK for Android** dla swojego projektu.
3. Utwórz klucz API ograniczony do **Maps SDK for Android**. Ustaw ograniczenie aplikacji na Androida z identyfikatorem `pl.karpmode.mapalowisk` oraz odciskiem SHA-1 klucza podpisującego. Klucz z poprzedniej wersji WWW z ograniczeniem adresu strony nie zadziała w aplikacji Android.
4. W głównym folderze projektu utwórz plik `secrets.properties` i wpisz:

   ```properties
   MAPS_API_KEY=TU_WKLEJ_KLUCZ
   ```

5. W ustawieniach projektu Firebase włącz logowanie e-mailem i hasłem oraz utwórz bazę Firestore. Zastosuj reguły z `../firebase/firestore.rules`.
6. Dodaj aplikację Android o identyfikatorze `pl.karpmode.mapalowisk`, pobierz `google-services.json` i umieść go w folderze `app` (obok `build.gradle.kts`).
7. Poczekaj na synchronizację Gradle i uruchom aplikację na telefonie lub emulatorze z usługami Google Play.

Jeśli `google-services.json` nie został dodany, aplikacja pokaże ekran konfiguracji zamiast ekranu logowania. Firebase Web jest konfigurowany osobno przez plik `../firebase-config.json`; szczegóły opisuje główny README.

## Dane z poprzedniej wersji

W starej aplikacji wybierz **Zapisz kopię danych**. W aplikacji Android otwórz menu **⋮ → Wczytaj kopię danych** i wybierz zapisany plik JSON. Kopia zawiera łowiska, pinezki, wyprawy, złowione ryby i zdjęcia.

Nowa instalacja zaczyna z listą wód PZW Chełm używaną w poprzedniej aplikacji. Łowiska bez zapisanych współrzędnych trzeba wskazać na mapie.

## Budowanie APK

W Android Studio wybierz **Build → Build APK(s)**. Plik debug APK będzie w `app/build/outputs/apk/debug/app-debug.apk`. Do własnej instalacji na telefonie możesz skopiować ten plik i go otworzyć. Dla publikacji w Google Play utwórz podpisaną wersję z **Build → Generate Signed Bundle / APK**.

## Zawartość

- mapa Google z warstwą standardową i satelitarną,
- odczyt bieżącej lokalizacji GPS do dodawania pinezek i centrowania mapy (za zgodą użytkownika),
- łowiska PZW Chełm oraz własne łowiska,
- pinezki miejscówek, wywózek, dojazdów i przeszkód,
- dziennik wypraw, złowione ryby, zdjęcia oraz zestawienie skuteczności przynęt,
- import i eksport kopii JSON zgodnej z poprzednią aplikacją,
- widok dostosowujący się do telefonu i tabletu.

Hasło nie jest zapisywane w kodzie ani w danych aplikacji. Obsługuje je Firebase Authentication. Zdjęcia ryb pozostają lokalne; nie są wysyłane do Firestore.

GPS jest odczytywany tylko po naciśnięciu przycisku **Pinezka z GPS** albo **GPS** na mapie. Aplikacja nie śledzi lokalizacji w tle; pinezka zapisuje współrzędne punktu w danych aplikacji.
