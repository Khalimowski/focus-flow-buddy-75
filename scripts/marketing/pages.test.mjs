import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPages, validatePages, loadSite } from "./pages.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const VALID = path.join(here, "fixtures", "valid", "content");
const SITE = loadSite(path.join(here, "..", "..", "marketing", "site", "site.json"));

// Copy the valid set to a temp dir, apply a mutation, load + validate.
function mutated(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mkt-"));
  fs.cpSync(VALID, dir, { recursive: true });
  fn(dir);
  try {
    return validatePages(loadPages(dir, SITE));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const edit = (dir, rel, f) => {
  const p = path.join(dir, rel);
  fs.writeFileSync(p, f(fs.readFileSync(p, "utf8")));
};

test("loadSite reads required fields", () => {
  assert.equal(SITE.origin, "https://flowday.day");
  assert.equal(SITE.playPackage, "com.khalimowski.focusflow");
  assert.equal(typeof SITE.cfBeaconToken, "string");
  assert.equal(typeof SITE.llmsIntro, "string");
  assert.ok(SITE.nav.pl.length && SITE.nav.en.length);
});

test("valid fixture set loads and validates clean", () => {
  const pages = loadPages(VALID, SITE);
  assert.equal(pages.length, 6);
  assert.deepEqual(validatePages(pages), []);
});

test("urls follow slug rules", () => {
  const byId = Object.fromEntries(loadPages(VALID, SITE).map((p) => [p.id, p]));
  assert.equal(byId["landing-pl"].url, "https://flowday.day/pl/");
  assert.equal(byId["feature-adhd-pl"].url, "https://flowday.day/pl/aplikacja-na-adhd/");
  assert.equal(byId["article-start-pl"].url, "https://flowday.day/pl/blog/jak-zaczac-dzien/");
  assert.equal(byId["article-start-en"].type, "article");
  assert.equal(byId["article-start-en"].date, "2026-12-01");
});

test("FAQ parsed into 2 pairs and removed from html", () => {
  const p = loadPages(VALID, SITE).find((x) => x.id === "feature-adhd-en");
  assert.equal(p.faq.length, 2);
  assert.equal(p.faq[0].q, "Is it free?");
  assert.equal(p.faq[0].a, "Yes, **Android** is free.");
  assert.ok(!p.html.includes("Is it free?"));
  assert.ok(p.html.includes("<h2"));
  assert.ok(p.words >= 300);
});

test("title over 60 chars is reported with file and field", () => {
  const msgs = mutated((d) =>
    edit(d, "en/adhd-app.md", (s) => s.replace(/^title: .*$/m, "title: " + "x".repeat(70))));
  assert.ok(msgs.some((m) => m.includes("adhd-app.md") && m.includes("title")), msgs.join("\n"));
});

test("one-way alternate is reported", () => {
  const msgs = mutated((d) =>
    edit(d, "pl/aplikacja-na-adhd.md", (s) => s.replace(/^alternate: .*\r?\n/m, "")));
  assert.ok(msgs.some((m) => m.includes("adhd-app.md") && m.includes("alternate")), msgs.join("\n"));
});

test("alternate pointing at a missing id is reported", () => {
  const msgs = mutated((d) =>
    edit(d, "en/adhd-app.md", (s) => s.replace(/^alternate: .*$/m, "alternate: missing-id")));
  assert.ok(msgs.some((m) => m.includes("adhd-app.md") && m.includes("missing-id")), msgs.join("\n"));
});

test("banned claim in body is reported", () => {
  const msgs = mutated((d) =>
    edit(d, "en/adhd-app.md", (s) => s + "\nThis app cures ADHD.\n"));
  assert.ok(msgs.some((m) => m.includes("adhd-app.md") && /banned|cures/i.test(m)), msgs.join("\n"));
});

test("missing pl landing is reported", () => {
  const msgs = mutated((d) => {
    fs.rmSync(path.join(d, "pl", "index.md"));
    edit(d, "en/index.md", (s) => s.replace(/^alternate: .*\r?\n/m, ""));
  });
  assert.ok(msgs.some((m) => m.includes("landing") && m.includes("pl")), msgs.join("\n"));
});

test("short article, missing date, duplicate title, lang/folder mismatch", () => {
  const short = mutated((d) =>
    edit(d, "en/blog/start-your-day.md", (s) => s.split("## Section 2")[0]));
  assert.ok(short.some((m) => m.includes("start-your-day.md") && m.includes("words")), short.join("\n"));

  const nodate = mutated((d) =>
    edit(d, "en/blog/start-your-day.md", (s) => s.replace(/^date: .*\r?\n/m, "")));
  assert.ok(nodate.some((m) => m.includes("start-your-day.md") && m.includes("date")), nodate.join("\n"));

  const dup = mutated((d) => {
    const t = fs.readFileSync(path.join(d, "en/index.md"), "utf8").match(/^title: (.*)$/m)[1];
    edit(d, "en/adhd-app.md", (s) => s.replace(/^title: .*$/m, "title: " + t));
  });
  assert.ok(dup.some((m) => m.includes("title") && /duplicate|unique/i.test(m)), dup.join("\n"));

  const lang = mutated((d) =>
    edit(d, "en/adhd-app.md", (s) => s.replace(/^lang: .*$/m, "lang: pl")));
  assert.ok(lang.some((m) => m.includes("adhd-app.md") && m.includes("lang")), lang.join("\n"));
});

test("article slug must start with blog/", () => {
  const msgs = mutated((d) =>
    edit(d, "en/blog/start-your-day.md", (s) => s.replace(/^slug: .*$/m, "slug: start-your-day")));
  assert.ok(msgs.some((m) => m.includes("start-your-day.md") && m.includes("blog/")), msgs.join("\n"));
});

test("unsafe slugs are rejected", () => {
  for (const bad of ["../x", "/abs", "trail/", "a//b", "Upper", "a b"]) {
    const msgs = mutated((d) =>
      edit(d, "en/adhd-app.md", (s) => s.replace(/^slug: .*$/m, `slug: ${bad}`)));
    assert.ok(msgs.some((m) => m.includes("adhd-app.md") && m.includes("slug")), `${bad}: ${msgs.join("\n")}`);
  }
});

test("reserved blog slug and <lang>-blog id are rejected", () => {
  const slug = mutated((d) =>
    edit(d, "en/adhd-app.md", (s) => s.replace(/^slug: .*$/m, "slug: blog")));
  assert.ok(slug.some((m) => m.includes("adhd-app.md") && m.includes("reserved")), slug.join("\n"));
  const id = mutated((d) =>
    edit(d, "en/adhd-app.md", (s) => s.replace(/^id: .*$/m, "id: en-blog")));
  assert.ok(id.some((m) => m.includes("adhd-app.md") && m.includes("reserved")), id.join("\n"));
});

test("date and updated must be YYYY-MM-DD", () => {
  for (const bad of ["2026-13-01", "2026-02-30", "12/01/2026", "soon"]) {
    const msgs = mutated((d) =>
      edit(d, "en/blog/start-your-day.md", (s) => s.replace(/^date: .*$/m, `date: ${bad}`)));
    assert.ok(msgs.some((m) => m.includes("start-your-day.md") && m.includes("date")), `${bad}: ${msgs.join("\n")}`);
  }
  const upd = mutated((d) =>
    edit(d, "en/blog/start-your-day.md", (s) => s.replace(/^date: .*$/m, (l) => `${l}\nupdated: nope`)));
  assert.ok(upd.some((m) => m.includes("start-your-day.md") && m.includes("updated")), upd.join("\n"));
});

test("a body line starting with '# ' (second H1) is reported with file and H1", () => {
  const msgs = mutated((d) => edit(d, "en/adhd-app.md", (s) => s + "\n\n# Another top heading\n"));
  assert.ok(msgs.some((m) => m.startsWith("en/adhd-app.md") && m.includes("H1")), msgs.join("\n"));
});
