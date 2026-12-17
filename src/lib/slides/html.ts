/**
 * Reads the small HTML subset a slide can hold: paragraphs, line breaks, bold,
 * italic, underline, rubber lists and links. The editor and both writers draw a
 * parsed tree, never an HTML string, so a script in the source can never run.
 */

export type HtmlRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  href?: string;
};

export type HtmlBlock = {
  runs: HtmlRun[];
  list?: "ul" | "ol";
};

const BLOCK_TAGS = new Set([
  "p",
  "div",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "ul",
  "ol",
  "br",
]);
const SKIP_TAGS = new Set(["script", "style", "template", "iframe", "object", "noscript"]);
const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** Only web and mail links survive. A javascript: link is dropped. */
export function isSafeHref(href: string): boolean {
  const value = href.trim();
  return /^https?:\/\/[^\s]+$/i.test(value) || /^mailto:[^\s@]+@[^\s@]+$/i.test(value);
}

function decode(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name: string) => {
    if (name.startsWith("#")) {
      const hex = name[1]?.toLowerCase() === "x";
      const code = hex ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return whole;
      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

function trimRuns(runs: HtmlRun[]): HtmlRun[] {
  const cleaned = runs
    .map((run) => ({ ...run }))
    .filter((run) => run.text.length > 0);
  if (cleaned.length) {
    cleaned[0].text = cleaned[0].text.replace(/^\s+/, "");
    const last = cleaned[cleaned.length - 1];
    last.text = last.text.replace(/\s+$/, "");
  }
  return cleaned.filter((run) => run.text.length > 0);
}

const cache = new Map<string, HtmlBlock[]>();

/** Parses the subset. Repeated calls with the same source are free. */
export function parseHtml(source: string): HtmlBlock[] {
  const hit = cache.get(source);
  if (hit) return hit;
  const blocks = parse(source);
  if (cache.size > 200) cache.clear();
  cache.set(source, blocks);
  return blocks;
}

function parse(source: string): HtmlBlock[] {
  const blocks: HtmlBlock[] = [];
  let runs: HtmlRun[] = [];
  let list: "ul" | "ol" | null = null;
  let heading = false;
  let skip: string | null = null;
  const lists: ("ul" | "ol")[] = [];
  const open: { name: string; href?: string }[] = [];

  const flush = () => {
    const cleaned = trimRuns(runs);
    runs = [];
    if (!cleaned.some((run) => run.text.trim())) return;
    blocks.push(list ? { runs: cleaned, list } : { runs: cleaned });
  };

  const style = () => {
    let bold = heading;
    let italic = false;
    let underline = false;
    let href: string | undefined;
    for (const tag of open) {
      if (tag.name === "strong" || tag.name === "b") bold = true;
      if (tag.name === "em" || tag.name === "i") italic = true;
      if (tag.name === "u") underline = true;
      if (tag.name === "a" && tag.href) href = tag.href;
    }
    return {
      bold: bold || undefined,
      italic: italic || undefined,
      underline: underline || undefined,
      href,
    };
  };

  const add = (value: string) => {
    const text = decode(value).replace(/\s+/g, " ");
    if (!text) return;
    const next = style();
    const last = runs[runs.length - 1];
    if (
      last &&
      last.bold === next.bold &&
      last.italic === next.italic &&
      last.underline === next.underline &&
      last.href === next.href
    ) {
      last.text += text;
      return;
    }
    runs.push({ text, ...next });
  };

  let index = 0;
  while (index < source.length) {
    const tagStart = source.indexOf("<", index);
    if (tagStart < 0) {
      if (!skip) add(source.slice(index));
      break;
    }
    if (tagStart > index && !skip) add(source.slice(index, tagStart));
    const tagEnd = source.indexOf(">", tagStart);
    if (tagEnd < 0) {
      if (!skip) add(source.slice(tagStart));
      break;
    }
    const raw = source.slice(tagStart + 1, tagEnd).trim();
    index = tagEnd + 1;
    if (!raw || raw.startsWith("!")) continue;

    const closing = raw.startsWith("/");
    const body = closing ? raw.slice(1) : raw;
    const name = /^([a-z][a-z0-9]*)/i.exec(body)?.[1].toLowerCase();
    if (!name) continue;

    if (skip) {
      if (closing && name === skip) skip = null;
      continue;
    }
    if (SKIP_TAGS.has(name)) {
      if (!closing) skip = name;
      continue;
    }

    if (name === "br") {
      flush();
      list = null;
      heading = false;
      continue;
    }

    if (!BLOCK_TAGS.has(name)) {
      if (closing) {
        const at = open.map((tag) => tag.name).lastIndexOf(name);
        if (at >= 0) open.splice(at, 1);
      } else {
        const hrefMatch = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(body);
        const href = hrefMatch ? decode(hrefMatch[1] ?? hrefMatch[2] ?? "").trim() : "";
        open.push({ name, href: name === "a" && isSafeHref(href) ? href : undefined });
      }
      continue;
    }

    if (closing) {
      if (name === "ul" || name === "ol") {
        flush();
        lists.pop();
        list = null;
        continue;
      }
      flush();
      list = null;
      if (HEADINGS.has(name)) heading = false;
      continue;
    }

    flush();
    if (name === "ul" || name === "ol") {
      lists.push(name);
      list = null;
      continue;
    }
    if (name === "li") {
      list = lists[lists.length - 1] ?? null;
      continue;
    }
    heading = HEADINGS.has(name);
    list = null;
  }

  flush();
  return blocks;
}

/** The words only, in reading order. The fit measure uses this. */
export function htmlToPlainText(blocks: HtmlBlock[]): string {
  return blocks.map((block) => block.runs.map((run) => run.text).join("")).join("\n");
}

/** True when any block is a list item, which needs a little room for its mark. */
export function htmlHasList(blocks: HtmlBlock[]): boolean {
  return blocks.some((block) => Boolean(block.list));
}
