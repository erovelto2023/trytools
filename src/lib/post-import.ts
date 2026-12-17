/** Same rule as slugify in markdown.ts. Kept local so Node tests can load this file alone. */
function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

export type ImportedPostFile = { name: string; text: string };

export type ParsedPost = {
  name: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  tags: string[];
  author: string;
  words: number;
};

export type SkippedPostFile = { name: string; reason: string };

/** Files sent to the server in one request. */
export const IMPORT_BATCH_SIZE = 50;
export const IMPORT_MAX_FILE_BYTES = 200_000;

function baseName(name: string): string {
  return (name.split(/[\\/]/).pop() ?? name).trim() || "file.txt";
}

function titleFromFileName(name: string): string {
  const stem = baseName(name).replace(/\.(txt|md|markdown|text)$/i, "");
  const words = stem.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  if (!words) return "Untitled post";
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Reads optional YAML-style front matter at the top of a file. */
function splitFrontMatter(text: string): { meta: Record<string, string>; body: string } {
  const match = text.match(/^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (!match) return { meta: {}, body: text };
  const meta: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const pair = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!pair) continue;
    let value = pair[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    meta[pair[1].toLowerCase()] = value;
  }
  return { meta, body: text.slice(match[0].length) };
}

function cleanTags(raw: string): string[] {
  const value = raw.trim().replace(/^\[/, "").replace(/\]$/, "");
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of value.split(",")) {
    const tag = part.trim().replace(/^["']|["']$/g, "").slice(0, 40);
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= 8) break;
  }
  return out;
}

function makeExcerpt(content: string): string {
  const plain = content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/[>*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= 180) return plain;
  const cut = plain.slice(0, 180);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 120 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/** Turns one text file into a post draft. Markdown and plain text both work. */
export function parsePostFile(file: ImportedPostFile): {
  post?: ParsedPost;
  skipped?: SkippedPostFile;
} {
  const name = baseName(file.name);
  if (typeof file.text !== "string" || file.text.length > IMPORT_MAX_FILE_BYTES) {
    return {
      skipped: { name, reason: `The file is larger than ${Math.round(IMPORT_MAX_FILE_BYTES / 1000)} KB.` },
    };
  }

  const text = file.text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const { meta, body } = splitFrontMatter(text);

  let title = (meta.title ?? "").trim().slice(0, 160);
  let content = body;
  if (!title) {
    const lines = body.split("\n");
    const h1Index = lines.findIndex((line) => /^#\s+\S/.test(line));
    if (h1Index !== -1) {
      title = lines[h1Index].replace(/^#\s+/, "").trim().slice(0, 160);
      content = [...lines.slice(0, h1Index), ...lines.slice(h1Index + 1)].join("\n");
    }
  }
  if (!title) title = titleFromFileName(name);

  content = content.trim();
  if (content.length < 20) {
    return { skipped: { name, reason: "The file has too little text to be a post." } };
  }

  const slug = (slugify(meta.slug || "") || slugify(title) || "post").slice(0, 90);
  const excerpt = (meta.excerpt ?? "").trim().slice(0, 320) || makeExcerpt(content);
  const tags = meta.tags ? cleanTags(meta.tags) : [];
  const author = (meta.author ?? "").trim().slice(0, 80);
  const words = content.split(/\s+/).filter(Boolean).length;

  return {
    post: { name, title, slug, excerpt, content, tags, author, words },
  };
}

/** Reads a batch of files. Bad files are listed in skipped. */
export function parsePostFiles(files: ImportedPostFile[]): {
  posts: ParsedPost[];
  skipped: SkippedPostFile[];
} {
  const posts: ParsedPost[] = [];
  const skipped: SkippedPostFile[] = [];
  const usedSlugs = new Map<string, number>();

  for (const file of files.slice(0, IMPORT_BATCH_SIZE)) {
    const result = parsePostFile(file);
    if (result.skipped || !result.post) {
      if (result.skipped) skipped.push(result.skipped);
      continue;
    }
    const post = result.post;
    const count = (usedSlugs.get(post.slug) ?? 0) + 1;
    usedSlugs.set(post.slug, count);
    if (count > 1) post.slug = `${post.slug}-${count}`.slice(0, 100);
    posts.push(post);
  }

  for (const extra of files.slice(IMPORT_BATCH_SIZE)) {
    skipped.push({
      name: baseName(extra.name),
      reason: `Send no more than ${IMPORT_BATCH_SIZE} files at one time.`,
    });
  }

  return { posts, skipped };
}
