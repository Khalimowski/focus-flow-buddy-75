# FlowDay — badanie słów kluczowych i mapa stron

Data: 2026-12-01 · Status: do weryfikacji danymi z Search Console po 4–8 tygodniach

## Metoda (przeczytaj najpierw)

**Nie mamy żadnych zmierzonych danych o wolumenie.** Nie było dostępu do narzędzia
(Ahrefs, Senuto, Semrush, Keyword Planner, Search Console). Każda liczba i ocena
poniżej to `szacunek`, a nie pomiar.

Jak szacowano:

- **Popyt (szacunek)** — skala względna: `wysoki` / `średni` / `niski` / `bardzo niski`.
  Podstawą były: obecność frazy w wynikach i tytułach (poradniki ClickUp PL,
  listingi Google Play i App Store, artykuły ADDitude, Healthline, Psychology Today,
  Understood), liczba konkurencyjnych stron celujących w frazę, naturalność
  sformułowania (czy ludzie tak piszą), oraz ogólna wiedza o tym, że fraza angielska
  ma wielokrotnie większy rynek niż polska. To intuicja oparta na sygnałach, nie liczba.
- **Konkurencja (szacunek)** — `wysoka` (duże marki: ClickUp, Todoist, Healthline,
  strony medyczne), `średnia` (aplikacje ADHD z własnymi stronami: Tiimo, Llama Life,
  FocusFlow ADHD Organizer, Remindoo), `niska` (fraza specyficzna, mało dedykowanych stron).
- **Priorytet** — łączy realną szansę małej, nowej domeny (`flowday.day`, zero autorytetu)
  z tym, jak blisko fraza jest instalacji. `P1` = pierwsze do napisania, `P2` = potem,
  `P3` = opcjonalnie / tylko jeśli dane to potwierdzą.
- Sygnały szukano wyszukiwarką; nie mamy dostępu do podpowiedzi Google ani „Ludzie pytają też”
  w formie, którą dałoby się zapisać, więc te elementy są ocenione pośrednio. Fora i Reddit
  nie zostały przeszukane bezpośrednio (do uzupełnienia w kampanii).

Zasady, które zastosowano:

- Tylko funkcje, które FlowDay naprawdę ma (patrz `src/lib/i18n.ts`, `changelog.ts`):
  zadania z godziną i czasem trwania, przypomnienia (powiadomienia), nawyki w wybrane dni,
  zakładka Cykle (powtarzające się terminy), lista To-Do, seria dni z zamrożeniami,
  widżet na ekran główny, widok osi czasu i kalendarz miesiąca, dyktowanie głosem (darmowe),
  synchronizacja między urządzeniami, synchronizacja z Kalendarzem Google, przegląd końca dnia,
  język PL/EN.
- **Nie targetujemy**: „Podsumowania/Insights” (Premium, tylko w przeglądarce), przeglądarkowej
  wersji (Premium) jako głównej obietnicy, ani niczego, czego aplikacja nie robi (timer
  skupienia, body doubling, AI-planner, tryb „bez serii”).
- **Frazy medyczne**: „leczenie ADHD”, „ADHD treatment”, „objawy”, „diagnoza”, „leki na ADHD” —
  **odrzucone** jako cele stron. Nie ma też artykułu pod „leczenie ADHD” (decyzja: dropped;
  temat nie jest powiązany z żadną funkcją, a ryzyko medycznych twierdzeń przewyższa zysk).
  W treściach można wspomnieć, że FlowDay to narzędzie organizacyjne, nie terapia.
- Strony funkcji i artykuły mają **różnych właścicieli fraz** (brak kanibalizacji):
  landing = marka + „aplikacja na ADHD”; strona funkcji = jedna funkcja; artykuł = pytanie
  informacyjne, z linkiem do strony funkcji.

## Polski — frazy

| fraza | intencja | szacowany popyt (szacunek) | konkurencja (szacunek) | strona docelowa (id) | priorytet |
|---|---|---|---|---|---|
| aplikacja na ADHD | komercyjna/nawigacyjna | wysoki | wysoka (ClickUp PL, blogi) | pl-landing | P1 |
| aplikacja dla osób z ADHD android | transakcyjna | średni | średnia | pl-landing | P1 |
| darmowa aplikacja na ADHD | transakcyjna | średni | średnia | pl-landing | P2 |
| aplikacja do przypomnień dla ADHD | transakcyjna | średni | niska–średnia | pl-przypomnienia | P1 |
| przypomnienia o zadaniach android adhd | transakcyjna | niski | niska | pl-przypomnienia | P1 |
| aplikacja żeby nie zapominać o zadaniach | problemowa/transakcyjna | średni | średnia | pl-przypomnienia | P2 |
| aplikacja do nawyków adhd | transakcyjna | średni | niska–średnia | pl-nawyki | P1 |
| codzienne przypomnienia o nawykach android | transakcyjna | niski | niska | pl-nawyki | P2 |
| rutyna dzienna adhd aplikacja | problemowa | niski | średnia (ClickUp PL) | pl-nawyki | P2 |
| seria dni nawyki aplikacja (streak) | komercyjna | niski | niska | pl-seria | P3 |
| nawyki bez presji / bez wstydu po opuszczonym dniu | problemowa | bardzo niski | niska | pl-seria | P3 |
| widżet z zadaniami android | transakcyjna | średni | średnia (ogólne to-do) | pl-widzet | P1 |
| widżet lista zadań ekran główny adhd | transakcyjna | niski | niska | pl-widzet | P2 |
| przypomnienie co 5 tygodni / co roku aplikacja | problemowa | niski | niska | pl-cykle | P2 |
| przypomnienie o szczepieniu psa / kleszcze pchły co miesiąc | problemowa | niski–średni (sezonowy) | niska | pl-cykle | P2 |
| powtarzające się terminy aplikacja android | transakcyjna | niski | średnia | pl-cykle | P3 |
| ślepota czasowa adhd | informacyjna | średni | średnia | pl-slepota-czasu | P1 |
| jak pamiętać o zadaniach adhd | informacyjna | średni | średnia | pl-zapominanie | P1 |
| zapominanie adhd jak sobie radzić | informacyjna | średni | średnia–wysoka | pl-zapominanie | P2 |
| najlepsze aplikacje na ADHD (android) | komercyjna | wysoki | wysoka (ClickUp) | pl-aplikacje-adhd | P2 |
| lista zadań adhd jak prowadzić | informacyjna | średni | średnia | pl-lista-zadan | P2 |
| leczenie ADHD, objawy, diagnoza, leki | informacyjna (medyczna) | wysoki | bardzo wysoka | brak (odrzucone) | — |

## English — keywords

| fraza | intencja | szacowany popyt (szacunek) | konkurencja (szacunek) | strona docelowa (id) | priorytet |
|---|---|---|---|---|---|
| adhd app android | komercyjna | wysoki | wysoka (Tiimo, Llama Life, FocusFlow) | en-landing | P1 |
| free adhd app for android | transakcyjna | średni | średnia | en-landing | P1 |
| adhd planner app | komercyjna | wysoki | wysoka | en-landing | P3 |
| adhd reminder app android | transakcyjna | średni | średnia | en-reminders | P1 |
| reminder app for adhd forgetful | problemowa | średni | średnia | en-reminders | P2 |
| adhd to do list app with reminders | transakcyjna | średni | średnia–wysoka | en-reminders | P2 |
| adhd habit tracker app android | transakcyjna | średni | średnia | en-habits | P1 |
| habit tracker repeat on certain days | transakcyjna | niski | średnia | en-habits | P2 |
| adhd routine app | problemowa | średni | średnia | en-habits | P2 |
| habit streak freeze app | komercyjna | niski | niska–średnia | en-streaks | P2 |
| adhd habit tracker no shame streak | problemowa | niski | niska–średnia (vendor blogs) | en-streaks | P2 |
| android task widget home screen | transakcyjna | średni | średnia | en-widget | P1 |
| to do widget android adhd | transakcyjna | niski | niska | en-widget | P2 |
| recurring reminder every few weeks app | problemowa | niski | niska | en-cycles | P2 |
| pet flea and tick reminder app | problemowa | niski–średni | niska | en-cycles | P2 |
| birthday and yearly reminder app | transakcyjna | średni | wysoka | en-cycles | P3 |
| adhd time blindness | informacyjna | wysoki | wysoka (Understood, Cleveland Clinic) | en-time-blindness | P2 (trudna) |
| adhd time blindness reminders | informacyjna/problemowa | niski–średni | średnia | en-time-blindness | P1 |
| forgetting tasks adhd how to remember | informacyjna | średni | średnia–wysoka | en-forgetting | P1 |
| best adhd apps android | komercyjna | wysoki | wysoka | en-best-apps | P2 |
| adhd to do list that works | informacyjna | średni | średnia–wysoka | en-todo-list | P2 |
| adhd treatment | informacyjna (medyczna) | wysoki | bardzo wysoka | brak (odrzucone) | — |

## Mapa stron

Konwencja id: `<lang>-<krótki-kebab>`; `<lang>-blog` zarezerwowane. Slug landingu pusty,
artykuły zaczynają się od `blog/`. Wszystkie slugi: `a-z0-9` i `-`, bez ogonków.

| id | lang | type | slug | twin id | main phrase | 1-line angle |
|---|---|---|---|---|---|---|
| pl-landing | pl | landing | (pusty) | en-landing | aplikacja na ADHD | Darmowa aplikacja na Androida: zadania, nawyki, przypomnienia i seria w jednym miejscu. |
| en-landing | en | landing | (pusty) | pl-landing | adhd app android | Free Android app for tasks, habits and reminders built to be forgiving, not shaming. |
| pl-przypomnienia | pl | feature | aplikacja-przypomnienia-adhd | en-reminders | aplikacja do przypomnień dla ADHD | Przypomnienia o godzinie i czasie trwania zadania, odhaczanie z powiadomienia. |
| en-reminders | en | feature | adhd-reminder-app | pl-przypomnienia | adhd reminder app android | Task reminders with a time and a duration, tick off straight from the notification. |
| pl-nawyki | pl | feature | nawyki-adhd-aplikacja | en-habits | aplikacja do nawyków adhd | Codzienne nawyki w wybrane dni tygodnia, np. siłownia tylko w poniedziałki. |
| en-habits | en | feature | adhd-habit-tracker-app | pl-nawyki | adhd habit tracker app android | Habits that repeat on the days you choose, with reminders at the times you pick. |
| pl-seria | pl | feature | seria-dni-zamrozenia | en-streaks | seria dni nawyki aplikacja | Seria liczy zadania, to-do i nawyki, a zamrożenia ratują opuszczony dzień. |
| en-streaks | en | feature | streak-freeze-habit-app | pl-seria | habit streak freeze app | A streak that counts any finished item and forgives a missed day with freezes. |
| pl-widzet | pl | feature | widzet-zadania-android | en-widget | widżet z zadaniami android | Zadania na ekranie głównym i odhaczanie bez otwierania aplikacji. |
| en-widget | en | feature | android-task-widget | pl-widzet | android task widget home screen | Open tasks on your home screen, tick them off without opening the app. |
| pl-cykle | pl | feature | cykliczne-terminy-przypomnienia | en-cycles | przypomnienie co 5 tygodni aplikacja | Zakładka Cykle: pchły i kleszcze, szczepienia, urodziny, z odliczaniem dni. |
| en-cycles | en | feature | recurring-reminders-app | pl-cykle | recurring reminder every few weeks app | Cycles tab for things that come round every few weeks or years, with days left. |
| pl-slepota-czasu | pl | article | blog/slepota-czasowa-adhd | en-time-blindness | ślepota czasowa adhd | Czym jest, i jak przypomnienia z wyprzedzeniem i czas trwania zadania pomagają. Z zastrzeżeniem, że to nie porada medyczna. |
| en-time-blindness | en | article | blog/adhd-time-blindness-reminders | pl-slepota-czasu | adhd time blindness reminders | Practical use of layered reminders and durations for time blindness; no medical claims. |
| pl-zapominanie | pl | article | blog/jak-pamietac-o-zadaniach-adhd | en-forgetting | jak pamiętać o zadaniach adhd | Konkretne sposoby: jedno miejsce, przypomnienia, nawyki, widżet. |
| en-forgetting | en | article | blog/adhd-forgetting-tasks | pl-zapominanie | forgetting tasks adhd how to remember | A short system for not losing tasks: one inbox, reminders, widget. |
| pl-aplikacje-adhd | pl | article | blog/aplikacje-na-adhd-android | en-best-apps | najlepsze aplikacje na adhd android | Uczciwy przegląd kategorii aplikacji (nie ranking), kiedy wybrać FlowDay a kiedy coś innego. |
| en-best-apps | en | article | blog/best-adhd-apps-android | pl-aplikacje-adhd | best adhd apps android | Honest guide to types of ADHD apps on Android and where FlowDay fits. |
| pl-lista-zadan | pl | article | blog/lista-zadan-adhd | en-todo-list | lista zadań adhd jak prowadzić | Krótka lista na dziś, podział zadań, sekcja „Zrobione” — jak to ułożyć w FlowDay. |
| en-todo-list | en | article | blog/adhd-to-do-list | pl-lista-zadan | adhd to do list that works | How to keep a short daily list and a separate long list without overwhelm. |

Podsumowanie: 2 landingi, 5 stron funkcji na język (10 łącznie), 8 artykułów (4 pary bliźniacze).
Dodatkowe, odrzucone na starcie (brak funkcji lub ryzyko medyczne): „leczenie ADHD”,
„body doubling”, „timer skupienia / pomodoro”, „AI planner”.

Uwagi o kanibalizacji do zachowania przy pisaniu treści: landing nie powinien mieć w tytule
„przypomnienia” ani „nawyki” jako głównej frazy (należą do stron funkcji); `*-seria`/`*-streaks`
nie powinny używać „nawyki”/„habit tracker” jako frazy głównej (należą do `*-nawyki`/`en-habits`);
artykuły linkują do strony funkcji, ale nie powtarzają jej frazy głównej w tytule.

## Do weryfikacji po 4–8 tygodniach w Search Console

1. Strony → Skuteczność, wymiary `strona` + `zapytanie`: jakie zapytania faktycznie przynoszą
   wyświetlenia każdej z 20 stron? Zastąpić te szacunki zmierzonymi liczbami.
2. Kanibalizacja: czy dwie strony (np. `pl-landing` i `pl-przypomnienia`) wyświetlają się na to
   samo zapytanie na pozycjach 1–20 z rozdzielonymi kliknięciami? Jeśli tak, wyznaczyć jednego
   właściciela i odświeżyć tytuł/H1 drugiej.
3. Indeksowanie: ile z URL-i w `sitemap.xml` jest zaindeksowanych; czy `/pl/` i `/en/` są
   w indeksie; czy hreflang nie ma błędów („brak tagu zwrotnego”).
4. Które frazy P3 i „odrzucone” mają faktyczne wyświetlenia? Jeśli `en-streaks` lub `pl-seria`
   nie mają ruchu, rozważyć scalenie z `*-habits` / `*-nawyki`.
5. Czy strony w pozycjach 4–20 mają CTR poniżej średniej — poprawić title/description.
6. Czy polskie strony w ogóle dostają wyświetlenia (popyt PL może być mniejszy niż szacowany) —
   jeśli nie, przesunąć nakład na EN.
7. Pomiar celu: kliknięcia „Pobierz z Google Play” po UTM/`referrer` w Play Console → Pozyskiwanie,
   per strona; porównać z wejściami z Cloudflare Web Analytics.
8. Nowe zapytania z Search Console, których tu nie ma — kandydaci na kolejne artykuły.
