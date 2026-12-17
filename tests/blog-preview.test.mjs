/**
 * Checks for members-only blog post previews.
 * Runs straight from the TypeScript source with `npm run test:blog-preview`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  clampPreviewParagraphs,
  PREVIEW_DEFAULT,
  PREVIEW_MAX,
  splitPostContent,
} from "../src/lib/blog-preview.ts";

const BODY = [
  "First paragraph with the intro.",
  "Second paragraph with more detail.",
  "Third paragraph with the secret tip.",
  "Fourth paragraph with the ending.",
].join("\n\n");

test("an open post keeps all of its text and is not locked", () => {
  const result = splitPostContent(BODY, { membersOnly: false, previewParagraphs: 1 });
  assert.equal(result.preview, BODY);
  assert.equal(result.locked, false);
});

test("a members-only post shows only the free paragraphs", () => {
  const result = splitPostContent(BODY, { membersOnly: true, previewParagraphs: 2 });
  assert.equal(
    result.preview,
    "First paragraph with the intro.\n\nSecond paragraph with more detail."
  );
  assert.equal(result.locked, true);
  assert.ok(!result.preview.includes("secret tip"));
});

test("a preview count of zero hides the whole post", () => {
  const result = splitPostContent(BODY, { membersOnly: true, previewParagraphs: 0 });
  assert.equal(result.preview, "");
  assert.equal(result.locked, true);
});

test("a preview as long as the post shows all text and is not locked", () => {
  const result = splitPostContent(BODY, { membersOnly: true, previewParagraphs: 9 });
  assert.equal(result.preview, BODY);
  assert.equal(result.locked, false);
});

test("the cut never lands inside a code block", () => {
  const markdown = [
    "Intro paragraph.",
    "```js\nconst a = 1;\n\nconst b = 2;\n```",
    "Closing paragraph.",
  ].join("\n\n");

  const result = splitPostContent(markdown, { membersOnly: true, previewParagraphs: 2 });
  assert.ok(result.preview.includes("const b = 2;"));
  assert.ok(result.preview.includes("```"));
  assert.equal(result.locked, true);
  assert.ok(!result.preview.includes("Closing paragraph."));
});

test("the preview count is clamped to a safe range", () => {
  assert.equal(clampPreviewParagraphs(undefined), PREVIEW_DEFAULT);
  assert.equal(clampPreviewParagraphs(-5), 0);
  assert.equal(clampPreviewParagraphs(99), PREVIEW_MAX);
  assert.equal(clampPreviewParagraphs("3"), 3);
  assert.equal(clampPreviewParagraphs("abc"), PREVIEW_DEFAULT);
});
