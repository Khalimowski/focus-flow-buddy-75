// Builds the static marketing site (pages, blog index, sitemap, llms.txt) into dist/client.
import fs from "node:fs";
import path from "node:path";
import { loadSite, loadPages, validatePages } from "./pages.mjs";
import { renderPage } from "./template.mjs";
import { escapeHtml } from "./markdown.mjs";

const LANGS = ["pl", "en"];
const FONTS = ["latin", "latin-ext"].flatMap((sub) =>
  ["400-normal", "400-italic", "700-normal"].map((face) => `tinos-${sub}-${face}.woff2`),
);
const BLOG = {
  pl: {
    title: "Blog FlowDay — ADHD, skupienie i nawyki",
    description: "Praktyczne artykuły o ADHD, skupieniu, planowaniu dnia i budowaniu nawyków, od zespołu aplikacji FlowDay.",
    group: "Polski",
  },
  en: {
    title: "FlowDay blog — ADHD, focus and habits",
    description: "Practical articles about ADHD, focus, planning your day and building habits, from the team behind the FlowDay app.",
    group: "English",
  },
};

const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const ymd = (d) => new Date(d).toISOString().slice(0, 10);

function blogIndexes(pages, site) {
  const out = [];
  for (const lang of LANGS) {
    const articles = pages
      .filter((p) => p.type === "article" && p.lang === lang)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!articles.length) continue;
    const items = articles
      .map((a) => `<li><a href="${new URL(a.url).pathname}">${escapeHtml(a.title)}</a><p>${escapeHtml(a.description)}</p></li>`)
      .join("\n");
    out.push({
      id: `${lang}-blog`, lang, slug: "blog", url: `${site.origin}/${lang}/blog/`, type: "index",
      title: BLOG[lang].title, description: BLOG[lang].description,
      alternate: `${lang === "pl" ? "en" : "pl"}-blog`, faq: [], html: `<ul class="post-list">\n${items}\n</ul>`, words: 0,
    });
  }
  // an alternate is only valid when the twin exists
  for (const p of out) if (!out.some((o) => o.id === p.alternate)) p.alternate = undefined;
  return out;
}

// Only pages with a real date get a lastmod; a build-date fallback would claim every page changed on every deploy.
const lastmod = (d) => (d ? `    <lastmod>${ymd(d)}</lastmod>\n` : "");

function sitemap(pages, site, now) {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const entries = pages.map((p) => {
    const links = [];
    const twin = p.alternate && byId.get(p.alternate);
    if (twin) {
      for (const q of [p, twin]) links.push(`    <xhtml:link rel="alternate" hreflang="${q.lang}" href="${xml(q.url)}" />`);
    }
    return `  <url>\n    <loc>${xml(p.url)}</loc>\n${lastmod(p.updated ?? p.date)}${links.length ? links.join("\n") + "\n" : ""}  </url>`;
  });
  entries.push(`  <url>\n    <loc>${xml(site.origin + "/privacy")}</loc>\n  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join("\n")}\n</urlset>\n`;
}

function llms(pages, site) {
  const parts = [`# FlowDay\n\n${site.llmsIntro}\n`];
  for (const lang of LANGS) {
    const list = pages.filter((p) => p.lang === lang);
    if (!list.length) continue;
    parts.push(`## ${BLOG[lang].group}\n\n${list.map((p) => `- [${p.title.replace(/[[\]]/g, "\\$&")}](${p.url}): ${p.description}`).join("\n")}\n`);
  }
  return parts.join("\n");
}

export function buildMarketing({
  srcDir = "marketing/site",
  outDir = "dist/client",
  now = new Date(),
  fontDir = "node_modules/@fontsource/tinos/files",
} = {}) {
  const contentDir = path.join(srcDir, "content");
  if (!fs.existsSync(contentDir)) {
    return { pages: 0, errors: [`${contentDir}: content directory not found, nothing to build`] };
  }
  let site, pages;
  try {
    site = loadSite(path.join(srcDir, "site.json"));
    pages = loadPages(contentDir, site);
  } catch (e) {
    return { pages: 0, errors: [String(e.message || e)] };
  }
  const errors = validatePages(pages);
  if (errors.length) return { pages: 0, errors };
  const missing = FONTS.filter((f) => !fs.existsSync(path.join(fontDir, f)));
  if (missing.length) return { pages: 0, errors: missing.map((f) => `${path.join(fontDir, f)}: font file not found`) };

  // A hero video is used only for languages whose file is actually shipped.
  const heroVideo = {};
  for (const lang of LANGS) {
    if (fs.existsSync(path.join(srcDir, "assets", "video", `hero-${lang}.webm`))) {
      heroVideo[lang] = `/site-assets/video/hero-${lang}.webm`;
    }
  }
  site = { ...site, heroVideo };

  const all = [...pages, ...blogIndexes(pages, site)];
  for (const p of all) {
    const dir = path.join(outDir, p.lang, p.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), renderPage(p, all, site));
  }
  const assets = path.join(srcDir, "assets");
  if (fs.existsSync(assets)) fs.cpSync(assets, path.join(outDir, "site-assets"), { recursive: true });
  const fonts = path.join(outDir, "site-assets", "fonts");
  fs.mkdirSync(fonts, { recursive: true });
  for (const f of FONTS) fs.copyFileSync(path.join(fontDir, f), path.join(fonts, f));
  fs.writeFileSync(path.join(outDir, "sitemap.xml"), sitemap(all, site, now));
  fs.writeFileSync(path.join(outDir, "llms.txt"), llms(all, site));
  return { pages: all.length, errors: [] };
}
