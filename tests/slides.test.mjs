/**
 * Checks for the slide deck model and the PowerPoint export.
 *
 * The source is TypeScript, which Node cannot load alone. `npm run test:slides`
 * compiles it to `node_modules/.cache/slides` first; run the npm script, not
 * `node --test` alone, or the build may be stale.
 */
import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";

import { htmlToPlainText, parseHtml } from "../node_modules/.cache/slides/html.js";
import {
  LAYOUTS,
  clamp,
  layoutElements,
  newDeck,
  newSlide,
  recolourDeck,
  sanitizeDeck,
  tableElement,
  themeById,
  THEMES,
} from "../node_modules/.cache/slides/types.js";
import { buildPptx, transitionXml } from "../node_modules/.cache/slides/pptx.js";

/** A 1x1 PNG, small enough to keep the test fast. */
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const decoder = new TextDecoder();

/** A plain tag balance check, enough to catch a broken part. */
function assertWellFormed(xml, name) {
  const withoutDeclaration = xml.replace(/<\?[\s\S]*?\?>/g, "");
  const stack = [];
  const pattern = /<(\/?)([A-Za-z_][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let match;
  while ((match = pattern.exec(withoutDeclaration))) {
    const [, closing, tag, , selfClosing] = match;
    if (closing) {
      const open = stack.pop();
      assert.equal(open, tag, `${name}: </${tag}> closes <${open}>`);
    } else if (!selfClosing) {
      stack.push(tag);
    }
  }
  assert.deepEqual(stack, [], `${name}: every tag closes`);
}

/** Every XML part of a built deck, by name. */
async function packageParts(blob) {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const names = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
  const text = {};
  for (const name of names) {
    if (!name.endsWith(".xml") && !name.endsWith(".rels")) continue;
    text[name] = await zip.file(name).async("string");
  }
  return { zip, names, text };
}

test("a new deck has three slides and a theme", () => {
  const deck = newDeck("Quarterly review");
  assert.equal(deck.slides.length, 3);
  assert.equal(deck.title, "Quarterly review");
  assert.equal(deck.theme, THEMES[0].id);
  assert.ok(deck.slides.every((slide) => slide.elements.length > 0));
  assert.ok(deck.slides.every((slide) => slide.transition === "fade"));
});

test("every layout builds boxes inside the slide", () => {
  const theme = themeById("studio");
  for (const layout of LAYOUTS) {
    const elements = layoutElements(layout.id, theme, "Deck");
    for (const element of elements) {
      assert.ok(element.x >= 0 && element.x + element.w <= 100.01, `${layout.id}: x fits`);
      assert.ok(element.y >= 0 && element.y + element.h <= 100.01, `${layout.id}: y fits`);
      assert.ok(element.w > 0 && element.h > 0, `${layout.id}: positive size`);
    }
  }
  assert.ok(layoutElements("title", theme, "Deck").some((element) => element.size >= 40));
});

test("clamp keeps a number inside its range", () => {
  assert.equal(clamp(-4, 0, 10), 0);
  assert.equal(clamp(14, 0, 10), 10);
  assert.equal(clamp(4, 0, 10), 4);
});

test("a saved deck is cleaned and kept", () => {
  const raw = {
    title: "Saved",
    theme: "midnight",
    slides: [
      {
        id: "s1",
        layout: "title",
        transition: "wipe",
        notes: "Say hello",
        elements: [
          { id: "e1", type: "text", x: -20, y: 90, w: 60, h: 40, text: "Hi", color: "not-a-colour" },
          { id: "e2", type: "nonsense" },
        ],
      },
    ],
  };
  const deck = sanitizeDeck(raw);
  assert.ok(deck);
  assert.equal(deck.theme, "midnight");
  assert.equal(deck.slides.length, 1);
  const [first] = deck.slides[0].elements;
  assert.equal(first.x, 0);
  assert.ok(first.h <= 100);
  assert.equal(first.color, themeById("midnight").ink, "a bad colour falls back to the theme");
  assert.equal(deck.slides[0].transition, "wipe");
  assert.equal(deck.slides[0].notes, "Say hello");
  assert.equal(sanitizeDeck({ title: "no slides" }), null);
  assert.equal(sanitizeDeck(null), null);
  assert.equal(sanitizeDeck({ slides: [] }), null);
});

test("a slide keeps a drawn cover and drops a bad picture", () => {
  const deck = sanitizeDeck({
    slides: [
      { coverHtml: "<h1>Cover</h1>", coverImage: PIXEL },
      { coverHtml: "<h1>Bad</h1>", coverImage: "javascript:alert(1)" },
    ],
  });
  assert.ok(deck);
  assert.equal(deck.slides[0].coverImage, PIXEL);
  assert.equal(deck.slides[0].coverHtml, "<h1>Cover</h1>");
  assert.equal(deck.slides[1].coverImage, "", "only a picture data URL is kept");
  assert.equal(deck.slides[1].coverHtml, "<h1>Bad</h1>");
});

test("a theme change swaps the old colours", () => {
  const deck = newDeck();
  const next = recolourDeck(deck, "midnight");
  assert.equal(next.theme, "midnight");
  assert.equal(next.slides[0].elements[1].color, themeById("midnight").ink);
  assert.equal(next.slides[0].elements[0].fill, themeById("midnight").accent);
});

test("a slide can be added with a layout and keeps its own id", () => {
  const theme = themeById("sand");
  const slide = newSlide("twoColumn", theme, "Deck");
  assert.equal(slide.layout, "twoColumn");
  assert.equal(slide.elements.length, 3);
  assert.ok(slide.id.startsWith("slide-"));
  assert.equal(slide.background, "");
});

test("html keeps bold, italics and lists, and drops scripts", () => {
  const blocks = parseHtml(
    "<p>Hi <strong>bold</strong> and <em>soft</em></p><ul><li>One</li><li>Two</li></ul><script>alert(1)</script>"
  );
  assert.equal(blocks.length, 3, "two paragraphs and two list items become three blocks");
  assert.equal(blocks[0].runs[0].text, "Hi ");
  assert.equal(blocks[0].runs[1].text, "bold");
  assert.equal(blocks[0].runs[1].bold, true);
  assert.equal(blocks[0].runs[2].text, " and ");
  assert.equal(blocks[0].runs[3].italic, true);
  assert.equal(blocks[1].list, "ul");
  assert.equal(blocks[2].list, "ul");
  assert.equal(htmlToPlainText(blocks).includes("alert"), false, "a script never becomes text");
});

test("html drops an unsafe link and keeps a web link", () => {
  const blocks = parseHtml(
    '<p><a href="javascript:alert(1)">bad</a> <a href="https://example.com">good</a></p>'
  );
  const bad = blocks[0].runs.find((run) => run.text.trim() === "bad");
  const good = blocks[0].runs.find((run) => run.text.trim() === "good");
  assert.equal(bad.href, undefined);
  assert.equal(good.href, "https://example.com");
});

test("an unclosed html tag still styles the words", () => {
  const blocks = parseHtml("<p>Plain <b>bold to the end");
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].runs[0].bold, undefined);
  assert.equal(blocks[0].runs[1].text, "bold to the end");
  assert.equal(blocks[0].runs[1].bold, true);
});

test("a table starts with a header row and a theme fill", () => {
  const theme = themeById("sand");
  const table = tableElement(theme);
  assert.equal(table.type, "table");
  assert.equal(table.rows.length, 3);
  assert.equal(table.rows[0].length, 3);
  assert.equal(table.headerFill, theme.accent);
  assert.equal(table.stripe, true);
  assert.ok(table.x + table.w <= 100 && table.y + table.h <= 100);
});

test("bullets and table rows survive a save and load", () => {
  const deck = sanitizeDeck({
    slides: [
      {
        elements: [
          { type: "text", text: "One\nTwo", bullets: true },
          { type: "table", rows: [["A", "B"], ["1"]] },
          { type: "table", rows: [["only"]] },
          { type: "html", html: "<p>Hello</p>" },
        ],
      },
    ],
  });
  assert.ok(deck);
  const [text, table, small] = deck.slides[0].elements;
  assert.equal(text.bullets, true);
  assert.equal(table.rows.length, 2);
  assert.equal(table.rows[1].length, 2, "a short row is padded to the table width");
  assert.equal(small.rows[0].length, 1);
  assert.equal(small.stripe, true, "the shade default survives a load");
  assert.equal(deck.slides[0].elements[3].html, "<p>Hello</p>", "HTML source survives a load");
  assert.equal(deck.slides[0].elements[3].type, "html");
});

test("each transition writes the tag PowerPoint expects", () => {
  assert.match(transitionXml("fade"), /<p:fade\/>/);
  assert.match(transitionXml("push"), /<p:push dir="l"\/>/);
  assert.match(transitionXml("wipe"), /<p:wipe dir="l"\/>/);
  assert.equal(transitionXml("none"), "");
});

test("the exported deck opens with its slides, notes, picture and transition", async () => {
  const deck = newDeck("Team update");
  deck.slides[0].notes = "Welcome everyone.\nTwo things today.";
  deck.slides[1].background = "#101010";
  deck.slides[1].transition = "push";
  deck.slides[1].elements.push({
    id: "pic",
    type: "image",
    x: 55,
    y: 20,
    w: 30,
    h: 30,
    src: PIXEL,
    fit: "contain",
    opacity: 1,
  });
  deck.slides[2].transition = "none";
  deck.slides[0].coverImage = PIXEL;
  deck.slides[0].coverHtml = "<h1>Cover</h1>";
  deck.slides[0].elements.push({
    id: "list",
    type: "text",
    x: 20,
    y: 60,
    w: 50,
    h: 22,
    text: "First point\nSecond point",
    size: 18,
    bullets: true,
  });
  deck.slides[2].elements.push({
    id: "table",
    type: "table",
    x: 8,
    y: 26,
    w: 84,
    h: 48,
    rows: [
      ["Item", "Owner"],
      ["One", "Team"],
    ],
    headerFill: "#1d4ed8",
    size: 14,
    stripe: false,
  });
  deck.slides[2].elements.push({
    id: "html",
    type: "html",
    x: 8,
    y: 78,
    w: 60,
    h: 16,
    html: '<p>Hello <strong>bold</strong></p><ul><li>One</li></ul><ol><li>First</li></ol><p><a href="https://example.com">Link</a></p>',
    size: 16,
  });

  const blob = await buildPptx(deck);
  assert.ok(blob.size > 4000, "the file has real content");
  assert.equal(blob.type, "application/vnd.openxmlformats-officedocument.presentationml.presentation");

  const { names, text } = await packageParts(blob);
  for (const required of [
    "[Content_Types].xml",
    "_rels/.rels",
    "ppt/presentation.xml",
    "ppt/slideMasters/slideMaster1.xml",
    "ppt/slides/slide1.xml",
    "ppt/slides/slide2.xml",
    "ppt/slides/slide3.xml",
    "ppt/notesSlides/notesSlide1.xml",
    "docProps/core.xml",
  ]) {
    assert.ok(names.includes(required), `${required} is in the package`);
  }
  assert.ok(
    names.some((name) => /^ppt\/media\/.+\.(png|jpe?g)$/.test(name)),
    "the picture is stored"
  );

  const presentation = text["ppt/presentation.xml"];
  assert.match(presentation, /<p:sldSz cx="12192000" cy="6858000"\/>/);
  assert.equal((presentation.match(/<p:sldId /g) ?? []).length, 3);

  const second = text["ppt/slides/slide2.xml"];
  assert.match(second, /<p:push dir="l"\/>/, "the push transition is in the slide");
  assert.match(second, /r:embed=/, "the picture has a relationship");
  assert.match(second, /101010/, "the slide background colour is kept");

  const third = text["ppt/slides/slide3.xml"];
  assert.ok(!third.includes("<p:transition"), "no transition means no tag");

  assert.equal(
    (text["ppt/slides/slide1.xml"].match(/<a:buChar/g) ?? []).length,
    2,
    "both bullet lines carry a bullet character"
  );

  const tableSlide = text["ppt/slides/slide3.xml"];
  assert.match(tableSlide, /<a:tbl>/, "the table is a real PowerPoint table");
  assert.match(tableSlide, /Item/);
  assert.match(tableSlide, /Owner/);
  assert.match(tableSlide, /1D4ED8/i, "the header fill is used");
  assert.match(tableSlide, /Hello/, "the HTML words are in the file");
  assert.match(tableSlide, /bold/, "the bold run is kept");
  assert.match(tableSlide, /<a:buChar/, "the HTML list becomes a real bullet");
  assert.match(tableSlide, /<a:buAutoNum/, "the HTML numbered list counts in PowerPoint");
  assert.match(tableSlide, /hlinkClick/, "the HTML link is a real hyperlink");
  assert.match(
    text["ppt/slides/_rels/slide3.xml.rels"] ?? "",
    /example\.com/,
    "the link target is written in the slide relationships"
  );

  assert.match(
    text["ppt/slides/slide1.xml"],
    /<p:pic>[\s\S]*?<p:blipFill>/,
    "the drawn HTML cover is a picture on the slide"
  );

  const notes = text["ppt/notesSlides/notesSlide1.xml"];
  assert.match(notes, /Two things today\./);

  for (const [name, xml] of Object.entries(text)) {
    assertWellFormed(xml, name);
  }
});

test("an empty deck still exports one slide", async () => {
  const { names } = await packageParts(await buildPptx({ title: "Empty", theme: "studio", slides: [] }));
  assert.ok(names.includes("ppt/slides/slide1.xml"));
});

test("an unsupported picture is skipped without breaking the file", async () => {
  const deck = newDeck("No picture");
  deck.slides[0].elements.push({
    id: "gif",
    type: "image",
    x: 10,
    y: 10,
    w: 20,
    h: 20,
    src: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    fit: "contain",
  });
  const { names, text } = await packageParts(await buildPptx(deck));
  assert.equal((text["ppt/slides/slide1.xml"].match(/r:embed=/g) ?? []).length, 0);
  assert.ok(names.includes("ppt/slides/slide1.xml"));
});
