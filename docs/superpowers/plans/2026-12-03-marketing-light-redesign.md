# Jasny redesign stron marketingowych — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Statyczne strony `/pl/` i `/en/` w jasnych kolorach aplikacji, z czcionką Tinos i produktowym układem landingu.

**Architecture:** Zmiany tylko w generatorze `scripts/marketing/` i `marketing/site/assets/site.css`. Nowy moduł `landing.mjs` przekłada gotowy HTML z Markdownu na układ landingu; `build.mjs` kopiuje fonty do `site-assets/fonts/`.

**Tech Stack:** Node (ESM, `node:test`), czysty HTML/CSS, `@fontsource/tinos` (już w `package.json`).

**Spec:** `docs/superpowers/specs/2026-12-03-marketing-light-redesign-design.md`

## Global Constraints

- Treści (`marketing/site/content`), adresy, meta i JSON-LD bez zmian; żadnych nowych tekstów na stronach.
- Kod aplikacji i `/` bez zmian; bez bumpu wersji.
- Bez nowych zależności, bez nowego JS, bez zewnętrznych zapytań o fonty.
- Tylko jasny motyw. Kolory: papier `#F8F7F3`, pas `#F0EEE8`, karty `#FFFFFF`, tusz `#1F1C19`, drugorzędny `#68625A`, linie `#E3DFD6`, zieleń `#17352A` (nagłówki, linki), złoto `#B8965A` (tylko ozdoby), szałwia `#9BD6B2` (kropki serii). `theme-color` = `#F8F7F3`.
- Tinos 400, 700, italic 400; latin i latin-ext; `font-display: swap`; stos `"Tinos","Times New Roman",Times,serif`.
- Lighthouse SEO/A11y 100, CLS 0 na `/pl/` i `/en/`; `dist/server` i APK nie rosną.

## Review Focus

1. Landing EN (tekst przed pierwszym H2, brak podtytułu) — hero ma ten wstęp, nic nie ginie (test w Task 2).
2. Landing bez żadnego obrazka — brak pustej ramki telefonu (test w Task 2).
3. Przenoszenie zrzutu do hero — każdy obrazek i akapit dokładnie raz (test w Task 2).
4. Lista bez pogrubionych początków — zostaje zwykłą listą, nie kartami (test w Task 2).
5. Telefon 375 px — brak poziomego przewijania, nagłówek z logo i nawigacją się zawija (sprawdzenie w Task 3).

---

### Task 1: Jasny motyw i czcionka Tinos

**Files:**
- Modify: `marketing/site/assets/site.css`, `scripts/marketing/template.mjs` (`head`, `header`), `scripts/marketing/build.mjs`, `scripts/postbuild.js:88-92`
- Test: `scripts/marketing/template.test.mjs`, `scripts/marketing/build.test.mjs`

**Interfaces:**
- Produces: `buildMarketing({ srcDir, outDir, now, fontDir = "node_modules/@fontsource/tinos/files" })`; pliki `site-assets/fonts/tinos-{latin,latin-ext}-{400-normal,400-italic,700-normal}.woff2` (6 plików).

- [ ] **Step 1:** `bun install --frozen-lockfile`, potem `npm run test:marketing` — oczekiwane: wszystkie testy przechodzą (stan wyjściowy).
- [ ] **Step 2: Testy.** W `template.test.mjs`: oczekiwany `theme-color` zmienić na `#F8F7F3`; w teście „nav, language switch, logo, footer” oczekiwać `src="/logo-lockup.png"`, `alt="FlowDay"`, `width="138"`, `height="44"`. Dodać:

```js
test("head preloads self-hosted fonts and asks for no external ones", () => {
  const html = renderPage(byId("landing-pl"), pages, SITE);
  for (const w of ["400", "700"])
    assert.ok(html.includes(`<link rel="preload" href="/site-assets/fonts/tinos-latin-${w}-normal.woff2" as="font" type="font/woff2" crossorigin>`));
  assert.ok(!html.includes("fonts.googleapis") && !html.includes("fonts.gstatic"));
});
```

W `build.test.mjs`:

```js
test("copies the six Tinos faces and css points at them", () => {
  const out = tmp();
  buildMarketing({ srcDir: makeSrc(), outDir: out, now: NOW });
  const css = read(out, "site-assets/site.css");
  for (const sub of ["latin", "latin-ext"])
    for (const face of ["400-normal", "400-italic", "700-normal"]) {
      const f = `tinos-${sub}-${face}.woff2`;
      assert.ok(fs.existsSync(path.join(out, "site-assets/fonts", f)), f);
      assert.ok(css.includes(`/site-assets/fonts/${f}`), f);
    }
});

test("missing font files are reported", () => {
  const res = buildMarketing({ srcDir: makeSrc(), outDir: tmp(), now: NOW, fontDir: tmp() });
  assert.equal(res.pages, 0);
  assert.match(res.errors.join(" "), /tinos/);
});
```

- [ ] **Step 3:** `npm run test:marketing` — oczekiwane FAIL w nowych/zmienionych testach.
- [ ] **Step 4: Implementacja.** `build.mjs` sprawdza 6 plików przed zapisem stron (brak → `{pages:0, errors}`) i kopiuje je po `assets`. `postbuild.js` przekazuje `fontDir: resolve(root, 'node_modules/@fontsource/tinos/files')`. `header()` używa `/logo-lockup.png` bez osobnego napisu. `site.css`: 6 `@font-face` (zakresy `unicode-range` jak w `src/styles.css`), paleta z Global Constraints w `:root`, `color-scheme:light`, body Tinos ok. 1.125rem, przycisk Play: tło tusz, tekst papier, promień 16px; FAQ i nawigacja jako białe karty/pigułki; zachować cele dotykowe 48px i widoczny `focus-visible`.
- [ ] **Step 5:** `npm run test:marketing` — oczekiwane PASS.
- [ ] **Step 6: Commit** `feat(marketing): light theme with self-hosted Tinos`

### Task 2: Produktowy układ landingu

**Files:**
- Create: `scripts/marketing/landing.mjs`, `scripts/marketing/landing.test.mjs`
- Modify: `scripts/marketing/template.mjs` (`renderPage`), `marketing/site/assets/site.css`

**Interfaces:**
- Produces: `layoutLanding({ title, html, ctaHtml }) -> string` — `html` to wynik `renderMarkdown` (bez FAQ). `renderPage` dla `type === "landing"` składa: `layoutLanding(...)`, FAQ w `<div class="wrap">`, `<div class="cta-band">` z końcowym CTA (bez nowego nagłówka); `<body class="page-landing">`. Inne typy renderują się jak dotąd.

**Reguły układu:**
- Sekcja = `<h2>` i wszystko do następnego `<h2>`; wstęp = to przed pierwszym `<h2>`.
- Hero (`<section class="hero">`): `<h1>` = `title`, potem wstęp, a gdy pusty — pierwsza sekcja; potem `ctaHtml`; obok `<div class="phone">` ze zrzutem, którego `src` zawiera `streak`, a gdy brak — pierwszym obrazkiem. Obrazek jest przenoszony; w hero bez `loading="lazy"`, z `fetchpriority="high"`.
- Wszystkie `<img>` w `.phone` mają `width="480" height="933"`; akapit zawierający tylko obrazek znika ze swojego miejsca.
- Pozostałe: `<section class="block">`, co druga z klasą `band`, treść w `<div class="wrap">`.
- `<ul>`, w którym każde `<li>` zaczyna się od `<strong>` → `<ul class="cards">`. `<ol>` → `<ol class="steps">`.
- Sekcja z dokładnie jednym obrazkiem i bez kart → dwie kolumny `split` (tekst, telefon). W innym razie obrazki w `<div class="phones">` na końcu sekcji.
- `<h2>` pasujący do `/seria|streak/i` (poza hero) → po sekcji tekstu ozdoba `<div class="dots" aria-hidden="true">`, 7 elementów `<i>`, szósty z klasą `off`.

- [ ] **Step 1: Testy** (`landing.test.mjs`):

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { layoutLanding } from "./landing.mjs";
import { renderMarkdown } from "./markdown.mjs";

const run = (md) => layoutLanding({ title: "T", html: renderMarkdown(md), ctaHtml: "<p>CTA</p>" });
const count = (s, x) => s.split(x).length - 1;
const hero = (s) => /<section class="hero">[\s\S]*?<\/section>/.exec(s)[0];

test("without preamble the first section becomes the hero", () => {
  const h = hero(run("## Tagline\n\nIntro.\n\n## Next\n\nBody."));
  assert.ok(h.includes("<h1>T</h1>") && h.includes("Tagline") && h.includes("Intro.") && h.includes("CTA"));
  assert.ok(!h.includes("Body."));
});

test("preamble is the hero and the first section stays a block", () => {
  const out = run("Lead.\n\n## First\n\nBody.");
  assert.ok(hero(out).includes("Lead.") && !hero(out).includes("First"));
  assert.match(out, /<section class="block[^"]*">[\s\S]*First/);
});

test("no images: no phone frame", () => {
  assert.ok(!run("Lead.\n\n## A\n\nB.").includes('class="phone'));
});

test("streak shot moves to the hero, every image and paragraph appears once", () => {
  const out = run("Lead.\n\n## A\n\nText a.\n\n![h](/x/pl-habits.webp)\n\n## B\n\nText b.\n\n![s](/x/pl-streak.webp)");
  assert.ok(hero(out).includes("pl-streak.webp") && hero(out).includes('fetchpriority="high"'));
  assert.ok(!hero(out).includes('loading="lazy"'));
  for (const x of ["pl-streak.webp", "pl-habits.webp", "Lead.", "Text a.", "Text b."]) assert.equal(count(out, x), 1, x);
  assert.equal(count(out, 'width="480" height="933"'), 2);
  assert.ok(!out.includes("<p></p>"));
});

test("bold-led lists become cards, plain lists stay, ordered lists become steps", () => {
  const out = run("L.\n\n## A\n\n- **x.** y\n- **z.** w\n\n## B\n\n- plain\n- **q** r\n\n## C\n\n1. one\n2. two");
  assert.equal(count(out, '<ul class="cards">'), 1);
  assert.ok(out.includes("<ul><li>plain</li>"));
  assert.ok(out.includes('<ol class="steps">'));
});

test("one image without cards gives a split; streak heading gets hidden dots", () => {
  const out = run("L.\n\n![s](/x/en-streak.webp)\n\n## Seria, która wybacza\n\nT.\n\n![h](/x/en-habits.webp)");
  assert.ok(out.includes("split"));
  assert.match(out, /<div class="dots" aria-hidden="true">(<i[^>]*><\/i>){7}<\/div>/);
});
```

W `template.test.mjs`:

```js
test("only the landing gets the product layout", () => {
  const land = renderPage(byId("landing-pl"), pages, SITE);
  assert.ok(land.includes('<body class="page-landing">') && land.includes('class="hero"') && land.includes('class="cta-band"'));
  assert.equal(land.split("<h1>").length - 1, 1);
  const art = renderPage(byId("article-start-pl"), pages, SITE);
  assert.ok(!art.includes('class="hero"') && !art.includes("page-landing"));
});
```

- [ ] **Step 2:** `npm run test:marketing` — oczekiwane FAIL (`landing.mjs` nie istnieje).
- [ ] **Step 3:** Zaimplementować `layoutLanding` i gałąź landingu w `renderPage`. CSS: kontener `.wrap` 960px z marginesem 16px; `main` landingu bez ograniczenia 720px; hero i `split` dwie kolumny od 700px, niżej jedna; `.cards` 3/1 kolumny; `.steps` 4/2 kolumny z numerami w złotym kółku (numeracja `<ol>` zostaje czytelna dla czytników); `.phone` ramka max 280px z miękkim cieniem; `.cta-band` zielone tło, jasny przycisk, `focus-visible` w jasnym kolorze.
- [ ] **Step 4:** `npm run test:marketing` — oczekiwane PASS.
- [ ] **Step 5: Commit** `feat(marketing): product layout for PL and EN landing`

### Task 3: Weryfikacja całości

**Files:** bez zmian, chyba że sprawdzenie coś wykryje (wtedy test + poprawka + osobny commit).

- [ ] `npm run build` oraz `WORKERS_CI=1 npm run build` — oba: `✅ Marketing: 22 pages` (lub liczba jak przed zmianą) i istnieje `dist/client/index.html`.
- [ ] Rozmiar `dist/server` skryptem z `CLAUDE.md` — porównać z buildem sprzed zmiany; bez wzrostu.
- [ ] Potwierdzić, że fonty leżą pod `dist/client/site-assets/fonts/`, a krok 10 `sync-android.bat` usuwa `site-assets` (APK bez zmian).
- [ ] Serwować `dist/client` lokalnie; Lighthouse `/pl/` i `/en/`: SEO 100, A11y 100, CLS 0.
- [ ] Zrzuty `/pl/`, `/en/`, jednej strony funkcji i artykułu na 375px i desktop; brak poziomego przewijania; pokazać właścicielowi.
- [ ] `npx tsc --noEmit` i `npm run lint` — bez nowych błędów.
