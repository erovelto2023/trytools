/* Pure helpers for the web developer tools. They run in the browser and in Node tests. */

/* ------------------------------------------------------------------ */
/* HTML formatter                                                      */
/* ------------------------------------------------------------------ */

const VOID_TAGS = new Set("area base br col embed hr img input link meta param source track wbr".split(" "));

const RAW_CONTENT_TAGS = new Set(["script", "style", "pre", "textarea"]);

const BLOCK_TAGS = new Set(
  (
    "html head body div p section article header footer main nav aside ul ol li dl dt dd table thead tbody tfoot " +
    "tr td th form fieldset legend h1 h2 h3 h4 h5 h6 blockquote pre figure figcaption script style title noscript template " +
    "details summary address hr option select iframe svg"
  ).split(" ")
);

type HtmlElement = {
  type: "element";
  tag: string;
  open: string;
  children: HtmlNode[];
  selfClosed: boolean;
};

type HtmlNode =
  | { type: "text"; value: string }
  | { type: "raw"; value: string }
  | { type: "comment"; value: string }
  | { type: "doctype"; value: string }
  | HtmlElement;

/** Index just after the closing ">" of the tag that starts at `start`. */
function findTagEnd(source: string, start: number): number {
  let quote = "";
  for (let i = start + 1; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ">") {
      return i + 1;
    }
  }
  return source.length;
}

/** Collapse whitespace outside quoted attribute values and tidy the tag end. */
function normalizeOpenTag(raw: string, isVoid: boolean): string {
  const collapsed = raw
    .trim()
    .replace(/"[^"]*"|'[^']*'|\s+/g, (part) => (part[0] === '"' || part[0] === "'" ? part : " "));
  if (isVoid) return collapsed.replace(/\s*\/?>$/, ">");
  if (collapsed.endsWith("/>")) return collapsed.replace(/\s*\/>$/, " />");
  return collapsed.replace(/\s*>$/, ">");
}

function parseHtml(source: string): HtmlNode[] {
  const root: { tag: string; children: HtmlNode[] } = { tag: "#root", children: [] };
  const stack: { tag: string; children: HtmlNode[] }[] = [root];
  const append = (node: HtmlNode) => stack[stack.length - 1].children.push(node);
  let i = 0;

  while (i < source.length) {
    if (source.startsWith("<!--", i)) {
      const end = source.indexOf("-->", i + 4);
      const stop = end === -1 ? source.length : end + 3;
      append({ type: "comment", value: source.slice(i, stop).trim() });
      i = stop;
      continue;
    }

    if (source[i] === "<" && (source[i + 1] === "!" || source[i + 1] === "?")) {
      const end = source.indexOf(">", i);
      const stop = end === -1 ? source.length : end + 1;
      append({ type: "doctype", value: source.slice(i, stop).replace(/\s+/g, " ").trim() });
      i = stop;
      continue;
    }

    const match = source[i] === "<" ? /^<(\/?)([a-zA-Z][\w:-]*)/.exec(source.slice(i)) : null;
    if (match) {
      const end = findTagEnd(source, i);
      const raw = source.slice(i, end);
      const tag = match[2].toLowerCase();
      i = end;

      if (match[1]) {
        const index = stack.findLastIndex((item) => item.tag === tag);
        if (index > 0) stack.length = index;
        else append({ type: "text", value: raw });
        continue;
      }

      const isVoid = VOID_TAGS.has(tag);
      const selfClosed = isVoid || /\/\s*>$/.test(raw);
      const element: HtmlElement = {
        type: "element",
        tag,
        open: normalizeOpenTag(raw, isVoid),
        children: [],
        selfClosed,
      };
      append(element);
      if (selfClosed) continue;

      if (RAW_CONTENT_TAGS.has(tag)) {
        const rest = source.slice(i);
        const close = new RegExp(`</${tag}\\s*>`, "i").exec(rest);
        const content = close ? rest.slice(0, close.index) : rest;
        if (content) element.children.push({ type: "raw", value: content });
        i = close ? i + close.index + close[0].length : source.length;
        continue;
      }

      stack.push(element);
      continue;
    }

    const next = source.indexOf("<", i + 1);
    const stop = next === -1 ? source.length : next;
    append({ type: "text", value: source.slice(i, stop) });
    i = stop;
  }

  return root.children;
}

function collapseSpaces(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** True for comments and for elements that must start on a new line. */
function isBlockNode(node: HtmlNode): boolean {
  if (node.type === "comment") return true;
  if (node.type !== "element") return false;
  if (BLOCK_TAGS.has(node.tag)) return true;
  return node.children.some(isBlockNode);
}

/** Render an element and its inline children on one line. */
function renderInline(node: HtmlNode): string {
  switch (node.type) {
    case "text":
    case "raw":
      return node.value.replace(/\s+/g, " ");
    case "comment":
    case "doctype":
      return node.value;
    case "element": {
      if (node.selfClosed) return node.open;
      const inner = node.children.map(renderInline).join("").trim();
      return `${node.open}${inner}</${node.tag}>`;
    }
  }
}

function printRawElement(element: HtmlElement, depth: number, unit: string): string[] {
  const pad = unit.repeat(depth);
  const content = element.children.map((child) => (child.type === "raw" ? child.value : "")).join("");
  if (!content.trim()) return [`${pad}${element.open}</${element.tag}>`];

  const rawLines = content
    .replace(/^\s*\n|\n\s*$/g, "")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""));
  const verbatim = element.tag === "pre" || element.tag === "textarea";
  const minIndent = verbatim
    ? 0
    : Math.min(...rawLines.filter((line) => line.trim()).map((line) => /^\s*/.exec(line)![0].length));
  const body = rawLines.map((line) => {
    if (verbatim) return pad + line;
    return line.trim() ? pad + unit + line.slice(minIndent) : "";
  });
  return [pad + element.open, ...body, `${pad}</${element.tag}>`];
}

function printNodes(nodes: HtmlNode[], depth: number, unit: string): string[] {
  const lines: string[] = [];
  const pad = unit.repeat(depth);

  for (const node of nodes) {
    if (node.type === "text") {
      const value = collapseSpaces(node.value);
      if (value) lines.push(pad + value);
    } else if (node.type === "comment" || node.type === "doctype") {
      lines.push(pad + node.value);
    } else if (node.type === "element") {
      if (node.selfClosed) {
        lines.push(pad + node.open);
      } else if (RAW_CONTENT_TAGS.has(node.tag)) {
        lines.push(...printRawElement(node, depth, unit));
      } else if (!node.children.some(isBlockNode)) {
        lines.push(pad + renderInline(node));
      } else {
        lines.push(pad + node.open);
        lines.push(...printNodes(node.children, depth + 1, unit));
        lines.push(`${pad}</${node.tag}>`);
      }
    }
  }

  return lines;
}

export function formatHtml(source: string, indentSize = 2): string {
  if (!source.trim()) return "";
  const size = Math.min(Math.max(Math.round(indentSize) || 2, 1), 8);
  return printNodes(parseHtml(source), 0, " ".repeat(size)).join("\n");
}

/* ------------------------------------------------------------------ */
/* CSS minifier                                                        */
/* ------------------------------------------------------------------ */

function cleanCssCode(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/\s*([{};,>])\s*/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/:\s+/g, ":")
    .replace(/;}/g, "}")
    .trim();
}

export function minifyCss(source: string): string {
  const chunks: string[] = [];
  let code = "";
  let i = 0;

  while (i < source.length) {
    const ch = source[i];
    if (ch === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      i = end === -1 ? source.length : end + 2;
      code += " ";
      continue;
    }
    if (ch === '"' || ch === "'") {
      chunks.push(cleanCssCode(code));
      code = "";
      let j = i + 1;
      while (j < source.length) {
        if (source[j] === "\\") {
          j += 2;
          continue;
        }
        if (source[j] === ch) {
          j += 1;
          break;
        }
        j += 1;
      }
      const stop = Math.min(j, source.length);
      chunks.push(source.slice(i, stop));
      i = stop;
      continue;
    }
    code += ch;
    i += 1;
  }
  chunks.push(cleanCssCode(code));

  return chunks.join("").trim();
}

/* ------------------------------------------------------------------ */
/* JavaScript minifier                                                 */
/* ------------------------------------------------------------------ */

const JS_REGEX_KEYWORDS = new Set("return typeof case in of new delete void throw else do yield await instanceof".split(" "));

/** A line that ends with one of these can join the next line. */
const JS_JOIN_AFTER = new Set("{};,([]:?=+-*/%&|^~<>");

/** A next line that starts with one of these stays on its own line. */
const JS_UNSAFE_NEXT = new Set("+-*/");

type JsChunk = { type: "code" | "string"; value: string };

/** Index just after the string or template literal that starts at `start`. */
function skipString(source: string, start: number): number {
  const quote = source[start];
  let i = start + 1;
  while (i < source.length) {
    if (source[i] === "\\") i += 2;
    else if (source[i] === quote) return i + 1;
    else i += 1;
  }
  return source.length;
}

/** Index just after the regular expression literal that starts at `start`. */
function skipRegex(source: string, start: number): number {
  let i = start + 1;
  let inClass = false;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === "\n") break;
    if (ch === "[") inClass = true;
    else if (ch === "]") inClass = false;
    else if (ch === "/" && !inClass) {
      i += 1;
      break;
    }
    i += 1;
  }
  while (i < source.length && /[a-z]/i.test(source[i])) i += 1;
  return Math.min(i, source.length);
}

/** Split the source into plain code and literals that must stay as written. */
function tokenizeJs(source: string): JsChunk[] {
  const chunks: JsChunk[] = [];
  let code = "";
  let allowRegex = true;
  let i = 0;

  const pushString = (stop: number) => {
    if (code) {
      chunks.push({ type: "code", value: code });
      code = "";
    }
    chunks.push({ type: "string", value: source.slice(i, stop) });
    i = stop;
    allowRegex = false;
  };

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      code += "\n";
      i = end === -1 ? source.length : end;
      continue;
    }
    if (ch === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      code += " ";
      i = end === -1 ? source.length : end + 2;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      pushString(skipString(source, i));
      continue;
    }
    if (ch === "/" && allowRegex) {
      pushString(skipRegex(source, i));
      continue;
    }
    if (/[A-Za-z0-9_$]/.test(ch)) {
      let j = i + 1;
      while (j < source.length && /[A-Za-z0-9_$]/.test(source[j])) j += 1;
      const word = source.slice(i, j);
      code += word;
      allowRegex = JS_REGEX_KEYWORDS.has(word);
      i = j;
      continue;
    }
    code += ch;
    if (!/\s/.test(ch)) allowRegex = !")].".includes(ch);
    i += 1;
  }

  if (code) chunks.push({ type: "code", value: code });
  return chunks;
}

function cleanJsLine(line: string): string {
  return line
    .replace(/\s+/g, " ")
    .replace(/\s*([{}();,:=])\s*/g, "$1")
    .trim();
}

export function minifyJs(source: string): string {
  return tokenizeJs(source)
    .map((chunk) => {
      if (chunk.type === "string") return chunk.value;
      return chunk.value
        .split("\n")
        .map(cleanJsLine)
        .filter(Boolean)
        .reduce((merged, line) => {
          if (!merged) return line;
          const join = JS_JOIN_AFTER.has(merged[merged.length - 1]) && !JS_UNSAFE_NEXT.has(line[0]);
          return merged + (join ? "" : "\n") + line;
        }, "");
    })
    .join("")
    .trim();
}

/* ------------------------------------------------------------------ */
/* Color helpers                                                       */
/* ------------------------------------------------------------------ */

export type Rgb = { r: number; g: number; b: number };
export type Hsl = { h: number; s: number; l: number };

function clampChannel(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

export function normalizeHex(input: string): string | null {
  const value = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(value)) {
    return "#" + value.toLowerCase().split("").map((char) => char + char).join("");
  }
  if (/^[0-9a-fA-F]{6}$/.test(value)) return "#" + value.toLowerCase();
  return null;
}

export function hexToRgb(hex: string): Rgb | null {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  const value = normalized.slice(1);
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

export function rgbToHsl(rgb: Rgb): Hsl {
  const red = clampChannel(rgb.r) / 255;
  const green = clampChannel(rgb.g) / 255;
  const blue = clampChannel(rgb.b) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;

  if (delta !== 0) {
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
  }

  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;

  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

  return {
    h: hue,
    s: Math.round(saturation * 100),
    l: Math.round(lightness * 100),
  };
}

export function formatRgb(rgb: Rgb): string {
  return `rgb(${clampChannel(rgb.r)}, ${clampChannel(rgb.g)}, ${clampChannel(rgb.b)})`;
}

export function formatHsl(hsl: Hsl): string {
  return `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
}

/** Returns white or black, whichever reads better on the given background. */
export function readableTextColor(hex: string): "#ffffff" | "#000000" {
  const rgb = hexToRgb(hex);
  if (!rgb) return "#000000";
  const toLinear = (value: number) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
  return luminance > 0.179 ? "#000000" : "#ffffff";
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function splitLines(value: string | string[]): string[] {
  const list = Array.isArray(value) ? value : value.split(/\r?\n/);
  return list.map((line) => line.trim()).filter(Boolean);
}

export function isHttpUrl(value: string): boolean {
  const text = value.trim();
  if (!/^https?:\/\/[^\s]+$/i.test(text)) return false;
  try {
    const url = new URL(text);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function escapeMarkup(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/* ------------------------------------------------------------------ */
/* Meta tag generator                                                  */
/* ------------------------------------------------------------------ */

export type MetaInput = {
  title?: string;
  description?: string;
  keywords?: string;
  author?: string;
  url?: string;
  image?: string;
  siteName?: string;
  type?: "website" | "article" | "product" | "profile";
  twitterCard?: "summary" | "summary_large_image";
  robots?: string;
};

export function generateMetaTags(input: MetaInput): string {
  const title = (input.title ?? "").trim();
  const description = (input.description ?? "").trim();
  const keywords = (input.keywords ?? "").trim();
  const author = (input.author ?? "").trim();
  const url = (input.url ?? "").trim();
  const image = (input.image ?? "").trim();
  const siteName = (input.siteName ?? "").trim();
  const robots = (input.robots ?? "").trim();
  const type = input.type ?? "website";
  const twitterCard = input.twitterCard ?? "summary_large_image";

  if (![title, description, keywords, author, url, image, siteName, robots].some(Boolean)) return "";

  const lines: string[] = [];
  const tag = (attr: "name" | "property", key: string, value: string) => {
    if (value) lines.push(`<meta ${attr}="${key}" content="${escapeMarkup(value)}">`);
  };

  if (title) lines.push(`<title>${escapeMarkup(title)}</title>`);
  tag("name", "description", description);
  tag("name", "keywords", keywords);
  tag("name", "author", author);
  tag("name", "robots", robots);
  if (url) lines.push(`<link rel="canonical" href="${escapeMarkup(url)}">`);
  tag("property", "og:type", type);
  tag("property", "og:title", title);
  tag("property", "og:description", description);
  tag("property", "og:url", url);
  tag("property", "og:image", image);
  tag("property", "og:site_name", siteName);
  tag("name", "twitter:card", twitterCard);
  tag("name", "twitter:title", title);
  tag("name", "twitter:description", description);
  tag("name", "twitter:image", image);

  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* robots.txt generator                                                */
/* ------------------------------------------------------------------ */

export type RobotsMode = "allow" | "disallow" | "custom";

export type RobotsInput = {
  mode?: RobotsMode;
  allow?: string | string[];
  disallow?: string | string[];
  sitemap?: string;
  crawlDelay?: string | number;
};

function robotsPath(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") || trimmed.startsWith("*")) return trimmed;
  return `/${trimmed}`;
}

export function generateRobotsTxt(input: RobotsInput): string {
  const mode = input.mode ?? "allow";
  const lines: string[] = ["User-agent: *"];

  if (mode === "allow") {
    lines.push("Allow: /");
  } else if (mode === "disallow") {
    lines.push("Disallow: /");
  } else {
    const allow = [...new Set(splitLines(input.allow ?? []).map(robotsPath).filter(Boolean))];
    const disallow = [...new Set(splitLines(input.disallow ?? []).map(robotsPath).filter(Boolean))];
    for (const path of allow) lines.push(`Allow: ${path}`);
    for (const path of disallow) lines.push(`Disallow: ${path}`);
    if (allow.length === 0 && disallow.length === 0) lines.push("Disallow:");
  }

  const delayText = String(input.crawlDelay ?? "").trim();
  const delay = Number(delayText);
  if (delayText !== "" && Number.isFinite(delay) && delay >= 0) {
    lines.push(`Crawl-delay: ${delay}`);
  }

  const sitemap = (input.sitemap ?? "").trim();
  if (sitemap && isHttpUrl(sitemap)) {
    lines.push("", `Sitemap: ${sitemap}`);
  }

  return lines.join("\n") + "\n";
}

/* ------------------------------------------------------------------ */
/* Sitemap generator                                                   */
/* ------------------------------------------------------------------ */

const CHANGE_FREQS = new Set(["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"]);

export type SitemapInput = {
  urls: string | string[];
  lastmod?: string;
  changefreq?: string;
  priority?: string;
};

export type SitemapResult = { xml: string; count: number; invalid: string[] };

export function generateSitemapXml(input: SitemapInput): SitemapResult {
  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const line of splitLines(input.urls)) {
    if (!isHttpUrl(line)) {
      invalid.push(line);
      continue;
    }
    if (seen.has(line)) continue;
    seen.add(line);
    valid.push(line);
  }

  if (valid.length === 0) return { xml: "", count: 0, invalid };

  const lastmod = (input.lastmod ?? "").trim();
  const useLastmod = /^\d{4}-\d{2}-\d{2}$/.test(lastmod);
  const changefreq = (input.changefreq ?? "").trim();
  const useChangefreq = CHANGE_FREQS.has(changefreq);
  const priority = (input.priority ?? "").trim();
  const usePriority = /^(0(\.\d+)?|1(\.0+)?)$/.test(priority);

  const rows = valid.map((url) => {
    const parts = [`    <loc>${escapeMarkup(url)}</loc>`];
    if (useLastmod) parts.push(`    <lastmod>${lastmod}</lastmod>`);
    if (useChangefreq) parts.push(`    <changefreq>${changefreq}</changefreq>`);
    if (usePriority) parts.push(`    <priority>${priority}</priority>`);
    return `  <url>\n${parts.join("\n")}\n  </url>`;
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...rows,
    "</urlset>",
  ].join("\n");

  return { xml, count: valid.length, invalid };
}
