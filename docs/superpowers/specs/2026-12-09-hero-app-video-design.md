# Animacja aplikacji w ramce telefonu na landingu

Data: 2026-12-09 · Status: do akceptacji · Rozmiar: projekt średni

## Po co
Zamiast nieruchomego zrzutu w hero landingu (PL i EN) strona ma pokazywać
prawdziwą aplikację w ruchu: dodawanie zadania, odhaczanie, zmianę zakładek,
przewijanie. Odwiedzający od razu widzi, jak FlowDay działa.

## Cele / nie-cele / anty-cele
- Cel: pętla ok. 12 s nagrana z prawdziwej aplikacji, osobno PL i EN, tylko w
  ramce telefonu w hero landingów. Pozostałe zrzuty i strony bez zmian.
- Nie-cele: animacja w tle całej strony; dźwięk; wideo na stronach funkcji i w blogu.
- Anty-cele: spadek Lighthouse (SEO 100, dostępność 100, CLS 0, wydajność ≥ 95);
  animacja dla osób z włączonym „ogranicz ruch”; dane prawdziwych osób w nagraniu;
  zewnętrzne hosty; wzrost APK lub `dist/server`.

## Podejścia
1. **Nagranie z prawdziwej aplikacji (wybrane przez właściciela).**
2. HTML/CSS rysowany w stronie, taśma klatek CSS: odrzucone przez właściciela.

## Projekt
- **Plik:** WebM (VP9), bez ścieżki dźwięku, 480×933 jak dzisiejszy zrzut, budżet
  ≤ 500 KB na język, `marketing/site/assets/video/hero-{pl,en}.webm`. Tylko WebM:
  strony prowadzą do Google Play, a Android i Chrome go odtwarzają.
- **Scenariusz** (skryptowany, powtarzalny): puste pole → wpisanie zadania → zadanie
  na liście → odhaczenie (seria rośnie) → zakładka Nawyki → przewinięcie Cykli →
  powrót do pierwszej klatki, która równa się dzisiejszemu zrzutowi (płynna pętla).
  Dane demo, te same co w obecnych zrzutach.
- **Strona:** pod `<video>` zostaje dzisiejszy `<img>` jako obraz zastępczy i
  wynik LCP, więc brak przeskoków układu. Wideo: `muted loop playsinline`,
  `preload="none"`, **bez** `autoplay`.
- **Skrypt** `site-assets/hero-video.js` (`defer`, ok. 30 linii, jedyny nowy JS):
  uruchamia wideo po załadowaniu strony, chyba że `prefers-reduced-motion: reduce`;
  po starcie pokazuje wideo nad zrzutem i przycisk „Zatrzymaj animację / Uruchom
  animację” (PL/EN, `aria-pressed`, cel 48 px); pauzuje wideo poza ekranem
  (`IntersectionObserver`). Bez JavaScriptu zostaje zrzut.
- **Wideo jest ozdobą:** `aria-hidden`, a treść dla czytników zostaje w tekście strony.
- **Generator:** `site.json` wskazuje pliki wideo per język; brak pliku = hero jak
  dziś. Testy: wideo i przycisk tylko na landingu, zrzut nadal w HTML, jedyny wyjątek
  od „bez skryptów” to ten plik.

## Wykonanie nagrania (decyzje Claude)
- Aplikacja lokalnie (`npm run dev`) w headless Chrome na 390×844. Bramka logowania
  i Premium zostaje ominięta **tymczasową, niezacommitowaną** zmianą lokalną, więc
  bez zakładania konta ani wysyłania czegokolwiek do sieci. Zmiana nie trafia do repo.
- Skrypt nagrywający trafia do `scripts/marketing/record-hero.mjs` (narzędzie
  deweloperskie, poza buildem), a gotowe pliki WebM do repo.
- Kodowanie bez instalowania `ffmpeg`: klatki z Chrome kodowane w przeglądarce
  (MediaRecorder). Jeśli jakość lub rozmiar nie spełnią budżetu, wrócę do Ciebie
  z prośbą o zgodę na instalację `ffmpeg`.

## Do decyzji buildera
Dokładne czasy i opóźnienia scenariusza, przepływ bitów, wygląd przycisku pauzy.
