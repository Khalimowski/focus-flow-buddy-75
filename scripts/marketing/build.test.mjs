import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildMarketing } from "./build.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..", "..");
const VALID = path.join(here, "fixtures", "valid", "content");
const NOW = new Date("2026-12-05T10:00:00Z");

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "mkt-build-"));
}
function makeSrc(mutate) {
  const src = tmp();
  fs.cpSync(VALID, path.join(src, "content"), { recursive: true });
  fs.copyFileSync(path.join(ROOT, "marketing", "site", "site.json"), path.join(src, "site.json"));
  fs.cpSync(path.join(ROOT, "marketing", "site", "assets"), path.join(src, "assets"), { recursive: true });
  if (mutate) mutate(src);
  return src;
}
const read = (...p) => fs.readFileSync(path.join(...p), "utf8");

test("builds pages, blog indexes, assets, sitemap and llms.txt", () => {
  const src = makeSrc();
  const out = tmp();
  const res = buildMarketing({ srcDir: src, outDir: out, now: NOW });
  assert.deepEqual(res.errors, []);
  assert.equal(res.pages, 8); // 6 content + 2 blog indexes
  for (const f of [
    "pl/index.html", "en/index.html", "en/adhd-app/index.html", "pl/aplikacja-na-adhd/index.html",
    "en/blog/index.html", "pl/blog/index.html", "en/blog/start-your-day/index.html",
    "pl/blog/jak-zaczac-dzien/index.html", "site-assets/site.css", "sitemap.xml", "llms.txt",
  ]) assert.ok(fs.existsSync(path.join(out, f)), f);
  const idx = read(out, "en/blog/index.html");
  assert.match(idx, /FlowDay blog — ADHD, focus and habits/);
  assert.match(idx, /href="\/en\/blog\/start-your-day\/"|https:\/\/flowday\.day\/en\/blog\/start-your-day\//);
  assert.match(read(out, "pl/blog/index.html"), /Blog FlowDay — ADHD, skupienie i nawyki/);
});

test("sitemap is well-formed with hreflang pairs and lastmod", () => {
  const out = tmp();
  buildMarketing({ srcDir: makeSrc(), outDir: out, now: NOW });
  const xml = read(out, "sitemap.xml");
  assert.match(xml, /<urlset[^>]*xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
  for (const u of [
    "https://flowday.day/en/", "https://flowday.day/pl/", "https://flowday.day/en/blog/",
    "https://flowday.day/pl/blog/", "https://flowday.day/en/blog/start-your-day/", "https://flowday.day/privacy",
  ]) {
    assert.equal(xml.split(`<loc>${u}</loc>`).length - 1, 1, u);
  }
  assert.match(xml, /<xhtml:link rel="alternate" hreflang="pl" href="https:\/\/flowday\.day\/pl\/"\s*\/>/);
  assert.match(xml, /<xhtml:link rel="alternate" hreflang="en" href="https:\/\/flowday\.day\/en\/"\s*\/>/);
  assert.match(xml, /<lastmod>2026-12-01<\/lastmod>/); // article date
  assert.ok(!xml.includes("2026-12-05"), "build date must not leak into lastmod");
  const entry = (u) => xml.split("<url>").find((e) => e.includes(`<loc>${u}</loc>`));
  for (const u of ["https://flowday.day/en/", "https://flowday.day/en/blog/", "https://flowday.day/privacy"]) {
    assert.ok(!entry(u).includes("<lastmod>"), `${u} has no date, so no lastmod`);
  }
  assert.ok(entry("https://flowday.day/en/blog/start-your-day/").includes("<lastmod>"));
  assert.equal(xml.split("<url>").length, xml.split("</url>").length);
});

test("llms.txt has title, intro and every page", () => {
  const out = tmp();
  buildMarketing({ srcDir: makeSrc(), outDir: out, now: NOW });
  const txt = read(out, "llms.txt");
  assert.match(txt, /^# FlowDay\n/);
  assert.match(txt, /ADHD-friendly task, habit and reminder app/);
  for (const u of ["https://flowday.day/pl/", "https://flowday.day/en/adhd-app/", "https://flowday.day/en/blog/", "https://flowday.day/pl/blog/jak-zaczac-dzien/"]) {
    assert.ok(txt.includes(`(${u})`), u);
  }
  assert.equal((txt.match(/^- \[/gm) || []).length, 8);
});

test("invalid content returns errors and writes nothing", () => {
  const src = makeSrc((s) => fs.rmSync(path.join(s, "content", "pl", "index.md")));
  const out = tmp();
  const res = buildMarketing({ srcDir: src, outDir: out, now: NOW });
  assert.equal(res.pages, 0);
  assert.ok(res.errors.length > 0);
  assert.deepEqual(fs.readdirSync(out), []);
});

test("missing content dir returns a clear error and writes nothing", () => {
  const src = tmp();
  fs.copyFileSync(path.join(ROOT, "marketing", "site", "site.json"), path.join(src, "site.json"));
  const out = tmp();
  const res = buildMarketing({ srcDir: src, outDir: out, now: NOW });
  assert.equal(res.pages, 0);
  assert.match(res.errors[0], /content/);
  assert.deepEqual(fs.readdirSync(out), []);
});

test("blog index links use the article's own url path", () => {
  const out = tmp();
  buildMarketing({ srcDir: makeSrc(), outDir: out, now: NOW });
  assert.ok(read(out, "en/blog/index.html").includes('href="/en/blog/start-your-day/"'));
  assert.ok(read(out, "pl/blog/index.html").includes('href="/pl/blog/jak-zaczac-dzien/"'));
});

test("article slug outside blog/ is a validation error, nothing written", () => {
  const src = makeSrc((s) => {
    const f = path.join(s, "content", "en", "blog", "start-your-day.md");
    fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/^slug: .*$/m, "slug: foo"));
  });
  const out = tmp();
  const res = buildMarketing({ srcDir: src, outDir: out, now: NOW });
  assert.equal(res.pages, 0);
  assert.ok(res.errors.some((e) => e.includes("start-your-day.md") && e.includes("blog/")));
  assert.deepEqual(fs.readdirSync(out), []);
});

test("brackets in titles are escaped in llms.txt links", () => {
  const src = makeSrc((s) => {
    const f = path.join(s, "content", "en", "adhd-app.md");
    fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/^title: .*$/m, "title: ADHD app [beta] tasks and reminders"));
  });
  const out = tmp();
  const res = buildMarketing({ srcDir: src, outDir: out, now: NOW });
  assert.deepEqual(res.errors, []);
  assert.ok(read(out, "llms.txt").includes("- [ADHD app \\[beta\\] tasks and reminders](https://flowday.day/en/adhd-app/)"));
});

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

test("every font face has a well-formed unicode-range", () => {
  const css = read(ROOT, "marketing", "site", "assets", "site.css");
  const faces = [...css.matchAll(/@font-face\{[^}]*\}/g)].map((m) => m[0]);
  assert.equal(faces.length, 6);
  for (const f of faces) {
    const range = /unicode-range:([^;}]*)/.exec(f)[1];
    assert.match(range, /^U\+[0-9A-F]+(-[0-9A-F]+)?(,U\+[0-9A-F]+(-[0-9A-F]+)?)*$/, f.slice(0, 90));
  }
});

test("ships both Google Play badges", () => {
  const out = tmp();
  buildMarketing({ srcDir: makeSrc(), outDir: out, now: NOW });
  for (const l of ["pl", "en"]) {
    const png = fs.readFileSync(path.join(out, "site-assets", "badges", `google-play-${l}.png`));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [646, 250], l);
  }
});

test("badge image is not styled like an article screenshot", () => {
  const css = read(ROOT, "marketing", "site", "assets", "site.css");
  assert.match(css, /\.play-badge img\{[^}]*aspect-ratio:auto[^}]*\}/);
});

test("build: heroVideo is set only for files that exist", () => {
  const src = makeSrc((s) => {
    // makeSrc copies the real assets, which now include both videos: start from none.
    fs.rmSync(path.join(s, "assets", "video"), { recursive: true, force: true });
    fs.mkdirSync(path.join(s, "assets", "video"), { recursive: true });
    fs.writeFileSync(path.join(s, "assets", "video", "hero-pl.webm"), "x");
    for (const l of ["pl", "en"]) {
      const f = path.join(s, "content", l, "index.md");
      // The shot has to precede "## FAQ", or it would belong to an FAQ answer.
      const md = fs.readFileSync(f, "utf8").replace("## FAQ", "![s](/site-assets/screens/x-streak.webp)\n\n## FAQ");
      fs.writeFileSync(f, md);
    }
  });
  const out = tmp();
  buildMarketing({ srcDir: src, outDir: out, now: NOW });
  assert.ok(read(out, "pl", "index.html").includes('src="/site-assets/video/hero-pl.webm"'));
  assert.ok(!read(out, "en", "index.html").includes("<video"));
  assert.ok(fs.existsSync(path.join(out, "site-assets", "video", "hero-pl.webm")));
});

test("hero videos: both exist, are WebM, fit the 500 KB budget", () => {
  for (const l of ["pl", "en"]) {
    const f = path.join(ROOT, "marketing", "site", "assets", "video", `hero-${l}.webm`);
    assert.ok(fs.existsSync(f), `${l}: ${f} is missing`);
    const bytes = fs.readFileSync(f);
    assert.deepEqual([...bytes.subarray(0, 4)], [0x1a, 0x45, 0xdf, 0xa3], `${l}: not a WebM/EBML file`);
    assert.ok(bytes.length <= 500 * 1024, `${l}: ${bytes.length} bytes is over the budget`);
  }
});

test("the pause button keeps its space while hidden, so showing it shifts nothing", () => {
  const css = read(ROOT, "marketing", "site", "assets", "site.css");
  // The standalone rule (line start); the reduced-motion media query may still remove it entirely.
  const rule = /^\.video-toggle\[hidden\]\{([^}]*)\}/m.exec(css)[1];
  assert.match(rule, /visibility:hidden/);
  assert.ok(!/display:none/.test(rule), "display:none would reserve no space");
});
