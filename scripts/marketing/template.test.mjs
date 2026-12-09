import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPages, loadSite } from "./pages.mjs";
import { playUrl, renderPage, jsonLd } from "./template.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = loadSite(path.join(here, "..", "..", "marketing", "site", "site.json"));
const pages = loadPages(path.join(here, "fixtures", "valid", "content"), SITE);
const byId = (id) => pages.find((p) => p.id === id);

function ldBlocks(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
    JSON.parse(m[1]),
  );
}

test("playUrl carries utm referrer", () => {
  const u = new URL(playUrl("pl", "pl-landing", SITE));
  assert.equal(u.searchParams.get("id"), SITE.playPackage);
  assert.equal(u.searchParams.get("referrer"), "utm_source=flowday.day&utm_medium=seo&utm_campaign=pl-landing");
  assert.equal(u.searchParams.get("hl"), "pl");
});

test("title and description are escaped", () => {
  const page = { ...byId("landing-en"), title: 'A "quoted" & <b> title', description: 'Say "hi" & bye' };
  const html = renderPage(page, pages, SITE);
  assert.ok(html.includes("<title>A &quot;quoted&quot; &amp; &lt;b&gt; title</title>"));
  assert.ok(html.includes('content="Say &quot;hi&quot; &amp; bye"'));
});

test("head: canonical, hreflang pair and x-default", () => {
  const p = byId("landing-pl");
  const html = renderPage(p, pages, SITE);
  assert.ok(html.includes(`<link rel="canonical" href="${p.url}">`));
  assert.ok(html.includes('<html lang="pl">'));
  assert.ok(html.includes(`hreflang="pl" href="${p.url}"`));
  assert.ok(html.includes(`hreflang="en" href="${byId("landing-en").url}"`));
  assert.ok(html.includes(`hreflang="x-default" href="${byId("landing-en").url}"`));
  assert.ok(html.includes('href="/site-assets/site.css"'));
  assert.ok(html.includes("https://flowday.day/og.png"));
  assert.ok(html.includes('name="theme-color" content="#F8F7F3"'));
});

test("page without twin has no hreflang pointing elsewhere", () => {
  const p = { ...byId("article-start-en"), alternate: undefined };
  const html = renderPage(p, pages, SITE);
  const hrefs = [...html.matchAll(/hreflang="[^"]+" href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(hrefs.length > 0);
  assert.ok(hrefs.every((h) => h === p.url));
});

test("beacon only with token, exactly once", () => {
  const p = byId("landing-en");
  assert.ok(!renderPage(p, pages, { ...SITE, cfBeaconToken: "" }).includes("cloudflareinsights"));
  const html = renderPage(p, pages, { ...SITE, cfBeaconToken: "abc123" });
  assert.equal(html.split("cloudflareinsights").length - 1, 1);
  assert.ok(html.includes("abc123"));
});

test("JSON-LD parses and has offers price 0 on landing", () => {
  const html = renderPage(byId("landing-en"), pages, SITE);
  assert.ok(html.includes('"price":"0"'));
  const blocks = ldBlocks(html).flat();
  const app = blocks.find((b) => b["@type"] === "SoftwareApplication");
  assert.equal(app.operatingSystem, "Android");
  assert.equal(app.applicationCategory, "ProductivityApplication");
  assert.ok(app.downloadUrl.includes("play.google.com"));
  assert.ok(!blocks.some((b) => b["@type"] === "BreadcrumbList"));
});

test("article: disclaimer, breadcrumbs, Article ld, no SoftwareApplication", () => {
  const p = byId("article-start-en");
  const html = renderPage(p, pages, SITE);
  assert.ok(html.includes("FlowDay is an organizing tool, not therapy or medical advice."));
  const blocks = jsonLd(p, SITE).concat();
  const types = blocks.map((b) => b["@type"]);
  assert.ok(types.includes("BreadcrumbList") && types.includes("Article"));
  assert.ok(!types.includes("SoftwareApplication"));
  const art = blocks.find((b) => b["@type"] === "Article");
  assert.equal(art.datePublished, "2026-12-01");
  assert.equal(art.inLanguage, "en");
  const bc = blocks.find((b) => b["@type"] === "BreadcrumbList");
  assert.deepEqual(bc.itemListElement.map((i) => i.item), [
    "https://flowday.day/en/", "https://flowday.day/en/blog/", p.url,
  ]);
  assert.ok(ldBlocks(html).length >= 1);
});

test("PL article uses Polish disclaimer and CTA", () => {
  const html = renderPage(byId("article-start-pl"), pages, SITE);
  assert.ok(html.includes("FlowDay to narzędzie organizacyjne, nie terapia ani porada medyczna."));
  assert.ok(html.includes("Pobierz z Google Play"));
});

test("FAQPage emitted when faq present, answers rendered", () => {
  const p = { ...byId("landing-en"), faq: [{ q: "Is it free?", a: "Yes, **free**." }] };
  const blocks = jsonLd(p, SITE);
  const faq = blocks.find((b) => b["@type"] === "FAQPage");
  assert.equal(faq.mainEntity[0].name, "Is it free?");
  assert.ok(faq.mainEntity[0].acceptedAnswer.text.includes("<strong>free</strong>"));
  assert.ok(renderPage(p, pages, SITE).includes("Is it free?"));
});

test("index page: breadcrumb only, no disclaimer", () => {
  const p = { id: "blog-en", lang: "en", type: "index", slug: "blog", url: "https://flowday.day/en/blog/",
    title: "FlowDay blog", description: "Articles about ADHD planning.", faq: [], html: "<ul><li>x</li></ul>" };
  const html = renderPage(p, [...pages, p], SITE);
  const types = jsonLd(p, SITE).map((b) => b["@type"]);
  assert.deepEqual(types, ["BreadcrumbList"]);
  assert.ok(!html.includes("organizing tool"));
});

test("nav, language switch, logo, footer", () => {
  const html = renderPage(byId("landing-en"), pages, SITE);
  assert.ok(html.includes('href="https://flowday.day/pl/"'));
  assert.ok(html.includes('src="/logo-lockup.png"') && html.includes('alt="FlowDay"'));
  assert.ok(html.includes('width="138"') && html.includes('height="44"'));
  assert.ok(html.includes('href="/privacy"'));
  const art = renderPage(byId("article-start-en"), pages, SITE);
  assert.ok(art.includes(`href="${byId("article-start-pl").url}"`));
  assert.ok(art.includes('rel="noopener"'));
});

test("no scripts except JSON-LD and beacon", () => {
  for (const token of ["", "tok"]) {
    for (const p of pages) {
      const html = renderPage(p, pages, { ...SITE, cfBeaconToken: token });
      const tags = [...html.matchAll(/<script[^>]*>/g)].map((m) => m[0]);
      for (const t of tags) {
        assert.ok(t === '<script type="application/ld+json">' || t.includes("cloudflareinsights"), t);
      }
    }
  }
});

test("with a hero video the only extra script is hero-video.js, on the landing only", () => {
  for (const p of pages) {
    const html = renderPage(p.type === "landing" ? landingWithShot(p.id) : p, pages, { ...SITE, heroVideo: VIDEO });
    const extra = [...html.matchAll(/<script[^>]*>/g)].map((m) => m[0]).filter((t) => t.includes("hero-video"));
    assert.deepEqual(extra, p.type === "landing" ? ['<script defer src="/site-assets/hero-video.js">'] : [], p.id);
  }
});

test("video: scripts in the head stay JSON-LD, beacon and hero-video", () => {
  for (const token of ["", "tok"]) {
    for (const p of pages) {
      const html = renderPage(p, pages, { ...SITE, cfBeaconToken: token });
      const tags = [...html.matchAll(/<script[^>]*>/g)].map((m) => m[0]);
      for (const t of tags) {
        assert.ok(!t.includes("hero-video"), t);
      }
    }
  }
});

test("every < is escaped inside JSON-LD and round-trips", () => {
  const p = { ...byId("landing-en"), faq: [{ q: "x </script><b>", a: "</script><b>y" }] };
  const html = renderPage(p, pages, SITE);
  const inner = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(inner.every((s) => !s.includes("<")));
  assert.ok(ldBlocks(html).some((o) => JSON.stringify(o).includes("x </script><b>")));
  assert.ok(ldBlocks(html).length >= 1);
});

test("head preloads self-hosted fonts and asks for no external ones", () => {
  const html = renderPage(byId("landing-pl"), pages, SITE);
  for (const w of ["400", "700"])
    assert.ok(html.includes(`<link rel="preload" href="/site-assets/fonts/tinos-latin-${w}-normal.woff2" as="font" type="font/woff2" crossorigin>`));
  assert.ok(!html.includes("fonts.googleapis") && !html.includes("fonts.gstatic"));
});

test("only the landing gets the product layout", () => {
  const land = renderPage(byId("landing-pl"), pages, SITE);
  assert.ok(land.includes('<body class="page-landing">') && land.includes('class="hero"') && land.includes('class="cta-band"'));
  assert.equal(land.split("<h1>").length - 1, 1);
  const art = renderPage(byId("article-start-pl"), pages, SITE);
  assert.ok(!art.includes('class="hero"') && !art.includes("page-landing"));
});

test("CTA is the official Google Play badge in the page language, with attribution", () => {
  for (const [id, lang, alt, note] of [
    ["landing-pl", "pl", "Pobierz z Google Play", "Google Play i logo Google Play są znakami towarowymi firmy Google LLC."],
    ["landing-en", "en", "Get it on Google Play", "Google Play and the Google Play logo are trademarks of Google LLC."],
    ["article-start-pl", "pl", "Pobierz z Google Play", "Google Play i logo Google Play są znakami towarowymi firmy Google LLC."],
  ]) {
    const html = renderPage(byId(id), pages, SITE);
    const badge = `<img src="/site-assets/badges/google-play-${lang}.png" alt="${alt}" width="${lang === "pl" ? 192 : 220}" height="${lang === "pl" ? 74 : 85}">`;
    assert.equal(html.split(badge).length - 1, 2, id);
    assert.ok(html.includes(note), id);
    assert.ok(!html.includes("badges/static"), "badge is self-hosted");
  }
});

const VIDEO = { pl: "/site-assets/video/hero-pl.webm", en: "/site-assets/video/hero-en.webm" };
const withVideo = { ...SITE, heroVideo: VIDEO };
// The fixture landings have no screenshot, so the hero has no phone frame to put a video in.
const SHOT = '<p><img src="/site-assets/screens/x-streak.webp" alt="s" loading="lazy"></p>';
const landingWithShot = (id) => ({ ...byId(id), html: byId(id).html + SHOT });

test("video: landing with a video gets the video, toggle and script once", () => {
  for (const [id, lang, pause, play] of [
    ["landing-pl", "pl", "Zatrzymaj animację", "Uruchom animację"],
    ["landing-en", "en", "Pause animation", "Play animation"],
  ]) {
    const html = renderPage(landingWithShot(id), pages, withVideo);
    assert.equal(html.split("<video").length - 1, 1, id);
    assert.equal(html.split("hero-video.js").length - 1, 1, id);
    assert.ok(
      html.includes(
        `<video class="hero-video" src="/site-assets/video/hero-${lang}.webm" muted loop playsinline preload="none" aria-hidden="true" width="480" height="933"></video>`,
      ),
      id,
    );
    assert.ok(!/autoplay/i.test(html), "no autoplay");
    assert.ok(
      html.includes(
        `<button class="video-toggle" type="button" hidden aria-pressed="false" data-pause="${pause}" data-play="${play}">${pause}</button>`,
      ),
      id,
    );
  }
});

test("video: a landing without a screenshot gets neither video nor script", () => {
  const html = renderPage(byId("landing-pl"), pages, withVideo);
  for (const x of ["<video", "hero-video", "video-toggle"]) assert.ok(!html.includes(x), x);
});

test("video: without site.heroVideo for the language nothing changes", () => {
  for (const site of [SITE, { ...SITE, heroVideo: { en: VIDEO.en } }]) {
    const html = renderPage(byId("landing-pl"), pages, site);
    for (const x of ["<video", "hero-video", "video-toggle"]) assert.ok(!html.includes(x), x);
  }
});

test("video: other page types never get the video", () => {
  for (const id of ["article-start-pl", "article-start-en"]) {
    const html = renderPage(byId(id), pages, withVideo);
    assert.ok(!html.includes("<video") && !html.includes("hero-video"), id);
  }
  const idx = { id: "blog-en", lang: "en", type: "index", slug: "blog", url: "https://flowday.day/en/blog/",
    title: "FlowDay blog", description: "Articles.", faq: [], html: "<ul><li>x</li></ul>" };
  assert.ok(!renderPage(idx, [...pages, idx], withVideo).includes("<video"));
});
