import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(here, "..", "..", "marketing", "site", "assets", "hero-video.js"), "utf8");

function emitter() {
  const on = {};
  return {
    addEventListener: (t, f) => ((on[t] ??= []).push(f)),
    fire: (t, ev) => (on[t] || []).forEach((f) => f(ev)),
  };
}

// Runs hero-video.js against hand-made stand-ins for the page and the browser.
function boot({ reduced = false, saveData = false, readyState = "complete", playRejects = false, noObserver = false, inView = true } = {}) {
  const frameClasses = new Set();
  const video = Object.assign(emitter(), {
    plays: 0,
    pauses: 0,
    play() {
      this.plays++;
      return playRejects ? Promise.reject(new Error("blocked")) : Promise.resolve();
    },
    pause() {
      this.pauses++;
    },
    parentNode: { classList: { add: (c) => frameClasses.add(c) } },
  });
  const attrs = { "data-pause": "Pause animation", "data-play": "Play animation", "aria-pressed": "false" };
  const toggle = Object.assign(emitter(), {
    hidden: true,
    textContent: "Pause animation",
    getAttribute: (k) => attrs[k],
    setAttribute: (k, v) => (attrs[k] = v),
  });
  let observe;
  const win = emitter();
  const g = {
    document: { readyState, querySelector: (s) => (s === ".hero-video" ? video : s === ".video-toggle" ? toggle : null) },
    navigator: { connection: { saveData } },
    matchMedia: (q) => ({ matches: reduced && q.includes("prefers-reduced-motion") }),
    ...win,
  };
  g.window = g;
  if (!noObserver) {
    g.IntersectionObserver = class {
      constructor(cb) {
        observe = (visible) => cb([{ isIntersecting: visible }]);
      }
      observe() {}
    };
  }
  vm.runInNewContext(SRC, g);
  // A browser reports the frame's visibility right after observe(); the tests do the same.
  if (observe && inView !== null) observe(inView);
  return { video, toggle, attrs, frameClasses, win: g, seen: (visible) => observe(visible) };
}
const tick = () => new Promise((r) => setImmediate(r));

test("reduced motion: no play(), toggle stays hidden", () => {
  const { video, toggle } = boot({ reduced: true });
  assert.equal(video.plays, 0);
  assert.equal(toggle.hidden, true);
});

test("saveData: no play(), toggle stays hidden", () => {
  const { video, toggle } = boot({ saveData: true });
  assert.equal(video.plays, 0);
  assert.equal(toggle.hidden, true);
});

test("plays after load: calls play() once; on 'playing' adds the class and shows the toggle", () => {
  const { video, toggle, frameClasses, win } = boot({ readyState: "loading" });
  assert.equal(video.plays, 0, "waits for load");
  win.fire("load");
  assert.equal(video.plays, 1);
  assert.equal(toggle.hidden, true, "still hidden until the video really plays");
  video.fire("playing");
  assert.ok(frameClasses.has("playing"));
  assert.equal(toggle.hidden, false);
});

test("toggle pauses, sets aria-pressed true and swaps the label; the second click resumes", () => {
  const { video, toggle, attrs } = boot();
  toggle.fire("click");
  assert.equal(video.pauses, 1);
  assert.equal(attrs["aria-pressed"], "true");
  assert.equal(toggle.textContent, "Play animation");
  const playsBefore = video.plays;
  toggle.fire("click");
  assert.equal(video.plays, playsBefore + 1);
  assert.equal(attrs["aria-pressed"], "false");
  assert.equal(toggle.textContent, "Pause animation");
});

test("offscreen pauses; coming back resumes only if the user did not pause", () => {
  const a = boot();
  a.seen(false);
  assert.equal(a.video.pauses, 1);
  const before = a.video.plays;
  a.seen(true);
  assert.equal(a.video.plays, before + 1);

  const b = boot();
  b.toggle.fire("click"); // user pauses
  const plays = b.video.plays;
  b.seen(false);
  b.seen(true);
  assert.equal(b.video.plays, plays, "a user pause survives scrolling away and back");
});

test("play() rejection is swallowed and the toggle stays hidden", async () => {
  const { video, toggle } = boot({ playRejects: true });
  await tick();
  assert.equal(video.plays, 1);
  assert.equal(toggle.hidden, true);
});

test("without IntersectionObserver it still plays", () => {
  const { video } = boot({ noObserver: true });
  assert.equal(video.plays, 1);
});

test("the script stays small", () => {
  assert.ok(SRC.split("\n").length <= 40, `${SRC.split("\n").length} lines`);
});

test("not in view at load: no play() (so nothing is downloaded) until the frame scrolls into view", () => {
  const { video, seen } = boot({ inView: false });
  assert.equal(video.plays, 0);
  seen(true);
  assert.equal(video.plays, 1);
});

test("without an observer yet (before its first report) the video does not start", () => {
  const { video } = boot({ inView: null });
  assert.equal(video.plays, 0);
});
