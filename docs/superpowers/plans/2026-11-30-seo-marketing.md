# SEO pages and organic campaign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crawlable PL/EN marketing pages on flowday.day that send people to Google Play, plus the keyword research, Play listing copy and a 0 zł organic campaign.

**Architecture:** Markdown content in `marketing/site/content/` is rendered by a dependency-free Node generator (`scripts/marketing/`) into static HTML under `dist/client/{pl,en}/`, called from `postbuild.js`. Workers serves those files as static assets next to the untouched SPA at `/`. Marketing agents write the content and the `marketing/*.md` materials; a content validator is their test gate.

**Tech Stack:** Node 24 ESM (`.mjs`), `node:test` + `node:assert/strict` (no new dependencies), Cloudflare Workers static assets, Cloudflare Web Analytics beacon.

**Spec:** `docs/superpowers/specs/2026-11-30-seo-marketing-design.md`

## Global Constraints

- Branch `seo-marketing`; nothing is pushed to `main` until the owner approves the PR (push to `main` = production deploy).
- No new npm dependencies. (If one becomes unavoidable: `bun install` and commit `bun.lock` + `package-lock.json` together.)
- Do not touch React app code, TanStack routing or the Vite/Nitro build — the only app-code change is the privacy sentence in Task 10.
- Both `npm run build` and `WORKERS_CI=1 ALLOW_BRANCH_DEPLOY=1 npm run build` must still produce `dist/client/index.html`; `dist/server` gzipped size must not grow (check with the CLAUDE.md one-liner). `ALLOW_BRANCH_DEPLOY=1` only lets the local build run on this branch — never deploy from it.
- A generator failure must log and not fail the app build (postbuild convention); the tests are what catch it.
- Single CTA: Google Play badge → `https://play.google.com/store/apps/details?id=com.khalimowski.focusflow&hl=<lang>&referrer=<urlencoded utm_source=flowday.day&utm_medium=seo&utm_campaign=<page-id>>`.
- Origin `https://flowday.day`; every page URL ends with `/`.
- Pricing wording: Android free with ads, Premium optional; `offers.price` = `"0"`. Web/Premium only in FAQ.
- No medical claims (no "cure"/"wyleczy", no "clinically proven"), no invented reviews, ratings, download counts or `AggregateRating`.
- Brand: background `#100E0C`, accent `#C9A46A`, logo files from `public/`, system font stack.
- Marketing pages must not ship in the APK.
- Run `node --test scripts/marketing/` before every commit that touches `scripts/marketing/` or `marketing/site/`.

## Review Focus

- Polish diacritics and `&`, `<`, `"` in titles/descriptions/FAQ → must be HTML-escaped in markup and JSON-escaped in JSON-LD, never break the page (Task 1, Task 3 tests).
- A page without a language twin → no broken `hreflang`, only self + x-default where applicable (Task 3 test).
- Missing `cfBeaconToken` in `site.json` → page renders without any beacon script, no `"token": ""` (Task 3 test).
- `/pl` without trailing slash and unknown `/pl/xyz/` → Workers asset handling; must not serve the SPA shell with 200 for a marketing typo silently forever — verify behaviour in Task 13 and record it in `marketing/LAUNCH.md`.
- Content a later author adds with a typo in `alternate` → validator rejects it with the file name (Task 2 test).

---

### Task 1: Markdown + frontmatter renderer

**Files:**
- Create: `scripts/marketing/markdown.mjs`, `scripts/marketing/markdown.test.mjs`
- Modify: `package.json` (add script `"test:marketing": "node --test scripts/marketing/"`)

**Interfaces:**
- Produces: `parseFrontmatter(src: string) => { data: Record<string,string|string[]>, body: string }` — `---` fenced block of `key: value` lines; `key: [a, b]` → array. `renderMarkdown(md: string) => string` — subset: `#`–`###` headings (with slug `id`), paragraphs, `-` lists, `1.` lists, `**bold**`, `*em*`, `[text](url)` (external links get `rel="noopener"`), `![alt](src)` images with `loading="lazy"`, `> ` blockquote. `escapeHtml(s: string) => string`. `slugify(s: string) => string` (strips Polish diacritics: `ł→l`, etc.).

- [ ] **Step 1: Write failing tests** — `parseFrontmatter` splits data/body and parses `tags: [adhd, focus]` to `["adhd","focus"]`; `renderMarkdown("## Jak działa?")` → `<h2 id="jak-dziala">Jak działa?</h2>`; `renderMarkdown("a <b> & c")` → `<p>a &lt;b&gt; &amp; c</p>`; list, link (`https://x` gets `rel="noopener"`, `/pl/` does not), bold, image with `loading="lazy"`; `slugify("Zażółć gęślą jaźń")` → `"zazolc-gesla-jazn"`.
- [ ] **Step 2:** `npm run test:marketing` → FAIL (module not found).
- [ ] **Step 3:** Implement in `scripts/marketing/markdown.mjs` (line-based block parser, inline regex pass after escaping).
- [ ] **Step 4:** `npm run test:marketing` → PASS.
- [ ] **Step 5:** Commit `feat(marketing): minimal markdown and frontmatter renderer`.

### Task 2: Page loader and content validator

**Files:**
- Create: `scripts/marketing/pages.mjs`, `scripts/marketing/pages.test.mjs`, `marketing/site/site.json`, test fixtures in `scripts/marketing/fixtures/`

**Interfaces:**
- Consumes: `parseFrontmatter`, `renderMarkdown`.
- Produces: `type Page = { file, id, lang: "pl"|"en", slug, url, type: "landing"|"feature"|"article", title, description, alternate?: string /* id of twin */, date?: string, updated?: string, faq: {q,a}[], html: string, words: number }`.
  `loadPages(contentDir: string) => Page[]` — reads `content/{pl,en}/**/*.md`; `id` = frontmatter `id`; `slug` from frontmatter (`""` for landing → `pl/`), `url = origin + "/" + lang + "/" + slug + (slug ? "/" : "")`; articles live under `blog/`. FAQ = `###` question/answer pairs under a `## FAQ` heading.
  `validatePages(pages: Page[]) => string[]` — each message starts with the file name.
  `loadSite(path) => { origin, playPackage, cfBeaconToken, nav: { pl: {label,id}[], en: {label,id}[] } }`.
- Validator rules: title 10–60 chars; description 50–160; unique `id`, `url`, `title`; `alternate` must exist, be the other language and point back; `lang` matches folder; landing exists for both `pl` and `en`; `feature`/`article` ≥ 300 words; `article` needs `date`; banned regexes `/wylecz/i`, `/\bcures?\b/i`, `/clinically proven/i`, `/klinicznie (udowodnion|potwierdzon)/i`, `/AggregateRating/`.

- [ ] **Step 1: Write failing tests** against fixtures: valid set → `[]`; title 70 chars → message containing the file and `title`; one-way `alternate` → message; `alternate: missing-id` → message naming the file; body with "cures ADHD" → message; missing `pl` landing → message; FAQ parsed into 2 pairs.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `pages.mjs`; create `site.json` with `origin: "https://flowday.day"`, `playPackage: "com.khalimowski.focusflow"`, `cfBeaconToken: ""`, nav placeholders (landing only).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(marketing): page loader and content validator`.

### Task 3: HTML template

**Files:**
- Create: `scripts/marketing/template.mjs`, `scripts/marketing/template.test.mjs`, `marketing/site/assets/site.css`

**Interfaces:**
- Consumes: `Page`, site config, `escapeHtml`.
- Produces: `playUrl(lang, pageId, site) => string`; `renderPage(page: Page, pages: Page[], site) => string` (full document); `jsonLd(page, site) => object[]`.
- Head: `<html lang>`, title, description, canonical = `page.url`, `hreflang` for self + twin + `x-default` (→ the `en` version, or self if no twin), OG/Twitter (image `https://flowday.day/og.png`), `theme-color #100E0C`, stylesheet `/site-assets/site.css`, beacon `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"…"}'>` only when token non-empty.
- JSON-LD: `SoftwareApplication` (operatingSystem Android, applicationCategory `ProductivityApplication`, offers price `"0"`, `downloadUrl` = Play URL) on landing/feature; `Article` (headline, datePublished, dateModified, inLanguage, publisher FlowDay) on articles; `FAQPage` when `faq.length`; `BreadcrumbList` on non-landing. Serialized with `</` escaped as `<\/`.
- Body: header (logo, nav from `site.nav[lang]`, language switch linking to twin or other landing), content, Play badge CTA (text "Pobierz z Google Play" / "Get it on Google Play") after hero and at end, article disclaimer (PL: "FlowDay to narzędzie organizacyjne, nie terapia ani porada medyczna."; EN: "FlowDay is an organising tool, not therapy or medical advice."), footer with `/privacy` link. No other JS.

- [ ] **Step 1: Write failing tests:** title with `"` and `&` escaped in `<title>` and `content=`; JSON-LD parses with `JSON.parse` and contains `"price":"0"`; page without twin has no `hreflang` pointing elsewhere; empty token → no `cloudflareinsights`; token → beacon present once; `playUrl("pl","pl-landing",site)` decodes to `referrer` = `utm_source=flowday.day&utm_medium=seo&utm_campaign=pl-landing`; article has disclaimer and `BreadcrumbList`; output contains no `<script` except JSON-LD and the beacon.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `template.mjs`; write `site.css` (mobile-first, max-width 720px content, 16px gutter, dark brand colours, accessible contrast, badge button ≥ 48px tall).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(marketing): page template with structured data`.

### Task 4: Site build, postbuild hook, robots

**Files:**
- Create: `scripts/marketing/build.mjs`, `scripts/marketing/build.test.mjs`
- Modify: `scripts/postbuild.js` (call at the end, wrapped in try/catch + warn), `public/robots.txt` (add `Sitemap: https://flowday.day/sitemap.xml`)

**Interfaces:**
- Consumes: `loadPages`, `validatePages`, `loadSite`, `renderPage`.
- Produces: `buildMarketing({ srcDir = "marketing/site", outDir = "dist/client" }) => { pages: number, errors: string[] }` — validates (errors → write nothing, return errors), writes each page to `outDir/<lang>/<slug>/index.html`, auto-generates blog index pages `/<lang>/blog/` (list of articles, newest first; included in nav and sitemap), copies `assets/` → `outDir/site-assets/`, writes `sitemap.xml` (all marketing URLs + `https://flowday.day/privacy`, with `<xhtml:link rel="alternate" hreflang>` pairs and `lastmod` = `updated ?? date ?? build date`), writes `llms.txt` (H1 FlowDay, one-paragraph summary from `site.json` `llmsIntro`, then `- [title](url): description` per page grouped by language).

- [ ] **Step 1: Write failing tests** with the Task 2 fixtures into a temp dir: files exist at the expected paths; sitemap is well-formed (contains `<urlset`, each page URL once, hreflang pairs); `llms.txt` lists every page; invalid fixture → returns errors and writes no HTML.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement + hook into `postbuild.js` (log `✅ Marketing: N pages` or `⚠️ Marketing: …errors`). **Step 4:** Run → PASS.
- [ ] **Step 5: Verify builds:** `bun install`; `npm run build` and `WORKERS_CI=1 ALLOW_BRANCH_DEPLOY=1 npm run build` both print the marketing line and `ls dist/client/index.html dist/client/pl/index.html dist/client/sitemap.xml` succeeds; run the CLAUDE.md `dist/server` size one-liner, compare to `main` (record both numbers in the commit body).
- [ ] **Step 6:** Commit `feat(marketing): generate pages, sitemap and llms.txt at build`.

### Task 5: Keep marketing pages out of the APK

**Files:**
- Modify: `sync-android.bat` (new step after `cap sync`: delete `android\app\src\main\assets\public\{pl,en,site-assets}` and `sitemap.xml`, `llms.txt`; renumber steps to 10)

- [ ] **Step 1:** Add the step; it must run *after* `cap sync` (cap sync re-copies `webDir`).
- [ ] **Step 2: Verify:** run `sync-android.bat`; `dir android\app\src\main\assets\public\pl` → "File Not Found"; `index.html` and `logo-lockup.png` still present.
- [ ] **Step 3:** Commit `build(android): keep marketing pages out of the APK`.

### Task 6: Keyword research (SEO Specialist agent)

**Files:** Create `marketing/keywords.md`

- [ ] **Step 1:** Dispatch **SEO Specialist** with the spec, the app's real features (read `src/lib/i18n.ts` en/pl strings and `src/lib/changelog.ts`) and the constraint "no keyword tool; estimate from Google autocomplete, People Also Ask, Reddit/forums; mark every volume as `szacunek`". Output table per language: phrase, intent, estimated competition, target page `id`, priority; plus the final page list (2 landings + 4–6 feature pages per language + 6–10 article topics total), each with `id`, `slug`, twin `id`.
- [ ] **Step 2: Review** against the spec: every page maps to a real feature; no medical-claim phrases targeted ("leczenie ADHD" only as informational article with disclaimer, or dropped).
- [ ] **Step 3:** Update `site.json` `nav` from the page list. Commit `docs(marketing): keyword research and page map`.

### Task 7: Page and article content (Content Creator agents)

**Files:** Create `marketing/site/content/{pl,en}/*.md` and `…/blog/*.md` per `keywords.md`

- [ ] **Step 1:** Dispatch **Content Creator** (one agent for PL, one for EN, in parallel) with: `keywords.md`, the frontmatter contract from Task 2, validator rules, Global Constraints copy rules, feature facts from the app (no invented features), tone: calm, non-judgemental, short sentences, written for ADHD readers (scannable headings, lists). EN pages are native-quality, not translations of PL.
- [ ] **Step 2: Verify:** `npm run test:marketing` PASS and `node -e "import('./scripts/marketing/build.mjs').then(m=>console.log(m.buildMarketing({outDir:'tmp-marketing'})))"` → `errors: []`; then delete `tmp-marketing`.
- [ ] **Step 3:** Read every page yourself for factual accuracy against the app; fix. Commit `content(marketing): landing, feature pages and articles PL/EN`.

### Task 8: Screenshots

**Files:** Create `marketing/site/assets/screens/{pl,en}-*.webp` (3–4 per language); reference them from landings with descriptive alt text.

- [ ] **Step 1:** Run `VITE_PREMIUM_FREE_FOR_ALL=true npm run dev`, sign in with a throwaway account, add demo tasks/habits in each language, capture 390×844 screenshots via the Chrome browser tools. If sign-in or capture is blocked, stop and ask the owner for the Play listing screenshots instead.
- [ ] **Step 2:** Convert to WebP ≤ 120 KB each (`npx --yes sharp-cli` one-off, not a dependency); confirm sizes with `ls -l`.
- [ ] **Step 3:** Build and open `/pl/` and `/en/` from `npx serve dist/client` in Chrome at 320 px and 1280 px — no horizontal scroll, images load. Commit `content(marketing): app screenshots`.

### Task 9: AI-search pass (AI Citation Strategist agent)

**Files:** Modify `marketing/site/site.json` (`llmsIntro`), FAQ sections in landing/feature pages

- [ ] **Step 1:** Dispatch **AI Citation Strategist** to review the built `llms.txt` and pages for answer-ready phrasing (clear one-sentence definitions of what FlowDay is, FAQ matching real questions), returning concrete edits only.
- [ ] **Step 2:** Apply edits; `npm run test:marketing` PASS; commit `content(marketing): AI-search friendly summaries and FAQ`.

### Task 10: Analytics disclosure + version bump

**Files:**
- Modify: `src/routes/privacy.tsx` (EN "Analytics and tracking" section near line 239 and its PL counterpart): add that the public marketing pages under flowday.day/pl and /en use Cloudflare Web Analytics, cookieless, aggregated, no personal profile; the app itself still has none.
- Modify: `android/app/build.gradle` (`versionCode` +1 from the value on the branch at that moment, `versionName` patch +1), `src/lib/changelog.ts` (`APP_VERSION` = new `versionName`; no CHANGELOG entry — invisible change). `version.json` is NOT touched.

- [ ] **Step 1:** Edit both languages; `npx tsc --noEmit` and `npm run lint` pass.
- [ ] **Step 2:** Bump; `grep versionName android/app/build.gradle` equals `APP_VERSION`.
- [ ] **Step 3:** Commit `Privacy: disclose cookieless analytics on marketing pages (<version>)`.
- [ ] **Step 4 (owner, Task 13 checklist):** create the Web Analytics site in Cloudflare (manual snippet, *not* automatic injection — that would add the beacon to the app), paste the token into `site.json` `cfBeaconToken`.

### Task 11: Google Play listing copy (App Store Optimizer agent)

**Files:** Create `marketing/play-listing.md`

- [ ] **Step 1:** Dispatch **App Store Optimizer** with `keywords.md` and real features: PL and EN title (≤ 30 chars), short description (≤ 80), full description (≤ 4000), screenshot caption ideas, what-to-test list for listing experiments.
- [ ] **Step 2: Verify lengths** with a node one-liner counting characters of each block; all within limits. Commit `docs(marketing): Google Play listing copy PL/EN`.

### Task 12: 0 zł organic campaign (Reddit Community Builder, TikTok Strategist, Growth Hacker)

**Files:** Create `marketing/campaign.md`

- [ ] **Step 1:** Dispatch the three agents in parallel, each writing one section: **Reddit/communities** (target subs and PL groups, each with its self-promo rule, value-first post drafts PL/EN, cadence); **short video** (10 TikTok/Reels/Shorts scripts PL/EN with hook, shots, caption, hashtags); **growth** (directories: Product Hunt, AlternativeTo, Indie Hackers, ADHD app lists, PL tech media; outreach email template to ADHD bloggers/podcasters; UTM convention matching `playUrl`).
- [ ] **Step 2:** Merge into one 4-week calendar; remove anything breaking community rules or making medical claims. Commit `docs(marketing): organic launch campaign`.

### Task 13: Local end-to-end check, launch checklist, PR

**Files:** Create `marketing/LAUNCH.md`

- [ ] **Step 1:** `npm run build` then `npx wrangler dev --config dist/server/wrangler.json`; `curl -s localhost:8787/pl/ | grep -c "<h1"` ≥ 1; `/en/`, `/sitemap.xml`, `/llms.txt`, `/robots.txt` 200; `/` still the app shell; record what `/pl` (no slash) and `/pl/does-not-exist/` return.
- [ ] **Step 2:** Validate JSON-LD of one landing and one article with a local `JSON.parse` extraction; run Lighthouse (Chrome DevTools) on `/pl/` — SEO ≥ 95.
- [ ] **Step 3:** Write `LAUNCH.md` for the owner: CF Web Analytics token, Search Console domain verification (TXT in Cloudflare DNS), submit sitemap, request indexing of `/pl/` and `/en/`, Play Console listing update from `play-listing.md`, where to see UTM installs, re-review keywords after 4–8 weeks.
- [ ] **Step 4:** Commit; request code review (superpowers:requesting-code-review); then `git -c credential.helper=manager push -u origin seo-marketing` and open a PR — **do not merge**; owner approves the content first.
