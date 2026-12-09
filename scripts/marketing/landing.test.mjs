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

test("images beside the hero shot in the intro are not lost", () => {
  const out = run("Lead.\n\n![h](/x/pl-habits.webp)\n\n![s](/x/pl-streak.webp)");
  for (const x of ["pl-streak.webp", "pl-habits.webp"]) assert.equal(count(out, x), 1, x);
});

test("bold-led lists become cards, plain lists stay, ordered lists become steps", () => {
  const out = run("L.\n\n## A\n\n- **x.** y\n- **z.** w\n\n## B\n\n- plain\n- **q** r\n\n## C\n\n1. one\n2. two");
  assert.equal(count(out, '<ul class="cards">'), 1);
  assert.ok(out.includes("<ul><li>plain</li>"));
  assert.ok(out.includes('<ol class="steps">'));
});

test("one image without cards gives a split; streak heading gets hidden dots", () => {
  const out = run("L.\n\n![s](/x/en-streak.webp)\n\n## Seria, która wybacza\n\nT.\n\n![h](/x/en-habits.webp)");
  assert.match(out, /<section class="block[^"]*"><div class="wrap split">/);
  assert.match(out, /<div class="dots" aria-hidden="true">(<i[^>]*><\/i>){7}<\/div>/);
});

test("heroExtra lands once inside the hero phone, and only when there is a shot", () => {
  const md = "Lead.\n\n![s](/x/pl-streak.webp)";
  const withShot = layoutLanding({ title: "T", html: renderMarkdown(md), ctaHtml: "", heroExtra: "<b>X</b>" });
  assert.equal(count(withShot, "<b>X</b>"), 1);
  assert.match(hero(withShot), /<div class="phone"><img [^>]*><b>X<\/b><\/div>/);
  const noShot = layoutLanding({ title: "T", html: renderMarkdown("Lead."), ctaHtml: "", heroExtra: "<b>X</b>" });
  assert.ok(!noShot.includes("<b>X</b>") && !noShot.includes('class="phone'));
});
