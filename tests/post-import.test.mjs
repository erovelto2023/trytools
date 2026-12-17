import test from "node:test";
import assert from "node:assert/strict";
import {
  IMPORT_BATCH_SIZE,
  IMPORT_MAX_FILE_BYTES,
  parsePostFile,
  parsePostFiles,
} from "../src/lib/post-import.ts";

test("the first # line becomes the title and leaves the body", () => {
  const result = parsePostFile({
    name: "notes.txt",
    text: "# How to resize a photo\n\nOpen the tool and pick a photo.\n",
  });
  assert.equal(result.post?.title, "How to resize a photo");
  assert.equal(result.post?.slug, "how-to-resize-a-photo");
  assert.ok(!result.post?.content.startsWith("# "));
  assert.equal(result.post?.excerpt, "Open the tool and pick a photo.");
  assert.equal(result.skipped, undefined);
});

test("the file name gives the title when there is no heading", () => {
  const result = parsePostFile({
    name: "simple_pdf_notes.txt",
    text: "A short guide about merging PDF files in the browser.",
  });
  assert.equal(result.post?.title, "Simple pdf notes");
  assert.equal(result.post?.slug, "simple-pdf-notes");
});

test("front matter sets title, slug, excerpt, tags and author", () => {
  const result = parsePostFile({
    name: "draft.md",
    text: `---\ntitle: Make a QR code\nexcerpt: Fast and free.\ntags: [qr, tools, QR]\nauthor: Sam\n---\n\n## Steps\n\nType your link and download the code.`,
  });
  assert.equal(result.post?.title, "Make a QR code");
  assert.equal(result.post?.excerpt, "Fast and free.");
  assert.deepEqual(result.post?.tags, ["qr", "tools"]);
  assert.equal(result.post?.author, "Sam");
  assert.ok(result.post?.content.startsWith("## Steps"));
});

test("empty and very short files are skipped with a reason", () => {
  assert.ok(parsePostFile({ name: "a.txt", text: "   " }).skipped);
  assert.ok(parsePostFile({ name: "b.txt", text: "# Hi\n\nToo short" }).skipped);
  assert.ok(parsePostFile({ name: "big.txt", text: "a".repeat(IMPORT_MAX_FILE_BYTES + 1) }).skipped);
});

test("the same slug in one batch gets a number", () => {
  const text = "# Same title\n\nThis is enough text for a post body.";
  const { posts } = parsePostFiles([
    { name: "one.txt", text },
    { name: "two.txt", text },
  ]);
  assert.deepEqual(
    posts.map((post) => post.slug),
    ["same-title", "same-title-2"]
  );
});

test("files past the batch size are skipped", () => {
  const files = Array.from({ length: IMPORT_BATCH_SIZE + 2 }, (_, i) => ({
    name: `note-${i}.txt`,
    text: `# Note ${i}\n\nThis is a simple post body with enough words.`,
  }));
  const { posts, skipped } = parsePostFiles(files);
  assert.equal(posts.length, IMPORT_BATCH_SIZE);
  assert.equal(skipped.length, 2);
  assert.match(skipped[0].reason, /50/);
});
