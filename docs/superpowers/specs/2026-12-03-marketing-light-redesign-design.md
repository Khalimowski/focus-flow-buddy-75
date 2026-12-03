# Jasny redesign stron marketingowych FlowDay

Data: 2026-12-03 · Status: do akceptacji · Rozmiar: zmiana ograniczona

## Po co
Strony `flowday.day/pl/` i `/en/` są ciemne i mają czcionkę systemową. Mają wyglądać
jak ta sama marka co aplikacja: jej czcionka, zbliżone kolory, jasne tło.

## Cele / nie-cele
- Cel: nowy styl wszystkich stron marketingowych; landing PL i EN w układzie produktowym.
- Nie-cele: zmiany treści, adresów, meta i danych strukturalnych; kod aplikacji; `/`.
- Anty-cele: spadek Lighthouse SEO/A11y poniżej 100 lub CLS > 0; wzrost APK lub
  `dist/server`; nowe zewnętrzne zapytania (fonty z Google); nowy JS.

## Podejścia
- A: tylko nowe kolory i czcionka. Najszybsze, landing nadal wygląda jak artykuł.
- **B (wybrane przez właściciela):** A + produktowy układ landingu.

## Projekt
- **Kolory** (z jasnego motywu aplikacji i logo): papier `#F8F7F3`, pas `#F0EEE8`,
  karty `#FFFFFF`, tusz `#1F1C19`, tekst drugorzędny `#68625A`, linie `#E3DFD6`,
  zieleń z logo `#17352A` (nagłówki, linki), złoto `#B8965A` (tylko ozdoby),
  szałwia `#9BD6B2` (kropki serii). `theme-color` = papier. Tylko jasny motyw.
- **Czcionka:** Tinos 400/700 + italic 400, latin i latin-ext, `font-display: swap`,
  hostowane u nas: build kopiuje woff2 z `@fontsource/tinos` (już w zależnościach)
  do `site-assets/fonts/`.
- **Nagłówek:** `logo-lockup.png` zamiast znaczka z napisem; nawigacja i język bez zmian.
- **Landing:** hero (H1 = obecny tytuł, pod nim pierwszy H2 i wstęp, przycisk Play,
  zrzut w ramce telefonu) → lista funkcji jako karty → „Seria” ze zrzutem i kropkami
  (ozdoba, `aria-hidden`) → kroki jako numerowane kafle → pozostałe sekcje → FAQ →
  zielony pas z przyciskiem. Układ składany z obecnego Markdownu; cały tekst zostaje.
  Na telefonie jedna kolumna.
- **Pozostałe strony** (funkcje, blog, indeksy): jedna kolumna jak dziś, nowy styl.

## Weryfikacja
Testy generatora (TDD), `npm run build` i `WORKERS_CI=1 npm run build`, rozmiar
`dist/server`, `sync-android` nadal wycina strony i fonty z APK, Lighthouse `/pl/`
i `/en/`, zrzuty na szerokości 375 px i desktop. Bez bumpu wersji (nie kod aplikacji).

## Do decyzji buildera
Sposób wydzielenia sekcji z Markdownu w szablonie, dokładne odstępy i cienie.

## Uzupełnienie: oficjalna plakietka Google Play (zatwierdzone 2026-12-03)
Czarny przycisk zastępuje oryginalna plakietka Google (PL/EN, bez przeróbek, hostowana
u nas, 220 px), u góry i na dole każdej strony; w stopce wymagana nota o znaku towarowym.
Podejścia: oficjalna grafika (wybrana, zgodna z zasadami marki) albo własna imitacja
(odrzucona).
