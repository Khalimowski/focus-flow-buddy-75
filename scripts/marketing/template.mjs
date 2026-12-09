// Renders a Page into a full static HTML document with SEO head and JSON-LD.
import { escapeHtml, renderMarkdown } from "./markdown.mjs";
import { layoutLanding } from "./landing.mjs";

const OG_IMAGE = "https://flowday.day/og.png";
const BEACON = "https://static.cloudflareinsights.com/beacon.min.js";

const TEXT = {
  pl: {
    cta: "Pobierz z Google Play",
    pause: "Zatrzymaj animację",
    play: "Uruchom animację",
    // The Polish PNG has no side padding and the English one does; these sizes draw equal artwork.
    badge: { width: 192, height: 74 },
    trademark: "Google Play i logo Google Play są znakami towarowymi firmy Google LLC.",
    disclaimer: "FlowDay to narzędzie organizacyjne, nie terapia ani porada medyczna.",
    other: "English",
    blog: "Blog",
    privacy: "Prywatność",
    navLabel: "Główna nawigacja",
    crumbLabel: "Ścieżka",
  },
  en: {
    cta: "Get it on Google Play",
    pause: "Pause animation",
    play: "Play animation",
    badge: { width: 220, height: 85 },
    trademark: "Google Play and the Google Play logo are trademarks of Google LLC.",
    disclaimer: "FlowDay is an organizing tool, not therapy or medical advice.",
    other: "Polski",
    blog: "Blog",
    privacy: "Privacy",
    navLabel: "Main navigation",
    crumbLabel: "Breadcrumb",
  },
};

const esc = escapeHtml;
const otherLang = (l) => (l === "pl" ? "en" : "pl");

export function playUrl(lang, pageId, site) {
  const referrer = `utm_source=flowday.day&utm_medium=seo&utm_campaign=${pageId}`;
  return (
    `https://play.google.com/store/apps/details?id=${encodeURIComponent(site.playPackage)}` +
    `&hl=${lang}&referrer=${encodeURIComponent(referrer)}`
  );
}

const home = (page, site) => `${site.origin}/${page.lang}/`;

function breadcrumbs(page, site) {
  const items = [{ name: "FlowDay", item: home(page, site) }];
  if (page.type === "article") items.push({ name: TEXT[page.lang].blog, item: `${site.origin}/${page.lang}/blog/` });
  items.push({ name: page.title, item: page.url });
  return items;
}

// jsonLd(page, site) -> object[]
export function jsonLd(page, site) {
  const out = [];
  const lang = page.lang;
  if (page.type === "landing" || page.type === "feature") {
    out.push({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "FlowDay",
      operatingSystem: "Android",
      applicationCategory: "ProductivityApplication",
      inLanguage: lang,
      description: page.description,
      url: page.url,
      downloadUrl: playUrl(lang, page.id, site),
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    });
  }
  if (page.type === "article") {
    out.push({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: page.title,
      description: page.description,
      datePublished: page.date,
      dateModified: page.updated || page.date,
      inLanguage: lang,
      mainEntityOfPage: page.url,
      author: { "@type": "Organization", name: "FlowDay" },
      publisher: { "@type": "Organization", name: "FlowDay", url: site.origin },
    });
  }
  if (page.faq && page.faq.length) {
    out.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: page.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: renderMarkdown(f.a) },
      })),
    });
  }
  if (page.type !== "landing") {
    out.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbs(page, site).map((b, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: b.name,
        item: b.item,
      })),
    });
  }
  return out;
}

const ldScript = (obj) =>
  `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

function twinOf(page, pages) {
  return page.alternate ? pages.find((p) => p.id === page.alternate) : undefined;
}

const heroVideoSrc = (page, site) => (page.type === "landing" ? site.heroVideo?.[page.lang] : undefined);

// The video is decoration over the screenshot: it stays hidden until hero-video.js
// has actually started it, so without scripts the page is exactly the still.
function heroVideoHtml(page, site) {
  const src = heroVideoSrc(page, site);
  if (!src) return "";
  const { pause, play } = TEXT[page.lang];
  return `<video class="hero-video" src="${esc(src)}" muted loop playsinline preload="none" aria-hidden="true" width="480" height="933"></video><button class="video-toggle" type="button" hidden aria-pressed="false" data-pause="${pause}" data-play="${play}">${pause}</button>`;
}

function head(page, pages, site, withVideo) {
  const twin = twinOf(page, pages);
  const links = [`<link rel="alternate" hreflang="${page.lang}" href="${esc(page.url)}">`];
  let xDefault = page.url;
  if (twin) {
    links.push(`<link rel="alternate" hreflang="${twin.lang}" href="${esc(twin.url)}">`);
    xDefault = (page.lang === "en" ? page : twin).url;
  }
  links.push(`<link rel="alternate" hreflang="x-default" href="${esc(xDefault)}">`);
  const t = esc(page.title);
  const d = esc(page.description);
  const lines = [
    `<meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<title>${t}</title>`,
    `<meta name="description" content="${d}">`,
    `<link rel="canonical" href="${esc(page.url)}">`,
    ...links,
    `<meta name="theme-color" content="#F8F7F3">`,
    `<meta name="color-scheme" content="light">`,
    `<meta property="og:type" content="${page.type === "article" ? "article" : "website"}">`,
    `<meta property="og:site_name" content="FlowDay">`,
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta property="og:url" content="${esc(page.url)}">`,
    `<meta property="og:image" content="${OG_IMAGE}">`,
    `<meta property="og:locale" content="${page.lang === "pl" ? "pl_PL" : "en_US"}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${t}">`,
    `<meta name="twitter:description" content="${d}">`,
    `<meta name="twitter:image" content="${OG_IMAGE}">`,
    `<link rel="icon" href="/favicon.png">`,
    ...["400", "700"].map(
      (w) => `<link rel="preload" href="/site-assets/fonts/tinos-latin-${w}-normal.woff2" as="font" type="font/woff2" crossorigin>`,
    ),
    `<link rel="stylesheet" href="/site-assets/site.css">`,
    ...jsonLd(page, site).map(ldScript),
  ];
  if (withVideo) lines.push(`<script defer src="/site-assets/hero-video.js"></script>`);
  if (site.cfBeaconToken) {
    const json = JSON.stringify({ token: site.cfBeaconToken })
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/'/g, "&#39;");
    lines.push(`<script defer src="${BEACON}" data-cf-beacon='${json}'></script>`);
  }
  return lines.join("\n");
}

function cta(page, site, cls) {
  return `<p class="cta ${cls}"><a class="play-badge" href="${esc(playUrl(page.lang, page.id, site))}" rel="noopener"><img src="/site-assets/badges/google-play-${page.lang}.png" alt="${TEXT[page.lang].cta}" width="${TEXT[page.lang].badge.width}" height="${TEXT[page.lang].badge.height}"></a></p>`;
}

function header(page, pages, site) {
  const lang = page.lang;
  const nav = (site.nav[lang] || [])
    .map((n) => ({ n, p: pages.find((x) => x.id === n.id) }))
    .filter((x) => x.p)
    .map((x) => `<a href="${esc(x.p.url)}">${esc(x.n.label)}</a>`)
    .join("");
  const twin = twinOf(page, pages);
  const other = otherLang(lang);
  const switchUrl = twin ? twin.url : `${site.origin}/${other}/`;
  return `<header class="site-header">
<a class="brand" href="${esc(home(page, site))}"><img src="/logo-lockup.png" alt="FlowDay" width="138" height="44"></a>
<nav aria-label="${TEXT[lang].navLabel}">${nav}<a class="lang-switch" href="${esc(switchUrl)}" hreflang="${other}" lang="${other}">${TEXT[lang].other}</a></nav>
</header>`;
}

function crumbsHtml(page, site) {
  if (page.type === "landing") return "";
  const items = breadcrumbs(page, site);
  const li = items.map((b, i) =>
    i === items.length - 1
      ? `<li aria-current="page">${esc(b.name)}</li>`
      : `<li><a href="${esc(b.item)}">${esc(b.name)}</a></li>`,
  );
  return `<nav class="crumbs" aria-label="${TEXT[page.lang].crumbLabel}"><ol>${li.join("")}</ol></nav>`;
}

function faqHtml(page) {
  if (!page.faq || !page.faq.length) return "";
  const items = page.faq
    .map((f) => `<details><summary>${esc(f.q)}</summary>${renderMarkdown(f.a)}</details>`)
    .join("\n");
  return `<section class="faq">\n<h2>FAQ</h2>\n${items}\n</section>`;
}

// renderPage(page, pages, site) -> full HTML document string
export function renderPage(page, pages, site) {
  const lang = page.lang;
  const heroCta = page.type === "index" ? "" : cta(page, site, "cta-hero");
  const disclaimer = page.type === "article" ? `<p class="disclaimer">${TEXT[lang].disclaimer}</p>` : "";
  const landing = page.type === "landing";
  const main = landing
    ? `<article>
${layoutLanding({ title: esc(page.title), html: page.html, ctaHtml: heroCta, heroExtra: heroVideoHtml(page, site) })}
<div class="wrap">
${faqHtml(page)}
</div>
</article>
<div class="cta-band">${cta(page, site, "cta-end")}</div>`
    : `${crumbsHtml(page, site)}
<article>
<h1>${esc(page.title)}</h1>
${heroCta}
${page.html}
${faqHtml(page)}
</article>
${cta(page, site, "cta-end")}
${disclaimer}`;
  return `<!doctype html>
<html lang="${lang}">
<head>
${head(page, pages, site, main.includes('class="hero-video"'))}
</head>
<body${landing ? ' class="page-landing"' : ""}>
${header(page, pages, site)}
<main>
${main}
</main>
<footer class="site-footer"><a href="/privacy">${TEXT[lang].privacy}</a><span>&copy; FlowDay</span><p class="trademark">${TEXT[lang].trademark}</p></footer>
</body>
</html>
`;
}
