// Developer tool, not part of the build: records the landing-page demo loop
// (marketing/site/assets/video/hero-<lang>.webm) from the real app running locally.
//
//   VITE_PREMIUM_FREE_FOR_ALL=true npm run dev        # app on http://localhost:8080
//   node scripts/marketing/record-hero.mjs pl marketing/site/assets/video/hero-pl.webm \n//        --still marketing/site/assets/screens/pl-streak.webp
//
// --still writes the video's first frame as the hero screenshot, so the still the page
// shows before the video starts is pixel-for-pixel what the video opens with.
//
// Nothing leaves the machine and nothing in src/ is touched: Chrome answers the
// app's Neon Auth / Data API requests itself (a demo session, empty tables), so the
// login gate opens without an account. The page is driven with real input events,
// screencast frames are collected, and a second page encodes them to WebM with
// MediaRecorder (no ffmpeg needed). BITRATE (bits/s, default 110000) tunes the size.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";

const [lang, outFile, ...rest] = process.argv.slice(2);
const stillFile = rest[0] === "--still" ? rest[1] : undefined; // also write frame 0 as the page's still screenshot (WebP)
if (!["pl", "en"].includes(lang) || !outFile) {
  console.error("usage: node scripts/marketing/record-hero.mjs <pl|en> <outFile> [--still <webpFile>]");
  process.exit(2);
}
const APP = process.env.APP_URL || "http://localhost:8080/";
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const BITRATE = Number(process.env.BITRATE || 110000);
const W = 480, H = 933; // output size, same as the still screenshots
const VIEW = { width: 390, height: Math.round((390 * H) / W) }; // CSS px; scale makes it 480 wide
const SEAM_MS = 700; // the last frames melt back into the first, so the loop has no jump

const COPY = {
  pl: { task: "Zadzwonić do dentysty", add: "Dodaj zadanie" },
  en: { task: "Call the dentist", add: "Add task" },
}[lang];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- demo data (made up; no real person's data ever goes into a recording) ----
const today = new Date();
const dayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
const addDays = (n) => {
  const d = new Date(today);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const SEED = {
  "focus-flow-settings": {
    state: { language: lang, theme: "light", tutorialCompleted: true, toursSeen: ["main", "premium", "web"] },
    version: 3,
  },
  "ff.whatsnew.v1": { lastSeenVersion: "99.0.0" },
  "ff.reminders.v1": [
    { id: "d1", label: lang === "pl" ? "Leki" : "Take meds", times: ["07:20"], enabled: true, lastFired: {} },
    { id: "d2", label: lang === "pl" ? "Woda" : "Drink water", times: ["09:00", "12:00", "15:00", "18:00"], enabled: true, lastFired: {} },
  ],
  "ff.recurring.v1": [
    { id: "c1", label: lang === "pl" ? "Szczepienie" : "Vaccination", anchor: addDays(12), every: 1, unit: "year", time: "09:00", mode: "schedule", enabled: true },
    { id: "c2", label: lang === "pl" ? "Przegląd u dentysty" : "Dentist check-up", anchor: addDays(40), every: 6, unit: "month", time: "10:00", mode: "completion", enabled: true },
    { id: "c3", label: lang === "pl" ? "Ochrona na kleszcze" : "Flea and tick dose", anchor: addDays(20), every: 5, unit: "week", time: "08:00", mode: "schedule", enabled: true },
  ],
};

// ---- minimal CDP client over WebSocket ----
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((r, e) => ((ws.onopen = r), (ws.onerror = e)));
  let id = 0;
  const pending = new Map();
  const handlers = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(new Error(`${m.error.message}`)) : res(m.result);
    } else if (m.method) handlers.get(m.method)?.(m.params);
  };
  return {
    send: (method, params = {}) => new Promise((res, rej) => (pending.set(++id, { res, rej }), ws.send(JSON.stringify({ id, method, params })))),
    on: (method, fn) => handlers.set(method, fn),
    close: () => ws.close(),
  };
}

async function main() {
  const port = 9444 + Math.floor(Math.random() * 100);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "rec-hero-"));
  const chrome = spawn(CHROME, [
    "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--hide-scrollbars",
    "--mute-audio", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows", "--autoplay-policy=no-user-gesture-required", "about:blank",
  ], { stdio: "ignore" });
  // Chrome's renderer and GPU processes keep the profile open, so the whole tree has to go.
  const cleanup = () => {
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
    else { try { chrome.kill(); } catch {} }
  };
  // Chrome leaves ~60 MB per run in its profile: remove it on every way out, errors included.
  process.on("exit", () => {
    cleanup();
    // Windows releases the files a moment after the processes die; wait and retry (synchronously, we are exiting).
    for (let i = 0; i < 20; i++) {
      try { fs.rmSync(profile, { recursive: true, force: true }); break; }
      catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300); }
    }
  });

  let targets;
  for (let i = 0; i < 60; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (targets.length) break; } catch {}
    await sleep(250);
  }
  const second = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const page = await connect(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  const enc = await connect(second.webSocketDebuggerUrl);

  // 1. Answer the auth/data hosts ourselves, so no request leaves the machine.
  const origin = new URL(APP).origin;
  const cors = [
    { name: "Access-Control-Allow-Origin", value: origin },
    { name: "Access-Control-Allow-Credentials", value: "true" },
    { name: "Access-Control-Allow-Methods", value: "GET,POST,PATCH,PUT,DELETE,OPTIONS" },
    { name: "Content-Type", value: "application/json" },
  ];
  const now = new Date().toISOString();
  const session = {
    session: { id: "demo-session", userId: "demo-user", token: "demo", expiresAt: "2099-01-01T00:00:00.000Z", createdAt: now, updatedAt: now },
    user: { id: "demo-user", email: "demo@example.invalid", name: "Demo", emailVerified: true, image: null, createdAt: now, updatedAt: now },
  };
  await page.send("Fetch.enable", { patterns: [{ urlPattern: "https://*.neon.tech/*" }] });
  page.on("Fetch.requestPaused", ({ requestId, request }) => {
    if (process.env.DEBUG) console.error("intercepted", request.method, request.url);
    const isSession = /\/get-session/.test(request.url);
    const body = isSession ? session : request.method === "GET" ? [] : {};
    page.send("Fetch.fulfillRequest", {
      requestId, responseCode: request.method === "OPTIONS" ? 204 : 200,
      // With credentials, "*" is not a valid Allow-Headers: echo what the preflight asked for.
      responseHeaders: [...cors, { name: "Access-Control-Allow-Headers", value: request.headers["Access-Control-Request-Headers"] || request.headers["access-control-request-headers"] || "content-type" }],
      body: Buffer.from(request.method === "OPTIONS" ? "" : JSON.stringify(body)).toString("base64"),
    }).catch(() => {});
  });

  // 2. A fresh profile, seeded with the demo data before the app boots.
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Emulation.setDeviceMetricsOverride", { ...VIEW, deviceScaleFactor: 2, mobile: false });
  await page.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `if(!sessionStorage.getItem("seeded")){localStorage.clear();const s=${JSON.stringify(SEED)};for(const k in s)localStorage.setItem(k,JSON.stringify(s[k]));sessionStorage.setItem("seeded","1")}`,
  });
  const ev = async (expression) => (await page.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
  await page.send("Page.navigate", { url: APP });
  for (let i = 0; i < 60 && !(await ev(`!!document.querySelector('[data-tour="tab-tasks"]')`)); i++) await sleep(500);
  if (!(await ev(`!!document.querySelector('[data-tour="tab-tasks"]')`))) {
    const text = await ev(`document.body.innerText.slice(0, 300)`);
    throw new Error(`the app did not get past the login gate; the page says: ${JSON.stringify(text)}`);
  }
  await sleep(800);

  // 3. Real input, recorded as screencast frames.
  await page.send("Page.bringToFront"); // the encoder tab opened later steals focus, and a hidden tab stops painting
  // Frames are plain screenshots (headless Chrome's screencast stays silent). One
  // capture takes ~300 ms, so a few run side by side and every frame is stamped with
  // the moment its capture started; the encoder replays them in that order.
  const frames = [];
  let recording = true;
  const worker = async (offset) => {
    await sleep(offset);
    while (recording) {
      const { data } = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 85, optimizeForSpeed: true });
      frames.push({ t: Date.now() / 1000, data }); // stamped when the pixels arrive, not when they were asked for
    }
  };
  const grabber = Promise.all([0, 110, 220].map(worker));

  // Positions come straight from the layout; nothing jumps the page, scrolling is always animated.
  const center = (sel) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);
  // Headless Chrome's synthetic mouse presses never reach the app's React buttons, so
  // taps are DOM clicks on the very element a finger would hit. The recording shows
  // the app's response to the tap, which is what matters; there is no cursor in it.
  const click = async (sel) => {
    const found = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true})()`);
    if (!found) throw new Error(`no element for ${sel}`);
    if (process.env.DEBUG) console.error("click", sel);
  };
  const typeText = async (text) => { for (const ch of text) { await page.send("Input.insertText", { text: ch }); await sleep(35); } };
  const scrollBy = async (dy, steps) => { for (let i = 0; i < steps; i++) { await ev(`window.scrollBy(0,${dy / steps})`); await sleep(40); } };
  const reveal = async (sel) => { const at = await center(sel); await scrollBy(at[1] - VIEW.height * 0.5, 8); await sleep(150); };
  const toTop = async () => { await scrollBy(-(await ev(`window.scrollY`)), 8); await sleep(150); };

  await sleep(1300); // opening hold: idle screen, the same as the still (and longer than one capture)
  await ev(`document.querySelector('[data-tour="add-task"] input').focus()`); await sleep(300);
  await typeText(COPY.task); await sleep(300);
  await click(`button[aria-label="${COPY.add}"]`); await sleep(500);
  await reveal(`[aria-label="${COPY.task}"]`);
  await click(`[aria-label="${COPY.task}"]`); await sleep(600); // tick it off: the streak grows
  await toTop(); await sleep(500);
  await click('[data-tour="tab-reminders"]'); await sleep(600);
  await scrollBy(260, 8); await sleep(300); await scrollBy(-260, 8); await sleep(250);
  await click('[data-tour="tab-cycles"]'); await sleep(600);
  await scrollBy(300, 10); await sleep(500);
  await click('[data-tour="tab-tasks"]'); await sleep(500);
  await toTop(); await sleep(300);

  recording = false;
  await grabber;
  frames.sort((a, b) => a.t - b.t);
  if (frames.length < 10) throw new Error(`only ${frames.length} frames captured`);

  // 4. Encode in a second page: replay the frames in real time into a canvas and record it.
  const t0 = frames[0].t;
  const timeline = frames.map((f) => ({ ms: Math.round((f.t - t0) * 1000), data: f.data }));
  const server = http.createServer((q, r) => {
    if (q.url === "/frames.json") { r.writeHead(200, { "content-type": "application/json" }); r.end(JSON.stringify(timeline)); }
    else { r.writeHead(200, { "content-type": "text/html" }); r.end("<!doctype html><canvas id=c></canvas>"); }
  }).listen(0);
  const encUrl = `http://127.0.0.1:${server.address().port}/`;
  await enc.send("Page.enable");
  await enc.send("Runtime.enable");
  await enc.send("Page.bringToFront"); // a background tab is not painted, so nothing would be recorded
  await enc.send("Page.navigate", { url: encUrl });
  await sleep(800);
  const encodeFn = `(async()=>{
    const tl=await (await fetch("/frames.json")).json();
    const imgs=await Promise.all(tl.map(async f=>createImageBitmap(await (await fetch("data:image/jpeg;base64,"+f.data)).blob())));
    const c=document.getElementById("c");c.width=${W};c.height=${H};const g=c.getContext("2d");
    const total=tl[tl.length-1].ms+400, seam=${SEAM_MS};
    const at=ms=>{let i=0;while(i+1<tl.length&&tl[i+1].ms<=ms)i++;return imgs[i]};
    const draw=ms=>{g.globalAlpha=1;g.drawImage(at(ms),0,0,${W},${H});
      if(ms>total-seam){g.globalAlpha=Math.min(1,(ms-(total-seam))/seam);g.drawImage(imgs[0],0,0,${W},${H});g.globalAlpha=1}};
    draw(0);
    const rec=new MediaRecorder(c.captureStream(30),{mimeType:"video/webm;codecs=vp9",videoBitsPerSecond:${BITRATE}});
    const chunks=[];rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
    const done=new Promise(r=>rec.onstop=r);
    rec.start();const t=performance.now();
    await new Promise(res=>{const id=setInterval(()=>{const ms=performance.now()-t;draw(Math.min(ms,total));if(ms>=total){clearInterval(id);res()}},33)});
    rec.stop();await done;
    const buf=new Uint8Array(await new Blob(chunks).arrayBuffer());let s="";for(let i=0;i<buf.length;i+=32768)s+=String.fromCharCode(...buf.subarray(i,i+32768));
    window.__first=imgs[0];return btoa(s)})()`;
  const r = await enc.send("Runtime.evaluate", { expression: encodeFn, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`encoder: ${JSON.stringify(r.exceptionDetails).slice(0, 400)}`);
  const bytes = Buffer.from(r.result.value, "base64");
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, bytes);
  console.log(`${outFile}: ${bytes.length} bytes, ${frames.length} frames, ${(timeline.at(-1).ms / 1000).toFixed(1)} s`);
  if (stillFile) {
    const webp = await enc.send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `new Promise(res=>{const c=document.getElementById("c");const g=c.getContext("2d");g.globalAlpha=1;g.drawImage(window.__first,0,0,${W},${H});c.toBlob(async b=>{const buf=new Uint8Array(await b.arrayBuffer());let s="";for(let i=0;i<buf.length;i+=32768)s+=String.fromCharCode(...buf.subarray(i,i+32768));res(btoa(s))},"image/webp",0.9)})` });
    fs.mkdirSync(path.dirname(stillFile), { recursive: true });
    fs.writeFileSync(stillFile, Buffer.from(webp.result.value, "base64"));
    console.log(`${stillFile}: ${fs.statSync(stillFile).size} bytes`);
  }
  server.close();
  page.close(); enc.close();
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
