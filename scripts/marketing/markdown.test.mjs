import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFrontmatter, renderMarkdown, escapeHtml, slugify } from "./markdown.mjs";

test("parseFrontmatter splits data and body, parses arrays", () => {
  const { data, body } = parseFrontmatter(
    "---\ntitle: Hello: world\ntags: [adhd, focus]\n---\n\n# Body\n",
  );
  assert.equal(data.title, "Hello: world");
  assert.deepEqual(data.tags, ["adhd", "focus"]);
  assert.equal(body.trim(), "# Body");
});

test("parseFrontmatter without a block returns whole source as body", () => {
  const { data, body } = parseFrontmatter("# Just text");
  assert.deepEqual(data, {});
  assert.equal(body, "# Just text");
});

test("headings get slug ids", () => {
  assert.equal(renderMarkdown("## Jak działa?"), '<h2 id="jak-dziala">Jak działa?</h2>');
  assert.equal(renderMarkdown("# A"), '<h1 id="a">A</h1>');
  assert.equal(renderMarkdown("### B"), '<h3 id="b">B</h3>');
});

test("paragraphs escape HTML", () => {
  assert.equal(renderMarkdown("a <b> & c"), "<p>a &lt;b&gt; &amp; c</p>");
});

test("unordered and ordered lists", () => {
  assert.equal(renderMarkdown("- one\n- two"), "<ul><li>one</li><li>two</li></ul>");
  assert.equal(renderMarkdown("1. one\n2. two"), "<ol><li>one</li><li>two</li></ol>");
});

test("links: external gets rel=noopener, internal does not", () => {
  assert.equal(
    renderMarkdown("[x](https://x)"),
    '<p><a href="https://x" rel="noopener">x</a></p>',
  );
  assert.equal(renderMarkdown("[p](/pl/)"), '<p><a href="/pl/">p</a></p>');
  assert.equal(renderMarkdown("[h](#top)"), '<p><a href="#top">h</a></p>');
});

test("bold and em", () => {
  assert.equal(renderMarkdown("**b** and *e*"), "<p><strong>b</strong> and <em>e</em></p>");
});

test("image has lazy loading", () => {
  assert.equal(
    renderMarkdown("![alt](/img/a.png)"),
    '<p><img src="/img/a.png" alt="alt" loading="lazy"></p>',
  );
});

test("blockquote", () => {
  assert.equal(renderMarkdown("> quote"), "<blockquote><p>quote</p></blockquote>");
});

test("multiple blocks and multi-line paragraphs", () => {
  assert.equal(renderMarkdown("a\nb\n\nc"), "<p>a b</p>\n<p>c</p>");
});

test("escapeHtml escapes quotes too", () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
});

test("slugify maps Polish diacritics", () => {
  assert.equal(slugify("Zażółć gęślą jaźń"), "zazolc-gesla-jazn");
  assert.equal(slugify("ĄĆĘŁŃÓŚŹŻ"), "acelnoszz");
  assert.equal(slugify("  Hello,  World! "), "hello-world");
});
