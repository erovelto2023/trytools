// Bulk article builder.
//
// This is the "Bulk SEO Article Writer" n8n workflow, implemented inside
// the app and grown into a small production line: a spreadsheet of rows
// (Article Title, Keyword, Supporting Keywords) becomes one long-form Markdown
// article per row, checked against the requirements before it is called done.
//
//   sheets   .xlsx / .csv / .tsv / pasted rows
//   grounding  a brand kit and/or a research notebook, when the batch has one
//   writing  templates, optional concurrency, one repair pass per article
//   quality  word count, H1, CTA slot, keyword placement, reading grade
//   files    outputs/articles/<batchId>/, SEO front matter, version history
//   batch    duplicate-phrase report across the finished articles
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { DATA_DIR, OUTPUT_DIR, id, listBrands } from "./store.js";
import { chat } from "./ai.js";
import { readZipEntry, createZip } from "./zip.js";
import { notebookContext } from "./research.js";
import { repeatedPhrases, repeatedSentences } from "./book-repeat.js";

const FILE = path.join(DATA_DIR, "articles.json");
const ROOT = path.join(OUTPUT_DIR, "articles");
const MAX_ROWS = 200;
const MAX_TITLE = 220;
const MAX_ARTICLE_SECONDS = 20 * 60 * 1000;
const VERSION_LIMIT = 10;

let batches = [];
const runs = new Map();

const now = () => new Date().toISOString();
const fail = (status, message) => Object.assign(new Error(message), { status });
const clip = (text = "", n = 4000) => (String(text).length > n ? `${String(text).slice(0, n)}…` : String(text));

const batchDir = (batchId) => path.join(ROOT, String(batchId).replace(/[^a-zA-Z0-9-]/g, ""));

/* ---------------------------------------------------------------- templates */

export const TEMPLATES = [
  {
    slug: "guide",
    name: "Guide / pillar page",
    words: 1200,
    structure:
      "Open with the problem and the promise, then give one H2 section per major sub-topic (H3s inside where it helps), a checklist or comparison table, one short example, and a closing next step.",
  },
  {
    slug: "howto",
    name: "How-to / tutorial",
    words: 1000,
    structure:
      "Frame the end result in the introduction, then use H2s for background, what you need, the numbered steps, and troubleshooting. Each step says what to do and why it matters, and the article ends with a short checklist.",
  },
  {
    slug: "listicle",
    name: "Listicle",
    words: 1100,
    structure:
      "After a short introduction, give one numbered H2 per item (7 to 12 items), each with a concrete reason and an example, and close with a short recommendation of where to start.",
  },
  {
    slug: "comparison",
    name: "Comparison / alternatives",
    words: 1100,
    structure:
      "Introduce the choice the reader is facing, then one H2 per option using the same sub-headings so they are comparable, a table comparing them on the reader's criteria, and a verdict that says which reader each option suits.",
  },
  {
    slug: "review",
    name: "Product review",
    words: 1200,
    structure:
      "Start with the verdict in one paragraph, then cover what it is, who it is for, what it does well, where it falls short, how it compares, and who should buy it.",
  },
];

const TEMPLATE_BY_SLUG = new Map(TEMPLATES.map((template) => [template.slug, template]));

/* ------------------------------------------------------------- persistence */

// Writes are queued so a run finishing a row never races the next save.
let writeQueue = Promise.resolve();

function persist() {
  const run = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${FILE}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(batches, null, 2), "utf8");
    await fs.rename(tmp, FILE);
  });
  writeQueue = run.catch(() => {});
  return run;
}

export async function initArticles() {
  try {
    const parsed = JSON.parse(await fs.readFile(FILE, "utf8"));
    batches = Array.isArray(parsed) ? parsed : [];
  } catch {
    batches = [];
  }
  // A batch left "running" by a crash or a closed window cannot still be working.
  for (const batch of batches) {
    if (batch.status === "running") {
      batch.status = "cancelled";
      batch.error = "The app stopped while this batch was running.";
      for (const row of batch.rows || []) {
        if (row.status === "writing") {
          row.status = "failed";
          row.error = row.error || "Interrupted.";
        }
      }
    }
  }
}

export function getBatch(batchId) {
  return batches.find((batch) => batch.id === batchId) || null;
}

export const isRunning = (batchId) => runs.has(batchId);

const counts = (batch) => {
  const rows = batch.rows || [];
  return {
    total: rows.length,
    done: rows.filter((row) => row.status === "done").length,
    failed: rows.filter((row) => row.status === "failed").length,
    pending: rows.filter((row) => row.status === "queued" || row.status === "writing").length,
    words: rows.reduce((sum, row) => sum + (row.words || 0), 0),
    needingWork: rows.filter((row) => row.status === "done" && row.checks && !row.checks.pass).length,
  };
};

const summary = (batch) => ({
  id: batch.id,
  name: batch.name,
  status: batch.status,
  createdAt: batch.createdAt,
  updatedAt: batch.updatedAt,
  startedAt: batch.startedAt || null,
  finishedAt: batch.finishedAt || null,
  settings: batch.settings,
  counts: counts(batch),
  duplicates: batch.duplicates || null,
  keywords: batch.keywords || null,
});

const detail = (batch) => ({
  ...summary(batch),
  rows: batch.rows || [],
  error: batch.error || null,
  currentRow: batch.currentRow ?? null,
});

export async function listBatches() {
  return [...batches]
    .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)))
    .map(summary);
}

export async function readBatch(batchId) {
  const batch = getBatch(batchId);
  return batch ? detail(batch) : null;
}

/* ------------------------------------------------------- spreadsheet import */

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

const decodeEntities = (value) =>
  String(value).replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
    if (code.startsWith("#x") || code.startsWith("#X")) return String.fromCharCode(parseInt(code.slice(2), 16));
    if (code.startsWith("#")) return String.fromCharCode(Number(code.slice(1)));
    return ENTITIES[code.toLowerCase()] ?? match;
  });

function detectDelimiter(text) {
  const line = String(text).split(/\r?\n/).find((entry) => entry.trim()) || "";
  const candidates = [",", "\t", ";", "|"];
  let best = ",";
  let bestCount = -1;
  for (const candidate of candidates) {
    const count = line.split(candidate).length - 1;
    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  }
  return bestCount > 0 ? best : ",";
}

// RFC4180-ish: quotes may contain the delimiter, doubled quotes are literal,
// CRLF and LF both end a row.
function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    if (row.some((cell) => String(cell).trim() !== "")) rows.push(row);
    row = [];
  };
  const source = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += char;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === delimiter) endField();
    else if (char === "\n") endRow();
    else if (char === "\r") continue;
    else field += char;
  }
  endRow();
  return rows;
}

const columnIndex = (reference) => {
  const letters = String(reference || "").match(/^[A-Z]+/i)?.[0]?.toUpperCase() || "A";
  let value = 0;
  for (const letter of letters) value = value * 26 + (letter.charCodeAt(0) - 64);
  return value - 1;
};

const xmlText = (fragment) => decodeEntities(String(fragment || "").replace(/<[^>]+>/g, ""));

function sharedStrings(buffer) {
  const xml = readZipEntry(buffer, "xl/sharedStrings.xml");
  if (!xml) return [];
  return (xml.toString("utf8").match(/<si\b[\s\S]*?<\/si>/g) || []).map((item) => xmlText(item));
}

function firstSheetXml(buffer) {
  for (let index = 1; index <= 12; index += 1) {
    const entry = readZipEntry(buffer, `xl/worksheets/sheet${index}.xml`);
    if (entry) return entry.toString("utf8");
  }
  return null;
}

function xlsxMatrix(buffer) {
  const sheet = firstSheetXml(buffer);
  if (!sheet) {
    throw fail(400, "That .xlsx has no readable first sheet. Export it as CSV and try again.");
  }
  const shared = sharedStrings(buffer);
  const matrix = [];
  for (const rowXml of sheet.match(/<row\b[\s\S]*?<\/row>/g) || []) {
    const cells = [];
    for (const cellXml of rowXml.match(/<c\b[^>]*(?:\/>|>[\s\S]*?<\/c>)/g) || []) {
      const reference = (cellXml.match(/\br="([A-Z]+\d+)"/i) || [])[1] || "";
      const type = (cellXml.match(/\bt="([^"]+)"/) || [])[1] || "n";
      const value = (cellXml.match(/<v\b[^>]*>([\s\S]*?)<\/v>/) || [])[1];
      let text = "";
      if (type === "s") text = shared[Number(value)] ?? "";
      else if (type === "inlineStr") text = xmlText((cellXml.match(/<is\b[^>]*>([\s\S]*?)<\/is>/) || [])[1] || "");
      else if (value !== undefined) text = decodeEntities(value);
      else text = xmlText(cellXml);
      const at = columnIndex(reference);
      cells[at >= 0 ? at : cells.length] = String(text ?? "").trim();
    }
    if (cells.some((cell) => String(cell ?? "").trim() !== "")) {
      for (let i = 0; i < cells.length; i += 1) if (cells[i] === undefined) cells[i] = "";
      matrix.push(cells);
    }
  }
  return matrix;
}

const normalizeHeader = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// The workflow's spreadsheet has: Article Title, Keyword, Supporting Keyword 1..3.
// Headers are matched by meaning, and a plain positional sheet still works.
function mapColumns(matrix) {
  const header = (matrix[0] || []).map(normalizeHeader);
  const find = (test) => header.findIndex((text) => text && test(text));

  let titleCol = find((text) => /\btitle\b/.test(text) || text === "article" || text === "post" || text === "topic");
  let mainCol = find(
    (text) => /^(keyword|keywords|focus keyword|main keyword|primary keyword|target keyword)$/.test(text)
  );
  let supportCols = header
    .map((text, index) => ({ text, index }))
    .filter(({ text }) =>
      /support|secondary|additional|related|keyword [1-9]/.test(text) && !/^keyword$/.test(text)
    )
    .map(({ index }) => index);
  const listCol = find((text) => /^(keyword list|keywords list|all keywords|keyword phrases)$/.test(text));

  const looksLikeHeader = titleCol !== -1 || mainCol !== -1 || supportCols.length > 0;
  if (!looksLikeHeader) {
    titleCol = 0;
    mainCol = 1;
    supportCols = [2, 3, 4];
  }
  if (mainCol === -1 && titleCol !== -1) mainCol = titleCol === 0 ? 1 : 0;
  if (titleCol === -1) titleCol = 0;
  supportCols = supportCols.filter((index) => index !== titleCol && index !== mainCol).slice(0, 6);

  const body = looksLikeHeader ? matrix.slice(1) : matrix;
  const rows = [];
  const seen = new Set();
  for (const cells of body) {
    const title = String(cells[titleCol] ?? "").trim().slice(0, MAX_TITLE);
    if (!title) continue;
    const supporting = supportCols.map((index) => String(cells[index] ?? "").trim()).filter(Boolean);
    const list = listCol !== -1 ? String(cells[listCol] ?? "").trim() : "";
    if (list) supporting.push(...list.split(/[,;|]/).map((part) => part.trim()).filter(Boolean));
    const keyword = String(cells[mainCol] ?? "").trim() || title;
    const fingerprint = `${title.toLowerCase()}::${keyword.toLowerCase()}`;
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    rows.push({
      id: crypto.randomUUID(),
      title,
      keyword,
      supporting: [...new Set(supporting)].slice(0, 6),
      status: "queued",
    });
    if (rows.length >= MAX_ROWS) break;
  }
  return { rows, headers: (matrix[0] || []).map((cell) => String(cell ?? "").trim()), headerRow: looksLikeHeader };
}

// Accepts a spreadsheet upload (base64) or pasted delimited text, and returns
// the rows it found so the UI can show them before anything is created.
export function parseSheet({ name = "", base64 = "", text = "" } = {}) {
  const ext = path.extname(String(name || "")).slice(1).toLowerCase();
  let rows;
  let headers = [];

  const raw = String(base64 || "").replace(/^data:[^;]+;base64,/, "");
  if (raw) {
    const buffer = Buffer.from(raw, "base64");
    if (!buffer.length) throw fail(400, "That file was empty.");
    if (buffer.length > 12 * 1024 * 1024) throw fail(413, "Keep the spreadsheet under 12 MB.");
    if (ext === "xlsx" || ext === "xlsm") {
      const matrix = xlsxMatrix(buffer);
      if (!matrix.length) throw fail(400, "That spreadsheet has no rows.");
      const mapped = mapColumns(matrix);
      rows = mapped.rows;
      headers = mapped.headers;
    } else if (ext === "xls") {
      throw fail(400, "Old .xls files can't be read. Save the sheet as .xlsx or .csv and try again.");
    } else {
      const body = buffer.toString("utf8");
      if (body.includes("\u0000")) throw fail(400, "That file looks binary — use .xlsx, .csv or pasted rows.");
      const matrix = parseDelimited(body, detectDelimiter(body));
      if (!matrix.length) throw fail(400, "That file has no rows.");
      const mapped = mapColumns(matrix);
      rows = mapped.rows;
      headers = mapped.headers;
    }
  } else if (String(text || "").trim()) {
    const body = String(text);
    const matrix = parseDelimited(body, detectDelimiter(body));
    if (!matrix.length) throw fail(400, "Paste at least one row.");
    const mapped = mapColumns(matrix);
    rows = mapped.rows;
    headers = mapped.headers;
  } else {
    throw fail(400, "Upload a spreadsheet or paste rows.");
  }

  if (!rows.length) {
    throw fail(
      400,
      "No articles found. The sheet needs a title column, or one article per row starting with the title."
    );
  }
  return { rows, headers, total: rows.length, capped: rows.length >= MAX_ROWS };
}

/* ------------------------------------------------------------------- batches */

const normalizeSettings = (settings = {}) => ({
  model: String(settings.model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini").slice(0, 120),
  temperature: Math.min(2, Math.max(0, Number(settings.temperature ?? 0.7) || 0)),
  wordTarget: Math.min(5000, Math.max(150, Math.round(Number(settings.wordTarget ?? 1000) || 1000))),
  ctaText: String(settings.ctaText || "").slice(0, 300),
  extra: String(settings.extra || "").slice(0, 2000),
  template: TEMPLATE_BY_SLUG.has(String(settings.template || "")) ? String(settings.template) : "guide",
  brandId: String(settings.brandId || "").slice(0, 80),
  notebookId: String(settings.notebookId || "").slice(0, 80),
  concurrency: Math.min(4, Math.max(1, Math.round(Number(settings.concurrency ?? 1) || 1))),
  frontMatter: settings.frontMatter !== false,
  repair: settings.repair !== false,
});

// Rows sharing a main keyword compete for the same search result. The batch
// keeps the clash so the UI can warn before anything is written.
const keywordConflicts = (rows) => {
  const byKeyword = new Map();
  for (const row of rows) {
    const keyword = String(row.keyword || "").trim().toLowerCase();
    if (!keyword) continue;
    if (!byKeyword.has(keyword)) byKeyword.set(keyword, []);
    byKeyword.get(keyword).push(row.title);
  }
  return [...byKeyword.entries()]
    .filter(([, titles]) => titles.length > 1)
    .map(([keyword, titles]) => ({ keyword, titles }))
    .slice(0, 20);
};

export async function createBatch({ name = "", rows = [], settings = {} } = {}) {
  const clean = (Array.isArray(rows) ? rows : [])
    .map((row) => ({
      id: crypto.randomUUID(),
      title: String(row.title || "").trim().slice(0, MAX_TITLE),
      keyword: String(row.keyword || row.title || "").trim().slice(0, MAX_TITLE),
      supporting: [
        ...new Set((Array.isArray(row.supporting) ? row.supporting : []).map((k) => String(k).trim()).filter(Boolean)),
      ].slice(0, 6),
      status: "queued",
    }))
    .filter((row) => row.title);
  if (!clean.length) throw fail(400, "Add at least one article row.");
  if (clean.length > MAX_ROWS) throw fail(400, `Keep a batch to ${MAX_ROWS} articles or fewer.`);

  const template = TEMPLATE_BY_SLUG.get(String(settings.template || "guide")) || TEMPLATES[0];
  const batch = {
    id: id(),
    name: String(name || "").trim().slice(0, 120) || `Bulk articles — ${new Date().toLocaleDateString()}`,
    status: "draft",
    createdAt: now(),
    updatedAt: now(),
    settings: normalizeSettings({ wordTarget: template.words, ...settings }),
    rows: clean,
    currentRow: null,
    error: null,
    duplicates: null,
    keywords: { conflicts: keywordConflicts(clean) },
  };
  batches.push(batch);
  await persist();
  return detail(batch);
}

export async function updateBatch(batchId, patch = {}) {
  const batch = getBatch(batchId);
  if (!batch) throw fail(404, "Batch not found.");
  if ("name" in patch) {
    const name = String(patch.name || "").trim().slice(0, 120);
    if (!name) throw fail(400, "Give the batch a name.");
    batch.name = name;
  }
  if (patch.settings) batch.settings = normalizeSettings({ ...batch.settings, ...patch.settings });
  batch.updatedAt = now();
  await persist();
  return detail(batch);
}

export async function deleteBatch(batchId) {
  const index = batches.findIndex((batch) => batch.id === batchId);
  if (index === -1) return false;
  if (runs.has(batchId)) throw fail(409, "Cancel this batch before deleting it.");
  batches.splice(index, 1);
  await persist();
  await fs.rm(batchDir(batchId), { recursive: true, force: true });
  return true;
}

export async function removeRow(batchId, rowId) {
  const batch = getBatch(batchId);
  if (!batch) throw fail(404, "Batch not found.");
  if (runs.has(batchId)) throw fail(409, "Cancel this batch before editing its rows.");
  const before = batch.rows.length;
  batch.rows = batch.rows.filter((row) => row.id !== rowId);
  if (batch.rows.length === before) throw fail(404, "Row not found.");
  batch.keywords = { conflicts: keywordConflicts(batch.rows) };
  batch.updatedAt = now();
  await persist();
  return detail(batch);
}

/* ------------------------------------------------------------------- prompts */

const SYSTEM_PROMPT = [
  "You are an expert SEO content writer who knows the bad habits of AI writing and avoids them.",
  "You write for a business that sells the solution to the reader's problem: informative, practical and specific, always steering the reader toward the offer.",
  "Write at a 10th-grade reading level in plain English: short sentences, everyday words, no corporate filler, no academic phrasing.",
  "Never repeat the same phrase or sentence twice in one article, and never open consecutive paragraphs the same way.",
  "Never invent statistics, studies, quotes or brand names. When a number is genuinely needed and unknown, write [PLACEHOLDER: what to verify].",
  "Output clean Markdown only: no code fences, no notes, no commentary before or after.",
].join("\n");

// A brand kit is the client's own voice, positioning and knowledge document.
function brandBrief(brand) {
  if (!brand) return "";
  const lines = [`BRAND KIT: ${brand.name || "Untitled brand"}`];
  if (brand.voice) lines.push(`Voice and tone: ${clip(brand.voice, 900)}`);
  if (brand.description) lines.push(`Positioning: ${clip(brand.description, 1200)}`);
  if (brand.audience) lines.push(`Audience: ${clip(brand.audience, 500)}`);
  if (brand.offer || brand.product) lines.push(`What they sell: ${clip(brand.offer || brand.product, 500)}`);
  if (brand.knowledge) lines.push(`BRAND KNOWLEDGE (never contradict it):\n${clip(brand.knowledge, 5000)}`);
  lines.push("Write in this brand's voice, and use its real product names and details where they fit.");
  return lines.join("\n");
}

// Built once per run: the same grounding for every article in the batch.
async function buildGrounding(batch) {
  const settings = batch.settings || {};
  const parts = [];
  if (settings.brandId) {
    try {
      const brand = (await listBrands()).find((item) => item.id === settings.brandId);
      const text = brandBrief(brand);
      if (text) parts.push(text);
    } catch {
      // A brand kit that cannot be read must not stop the batch.
    }
  }
  if (settings.notebookId) {
    try {
      const context = await notebookContext(settings.notebookId);
      if (context?.text) parts.push(clip(context.text, 9000));
    } catch {
      // Same for a notebook the user deleted.
    }
  }
  return parts.join("\n\n");
}

const templateRules = (settings) => {
  const template = TEMPLATE_BY_SLUG.get(settings.template) || TEMPLATES[0];
  return `ARTICLE TYPE — ${template.name}: ${template.structure}`;
};

function userPrompt(batch, row, grounding) {
  const settings = batch.settings || {};
  const cta = settings.ctaText?.trim()
    ? `Put this call to action on its own line at the midpoint of the article, unchanged: ${settings.ctaText.trim()}`
    : "Put the literal line [CTA] on its own line at the midpoint of the article, and nothing else on that line. It is a slot where an affiliate offer is inserted later.";
  const supporting = row.supporting?.length
    ? row.supporting.map((keyword, index) => `- Supporting keyword ${index + 1}: ${keyword}`).join("\n")
    : "- Supporting keywords: none supplied — choose three related phrases a reader would actually search for and use them naturally.";
  return [
    "Write one article.",
    "",
    "ARTICLE DETAILS",
    `- Article title (use exactly this as the H1): ${row.title}`,
    `- Main keyword: ${row.keyword || row.title}`,
    supporting,
    "",
    "STRICT REQUIREMENTS",
    `1. LENGTH: at least ${settings.wordTarget || 1000} words. Be detailed: explain each point, give examples, and make every section add something new.`,
    "2. SEO: use the main keyword in the introduction, in at least two H2/H3 subheadings, in the body and in the conclusion. Use each supporting keyword at least once, naturally. Never keyword-stuff.",
    "3. STRUCTURE: H1 first (the exact title), then an introduction, body sections with H2 and H3 subheadings, and a conclusion.",
    `4. Call to action: ${cta}`,
    "5. Include at least one bulleted list that drives the main point home.",
    "6. Include one short example or story that illustrates the main keyword.",
    "7. FORMATTING: clean Markdown, no code fences, no front matter.",
    `8. ${templateRules(settings)}`,
    settings.extra?.trim() ? `\nEXTRA INSTRUCTIONS FROM THE OWNER (follow these):\n${settings.extra.trim()}` : "",
    grounding && grounding.trim()
      ? `\nCONTEXT FROM THE OWNER — use it for facts, names and voice, never contradict it:\n${clip(grounding, 9000)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/* ----------------------------------------------------------- text utilities */

const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;

export const stripFrontMatter = (text) => String(text || "").replace(FRONT_MATTER, "");

const slug = (text) =>
  String(text || "article")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70) || "article";

const plainText = (markdown) =>
  String(markdown || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const wordCount = (markdown) => {
  const text = plainText(stripFrontMatter(markdown));
  return text ? text.split(" ").length : 0;
};

// Flesch–Kincaid grade with a syllable estimate. Good enough to catch a model
// that answered at university level when the brief asked for 10th grade.
function syllables(word) {
  const clean = String(word).toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return 0;
  if (clean.length <= 3) return 1;
  const groups = clean
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "")
    .replace(/^y/, "")
    .match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function readingGrade(text) {
  const sentences = (String(text).match(/[.!?]+/g) || []).length || 1;
  const words = String(text).match(/[A-Za-z0-9']+/g) || [];
  if (words.length < 40) return null;
  const total = words.reduce((sum, word) => sum + syllables(word), 0);
  const grade = 0.39 * (words.length / sentences) + 11.8 * (total / words.length) - 15.59;
  return Math.round(Math.max(0, Math.min(20, grade)) * 10) / 10;
}

const sentences = (text) =>
  String(text)
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…]["'”’)]*)\s+/)
    .map((line) => line.trim())
    .filter(Boolean);

// Is this article what the brief asked for? Everything here is deterministic.
export function checkArticle(markdown, row, settings = {}) {
  const body = stripFrontMatter(markdown).trim();
  const words = wordCount(body);
  const target = Number(settings.wordTarget || 1000);
  const headings = body.split("\n").filter((line) => /^#{1,6}\s+\S/.test(line));
  const lower = body.toLowerCase();
  const main = String(row.keyword || row.title || "").toLowerCase().trim();
  const ctaNeedle = String(settings.ctaText || "").trim() || "[CTA]";
  const missing = (row.supporting || []).filter((keyword) => keyword && !lower.includes(keyword.toLowerCase()));
  const paragraphs = body.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean);
  const duplicates = [];

  const seen = new Set();
  for (const sentence of sentences(body)) {
    const key = sentence.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
    if (key.split(" ").length < 8) continue;
    if (seen.has(key)) duplicates.push(sentence.slice(0, 160));
    seen.add(key);
  }

  const checks = {
    words,
    target,
    wordsOk: words >= Math.round(target * 0.9),
    hasH1: /^#\s+\S/m.test(body),
    mainInHeadings: Boolean(main) && headings.some((line) => line.toLowerCase().includes(main)),
    mainInBody: Boolean(main) && (lower.match(new RegExp(main.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length >= 3,
    supportingMissing: missing,
    hasCta: body.includes(ctaNeedle),
    gradeLevel: readingGrade(body),
    duplicates: duplicates.slice(0, 5),
    paragraphs: paragraphs.length,
  };
  checks.pass =
    checks.wordsOk &&
    checks.hasH1 &&
    checks.hasCta &&
    checks.mainInHeadings &&
    checks.supportingMissing.length === 0 &&
    checks.duplicates.length === 0 &&
    (checks.gradeLevel === null || checks.gradeLevel <= 13);
  return checks;
}

// What the repair pass is told is wrong, in the model's own terms.
function repairInstruction(checks, row, settings) {
  const problems = [];
  if (!checks.hasH1) problems.push(`start with the H1 exactly as "${row.title}"`);
  if (!checks.wordsOk) problems.push(`reach at least ${checks.target} words (the draft was ${checks.words})`);
  if (!checks.hasCta) problems.push(`include the call to action ${settings.ctaText?.trim() || "[CTA]"} on its own line`);
  if (!checks.mainInHeadings) problems.push(`use the main keyword "${row.keyword}" in at least two subheadings`);
  if (!checks.mainInBody) problems.push(`use the main keyword "${row.keyword}" in the introduction, body and conclusion`);
  if (checks.supportingMissing.length) problems.push(`use these keywords naturally: ${checks.supportingMissing.join(", ")}`);
  if (checks.duplicates.length) problems.push("remove the sentences it repeats word for word");
  if (checks.gradeLevel !== null && checks.gradeLevel > 13) {
    problems.push(`simplify the wording to a 10th-grade reading level (it read at grade ${checks.gradeLevel})`);
  }
  return [
    "The article you wrote does not meet the brief.",
    ...problems.map((problem) => `- ${problem}`),
    "",
    "Rewrite the complete article and fix every point above. Keep what was good, but return the whole article again, formatted the same way.",
  ].join("\n");
}

function metaDescription(markdown) {
  const body = stripFrontMatter(markdown);
  const first = body
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .find((part) => part && !/^[#|>\-*<]/.test(part));
  const text = plainText(first || "");
  if (!text) return "";
  let out = "";
  for (const sentence of sentences(text)) {
    const next = `${out} ${sentence}`.trim();
    if (next.length > 158) break;
    out = next;
  }
  if (!out) out = text.slice(0, 155);
  return out.length > 160 ? `${out.slice(0, 157).replace(/\s+\S*$/, "")}…` : out;
}

const yamlValue = (value) => `"${String(value ?? "").replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

function frontMatter(batch, row, markdown, checks) {
  if (batch.settings?.frontMatter === false) return "";
  const keywords = (row.supporting || []).map((keyword) => yamlValue(keyword)).join(", ");
  return [
    "---",
    `title: ${yamlValue(row.title)}`,
    `slug: ${yamlValue(slug(row.title))}`,
    `primary_keyword: ${yamlValue(row.keyword)}`,
    `supporting_keywords: [${keywords}]`,
    `template: ${batch.settings?.template || "guide"}`,
    `words: ${checks?.words ?? wordCount(markdown)}`,
    `reading_grade: ${checks?.gradeLevel ?? ""}`,
    `description: ${yamlValue(metaDescription(markdown))}`,
    `generated: ${now()}`,
    "---",
    "",
  ].join("\n");
}

/* ---------------------------------------------------------- version history */

const historyDir = (batchId, filename) =>
  path.join(batchDir(batchId), ".history", String(filename).replace(/\//g, "__"));

async function snapshot(batchId, filename, content) {
  const dir = historyDir(batchId, filename);
  await fs.mkdir(dir, { recursive: true });
  const stamp = now().replace(/[:.]/g, "-");
  await fs.writeFile(path.join(dir, `${stamp}.md`), content, "utf8");
  const entries = (await fs.readdir(dir)).filter((name) => name.endsWith(".md")).sort().reverse();
  for (const stale of entries.slice(VERSION_LIMIT)) await fs.rm(path.join(dir, stale), { force: true });
}

export async function listArticleVersions(batchId, filename) {
  const batch = getBatch(batchId);
  if (!batch) throw fail(404, "Batch not found.");
  let entries = [];
  try {
    entries = await fs.readdir(historyDir(batchId, filename));
  } catch {
    return [];
  }
  const out = [];
  for (const name of entries.filter((entry) => entry.endsWith(".md"))) {
    const stat = await fs.stat(path.join(historyDir(batchId, filename), name));
    out.push({ version: name, bytes: stat.size, savedAt: stat.mtime.toISOString() });
  }
  return out.sort((a, b) => b.version.localeCompare(a.version));
}

async function writeArticleFile(batch, row, content, checks) {
  const dir = batchDir(batch.id);
  await fs.mkdir(dir, { recursive: true });
  const index = batch.rows.indexOf(row);
  const name = row.file || `${String(index + 1).padStart(2, "0")}-${slug(row.title)}.md`;
  const target = path.join(dir, name);
  try {
    const existing = await fs.readFile(target, "utf8");
    if (existing !== content) await snapshot(batch.id, name, existing);
  } catch {
    // First write — nothing to snapshot.
  }
  const body = /^\s*#\s+/.test(stripFrontMatter(content).trim())
    ? stripFrontMatter(content).trim()
    : `# ${row.title}\n\n${stripFrontMatter(content).trim()}`;
  await fs.writeFile(target, `${frontMatter(batch, row, body, checks)}${body}\n`, "utf8");
  return name;
}

/* ----------------------------------------------------------------------- run */

async function generate(batch, row, run, grounding, extraMessages = []) {
  const settings = batch.settings || {};
  const model = settings.model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userPrompt(batch, row, grounding) },
    ...extraMessages,
  ];
  const controller = new AbortController();
  run.abort = controller;
  const timer = setTimeout(() => controller.abort(), MAX_ARTICLE_SECONDS);
  try {
    return await chat({
      model,
      messages,
      temperature: Number(settings.temperature ?? 0.7),
      numPredict: Math.max(2048, Math.min(16384, Math.round((settings.wordTarget || 1000) * 2.4))),
      numCtx: 8192,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// Write one article: draft → check → repair once if it missed the brief.
async function writeOne(batch, row, run, grounding) {
  const settings = batch.settings || {};
  let content = await generate(batch, row, run, grounding);
  let checks = checkArticle(content, row, settings);

  if (!checks.pass && settings.repair !== false && !run.cancelled) {
    const repaired = await generate(batch, row, run, grounding, [
      { role: "assistant", content: clip(stripFrontMatter(content), 14000) },
      { role: "user", content: repairInstruction(checks, row, settings) },
    ]);
    const repairedChecks = checkArticle(repaired, row, settings);
    const score = (value) =>
      [value.hasH1, value.wordsOk, value.hasCta, value.mainInHeadings, !value.supportingMissing.length, !value.duplicates.length].filter(
        Boolean
      ).length;
    if (score(repairedChecks) >= score(checks)) {
      content = repaired;
      checks = repairedChecks;
    }
  }

  row.file = await writeArticleFile(batch, row, content, checks);
  row.words = checks.words;
  row.checks = checks;
  row.status = "done";
  row.finishedAt = now();
  row.error = null;
  return row;
}

// The batch-level duplicate report: phrases and sentences that appear in more
// than one article of the same batch, which is how bulk content gets penalised.
async function computeDuplicates(batch) {
  const chapters = [];
  for (const [index, row] of batch.rows.entries()) {
    if (!row.file) continue;
    try {
      const text = stripFrontMatter(await fs.readFile(path.join(batchDir(batch.id), row.file), "utf8"));
      chapters.push({ number: index + 1, title: row.title, body: text });
    } catch {
      // A file removed from disk is simply not part of the comparison.
    }
  }
  if (chapters.length < 2) return { phrases: [], sentences: [], articles: chapters.length, computedAt: now() };
  const titles = new Map(chapters.map((chapter) => [chapter.number, chapter.title]));
  const phrases = repeatedPhrases(chapters, { minCount: 2, limit: 40 })
    .filter((item) => item.chapters.length > 1)
    .map((item) => ({ text: item.phrase, count: item.count, articles: item.chapters.map((number) => titles.get(number)) }))
    .slice(0, 20);
  const echoes = repeatedSentences(chapters, { minCount: 2, limit: 30 })
    .filter((item) => item.chapters.length > 1)
    .map((item) => ({ text: item.text, count: item.count, articles: item.chapters.map((number) => titles.get(number)) }))
    .slice(0, 10);
  return { phrases, sentences: echoes, articles: chapters.length, computedAt: now() };
}

export async function startBatch(batchId, { restart = false } = {}) {
  const batch = getBatch(batchId);
  if (!batch) throw fail(404, "Batch not found.");
  if (runs.has(batchId)) throw fail(409, "This batch is already running.");
  if (!batch.rows.length) throw fail(400, "This batch has no rows.");

  for (const row of batch.rows) {
    if (restart || row.status === "failed" || row.status === "writing") {
      row.status = "queued";
      row.error = null;
      row.file = null;
      row.words = null;
      row.checks = null;
    }
  }
  const pending = batch.rows.filter((row) => row.status !== "done");
  if (!pending.length) throw fail(400, "Every article in this batch is already written. Start again to redo them.");

  const run = { cancelled: false, abort: null };
  runs.set(batchId, run);
  batch.status = "running";
  batch.error = null;
  batch.startedAt = now();
  batch.finishedAt = null;
  batch.updatedAt = now();
  await persist();

  (async () => {
    const grounding = await buildGrounding(batch);
    let failures = 0;
    let cursor = 0;

    const worker = async () => {
      for (;;) {
        if (run.cancelled) return;
        const row = pending[cursor];
        cursor += 1;
        if (!row) return;
        batch.currentRow = row.id;
        row.status = "writing";
        row.startedAt = now();
        await persist();
        try {
          await writeOne(batch, row, run, grounding);
        } catch (error) {
          if (run.cancelled) return;
          failures += 1;
          row.status = "failed";
          row.finishedAt = now();
          row.error = String(error.message || error).slice(0, 500);
        }
        batch.updatedAt = now();
        await persist();
      }
    };

    const width = Math.min(batch.settings?.concurrency || 1, pending.length);
    await Promise.all(Array.from({ length: width }, worker));

    batch.currentRow = null;
    const done = batch.rows.filter((row) => row.status === "done").length;
    if (run.cancelled) {
      batch.status = "cancelled";
      batch.error = null;
    } else if (!done) {
      batch.status = "failed";
      batch.error = `Nothing was written. ${
        batch.rows[0]?.error || "Check the OpenRouter key and model, then run again."
      }`;
    } else {
      batch.status = "completed";
      batch.error = failures ? `${failures} article(s) failed — start the batch again to retry them.` : null;
    }
    batch.finishedAt = now();
    batch.updatedAt = now();
    runs.delete(batchId);
    await persist();
    if (done) {
      batch.duplicates = await computeDuplicates(batch).catch(() => null);
      await persist();
    }
  })().catch(async (error) => {
    runs.delete(batchId);
    batch.status = "failed";
    batch.error = String(error.message || error);
    batch.updatedAt = now();
    await persist().catch(() => {});
  });

  return detail(batch);
}

export function cancelBatch(batchId) {
  const run = runs.get(batchId);
  if (!run) return false;
  run.cancelled = true;
  run.abort?.abort();
  return true;
}

/* ---------------------------------------------------------- per-row actions */

// Rewrite one article with the owner's own note, keeping the same file (the old
// text goes to its version history first).
export async function reviseRow(batchId, rowId, { instruction = "" } = {}) {
  const batch = getBatch(batchId);
  if (!batch) throw fail(404, "Batch not found.");
  if (runs.has(batchId)) throw fail(409, "Wait for the batch to finish, or stop it first.");
  const row = batch.rows.find((item) => item.id === rowId);
  if (!row) throw fail(404, "Article not found.");
  const note = String(instruction || "").trim().slice(0, 1200);
  if (!note) throw fail(400, "Say what should change in this article.");

  let previous = "";
  if (row.file) {
    try {
      previous = stripFrontMatter(await fs.readFile(path.join(batchDir(batch.id), row.file), "utf8"));
    } catch {
      previous = "";
    }
  }

  const settings = batch.settings || {};
  const run = { cancelled: false, abort: null };
  runs.set(batchId, run);
  try {
    const grounding = await buildGrounding(batch);
    const content = await generate(batch, row, run, grounding, [
      ...(previous ? [{ role: "assistant", content: clip(previous, 14000) }] : []),
      {
        role: "user",
        content: [
          "Revise the article above. Change only what this note asks for, keep everything else that works, and return the complete article again in the same format.",
          `NOTE FROM THE OWNER: ${note}`,
          `Keep the H1 exactly as "${row.title}" and keep the call to action ${
            settings.ctaText?.trim() || "[CTA]"
          } on its own line.`,
        ].join("\n"),
      },
    ]);
    const checks = checkArticle(content, row, settings);
    row.file = await writeArticleFile(batch, row, content, checks);
    row.words = checks.words;
    row.checks = checks;
    row.status = "done";
    row.error = null;
    row.finishedAt = now();
    row.revisedAt = now();
    batch.updatedAt = now();
    await persist();
    return detail(batch);
  } catch (error) {
    throw fail(error.status || 502, `Could not rewrite that article: ${error.message || error}`);
  } finally {
    runs.delete(batchId);
  }
}

export async function restoreArticleVersion(batchId, filename, version) {
  const batch = getBatch(batchId);
  if (!batch) throw fail(404, "Batch not found.");
  if (runs.has(batchId)) throw fail(409, "Wait for the batch to finish, or stop it first.");
  const name = path.basename(String(version || ""));
  if (!name.endsWith(".md")) throw fail(400, "Invalid version.");
  const dir = historyDir(batchId, filename);
  let content;
  try {
    content = await fs.readFile(path.join(dir, name), "utf8");
  } catch {
    throw fail(404, "That version is no longer on disk.");
  }
  const row = batch.rows.find((item) => item.file === filename);
  if (!row) throw fail(404, "Article not found.");
  row.file = await writeArticleFile(batch, row, content, checkArticle(content, row, batch.settings));
  row.words = wordCount(content);
  row.checks = checkArticle(content, row, batch.settings);
  row.revisedAt = now();
  batch.updatedAt = now();
  await persist();
  return { batchId, file: row.file, version: name };
}

// Rows whose sheet had no supporting keywords get three suggested search
// phrases from the local model — the workflow left this to the writing prompt.
export async function suggestKeywords(batchId, { model = "" } = {}) {
  const batch = getBatch(batchId);
  if (!batch) throw fail(404, "Batch not found.");
  if (runs.has(batchId)) throw fail(409, "Wait for the batch to finish, or stop it first.");
  const rows = batch.rows.filter((row) => !row.supporting?.length);
  if (!rows.length) return { updated: 0, batch: detail(batch) };

  const used = String(model || batch.settings?.model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini");
  let updated = 0;
  for (const row of rows) {
    try {
      const text = await chat({
        model: used,
        messages: [
          {
            role: "system",
            content:
              "You suggest supporting search phrases for an article. Reply with three phrases only, comma separated, 2-4 words each, no numbering, no explanation.",
          },
          {
            role: "user",
            content: `Article title: ${row.title}\nMain keyword: ${row.keyword || row.title}\n\nThree supporting search phrases a reader of this article would also type:`,
          },
        ],
        temperature: 0.4,
        numPredict: 60,
      });
      const list = String(text)
        .replace(/[\[\]"]/g, "")
        .split(/[,\n;]/)
        .map((part) => part.replace(/^[\s\d.)\-*•]+/, "").trim())
        .filter((part) => part.length >= 3 && part.length <= 60)
        .filter((part) => part.toLowerCase() !== String(row.keyword || "").toLowerCase())
        .slice(0, 3);
      if (list.length) {
        row.supporting = [...new Set(list)];
        updated += 1;
      }
    } catch (error) {
      if (error.status) throw error;
      // One row without suggestions should not stop the rest.
    }
  }
  batch.updatedAt = now();
  await persist();
  return { updated, batch: detail(batch) };
}

export async function refreshDuplicates(batchId) {
  const batch = getBatch(batchId);
  if (!batch) throw fail(404, "Batch not found.");
  if (runs.has(batchId)) throw fail(409, "Wait for the batch to finish, or stop it first.");
  batch.duplicates = await computeDuplicates(batch);
  batch.updatedAt = now();
  await persist();
  return { duplicates: batch.duplicates, batch: detail(batch) };
}

/* ------------------------------------------------------------------- outputs */

export async function readArticle(batchId, filename) {
  const batch = getBatch(batchId);
  if (!batch) throw fail(404, "Batch not found.");
  const dir = path.resolve(batchDir(batchId));
  const target = path.resolve(path.join(dir, String(filename || "")));
  if (!target.startsWith(dir)) throw fail(400, "Invalid file path.");
  return fs.readFile(target, "utf8");
}

export async function batchZip(batchId) {
  const batch = getBatch(batchId);
  if (!batch) throw fail(404, "Batch not found.");
  const dir = batchDir(batchId);
  const names = [];
  for (const row of batch.rows) {
    if (!row.file) continue;
    try {
      await fs.access(path.join(dir, row.file));
      names.push(row.file);
    } catch {
      // A file the user removed from disk — skip it rather than fail the zip.
    }
  }
  if (!names.length) throw fail(400, "There are no written articles to download yet.");
  const entries = [];
  for (const name of names) {
    entries.push({ name, data: await fs.readFile(path.join(dir, name)) });
  }
  return {
    buffer: createZip(entries),
    name: `${slug(batch.name)}-articles.zip`,
  };
}
