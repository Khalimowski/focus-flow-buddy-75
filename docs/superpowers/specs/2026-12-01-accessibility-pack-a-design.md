# Paczka A: dostępność (UX/UI review, P1) — krótki projekt

Data: 2026-12-01. Rozmiar: mała zmiana (wiele drobnych edycji, bez nowych podsystemów).
Źródło: przegląd UX Researcher + UI Finish-Gate Reviewer, pozycje P1 nr 5, 6, 7, 9, 10.
Poza zakresem: nr 8 (ramka fokusu) i zoom z nr 5 — na prośbę właściciela. Zoom zostaje zablokowany (`__root.tsx` viewport bez zmian).

## Cel
Osoby z ADHD, słabowidzące i wrażliwe na ruch mają móc czytać i używać FlowDay bez
walki z interfejsem. Nic nie zmienia się w zachowaniu produktu, tylko w czytelności,
ruchu i komunikatach dla czytników ekranu.

## Anty-cele
Brak zmian układu, nazw zakładek, onboardingu ani tekstów marketingowych (to paczki B i C).
Brak nowego systemu motywów. Nie ruszamy `muted-foreground` ani reszty tokenów.

## Podejścia
1. **Punktowe poprawki w każdym pliku** (wybrane). Najmniejszy diff, łatwy do cofnięcia.
2. Globalne przebudowanie typografii i kolorów. Odrzucone: ryzyko rozjechania układu,
   którego nie mogę obejrzeć bez uruchomienia aplikacji.

## Zmiany
- **5. Zoom.** POMINIĘTY decyzją właściciela (blokada przybliżania zostaje).
- **6. Reduced motion.** `<MotionConfig reducedMotion="user">` w korzeniu aplikacji
  + w `styles.css` blok `@media (prefers-reduced-motion: reduce)` skracający animacje i
  przejścia CSS. Kropka „dziś" (`TaskList.tsx:849`) i `MicButton` pulsują tylko przy
  `motion-safe:`.
- **7. Czytniki ekranu.** `InAppToaster`: `role="status" aria-live="polite"`, przycisk
  zamknięcia z `aria-label={t("close")}` (klucz istnieje w EN i PL). `AuthGate`: błąd
  `role="alert"`, info `role="status"`, `aria-label` na polach (e-mail, kod, hasło) i na polu
  tytułu zadania. `Streaks`: kratki z `role="img"` i etykietą daty + stanu (3 nowe klucze
  i18n, EN i PL). Nawigacja: `aria-current="page"` na aktywnej zakładce; pasek dni:
  `aria-pressed`.
- **9. Kontrast.** Nowy token `--mint-text` (ciemniejszy w motywie jasnym, w ciemnym
  równy `--mint`); `.text-mint` w `styles.css` wskazuje na niego. Nowe tokeny
  `--habit`, `--habit-text`, `--habit-foreground`, `--cycle`, `--cycle-text`,
  `--cycle-foreground` w obu motywach, zmapowane w `@theme inline`. Zamiana 22 użyć
  surowego `amber-*`/`sky-*` w `TaskList`, `TaskTimeline`, `EndOfDayReview`, `Analytics`.
  Dziś biały tekst na `bg-amber-500` ma niski kontrast, dlatego wypełnienia dostają
  ciemny `*-foreground`, jak już robi `bg-mint`.
- **10. Typografia.** Podłoga 11 px: `text-[8px]` (2), `text-[9px]` (12) i `text-[10px]` (45)
  → `text-[11px]`. Uwaga: raport proponował 12 px. Pełne 12 px dotknęłoby ~110 miejsc
  w układach, których nie widzę (14 kratek serii, pięć zakładek na 375 px), więc 12 px
  zostaje na po obejrzeniu zrzutów.

## Weryfikacja
- Nowy test `node --test` (`scripts/a11y/contrast.test.mjs`) czyta `styles.css`, liczy
  kontrast tokenów tekstowych w obu motywach i wymaga ≥ 4,5:1. Pisany pierwszy, ma
  najpierw failować.
- `npx tsc --noEmit`, `npm run lint`, `npm run build` oraz `WORKERS_CI=1 npm run build`.
- Grep: brak `amber-`/`sky-` w komponentach, brak `user-scalable=no`, brak `text-[8/9/10px]`.
- Oglądam zrzuty 390 px i 1440 px (jasny/ciemny) przez przeglądarkę, o ile da się uruchomić
  `npm run dev`. Jeśli nie, napiszę wprost, że wygląd nie był sprawdzony.

## Wersja
Paczka zmienia kod aplikacji, więc według `CLAUDE.md`: `versionCode` +1, `versionName`,
`APP_VERSION` w `changelog.ts` i wpis „co nowego" EN i PL (zoom i ruch widoczne dla
użytkownika). `version.json` nie ruszam.

## Zostawione wykonawcy
Dokładne wartości OKLCH tokenów (dobiorę testem kontrastu), kolejność edycji,
sformułowania 3 nowych kluczy i18n.
