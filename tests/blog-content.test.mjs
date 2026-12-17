/**
 * Checks for Markdown headings, table-of-contents ids and reading time.
 * Runs straight from the TypeScript source with `npm run test:blog-query`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { extractHeadings, readingTime, renderMarkdown } from "../src/lib/markdown.ts";

const POST = [
  "# Page title",
  "",
  "Intro paragraph.",
  "",
  "## First step",
  "",
  "Some text.",
  "",
  "### A detail",
  "",
  "```md",
  "## Not a heading",
  "```",
  "",
  "## First step",
  "",
  "More text.",
].join("\n");

test("headings get stable ids, with a counter for repeated titles", () => {
  const html = renderMarkdown(POST);
  assert.ok(html.includes('<h2 id="page-title">Page title</h2>'));
  assert.ok(html.includes('<h3 id="first-step">First step</h3>'));
  assert.ok(html.includes('<h4 id="a-detail">A detail</h4>'));
  assert.ok(html.includes('<h3 id="first-step-2">First step</h3>'));
  assert.ok(html.includes('<pre><code class="language-md">## Not a heading</code></pre>'));
});

test("the table of contents lists level-two and level-three headings only", () => {
  const headings = extractHeadings(POST);
  assert.deepEqual(headings, [
    { id: "first-step", text: "First step", level: 2 },
    { id: "a-detail", text: "A detail", level: 3 },
    { id: "first-step-2", text: "First step", level: 2 },
  ]);
});

test("heading text loses Markdown marks in the table of contents", () => {
  const headings = extractHeadings("## **Bold** and [linked](https://example.com) title");
  assert.deepEqual(headings, [
    { id: "bold-and-linked-title", text: "Bold and linked title", level: 2 },
  ]);
  const html = renderMarkdown("## **Bold** title");
  assert.ok(html.includes('id="bold-title"'));
});

test("reading time is at least one minute", () => {
  assert.equal(readingTime("One short line."), "1 min read");
  assert.equal(readingTime(Array.from({ length: 440 }, () => "word").join(" ")), "2 min read");
});
