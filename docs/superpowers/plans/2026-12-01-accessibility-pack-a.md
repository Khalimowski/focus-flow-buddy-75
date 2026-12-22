# Paczka A: dostępność — plan wykonania

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wdrożyć punkty 5, 6, 7, 9 i 10 z przeglądu UX/UI (zoom, reduced motion, semantyka dla czytników ekranu, kontrast kolorów, minimalny rozmiar tekstu).

**Architecture:** Punktowe edycje w istniejących plikach. Kolory przechodzą z surowych klas Tailwind na tokeny w `src/styles.css` (para jasny/ciemny, jak dziś `--mint`). Regresje pilnuje jeden plik testów statycznych uruchamiany przez `node --test`, pisany przed kodem.

**Tech Stack:** TanStack Start + React, Tailwind v4 (`@theme inline`), framer-motion, zustand i18n (`src/lib/i18n.ts`), `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-01-accessibility-pack-a-design.md`

## Global Constraints

- Podłoga tekstu: 11 px (`text-[8px]`, `text-[9px]`, `text-[10px]` → `text-[11px]`). 12 px NIE w tej paczce.
- Zoom POZOSTAJE zablokowany (decyzja właściciela); nie ruszać viewport meta w `__root.tsx`.
- Każdy nowy klucz `t()` musi istnieć w `en` i `pl` w `src/lib/i18n.ts`, inaczej `tsc` pada.
- Nowe tokeny: `--mint-text`, `--habit`, `--habit-text`, `--habit-foreground`, `--cycle`, `--cycle-text`, `--cycle-foreground`; osobne wartości w `:root` (ciemny) i `.light`.
- Kontrast tokenów tekstowych ≥ 4,5:1 na `--card` w obu motywach; `*-foreground` na swoim wypełnieniu ≥ 4,5:1.
- Nie ruszać: `version.json`, `muted-foreground`, `bg-mint`/`border-mint` (wypełnienia), nazw zakładek, onboardingu.
- Bump wersji: `versionCode` +1 w `android/app/build.gradle`, `versionName`, `APP_VERSION` w `src/lib/changelog.ts` (równe), wpis `CHANGELOG` na górze w `en` i `pl`.
- Commity tylko na wyraźną prośbę właściciela. Kroki „Commit" poniżej to propozycja do zatwierdzenia, nie automat. Jeden logiczny commit na zadanie.
- Nie dodawać ręcznie pluginów tanstack/react/tailwind/nitro do `vite.config.ts`.

## Review Focus

- Pinch-zoom w WebView Androida po odblokowaniu: czy stały pasek nawigacji i baner reklamowy nie rozjeżdżają się przy powiększeniu (sprawdzenie ręczne).
- Pięć zakładek na 375 px po zmianie 10→11 px: etykieta nie może wypychać paska poza ekran (`truncate` zostaje).
- 14 kratek serii na 390 px po 10→11 px: cyfry mieszczą się w komórce (~17 px).
- `reducedMotion="user"` przy włączonym „Usuń animacje" w systemie: lista nadal się renderuje i nie znika (wiersze używają `layout` i `AnimatePresence`).
- Etykiety dat w kratkach serii: formatowane lokalnym językiem aplikacji (PL/EN), nie angielskim na sztywno.

---

### Task 1: Test strażnik + tokeny kolorów

**Files:**
- Create: `scripts/a11y/a11y.test.mjs`
- Modify: `package.json` (skrypt `"test:a11y": "node --test \"scripts/a11y/*.test.mjs\""`)
- Modify: `src/styles.css` (tokeny w `@theme inline` ok. linii 131, `:root` ok. 174–181, `.light` ok. 241–248, `.text-mint` ok. 378)

**Interfaces:**
- Produces: tokeny CSS `--mint-text`, `--habit`, `--habit-text`, `--habit-foreground`, `--cycle`, `--cycle-text`, `--cycle-foreground` oraz klasy Tailwind `text-habit`, `bg-habit`, `border-habit`, `text-habit-text`, `text-habit-foreground`, analogicznie `cycle`. `.text-mint` czyta `--mint-text`.

- [ ] **Step 1: Napisz test `a11y.test.mjs`** (node:test, bez zależności). Zawiera helpery `oklchToRelativeLuminance(l, c, h)` i `contrast(a, b)` (OKLCH → OKLab → liniowe sRGB → luminancja WCAG) oraz `readTheme(css, selector)` wyciągającą deklaracje `--nazwa: oklch(...)` z bloku `:root` (ciemny) i `.light`. Testy (nazwy dokładnie):
  - `mint-text, habit-text, cycle-text have >= 4.5:1 on --card in both themes`
  - `habit-foreground and cycle-foreground have >= 4.5:1 on their fill in both themes`
  - `viewport meta does not block zoom` — `src/routes/__root.tsx` nie zawiera `user-scalable=no` ani `maximum-scale`
  - `no raw amber or sky utilities in src/components` — brak dopasowań `/\b(?:text|bg|border)-(?:amber|sky)-/`
  - `no text below 11px` — brak `/text-\[(?:8|9|10)px\]/` w `src/**/*.tsx`
  Testy ostatnich trzech są ZIELONE dopiero po Task 2, 3 i 5; to zamierzone (czerwone na starcie).

- [ ] **Step 2: Uruchom, potwierdź że failuje**
  Run: `node --test "scripts/a11y/*.test.mjs"`
  Expected: FAIL (brak tokenów, `user-scalable=no`, amber/sky, małe teksty).

- [ ] **Step 3: Dodaj tokeny w `styles.css`.** Ciemny motyw: `--mint-text` = `--mint`; `--habit` ≈ ciepły bursztyn, `--cycle` ≈ chłodny błękit (odcienie z dzisiejszych `amber-500`/`sky-500`), `*-text` jaśniejsze, `*-foreground` ciemne. Jasny motyw: `--mint-text` wyraźnie ciemniejszy niż `--mint` (L ok. 0,45–0,5), `*-text` ciemne, `*-foreground` jasne lub ciemne zależnie od wypełnienia. Wartości dobierz tak, by test z Step 1 przeszedł dla kontrastu; zapisz w komentarzu przy tokenach „dlaczego" (styl istniejących komentarzy). Zmapuj w `@theme inline` jako `--color-habit`, `--color-habit-text`, `--color-habit-foreground`, `--color-cycle*`. `.text-mint { color: var(--mint-text); }`.

- [ ] **Step 4: Uruchom test kontrastu**
  Run: `node --test "scripts/a11y/*.test.mjs"`
  Expected: dwa testy kontrastu PASS; pozostałe trzy nadal FAIL.

- [ ] **Step 5: Commit (po zgodzie właściciela)**
  `git add scripts/a11y package.json src/styles.css` — „test(a11y): contrast guard and habit/cycle/mint-text tokens"

### Task 2: Zamiana amber/sky na tokeny

**Files:**
- Modify: `src/components/TaskList.tsx` (634–641, 720–727, 741–746, 808–813), `src/components/TaskTimeline.tsx` (393–400, 511–513, 554–556), `src/components/EndOfDayReview.tsx:357`, `src/components/Analytics.tsx:210`

**Interfaces:**
- Consumes: klasy `habit*` / `cycle*` z Task 1.

- [ ] **Step 1:** Mapowanie: `amber` = habit, `sky` = cycle. Wypełnienia `bg-amber-500 text-white` → `bg-habit text-habit-foreground`; obramowania `border-amber-500` → `border-habit`; tła `bg-amber-500/[0.06]` → `bg-habit/[0.06]`; teksty plakietek (`text-amber-600` itp.) → `text-habit-text`; ikony dekoracyjne `text-amber-500/40` → `text-habit-text/60`. Analogicznie `sky` → `cycle`. Nie zmieniaj logiki ani układu.
- [ ] **Step 2: Uruchom**
  Run: `node --test "scripts/a11y/*.test.mjs"` — test `no raw amber or sky utilities` PASS.
- [ ] **Step 3:** `npx tsc --noEmit` — brak błędów.
- [ ] **Step 4: Commit (po zgodzie)** — „fix(a11y): habit and cycle colours as contrast-checked tokens"

### Task 3: Reduced motion (zoom pominięty)

**Files:**
- Modify: `src/routes/__root.tsx:87` oraz korzeń drzewa komponentów w tym pliku
- Modify: `src/styles.css` (blok w `@layer base`)
- Modify: `src/components/TaskList.tsx:849`, `src/components/MicButton.tsx:168`

- [ ] **Step 1:** POMINIĘTY (zoom).
- [ ] **Step 2:** Owiń aplikację w `<MotionConfig reducedMotion="user">` (import z `framer-motion`) w komponencie korzenia `__root.tsx`.
- [ ] **Step 3:** W `styles.css` dodaj `@media (prefers-reduced-motion: reduce)` skracający `animation-duration`, `animation-iteration-count`, `transition-duration` i `scroll-behavior` dla `*, ::before, ::after`.
- [ ] **Step 4:** `animate-pulse` w `TaskList.tsx:849` i `MicButton.tsx:168` → `motion-safe:animate-pulse`.
- [ ] **Step 5: Uruchom**
  Run: `node --test "scripts/a11y/*.test.mjs"` — test `viewport meta does not block zoom` PASS; `npx tsc --noEmit` czysto.
- [ ] **Step 6: Commit (po zgodzie)** — „fix(a11y): allow zoom and respect reduced motion"

### Task 4: Semantyka dla czytników ekranu

**Files:**
- Modify: `src/lib/i18n.ts` (3 klucze w `en` i `pl`: `streak_cell_done`, `streak_cell_frozen`, `streak_cell_missed`; np. „{date}: done / frozen / missed" — format zgodny z istniejącym wzorcem interpolacji w pliku)
- Modify: `src/components/InAppToaster.tsx`, `src/components/AuthGate.tsx` (≈241–247 oraz pola 210–236), `src/components/Streaks.tsx` (84–98), `src/routes/index.tsx` (nawigacja ≈316–336), `src/components/TaskList.tsx` (pasek dni ≈833–850, pole tytułu ≈874)

- [ ] **Step 1:** `InAppToaster`: kontener `role="status" aria-live="polite"`; przycisk zamknięcia `aria-label={t("close")}` (klucz istnieje).
- [ ] **Step 2:** `AuthGate`: `<p>` błędu → `role="alert"`, info → `role="status"`; każdemu `Input` dodaj `aria-label` równy jego placeholderowi (e-mail, `reset_code`, hasło).
- [ ] **Step 3:** `Streaks`: każda kratka `role="img"` + `aria-label` z lokalnie sformatowaną datą i stanem (done/frozen/missed) z nowych kluczy. Data przez istniejącego helpera locale używanego w pliku, nie na sztywno po angielsku.
- [ ] **Step 4:** `index.tsx`: aktywna zakładka `aria-current="page"`. `TaskList`: przyciski dni `aria-pressed={active}`; pole tytułu nowego zadania `aria-label` równy jego placeholderowi.
- [ ] **Step 5: Uruchom**
  Run: `npx tsc --noEmit` — czysto (potwierdza parę kluczy EN/PL); `npm run lint` — bez nowych błędów.
- [ ] **Step 6: Commit (po zgodzie)** — „fix(a11y): live regions, labels and state for screen readers"

### Task 5: Podłoga typografii 11 px

**Files:**
- Modify: wszystkie `src/**/*.tsx` zawierające `text-[8px]`, `text-[9px]` lub `text-[10px]` (≈59 miejsc; lista: `grep -rln`)

- [ ] **Step 1:** Zamień trzy rozmiary na `text-[11px]` w całym `src`. Nie zmieniaj niczego innego.
- [ ] **Step 2: Uruchom**
  Run: `node --test "scripts/a11y/*.test.mjs"` — wszystkie 5 testów PASS.
- [ ] **Step 3:** `npx tsc --noEmit` i `npm run lint` czysto.
- [ ] **Step 4: Commit (po zgodzie)** — „fix(a11y): raise smallest text to 11px"

### Task 6: Wersja i „co nowego"

**Files:**
- Modify: `android/app/build.gradle`, `src/lib/changelog.ts`

- [ ] **Step 1:** Odczytaj aktualne `versionCode`/`versionName`; `versionCode` +1, `versionName` patch +1; `APP_VERSION` w `changelog.ts` równy `versionName`.
- [ ] **Step 2:** Wpis na górze `CHANGELOG`, `en` i `pl`, językiem użytkownika: możesz powiększać ekran, aplikacja respektuje „ogranicz ruch", czytelniejsze kolory i mały tekst, lepsze działanie z czytnikiem ekranu. Bez słów o refaktorze.
- [ ] **Step 3:** `version.json` nie ruszać. `npx tsc --noEmit` czysto.
- [ ] **Step 4: Commit (po zgodzie)** — „chore: bump version for accessibility pack"

### Task 7: Weryfikacja końcowa

- [ ] **Step 1:** `node --test "scripts/a11y/*.test.mjs"`, `npm run test:marketing` — wszystko PASS (marketing nie może się zepsuć).
- [ ] **Step 2:** `npx tsc --noEmit`, `npm run lint`.
- [ ] **Step 3:** `npm run build` oraz `WORKERS_CI=1 npm run build` — oba dają `dist/client/index.html`; sprawdź też rozmiar `dist/server` komendą z `CLAUDE.md` (poniżej 3,00 MiB).
- [ ] **Step 4:** Jeśli da się uruchomić `npm run dev` (port 8080), obejrzyj zrzuty 390 px i 1440 px, jasny i ciemny motyw: zakładki, 14 kratek serii, plakietki nawyków i cykli, logowanie. Jeśli się nie da, napisz wprost, że wyglądu nie sprawdzono.
- [ ] **Step 5:** Pokaż właścicielowi wyniki poleceń i listę zmian; zapytaj o commity.
