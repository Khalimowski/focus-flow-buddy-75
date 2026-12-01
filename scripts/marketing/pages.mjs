// Loads Markdown content into Page objects and validates the whole set.
import fs from "node:fs";
import path from "node:path";
import { parseFrontmatter, renderMarkdown } from "./markdown.mjs";

const LANGS = ["pl", "en"];

const BANNED = [/wylecz/i, /\bcures?\b/i, /clinically proven/i, /klinicznie (udowodnion|potwierdzon)/i, /AggregateRating/];

export function loadSite(file) {
  const s = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const k of ["origin", "playPackage", "cfBeaconToken", "llmsIntro", "nav"]) {
    if (s[k] === undefined) throw new Error(`${file}: missing "${k}"`);
  }
  return s;
}

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.endsWith(".md")) out.push(p);
  }
  return out.sort();
}

// Split body into content before "## FAQ" and the FAQ pairs.
function splitFaq(body) {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const start = lines.findIndex((l) => /^##\s+FAQ\s*$/i.test(l));
  if (start === -1) return { main: body, faq: [] };
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i]) && !/^###/.test(lines[i])) { end = i; break; }
  }
  const faq = [];
  let cur = null;
  for (const l of lines.slice(start + 1, end)) {
    const q = /^###\s+(.*?)\s*$/.exec(l);
    if (q) { cur = { q: q[1], lines: [] }; faq.push(cur); }
    else if (cur) cur.lines.push(l);
  }
  const rest = [...lines.slice(0, start), ...lines.slice(end)].join("\n");
  return { main: rest, faq: faq.map((f) => ({ q: f.q, a: f.lines.join("\n").trim() })) };
}

function countWords(md) {
  return md.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

// loadPages(contentDir, site) -> Page[]; `site.origin` builds absolute urls.
export function loadPages(contentDir, site) {
  const pages = [];
  for (const lang of LANGS) {
    const langDir = path.join(contentDir, lang);
    for (const file of walk(langDir)) {
      const { data, body } = parseFrontmatter(fs.readFileSync(file, "utf8"));
      const slug = data.slug || "";
      const { main, faq } = splitFaq(body);
      pages.push({
        file: path.relative(contentDir, file).split(path.sep).join("/"),
        folderLang: lang,
        id: data.id,
        lang: data.lang,
        slug,
        url: `${site.origin}/${data.lang ?? lang}/${slug}${slug ? "/" : ""}`,
        type: data.type,
        title: data.title ?? "",
        description: data.description ?? "",
        alternate: data.alternate || undefined,
        date: data.date || undefined,
        updated: data.updated || undefined,
        faq,
        html: renderMarkdown(main),
        words: countWords(body),
        raw: body,
      });
    }
  }
  return pages;
}

function isIsoDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

// validatePages(pages) -> string[]; every message starts with the file name.
export function validatePages(pages) {
  const errs = [];
  const err = (p, m) => errs.push(`${p.file}: ${m}`);
  const byId = new Map();
  for (const p of pages) if (p.id) byId.set(p.id, p);

  const seen = { id: new Map(), url: new Map(), title: new Map() };
  for (const p of pages) {
    if (!p.id) err(p, "missing id");
    if (!["landing", "feature", "article", "index"].includes(p.type)) err(p, `invalid type "${p.type}"`);
    if (p.lang !== p.folderLang) err(p, `lang "${p.lang}" does not match folder "${p.folderLang}"`);
    if (p.title.length < 10 || p.title.length > 60) err(p, `title length ${p.title.length} not in 10-60`);
    if (p.description.length < 50 || p.description.length > 160) err(p, `description length ${p.description.length} not in 50-160`);
    for (const key of ["id", "url", "title"]) {
      const v = p[key];
      if (!v) continue;
      if (seen[key].has(v)) err(p, `duplicate ${key} "${v}" (also ${seen[key].get(v)})`);
      else seen[key].set(v, p.file);
    }
    if ((p.type === "feature" || p.type === "article") && p.words < 300) err(p, `only ${p.words} words, need 300`);
    if (/^# /m.test(p.raw)) err(p, 'body has a line starting with "# " (a second H1); the title is the H1, use ## for headings');
    if (p.type === "article" && !p.date) err(p, "article needs date");
    if (!/^$|^[a-z0-9]+(?:[-/][a-z0-9]+)*$/.test(p.slug)) err(p, `invalid slug "${p.slug}"`);
    if (p.type === "article" && !p.slug.startsWith("blog/")) err(p, `article slug "${p.slug}" must start with "blog/"`);
    if (p.slug === "blog" || (p.id && LANGS.some((l) => p.id === `${l}-blog`))) {
      err(p, `slug "blog" and id "<lang>-blog" are reserved for the generated blog index`);
    }
    for (const f of ["date", "updated"]) {
      if (p[f] !== undefined && !isIsoDate(p[f])) err(p, `${f} "${p[f]}" is not a valid YYYY-MM-DD date`);
    }
    if (p.alternate) {
      const twin = byId.get(p.alternate);
      if (!twin) err(p, `alternate "${p.alternate}" does not exist`);
      else {
        if (twin.lang === p.lang) err(p, `alternate "${p.alternate}" must be the other language`);
        if (twin.alternate !== p.id) err(p, `alternate "${p.alternate}" does not point back`);
      }
    }
    for (const re of BANNED) {
      if (re.test(p.title) || re.test(p.description) || re.test(p.raw)) err(p, `banned phrase ${re}`);
    }
  }
  for (const lang of LANGS) {
    if (!pages.some((p) => p.type === "landing" && p.lang === lang)) {
      errs.push(`content/${lang}: missing ${lang} landing page`);
    }
  }
  return errs;
}
