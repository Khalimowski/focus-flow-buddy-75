// Static accessibility guards for the colour tokens and the smallest text size.
// Runs with `node --test`; no dependencies. The contrast maths is WCAG 2 relative
// luminance on the sRGB value of an OKLCH colour.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const css = readFileSync(join(root, "src", "styles.css"), "utf8");

function block(selector) {
  const start = css.indexOf(`\n${selector} {`);
  assert.notEqual(start, -1, `styles.css has no "${selector}" block`);
  const end = css.indexOf("\n}", start);
  return css.slice(start, end);
}

function token(theme, name) {
  const m = block(theme).match(new RegExp(`${name}:\\s*oklch\\(([^)]+)\\)`));
  assert.ok(m, `${theme} is missing ${name}`);
  const [l, c, h] = m[1].trim().split(/\s+/).map(Number);
  return { l, c, h };
}

function luminance({ l, c, h }) {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ].map((v) => Math.min(1, Math.max(0, v)));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const themes = [":root", ".light"];

test("mint-text, habit-text, cycle-text have >= 4.5:1 on --card in both themes", () => {
  for (const theme of themes) {
    const card = token(theme, "--card");
    for (const name of ["--mint-text", "--habit-text", "--cycle-text"]) {
      const ratio = contrast(token(theme, name), card);
      assert.ok(ratio >= 4.5, `${theme} ${name} on --card is ${ratio.toFixed(2)}:1`);
    }
  }
});

test("habit-foreground and cycle-foreground have >= 4.5:1 on their fill in both themes", () => {
  for (const theme of themes) {
    for (const kind of ["habit", "cycle"]) {
      const ratio = contrast(token(theme, `--${kind}-foreground`), token(theme, `--${kind}`));
      assert.ok(ratio >= 4.5, `${theme} --${kind}-foreground on --${kind} is ${ratio.toFixed(2)}:1`);
    }
  }
});

function tsxFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".tsx"))
    .map((e) => join(e.parentPath ?? e.path, e.name));
}

function offenders(pattern) {
  return tsxFiles(join(root, "src")).flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, i) => (pattern.test(line) ? [`${file.replace(root, "")}:${i + 1}`] : [])),
  );
}

test("no raw amber or sky utilities in src", () => {
  const found = offenders(/\b(?:text|bg|border)-(?:amber|sky)-/);
  assert.deepEqual(found, []);
});

test("no text below 11px", () => {
  const found = offenders(/text-\[(?:8|9|10)px\]/);
  assert.deepEqual(found, []);
});

test("reduced motion is honoured in CSS and by framer-motion", () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  const rootRoute = readFileSync(join(root, "src", "routes", "__root.tsx"), "utf8");
  assert.match(rootRoute, /<MotionConfig reducedMotion="user">/);
});

test("looping pulses only run when motion is allowed", () => {
  const found = offenders(/(?<!motion-safe:)animate-pulse/).filter((f) => !f.includes("skeleton"));
  assert.deepEqual(found, []);
});

function src(file) {
  return readFileSync(join(root, "src", file), "utf8");
}

test("toasts, form errors, nav and streak cells expose their meaning to screen readers", () => {
  assert.match(src("components/InAppToaster.tsx"), /aria-live="polite"/);
  assert.match(src("components/InAppToaster.tsx"), /aria-label=\{t\("close"\)\}/);
  assert.match(src("components/AuthGate.tsx"), /role="alert"/);
  assert.match(src("components/Streaks.tsx"), /aria-label=\{c\.spoken\}/);
  assert.match(src("routes/index.tsx"), /aria-current=\{active \? "page" : undefined\}/);
  assert.match(src("components/TaskList.tsx"), /aria-pressed=\{active\}/);
});

// 11px badges next to a title are wider than the 8-9px ones they replaced; on a
// 375px phone the title (or the badge) would be squeezed to a few letters, so
// these rows must be allowed to wrap.
test("AI Coach header lets the beta badge wrap under the title", () => {
  const f = src("components/AICoach.tsx");
  assert.match(f, /<div className="flex flex-wrap items-center gap-x-2 gap-y-1">\s*<h3[^>]*>AI Flow Coach/);
  assert.match(f, /shrink-0 whitespace-nowrap[^"]*"[^>]*>\s*\{t\('ai_coach_beta'\)\}/);
});

test("task row lets habit, cycle and overdue badges wrap under the title", () => {
  assert.match(
    src("components/TaskList.tsx"),
    /<div className="flex flex-wrap items-center gap-x-2 gap-y-1">\s*<div\s+className=\{`font-serif text-\[15px\]/,
  );
});
