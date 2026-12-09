# Animacja aplikacji w hero landingu — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** W ramce telefonu w hero landingów PL i EN gra pętla nagrana z prawdziwej aplikacji, z przyciskiem pauzy i bez ruchu przy „ogranicz ruch”.

**Architecture:** Generator (`scripts/marketing`) dokłada `<video>` pod dzisiejszy zrzut i mały skrypt `hero-video.js`, ale tylko gdy istnieją pliki `assets/video/hero-{lang}.webm`. Pliki WebM powstają osobnym narzędziem deweloperskim `record-hero.mjs`, które nagrywa lokalną aplikację w headless Chrome.

**Tech Stack:** Node (ESM, `node:test`, bez nowych zależności), czysty HTML/CSS/JS, Chrome DevTools Protocol, `MediaRecorder` (WebM VP9).

**Spec:** `docs/superpowers/specs/2026-12-09-hero-app-video-design.md` (poprzedni projekt: `2026-12-03-marketing-light-redesign-design.md`)

## Global Constraints

- Tylko landing (`type === "landing"`) PL i EN; strony funkcji, blog i pozostałe zrzuty bez zmian.
- WebM VP9, bez ścieżki dźwięku, 480×933, ≤ 500 KB na język, ok. 12 s, `marketing/site/assets/video/hero-{pl,en}.webm`.
- `<video>`: `muted loop playsinline preload="none"`, **bez** `autoplay`, `aria-hidden="true"`; dzisiejszy `<img>` zostaje pod spodem (LCP, brak przeskoków).
- Jedyny nowy JS: `marketing/site/assets/hero-video.js` (`defer`, ≤ 40 linii, bez zależności), ładowany tylko na landingu z wideo.
- Przy `prefers-reduced-motion: reduce` i `navigator.connection.saveData` wideo nie startuje (i nie jest pobierane); bez JS zostaje zrzut.
- Przycisk pauzy: `type="button"`, `aria-pressed`, min. 48 px, etykiety PL „Zatrzymaj animację” / „Uruchom animację”, EN „Pause animation” / „Play animation”.
- Dane demo, bez danych prawdziwych osób; bez zewnętrznych hostów; bez zmian w `src/`, w repo nie zostaje żadna łatka obchodząca logowanie.
- Lighthouse `/pl/` i `/en/`: SEO 100, dostępność 100, CLS 0, wydajność ≥ 95; `dist/server` bez wzrostu (0,931 MiB); `sync-android.bat` nadal wycina `site-assets` z APK.
- Push na `main` dopiero po osobnej zgodzie właściciela.

## Review Focus

1. Reduced motion lub `saveData`: wideo nie gra, nie jest pobierane, przycisk niewidoczny (Task 1, test skryptu).
2. Brak JS albo brak pliku wideo: hero wygląda jak dziś, bez pustych ramek i bez `<script>` (Task 1, test generatora).
3. Pauza użytkownika jest respektowana: po przewinięciu poza ekran i z powrotem wideo nie rusza samo (Task 1, test skryptu).
4. Szew pętli: ostatnia klatka ≈ pierwsza, a `loop` działa mimo braku nagłówka długości w WebM z `MediaRecorder` (Task 2, sprawdzenie w Chrome).
5. Pierwsza klatka wideo równa się zrzutowi, więc przejście z obrazka na wideo nie błyska (Task 2, porównanie wizualne).

---

### Task 1: Generator, skrypt i styl wideo w hero

**Files:**
- Create: `marketing/site/assets/hero-video.js`, `scripts/marketing/hero-video.test.mjs`
- Modify: `scripts/marketing/build.mjs`, `scripts/marketing/template.mjs`, `scripts/marketing/landing.mjs`, `marketing/site/assets/site.css`
- Test: `scripts/marketing/template.test.mjs`, `scripts/marketing/landing.test.mjs`, `scripts/marketing/build.test.mjs`, `scripts/marketing/hero-video.test.mjs`

**Interfaces:**
- Produces: `site.heroVideo?: { pl?: string, en?: string }` — opublikowane ścieżki, np. `/site-assets/video/hero-pl.webm`; `buildMarketing` ustawia je tylko dla plików istniejących w `<srcDir>/assets/video/`.
- Produces: `layoutLanding({ title, html, ctaHtml, heroExtra = "" })` — `heroExtra` trafia do `<div class="phone">` hero zaraz po zrzucie.
- Produces: w HTML landingu z wideo: `<video class="hero-video" src="…" muted loop playsinline preload="none" aria-hidden="true" width="480" height="933"></video>`, `<button class="video-toggle" type="button" hidden aria-pressed="false" data-pause="…" data-play="…">…</button>` (tekst = etykieta pauzy) i `<script defer src="/site-assets/hero-video.js"></script>` w `<head>`.
- Produces: `hero-video.js` — IIFE, szuka `.hero-video` i `.video-toggle`; klasa `playing` na `.phone` po zdarzeniu `playing`.

- [ ] **Step 1: Testy generatora.** W `template.test.mjs` dodać (z `SITE` rozszerzonym o `heroVideo: { pl: "/site-assets/video/hero-pl.webm", en: "/site-assets/video/hero-en.webm" }`):
  - `video: landing with a video gets the video, toggle and script once` — dokładnie jedno `<video` i jeden `hero-video.js`, `muted loop playsinline preload="none"`, brak słowa `autoplay`, `aria-hidden="true"`, `src="/site-assets/video/hero-pl.webm"`, przycisk z `data-pause="Zatrzymaj animację"` i `data-play="Uruchom animację"` (EN: `Pause animation`/`Play animation`), a `<img` zrzutu nadal jest w HTML.
  - `video: without site.heroVideo for the language nothing changes` — brak `<video`, `hero-video.js`, `video-toggle`.
  - `video: other page types never get the video` — artykuł i indeks z pełnym `heroVideo` nie zawierają `<video`.
  - Zmienić test „no scripts except JSON-LD and beacon”: dopuszcza także `<script defer src="/site-assets/hero-video.js"></script>`, ale tylko dla landingu z `heroVideo`.
  W `landing.test.mjs`: `heroExtra` pojawia się wewnątrz `.phone` hero, dokładnie raz, a bez zrzutu nie powstaje ramka. W `build.test.mjs`: `build: heroVideo is set only for files that exist` — po wrzuceniu pustego `assets/video/hero-pl.webm` do `makeSrc` strona PL ma `<video`, strona EN nie.
- [ ] **Step 2:** `npm run test:marketing` — Expected: nowe testy FAIL.
- [ ] **Step 3: Implementacja.** `build.mjs`: przed renderem `site = { ...site, heroVideo }` z istniejących plików. `template.mjs`: dla `type === "landing"` i `site.heroVideo?.[lang]` zbudować `heroExtra` (wideo + przycisk w `TEXT[lang]`: `pause`, `play`), dodać skrypt do `head()`, przekazać `heroExtra` do `layoutLanding`. `landing.mjs`: parametr `heroExtra`, wstawiany do `.phone` hero. `site.css`: `.phone{position:relative}`; `.hero-video{position:absolute;inset:0;width:100%;height:100%;border-radius:22px;opacity:0;pointer-events:none;transition:opacity .3s}`; `.playing .hero-video{opacity:1}`; `.video-toggle` pod ramką, min-height 48px, pigułka jak `.lang-switch`, `[hidden]` ukryty; `@media (prefers-reduced-motion:reduce){.hero-video,.video-toggle{display:none}}`.
- [ ] **Step 4:** `npm run test:marketing` — Expected: PASS.
- [ ] **Step 5: Testy skryptu** (`hero-video.test.mjs`, uruchamia plik przez `node:vm` na ręcznie napisanych atrapach `document`, `window.matchMedia`, `navigator.connection`, `IntersectionObserver`, elementów z `play()/pause()/addEventListener`):
  - `reduced motion: no play(), toggle stays hidden`
  - `saveData: no play(), toggle stays hidden`
  - `plays after load: calls play() once; on "playing" adds class and shows toggle`
  - `toggle pauses, sets aria-pressed true and swaps label to data-play; second click resumes`
  - `offscreen pauses; coming back resumes only if the user did not pause`
  - `play() rejection is swallowed and the toggle stays hidden`
  Run — Expected: FAIL (brak pliku).
- [ ] **Step 6: Implementacja `hero-video.js`** (≤ 40 linii, bez `let` poza stanem `userPaused`): start przy `load` (lub od razu, gdy `document.readyState === "complete"`), `IntersectionObserver` z progiem 0,25.
- [ ] **Step 7:** `npm run test:marketing` — Expected: PASS, 0 fail.
- [ ] **Step 8: Commit** `feat(marketing): hero video slot with pause control and reduced-motion support`

### Task 2: Nagranie scenariusza z aplikacji

**Files:**
- Create: `scripts/marketing/record-hero.mjs`, `marketing/site/assets/video/hero-pl.webm`, `marketing/site/assets/video/hero-en.webm`
- Test: `scripts/marketing/build.test.mjs`

**Interfaces:**
- Consumes: `buildMarketing` z Task 1 (używa plików w `assets/video/`).
- Produces: `node scripts/marketing/record-hero.mjs <pl|en> <outFile>` — narzędzie deweloperskie, poza buildem i poza `test:marketing`.

- [ ] **Step 1: Test budżetu** w `build.test.mjs`: `hero videos: both exist, are WebM, fit the 500 KB budget` — dla `pl` i `en`: plik istnieje, zaczyna się od bajtów `1A 45 DF A3`, `size ≤ 500 * 1024`.
- [ ] **Step 2:** `npm run test:marketing` — Expected: FAIL (brak plików).
- [ ] **Step 3: Przygotowanie aplikacji.** Uruchomić `VITE_PREMIUM_FREE_FOR_ALL=true npm run dev` (port 8080) w tle. Przejść bramkę logowania **bez zmian w repo**: w headless Chrome przez `Fetch.enable` odpowiadać atrapą sesji na zapytanie o sesję Neon Auth (`VITE_NEON_AUTH_URL` z `.env`) i `200 []` / `204` na zapytania do `VITE_NEON_DATA_API_URL`, żadne zapytanie nie wychodzi do sieci. Gdyby to nie wystarczyło, wolno tymczasowo, niezacommitowanie, wymusić `signedIn` w `src/routes/index.tsx:229` i zapisać w ledgerze `Ruling`; przed commitem `git diff -- src` musi być puste.
- [ ] **Step 4: `record-hero.mjs`.** Viewport 390×844 przy `deviceScaleFactor` 480/390, język z argumentu (ustawienie w localStorage `focus-flow-settings`, ominięcie samouczka i okna „co nowego” przez te same klucze, co dzisiejsze zrzuty), dane demo jak w `*-streak.webp` (Take meds, Drink water). Scenariusz jako stała tablica kroków `{ at: ms, do: ... }` w pliku: pusty ekran Zadania (równy `*-streak.webp`) → klik w pole → wpisanie krótkiego zadania znak po znaku → dodanie → odhaczenie → zakładka Nawyki → przewinięcie Cykli → powrót na Zadania do pierwszej klatki (~12 s). Klatki: `Page.startScreencast` (JPEG, `maxWidth` 480); kodowanie: druga karta, canvas 480×933 rysowany klatkami w czasie rzeczywistym, `captureStream` + `MediaRecorder('video/webm;codecs=vp9', { videoBitsPerSecond: 300000 })`; wynik zapisany do `outFile`.
- [ ] **Step 5: Nagrać** `pl` i `en` do `marketing/site/assets/video/`. Zdjąć dane: w klatkach wolno widzieć wyłącznie dane demo. Jeśli rozmiar > 500 KB, obniżyć bitrate lub skrócić pętlę; jeśli jakość zła, zapisać `Ruling` i zapytać właściciela o zgodę na instalację `ffmpeg` (nie instalować bez zgody).
- [ ] **Step 6: Sprawdzenie ręczne w Chrome** na zbudowanej stronie: pierwsza klatka wygląda jak zrzut `*-streak.webp`; `loop` faktycznie zapętla (odczyt `currentTime` po > 1 pętli, mimo braku długości w nagłówku); brak widocznego skoku na szwie; brak danych osobowych; `video.videoWidth/Height` = 480/933.
- [ ] **Step 7:** `npm run test:marketing` — Expected: PASS. `git diff -- src` — Expected: puste.
- [ ] **Step 8: Commit** `feat(marketing): record app demo loop for the landing hero`

### Task 3: Weryfikacja całości

**Files:** bez zmian, chyba że sprawdzenie coś wykryje (test, poprawka, osobny commit).

- [ ] `npm run build` i `WORKERS_CI=1 ALLOW_BRANCH_DEPLOY=1 npm run build` — oba `✅ Marketing: 22 pages`, istnieje `dist/client/index.html`, w `dist/client/site-assets/video/` oba WebM i `hero-video.js`; potem `git checkout src/routeTree.gen.ts`.
- [ ] Rozmiar `dist/server` skryptem z `CLAUDE.md` — Expected: 0,931 MiB.
- [ ] Lokalny serwer na `dist/client`, Lighthouse (`npx -y lighthouse@12`, blokada `*cloudflareinsights*`) dla `/pl/` i `/en/` — Expected: SEO 100, dostępność 100, CLS 0, wydajność ≥ 95.
- [ ] W Chrome: wideo startuje po załadowaniu i przycisk działa (PL i EN); z emulacją `prefers-reduced-motion: reduce` brak zapytania o `.webm` w sieci i brak przycisku; z wyłączonym JS zostaje zrzut; zrzuty 375 px i 1280 px bez poziomego przewijania.
- [ ] `sync-android.bat` krok 10 nadal usuwa `site-assets` (odczyt pliku, bez uruchamiania).
- [ ] `git status` czysty, `git diff 3a1a85e -- src` puste; push na `main` tylko po zgodzie właściciela.
