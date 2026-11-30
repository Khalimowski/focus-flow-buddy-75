# SEO i kampania marketingowa FlowDay — projekt

Data: 2026-11-30 · Status: do akceptacji (po builder check)

## Po co

FlowDay ma rosnąć przez wyszukiwarki: Polacy i osoby z ADHD na całym świecie
mają znajdować aplikację w Google i instalować ją z Google Play
(`com.khalimowski.focusflow`). Sukces = rosnąca liczba wejść z wyników
organicznych na strony FlowDay i kliknięć „Pobierz z Google Play”.

## Stan dziś (zbadane 2026-11-30)

- `flowday.day/` to SPA. Robot dostaje `<head>` z tytułem/opisem po angielsku
  i **pusty `<body>`** — nie ma czego zaindeksować.
- `sitemap.xml` → 404. `robots.txt` = `Allow: /`. `og.png` istnieje (1200×630).
- Indeksowalne podstrony: tylko `/privacy`, `/delete-account`.
- Workers serwuje `dist/client` jako statyczne assety (`/privacy`, `/og.png` → 200),
  więc plik `dist/client/pl/index.html` będzie dostępny pod `/pl/`.
- `dist/client` jest też `webDir` Capacitora — wszystko, co tam trafi, ląduje w APK.

## Cele

1. Indeksowalne, statyczne strony marketingowe PL i EN z jednym głównym CTA:
   badge „Pobierz z Google Play” (link do Play z parametrem `referrer`/UTM per strona).
2. Strony pod konkretne intencje wyszukiwania (lista z badania słów kluczowych),
   plus blog: 6–10 artykułów na start, po połowie PL/EN tam, gdzie fraza ma wolumen.
3. Technika SEO: `sitemap.xml`, `hreflang` (pl/en/x-default), canonical, dane
   strukturalne (`SoftwareApplication`, `FAQPage`, `Article`, `BreadcrumbList`),
   OG/Twitter per strona, `robots.txt` z `Sitemap:`, `llms.txt` dla wyszukiwarek AI.
4. Materiały marketingowe (pliki w repo, nie kod aplikacji): badanie słów
   kluczowych, poprawiony opis Google Play (ASO, PL/EN), plan kampanii z
   gotowymi tekstami reklam i postów.

## Nie-cele

- Zmiana `/` — zostaje aplikacją (to wariant B, osobny projekt później).
- Wykupowanie reklam, zakładanie kont reklamowych, publikacja postów — dostarczamy
  gotowe materiały, uruchamia je właściciel.
- Zmiany w kodzie aplikacji React, w routingu TanStack, w buildzie Vite/Nitro.
- Pre-render tras TanStack (świadomie wyłączony, build jest kruchy).

## Anty-cele (porażka, nawet jeśli „działa”)

- Cokolwiek psuje aplikację webową, Capacitora albo deploy (`dist/client/index.html`
  musi powstać w obu buildach, `dist/server` bez wzrostu).
- Treści obiecujące leczenie / medyczne twierdzenia o ADHD. FlowDay to narzędzie,
  nie terapia — żadnych „wyleczy”, „zastąpi leki”, zmyślonych statystyk i opinii.
- Zmyślone recenzje, oceny w `AggregateRating`, liczby pobrań, których nie mamy.
- Thin content / doorway pages: każda strona musi mieć realną, unikalną treść.
- Wyraźny wzrost rozmiaru APK.

## Podejścia

| | Opis | Za | Przeciw |
|---|---|---|---|
| **A (wybrane)** | Skrypt generuje czysty HTML do `dist/client/{pl,en}/…` obok aplikacji | zero ryzyka dla aplikacji, szybkie strony bez JS | `/` dalej pokazuje pusty ekran logowania |
| B (później) | A + landing przejmuje `/`, aplikacja pod `/app` | najmocniejszy URL pracuje na SEO | zmiana routingu, użytkownicy z zakładką na `/` |
| Odrzucone | Pre-render TanStack; osobna domena/subdomena | — | kruchy build; rozproszony autorytet domeny |

Właściciel wybrał: **A teraz, B później**.

## Projekt

### Źródło treści
`marketing/site/` w repo: treści w Markdown z frontmatterem (tytuł, opis,
slug, język, para językowa dla hreflang, FAQ), wspólny szablon HTML + CSS.
Treści piszą agenci marketingowi; właściciel może je edytować bez dotykania kodu.

### Generator
`scripts/build-marketing.mjs`, wołany z `postbuild.js` (po kopii `index.html`).
Bez nowych zależności, jeśli się da (prosty parser Markdown napisany lub istniejący
w `node_modules`; nowa zależność = aktualizacja `bun.lock` i `package-lock.json` razem).
Wyjście: `dist/client/pl/…/index.html`, `dist/client/en/…/index.html`,
`dist/client/sitemap.xml`, `dist/client/llms.txt`; `public/robots.txt` dostaje
linię `Sitemap:`. Błąd generatora **nie** może zabić buildu aplikacji — loguje
i kończy (tak jak reszta `postbuild.js`), ale test go łapie.

### Strony
- `/pl/`, `/en/` — landing: problem → jak FlowDay pomaga (zadania, nawyki,
  przypomnienia, streaki, widżet, synchronizacja) → zrzuty → FAQ → CTA Play.
- Strony funkcji/intencji (lista z badania fraz), np. `/pl/aplikacja-na-adhd/`,
  `/en/adhd-reminder-app/`.
- `/pl/blog/…`, `/en/blog/…` + indeksy bloga.
- Nawigacja między stronami i przełącznik języka; linki do `/privacy`.
- Mobile-first, bez JS (ewentualnie zero-JS przełącznik), Lighthouse SEO ≥ 95.

### Capacitor
Strony marketingowe nie powinny trafiać do APK: `sync-android.bat`/konfiguracja
Capacitora pomija `dist/client/pl`, `/en` (decyzja buildera jak — byle APK nie rósł).

### Materiały marketingowe (`marketing/`)
- `keywords.md` — frazy PL/EN z intencją, priorytetem i stroną docelową.
- `play-listing.md` — tytuł, krótki i pełny opis PL/EN (limity Play: 30/80/4000 zn.).
- `campaign.md` — plan na 4 tygodnie, 0 zł: kanały organiczne (patrz niżej),
  komunikaty, gotowe posty/skrypty krótkich wideo PL/EN, lista katalogów i
  mediów do zgłoszenia, UTM-y. Zasady społeczności (Reddit zakazuje autopromocji
  w wielu subach) respektowane — treści wartościowe, nie spam.
- Grafiki: wykorzystujemy istniejące `og.png`/logo; nowe OG per strona opcjonalnie.

### Agenci (kto robi co)
SEO Specialist (frazy, architektura stron, meta) → Content Creator (treści PL/EN) →
AI Citation Strategist (`llms.txt`, struktura pod cytowania AI) →
App Store Optimizer (opis Play) → Reddit Community Builder + TikTok Strategist +
Growth Hacker (kampania organiczna). Implementację generatora robię sam w TDD.

### Po wdrożeniu (ręcznie, właściciel)
Google Search Console: weryfikacja domeny (rekord TXT w Cloudflare DNS — wymaga
autoryzacji konektora Cloudflare albo dashboardu), zgłoszenie sitemapy.

## Ograniczenia z CLAUDE.md
- Push do `main` = deploy produkcyjny; side-branche się nie budują.
- Po zmianach: `npm run build` i `WORKERS_CI=1 npm run build` oba dają
  `dist/client/index.html`; sprawdzenie rozmiaru `dist/server`.
- Zmiana nie dotyka kodu aplikacji → bez bumpu wersji (CLAUDE.md wymaga go
  przy zmianie „app code”; jeśli builder uzna inaczej — bump z wpisem w changelogu
  nie jest potrzebny, bo użytkownik aplikacji nic nie widzi).

## Odpowiedzi właściciela (2026-11-30)
- **Zasięg:** aplikacja dostępna w Play na całym świecie, opis PL i EN → strony EN
  mają taki sam priorytet jak PL.
- **Pomiar:** Cloudflare Web Analytics (bez ciasteczek). Jedyny wyjątek od
  „zero JS”: beacon CF tylko na stronach marketingowych. Kliknięcia CTA mierzone
  przez UTM/`referrer` w linku do Play (widoczne w Play Console → Pozyskiwanie).
  Wymaga: założenia strony w CF Web Analytics (token; dashboard albo konektor
  Cloudflare po autoryzacji) i dopisania zdania o analityce w `/privacy`
  (`src/routes/privacy.tsx` — to kod aplikacji → bump wersji wg CLAUDE.md,
  bez wpisu „co nowego”, bo w aplikacji nic się nie zmienia dla użytkownika…
  wpis w CHANGELOG jest wymagany tylko dla zmian widocznych; ta jest niewidoczna).
- **Dane o frazach:** brak. Frazy szacowane z wyszukiwarki, podpowiedzi Google,
  „Ludzie pytają też”, Reddit/fora; w `keywords.md` każda fraza ma oznaczenie
  „szacunek”, a lista stron jest weryfikowana po 4–8 tygodniach danymi z Search Console.
- **Budżet reklamowy: 0 zł.** Kampania wyłącznie organiczna: Reddit
  (r/ADHD, r/adhdwomen, r/ADHD_Programmers, polskie społeczności), grupy FB o ADHD,
  TikTok/IG/YouTube Shorts organicznie, Product Hunt / AlternativeTo /
  katalogi aplikacji, PR (blogi i podcasty o ADHD), ASO w Play. Brak sekcji Google Ads/Meta.

## Decyzje Claude (do sprawdzenia przez właściciela)
- **Cennik na stronach:** „Android: za darmo, z reklamami; Premium opcjonalnie”.
  `offers` w `SoftwareApplication` = cena 0. Wersja przeglądarkowa (Premium)
  tylko we FAQ, bez drugiego CTA.
- **Przegląd treści:** cała praca na gałęzi + PR; side-branche się nie budują,
  więc nic nie trafia na produkcję przed akceptacją PR przez właściciela.
- **Zrzuty ekranu:** robione z aplikacji uruchomionej lokalnie (dane demo,
  PL i EN), skompresowane do WebP.
- **`/privacy`** to trasa TanStack — robot też widzi tam pusty shell. Nie
  ruszamy jej w tym projekcie (nie-cel: kod aplikacji); strony marketingowe linkują
  do niej normalnie.

## Do decyzji buildera
Szablon wizualny (spójny z marką: ciemne tło `#100E0C`, logo z `public/`),
dokładna lista stron po badaniu fraz, mechanizm wyłączenia z APK, parser Markdown.
