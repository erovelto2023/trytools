/**
 * Helpers for members-only blog posts.
 * A locked post sends only the free preview to the browser.
 * The rest of the text stays on the server.
 */

export const PREVIEW_DEFAULT = 2;
export const PREVIEW_MAX = 12;

export function clampPreviewParagraphs(value: unknown): number {
  const count = Number(value);
  if (!Number.isFinite(count)) return PREVIEW_DEFAULT;
  return Math.min(PREVIEW_MAX, Math.max(0, Math.round(count)));
}

export type PostPartition = {
  /** Markdown the reader can see before signing in. */
  preview: string;
  /** True when more text is hidden behind the account wall. */
  locked: boolean;
};

/**
 * Splits Markdown into the free preview and the locked rest.
 * A preview count of 0 hides the whole post.
 */
export function splitPostContent(
  markdown: string,
  options: { membersOnly: boolean; previewParagraphs: number }
): PostPartition {
  const source = markdown.replace(/\r\n/g, "\n").trim();
  if (!options.membersOnly) return { preview: source, locked: false };
  if (!source) return { preview: "", locked: false };

  const wanted = clampPreviewParagraphs(options.previewParagraphs);
  if (wanted === 0) return { preview: "", locked: true };

  const blocks = source.split(/\n\s*\n/);
  const kept: string[] = [];
  let count = 0;
  let inCode = false;

  for (const block of blocks) {
    if (count >= wanted && !inCode) break;
    kept.push(block);

    // Count top-level blocks, but never stop in the middle of a code fence.
    for (const line of block.split("\n")) {
      if (/^```/.test(line.trim())) inCode = !inCode;
    }
    if (!inCode) count += 1;
  }

  const hasMore = kept.length < blocks.length;
  return { preview: hasMore ? kept.join("\n\n") : source, locked: hasMore };
}
