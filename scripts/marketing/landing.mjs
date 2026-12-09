// Arranges the landing page's rendered Markdown into the product layout.
// Text is only regrouped, never added or dropped.

const IMAGE_PARAGRAPH = /<p>(<img [^>]*>)<\/p>\n?/g;
const STREAK_HEADING = /<h2[^>]*>[^<]*(?:seria|streak)/i;
const DOTS = `<div class="dots" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6]
  .map((i) => (i === 5 ? '<i class="off"></i>' : "<i></i>"))
  .join("")}</div>`;

function splitImages(part) {
  const images = [];
  const text = part.replace(IMAGE_PARAGRAPH, (_, img) => {
    images.push(img.replace("<img ", '<img width="480" height="933" '));
    return "";
  });
  return { text: text.trim(), images };
}

const phone = (img) => `<div class="phone">${img}</div>`;
const phones = (images) => (images.length ? `\n<div class="phones">${images.map(phone).join("")}</div>` : "");

function styleLists(html) {
  return html
    .replace(/<ul>(.*?)<\/ul>/g, (all, items) => {
      const bold = items.split("</li>").filter(Boolean).every((li) => li.startsWith("<li><strong>"));
      return bold ? `<ul class="cards">${items}</ul>` : all;
    })
    .replace(/<ol>/g, '<ol class="steps">');
}

function block({ text, images }, index) {
  const cls = index % 2 === 0 ? "block band" : "block";
  const body = styleLists(text) + (STREAK_HEADING.test(text) ? `\n${DOTS}` : "");
  if (images.length === 1 && !body.includes('class="cards"')) {
    return `<section class="${cls}"><div class="wrap split"><div>${body}</div>${phone(images[0])}</div></section>`;
  }
  return `<section class="${cls}"><div class="wrap">${body}${phones(images)}</div></section>`;
}

// layoutLanding({ title (escaped by the caller), html, ctaHtml, heroExtra }) -> html
// heroExtra (trusted HTML) goes inside the hero phone frame, right after the screenshot.
export function layoutLanding({ title, html, ctaHtml, heroExtra = "" }) {
  // The first chunk is the preamble, or the first section when there is none.
  const parts = html.split(/(?=<h2[ >])/).filter((p) => p.trim()).map(splitImages);
  const intro = parts.shift() ?? { text: "", images: [] };

  const all = [intro, ...parts];
  const owner = all.find((p) => p.images.some((i) => /src="[^"]*streak/.test(i))) ?? all.find((p) => p.images.length);
  let shot;
  if (owner) {
    const at = Math.max(0, owner.images.findIndex((i) => /src="[^"]*streak/.test(i)));
    [shot] = owner.images.splice(at, 1);
    shot = shot.replace(' loading="lazy"', ' fetchpriority="high"');
  }

  const copy = `<div><h1>${title}</h1>\n${styleLists(intro.text)}\n${ctaHtml}</div>`;
  const hero = `<section class="hero"><div class="wrap${shot ? " split" : ""}">${copy}${shot ? phone(shot + heroExtra) : ""}</div>${
    intro.images.length ? `<div class="wrap">${phones(intro.images)}</div>` : ""
  }</section>`;
  return [hero, ...parts.map(block)].join("\n");
}
