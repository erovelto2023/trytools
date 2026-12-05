// KDP Book Studio: a staged book-building pipeline on top of OpenRouter.
// Every stage writes its own file, so the author can pull the results into
// Atticus (or any editor) without a build step.
import fs from "node:fs/promises";
import path from "node:path";
import { EventEmitter } from "node:events";
import { DATA_DIR, OUTPUT_DIR, id, getCampaign, saveCampaign, deleteCampaign } from "./store.js";
import { chat } from "./ai.js";
import { createZip } from "./zip.js";
import * as P from "./book-prompts.js";
import { canonicalCategories, fallbackCategories, categoriesConflict } from "./book-categories.js";
import { AUTHOR_BY_SLUG } from "./author-specialists.js";
import * as R from "./book-repeat.js";

const BOOKS_FILE = path.join(DATA_DIR, "books.json");
const BOOKS_OUTPUT = path.join(OUTPUT_DIR, "books");
const bus = new EventEmitter();
bus.setMaxListeners(100);
const activeRuns = new Map();

let books = [];

const now = () => new Date().toISOString();
const fail = (status, message) => Object.assign(new Error(message), { status });

export const STAGE_DEFS = [
  { id: "analyses", label: "Market analyses", detail: "Four reports, one per file" },
  { id: "research", label: "Reader & market research", detail: "The gap this book can own" },
  { id: "outline", label: "Outline & style guide", detail: "Acts, cast, chapter beats" },
  { id: "chapters", label: "Chapter drafts", detail: "Beginning, middle and end per chapter" },
  { id: "matter", label: "Front & back matter", detail: "Title page, copyright, dedication, also-by, author note" },
  { id: "metadata", label: "Amazon listing", detail: "Description, keywords, categories" },
  { id: "cover", label: "Cover concepts", detail: "Five front & back prompts" },
];

const clampInt = (value, fallback, min, max) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
};

const text = (value, max = 40000) => String(value ?? "").trim().slice(0, max);

const normalizeSpecialists = (value) =>
  [...new Set((Array.isArray(value) ? value : []).filter((slug) => AUTHOR_BY_SLUG[slug]))].slice(0, 8);

export const isBuilding = (bookId) => activeRuns.has(bookId);

export const bookDir = (bookId) => {
  const safe = String(bookId).replace(/[^a-zA-Z0-9-]/g, "");
  if (!safe) throw new Error("Invalid book id");
  return path.join(BOOKS_OUTPUT, safe);
};

const safeFile = (filename) =>
  String(filename)
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    .replace(/[^a-zA-Z0-9._-]/g, "-") || "file.txt";

/* ---------------------------------------------------------------- campaign */

function bookAgents(book) {
  return [...new Set(["alex", "kendall", ...(book.specialists || [])])];
}

function buildBookCampaign(book) {
  return {
    id: id(),
    kind: "book",
    bookId: book.id,
    name: book.title,
    createdAt: now(),
    status: book.status || "draft",
    brief: {
      description: book.topic,
      product: book.topic,
      audience: book.audience,
      goal: `Publish ${book.title}`,
      notes: book.subtitle ? `Subtitle: ${book.subtitle}` : "",
    },
    brand: null,
    brandId: null,
    selections: { funnels: [], tasks: [] },
    agentNotes: {},
    notes: [],
    agents: bookAgents(book),
    settings: {
      model: book.settings.model,
      temperature: book.settings.temperature,
      maxTokens: 4096,
      engine: "local",
      funnelStyle: "template",
    },
    outputs: [],
    events: [],
  };
}

async function syncBookCampaign(book) {
  if (!book?.campaignId) return;
  const campaign = await getCampaign(book.campaignId);
  if (!campaign) return;
  campaign.name = book.title;
  campaign.status = book.status;
  campaign.bookId = book.id;
  campaign.agents = bookAgents(book);
  campaign.brief = {
    ...campaign.brief,
    product: book.topic,
    description: book.topic,
    audience: book.audience,
  };
  await saveCampaign(campaign);
}

/* ------------------------------------------------------------------- store */

async function persist() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${BOOKS_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(books, null, 2));
  await fs.rename(tmp, BOOKS_FILE);
}

function normaliseSettings(input = {}, base = {}) {
  const merged = { ...base, ...input };
  return {
    chapters: clampInt(merged.chapters, base.chapters || 12, 1, 40),
    wordsPerChapter: clampInt(merged.wordsPerChapter, base.wordsPerChapter || 2000, 400, 6000),
    style: text(merged.style, 1600),
    pov: text(merged.pov, 120) || "Third person limited",
    tense: text(merged.tense, 60) || "Past",
    mustInclude: text(merged.mustInclude, 1200),
    avoid: text(merged.avoid, 1200),
    language: text(merged.language, 60) || "English (US)",
    model: text(merged.model, 120) || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
    temperature: (() => {
      const n = Number(merged.temperature);
      return Number.isFinite(n) ? Math.max(0, Math.min(1.2, n)) : 0.8;
    })(),
    extendChapters: merged.extendChapters !== false,
  };
}

function hydrate(book) {
  book.analyses = { strengths: "", discourse: "", thematic: "", structural: "", ...(book.analyses || {}) };
  book.backlist = String(book.backlist || "").slice(0, 2000);
  book.specialists = normalizeSpecialists(book.specialists);
  book.settings = normaliseSettings(book.settings || {}, {});
  book.plan = book.plan || null;
  book.bible = String(book.bible || "").slice(0, 30000);
  book.bibleId = book.bibleId ? String(book.bibleId) : null;
  if (book.plan?.chapters) {
    for (const chapter of book.plan.chapters) {
      chapter.title = String(chapter.title || "")
        .replace(/\s*\|\s*[\d,]+\s*words?.*$/i, "")
        .trim();
      chapter.targetWords =
        Number(book.settings.wordsPerChapter) || Number(chapter.targetWords) || 2000;
      for (const key of ["purpose", "opening", "beginning", "middle", "end"]) {
        chapter[key] = String(chapter[key] || "");
      }
    }
  }
  book.progress = book.progress && typeof book.progress === "object" ? book.progress : { done: 0, total: 0 };
  book.events = Array.isArray(book.events) ? book.events : [];
  book.stages = Array.isArray(book.stages) ? book.stages : [];
  for (const def of STAGE_DEFS) {
    if (!book.stages.some((stage) => stage.id === def.id)) {
      book.stages.push({ ...def, status: "pending", note: "", startedAt: null, finishedAt: null });
    }
  }
  return book;
}

export async function initBooks() {
  try {
    const raw = await fs.readFile(BOOKS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    books = Array.isArray(parsed) ? parsed.map(hydrate) : [];
  } catch {
    books = [];
  }

  // A build lives in memory. If the process restarted mid-run, free the book
  // so Resume works instead of leaving it stuck on "running" forever.
  let repaired = false;
  for (const book of books) {
    const linked = book.campaignId ? await getCampaign(book.campaignId) : null;
    if (!linked) {
      const campaign = buildBookCampaign(book);
      book.campaignId = campaign.id;
      await saveCampaign(campaign);
      repaired = true;
    }
  }
  for (const book of books) {
    if (book.status !== "running") continue;
    book.status = "cancelled";
    book.error = "The app restarted while this book was building. Finished files are kept — run again to continue.";
    for (const stage of book.stages) {
      if (stage.status === "running") {
        stage.status = "pending";
        stage.note = "Stopped";
      }
    }
    repaired = true;
  }
  if (repaired) await persist();
}

export async function listBooks() {
  const out = [];
  for (const book of books) {
    const files = await listBookFiles(book.id);
    out.push({
      id: book.id,
      title: book.title,
      subtitle: book.subtitle,
      author: book.author,
      kind: book.kind,
      genre: book.genre,
      status: book.status,
      progress: book.progress,
      settings: book.settings,
      building: isBuilding(book.id),
      fileCount: files.length,
      chapterCount: book.plan?.chapters?.length || 0,
      createdAt: book.createdAt,
      updatedAt: book.updatedAt,
      error: book.error,
      hasAnalyses: Object.values(book.analyses || {}).filter(Boolean).length,
      specialistCount: (book.specialists || []).length,
      campaignId: book.campaignId || null,
      cover: book.cover || null,
    });
  }
  return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export const getBook = (bookId) => books.find((book) => book.id === bookId) || null;

export function subscribeBook(bookId, fn) {
  const handler = (event) => fn(event);
  bus.on(bookId, handler);
  return () => bus.off(bookId, handler);
}

async function log(book, event) {
  if (!book) return;
  const payload = { id: id(), at: now(), ...event };
  book.events = [...(book.events || []), payload].slice(-400);
  await persist();
  bus.emit(book.id, payload);
  return payload;
}

export async function createBook(body = {}) {
  const title = text(body.title, 180);
  if (!title) throw fail(400, "Give the book a working title.");
  const book = hydrate({
    id: id(),
    title,
    subtitle: text(body.subtitle, 220),
    author: text(body.author, 120),
    backlist: text(body.backlist, 2000),
    specialists: normalizeSpecialists(body.specialists),
    kind: body.kind === "nonfiction" ? "nonfiction" : "fiction",
    genre: text(body.genre, 160),
    audience: text(body.audience, 800),
    topic: text(body.topic, 12000),
    comparableTitle: text(body.comparableTitle, 220),
    comparableAuthor: text(body.comparableAuthor, 160),
    comparableDescription: text(body.comparableDescription, 8000),
    bible: text(body.bible, 30000),
    bibleId: body.bibleId ? String(body.bibleId) : null,
    analyses: {
      strengths: text(body.analyses?.strengths, 60000),
      discourse: text(body.analyses?.discourse, 60000),
      thematic: text(body.analyses?.thematic, 60000),
      structural: text(body.analyses?.structural, 60000),
    },
    settings: body.settings || {},
    status: "draft",
    error: null,
    createdAt: now(),
    updatedAt: now(),
    startedAt: null,
    finishedAt: null,
    plan: null,
    progress: { done: 0, total: 0 },
    events: [],
  });
  books.push(book);
  const campaign = buildBookCampaign(book);
  book.campaignId = campaign.id;
  await saveCampaign(campaign);
  await persist();
  return book;
}

export async function updateBook(bookId, body = {}) {
  const book = getBook(bookId);
  if (!book) throw fail(404, "Book not found.");
  if (isBuilding(bookId)) {
    const mutable = ["title", "subtitle", "author"];
    if (Object.keys(body).some((key) => !mutable.includes(key))) {
      throw fail(409, "This book is building. Cancel it before changing the setup.");
    }
  }
  const allowed = ["title", "subtitle", "author", "backlist", "kind", "genre", "audience", "topic", "comparableTitle", "comparableAuthor", "comparableDescription", "bible"];
  for (const key of allowed)
    if (key in body)
      book[key] = text(
        body[key],
        key === "topic" ? 12000 : key === "backlist" ? 2000 : key === "bible" ? 30000 : 8000
      );
  if (!book.title) throw fail(400, "Give the book a working title.");
  if (body.kind) book.kind = body.kind === "nonfiction" ? "nonfiction" : "fiction";
  if (body.analyses && typeof body.analyses === "object") {
    for (const key of ["strengths", "discourse", "thematic", "structural"]) {
      if (key in body.analyses) book.analyses[key] = text(body.analyses[key], 60000);
    }
  }
  if ("specialists" in body) book.specialists = normalizeSpecialists(body.specialists);
  if (body.settings && typeof body.settings === "object") {
    book.settings = normaliseSettings(body.settings, book.settings);
    book.stages = book.stages.map((stage) =>
      stage.id === "chapters" ? { ...stage, detail: `${book.settings.chapters} chapters · ${book.settings.wordsPerChapter} words each` } : stage
    );
  }
  book.updatedAt = now();
  await syncBookCampaign(book);
  await persist();
  return book;
}

// A generated cover is a reference to an Invoke asset, not a copy: the file is
// served from /media/invoke, and the book keeps the prompt that made it.
export async function attachBookCover(bookId, cover = {}) {
  const book = getBook(bookId);
  if (!book) return null;
  book.cover = {
    assetId: String(cover.assetId || ""),
    url: String(cover.url || ""),
    prompt: String(cover.prompt || ""),
    model: String(cover.model || ""),
    label: String(cover.label || ""),
    createdAt: now(),
  };
  book.updatedAt = now();
  await persist();
  bus.emit(book.id, {
    id: id(),
    at: now(),
    type: "cover.image",
    message: "Cover image generated.",
    url: book.cover.url,
  });
  return book.cover;
}

export async function deleteBook(bookId) {
  const index = books.findIndex((book) => book.id === bookId);
  if (index === -1) throw fail(404, "Book not found.");
  if (isBuilding(bookId)) throw fail(409, "Cancel the build first.");
  const campaignId = books[index].campaignId;
  books.splice(index, 1);
  if (campaignId) await deleteCampaign(campaignId);
  await persist();
  await fs.rm(bookDir(bookId), { recursive: true, force: true });
  return true;
}

/* ------------------------------------------------------------------- files */

async function writeBookFile(bookId, filename, content) {
  const dir = bookDir(bookId);
  await fs.mkdir(dir, { recursive: true });
  const safe = safeFile(filename);
  const target = path.join(dir, safe);
  await fs.writeFile(target, String(content).replace(/\r\n/g, "\n").trimEnd() + "\n", "utf8");
  const stat = await fs.stat(target);
  return { filename: safe, bytes: stat.size, words: P.wordCount(content) };
}

export async function readBookFile(bookId, filename) {
  const dir = bookDir(bookId);
  const target = path.resolve(dir, safeFile(filename));
  if (!target.startsWith(path.resolve(dir))) throw fail(400, "Invalid path.");
  return fs.readFile(target, "utf8");
}

const CHAPTER_ORDER = new Map();
for (let n = 1; n <= 60; n += 1) CHAPTER_ORDER.set(P.chapterFileName(n), 100 + n);
const FILE_ORDER = new Map([
  ["title-page.txt", 0],
  ["copyright.txt", 1],
  ["dedication.txt", 2],
  ["also-by.txt", 3],
  ["book-strength.txt", 10],
  ["discourse-analysis.txt", 11],
  ["thematic-analysis.txt", 12],
  ["structural-analysis.txt", 13],
  ["research-brief.md", 14],
  ["book-outline.md", 15],
  ["author-note.txt", 350],
  ["book-description.txt", 400],
  ["backend-keywords.txt", 401],
  ["book-categories.txt", 402],
  ["cover-prompts.txt", 403],
  ["publishing-checklist.md", 404],
]);

const orderFor = (filename) => CHAPTER_ORDER.get(filename) ?? FILE_ORDER.get(filename) ?? 900;

export async function listBookFiles(bookId) {
  const dir = bookDir(bookId);
  let names = [];
  try {
    names = (await fs.readdir(dir, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
      .map((entry) => entry.name);
  } catch {
    return [];
  }
  const out = [];
  for (const name of names) {
    const full = path.join(dir, name);
    const stat = await fs.stat(full);
    let words = 0;
    if (/\.(txt|md)$/i.test(name)) {
      try {
        words = P.wordCount(await fs.readFile(full, "utf8"));
      } catch {
        words = 0;
      }
    }
    out.push({ filename: name, bytes: stat.size, words, modifiedAt: stat.mtime.toISOString() });
  }
  return out.sort((a, b) => orderFor(a.filename) - orderFor(b.filename) || a.filename.localeCompare(b.filename));
}

async function exists(bookId, filename) {
  try {
    const stat = await fs.stat(path.join(bookDir(bookId), safeFile(filename)));
    return stat.size > 0;
  } catch {
    return false;
  }
}

// Reject invented shelves before the author ever copies a path into KDP.
function categoryProblem(lines = []) {
  if (lines.length !== 3) return `Return exactly 3 paths; the answer had ${lines.length}.`;
  const canonical = canonicalCategories(lines);
  if (canonical.length !== 3) {
    const bad = lines.filter((line) => !canonical.includes(line));
    return `These paths are not in the verified reference: ${bad.join(
      " ; "
    )}. Copy the exact reference paths, with no extra subcategories.`;
  }
  for (let i = 0; i < canonical.length; i += 1) {
    for (let j = i + 1; j < canonical.length; j += 1) {
      if (categoriesConflict(canonical[i], canonical[j])) {
        return `"${canonical[i]}" and "${canonical[j]}" are the same shelf or a parent/child pair. Choose three distinct shelves.`;
      }
    }
  }
  return null;
}

const KEYWORD_BANNED = /\b(free|bestseller|best seller|kindle unlimited|booktok|book tok|new york times|award winning)\b/i;

function keywordProblem(lines = [], book = {}) {
  if (lines.length !== 7) return `Return exactly 7 keyword phrases; the answer had ${lines.length}.`;
  const comparable = String(book.comparableTitle || "")
    .trim()
    .toLowerCase()
    .replace(/^(the|a|an)\s+/, "");
  const bad = lines.filter(
    (line) =>
      KEYWORD_BANNED.test(line) ||
      (comparable.length >= 6 && line.toLowerCase().includes(comparable)) ||
      line.split(/\s+/).length > 7
  );
  return bad.length
    ? `These keywords break KDP rules (competitor title, banned claim, or a sentence instead of a search phrase): ${bad.join(
        " ; "
      )}.`
    : null;
}

const expectedFiles = (book) => [
  ...P.ANALYSIS_SPECS.map((spec) => spec.file),
  "research-brief.md",
  "book-outline.md",
  ...Array.from({ length: book.settings.chapters }, (_, i) => P.chapterFileName(i + 1)),
  "title-page.txt",
  "copyright.txt",
  "dedication.txt",
  "also-by.txt",
  "author-note.txt",
  "book-description.txt",
  "backend-keywords.txt",
  "book-categories.txt",
  "cover-prompts.txt",
];

/* -------------------------------------------------------------------- stage */

async function setStage(book, stageId, status, note) {
  const stage = book.stages.find((item) => item.id === stageId);
  if (!stage) return;
  stage.status = status;
  if (note !== undefined) stage.note = note;
  if (status === "running" && !stage.startedAt) stage.startedAt = now();
  if (status === "done" || status === "failed") stage.finishedAt = now();
  book.updatedAt = now();
  await persist();
  await log(book, {
    type: "book.stage",
    stage: stageId,
    status,
    message:
      status === "running"
        ? `${stage.label}: ${note || "working…"}`
        : status === "done"
        ? `${stage.label}: done${note ? ` — ${note}` : ""}`
        : status === "failed"
        ? `${stage.label}: ${note || "failed"}`
        : `${stage.label}: ${note || status}`,
  });
}

async function refreshProgress(book, expected) {
  let done = 0;
  for (const file of expected) if (await exists(book.id, file)) done += 1;
  book.progress = { done: Math.min(done, expected.length), total: expected.length };
  return book.progress;
}

/* --------------------------------------------------------------------- chat */

async function ask(ctx, book, { system, user, temperature, numPredict, numCtx, label }) {
  const controller = new AbortController();
  ctx.abort = controller;
  let lastError;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    if (ctx.cancelled) throw new Error("Cancelled");
    try {
      const content = await chat({
        model: book.settings.model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature,
        numPredict,
        numCtx,
        signal: controller.signal,
      });
      ctx.abort = null;
      return content;
    } catch (err) {
      lastError = err;
      if (ctx.cancelled || /cancel/i.test(String(err.message || ""))) throw err;
      if (attempt === 1) {
        await log(book, {
          type: "book.retry",
          message: `${label} didn't finish (${err.message || err}). Retrying once.`,
        });
      }
    }
  }
  ctx.abort = null;
  throw lastError;
}

/* ---------------------------------------------------------------- chapters */

const MAX_FINISH_PASSES = 3;

/**
 * A model that runs out of tokens stops mid-sentence. Trim the fragment back to
 * the last complete sentence, then keep writing until the chapter reaches its
 * target and lands on a finished sentence.
 */
async function finishChapter(book, ctx, { plan, chapter, body }) {
  let text = P.cleanChapter(body);
  let truncated = !P.endsComplete(text);
  if (truncated) text = P.trimToCompleteSentence(text);
  const target = Number(chapter.targetWords) || Number(book.settings?.wordsPerChapter) || 2000;
  const extend = book.settings?.extendChapters !== false;

  for (let pass = 1; pass <= MAX_FINISH_PASSES; pass += 1) {
    const short = P.wordCount(text) < target * 0.8;
    if (!truncated && !(extend && short)) break;
    if (ctx.cancelled) break;
    await log(book, {
      type: "book.working",
      stage: "chapters",
      message: truncated
        ? `Chapter ${chapter.number} stopped mid-sentence (${P.wordCount(
            text
          ).toLocaleString()} words) — writing its ending.`
        : `Chapter ${chapter.number} came in short (${P.wordCount(text).toLocaleString()} words) — extending it.`,
    });
    const need = Math.max(300, target - P.wordCount(text));
    const extra = P.stripLeadingEcho(
      text,
      P.cleanChapter(
        await ask(ctx, book, {
          system:
            "You are continuing your own chapter. Match the voice exactly, never repeat a sentence, and finish on a complete sentence.",
          user: P.continuationPrompt({ book, plan, chapter, existing: text }),
          temperature: 0.8,
          numPredict: Math.min(3000, Math.max(1600, Math.ceil(need * 1.4) + 400)),
          numCtx: 16384,
          label: `Chapter ${chapter.number} continuation`,
        })
      )
    );
    if (!extra) break;
    text = `${text}\n\n${extra}`;
    truncated = !P.endsComplete(text);
    if (truncated) text = P.trimToCompleteSentence(text);
  }

  // The hard guarantee: never save a chapter that stops mid-sentence.
  if (!P.endsComplete(text)) text = P.trimToCompleteSentence(text);
  return text;
}

/* ------------------------------------------------------------------- runner */

export async function startBook(bookId, { restart = false } = {}) {
  const book = getBook(bookId);
  if (!book) throw fail(404, "Book not found.");
  if (activeRuns.has(bookId)) throw fail(409, "This book is already building.");
  if (!String(book.topic || "").trim()) throw fail(400, "Add what the book is about before building it.");

  if (restart) {
    await fs.rm(bookDir(bookId), { recursive: true, force: true });
    book.plan = null;
    book.stages = [];
    hydrate(book);
  }
  book.status = "running";
  book.error = null;
  book.startedAt = now();
  book.finishedAt = null;
  book.events = [];
  for (const stage of book.stages) {
    if (stage.status === "running" || stage.status === "failed" || stage.status === "pending") {
      stage.status = "pending";
      stage.note = "";
      stage.startedAt = null;
      stage.finishedAt = null;
    }
  }
  book.progress = { done: 0, total: 0 };
  book.updatedAt = now();
  await syncBookCampaign(book);
  await persist();

  const ctx = { cancelled: false, abort: null };
  activeRuns.set(bookId, ctx);
  await log(book, {
    type: "book.started",
    message: `Building "${book.title}" — ${book.settings.chapters} chapters at ${book.settings.wordsPerChapter} words each.`,
  });

  runPipeline(bookId, ctx).catch(async (err) => {
    activeRuns.delete(bookId);
    const current = getBook(bookId);
    if (!current) return;
    current.status = ctx.cancelled ? "cancelled" : "failed";
    current.error = ctx.cancelled ? null : String(err.message || err);
    for (const stage of current.stages) {
      if (stage.status === "running") {
        stage.status = ctx.cancelled ? "pending" : "failed";
        stage.note = ctx.cancelled ? "Stopped" : String(err.message || err);
      }
    }
    current.finishedAt = now();
    current.updatedAt = now();
    await persist();
    await log(current, {
      type: ctx.cancelled ? "book.cancelled" : "book.failed",
      message: ctx.cancelled ? "Build stopped. Finished files are kept." : `Build failed: ${err.message || err}`,
    });
  });

  return { ok: true };
}

export async function cancelBook(bookId) {
  const ctx = activeRuns.get(bookId);
  if (!ctx) return false;
  ctx.cancelled = true;
  try {
    ctx.abort?.abort();
  } catch {
    // Nothing to abort.
  }
  return true;
}

async function runPipeline(bookId, ctx) {
  let book = getBook(bookId);
  if (!book) return;
  const settings = book.settings;
  const expected = expectedFiles(book);
  await refreshProgress(book, expected);
  await persist();

  /* 1. The four analyses -------------------------------------------------- */
  const analysisDone = [];
  for (const spec of P.ANALYSIS_SPECS) analysisDone.push(await exists(bookId, spec.file));
  if (analysisDone.every(Boolean)) {
    await setStage(book, "analyses", "done", "All four reports present");
  } else {
    await setStage(book, "analyses", "running", "Writing the four market reports");
    for (const spec of P.ANALYSIS_SPECS) {
      if (ctx.cancelled) return finish(book, ctx, expected);
      if (await exists(bookId, spec.file)) continue;
      const provided = text(book.analyses?.[spec.key], 60000);
      if (provided) {
        await writeBookFile(bookId, spec.file, provided);
        await log(book, { type: "book.file", file: spec.file, message: `Saved your ${spec.label.toLowerCase()} as ${spec.file}.` });
        await refreshProgress(book, expected);
        await persist();
        continue;
      }
      await log(book, { type: "book.working", stage: "analyses", message: `Writing ${spec.label.toLowerCase()}…` });
      const content = await ask(ctx, book, {
        system: "You are a literary market analyst and developmental editor. You write precise, commercially useful reports.",
        user: P.analysisPrompt(spec.key, book),
        temperature: 0.55,
        numPredict: 3200,
        numCtx: 8192,
        label: spec.label,
      });
      await writeBookFile(bookId, spec.file, P.capDescription(content, 20000));
      await log(book, { type: "book.file", file: spec.file, message: `Saved ${spec.file}` });
      await refreshProgress(book, expected);
      await persist();
    }
    if (!ctx.cancelled) await setStage(book, "analyses", "done", "Four reports ready");
  }

  /* 2. Research ----------------------------------------------------------- */
  if (ctx.cancelled) return finish(book, ctx, expected);
  if (await exists(bookId, "research-brief.md")) {
    await setStage(book, "research", "done", "Research brief present");
  } else {
    await setStage(book, "research", "running", "Finding the gap this book can own");
    const research = await ask(ctx, book, {
      system: "You are a commercial book strategist. You reason from genre knowledge and supplied analysis, and you never invent market data.",
      user: P.researchPrompt(book),
      temperature: 0.6,
      numPredict: 3800,
      numCtx: 12288,
      label: "Research brief",
    });
    await writeBookFile(bookId, "research-brief.md", research);
    await log(book, { type: "book.file", file: "research-brief.md", message: "Saved research-brief.md" });
    await refreshProgress(book, expected);
    await setStage(book, "research", "done", "Research brief ready");
  }

  /* 3. Outline ------------------------------------------------------------ */
  if (ctx.cancelled) return finish(book, ctx, expected);
  const N = settings.chapters;
  if (book.plan && book.plan.chapters?.length === N && (await exists(bookId, "book-outline.md"))) {
    // Keep the blueprint on disk in step with the parsed plan (titles, targets).
    await writeBookFile(bookId, "book-outline.md", P.outlineMarkdown(book.plan, book));
    await setStage(book, "outline", "done", `${N} chapters mapped`);
  } else {
    await setStage(book, "outline", "running", "Designing the book and its chapter beats");
    const researchBrief = await readBookFile(bookId, "research-brief.md").catch(() => "");
    if (!book.plan) {
      const raw = await ask(ctx, book, {
        system: "You are a bestselling ghostwriter and developmental editor. You design original books with commercial discipline.",
        user: P.outlinePrompt(book, researchBrief),
        temperature: 0.8,
        numPredict: Math.min(12000, 1800 + N * 260),
        numCtx: 16384,
        label: "Book outline",
      });
      book.plan = P.parseOutline(raw, book, { fallbackTitle: book.title });
      await persist();
    }
    if ((book.plan.chapters?.length || 0) < N) {
      const missing = Array.from({ length: N }, (_, i) => i + 1).filter(
        (n) => !book.plan.chapters.some((chapter) => chapter.number === n)
      );
      await log(book, {
        type: "book.working",
        stage: "outline",
        message: `Outline covered ${book.plan.chapters.length} of ${N} chapters — asking for the rest.`,
      });
      const raw = await ask(ctx, book, {
        system: "You are a bestselling ghostwriter completing a chapter beat sheet. Follow the format exactly.",
        user: P.outlineFixPrompt(book, book.plan, missing),
        temperature: 0.75,
        numPredict: Math.min(10000, 500 + missing.length * 300),
        numCtx: 16384,
        label: "Missing chapter beats",
      });
      book.plan = P.mergePlans(book.plan, P.parseOutline(raw, book, { fallbackTitle: book.plan.title }));
      await persist();
    }
    if (!book.plan.chapters?.length) {
      throw new Error("The outline came back unreadable. Try a larger model in Settings, then build again.");
    }
    book.plan.chapters = book.plan.chapters.slice(0, N);
    await writeBookFile(bookId, "book-outline.md", P.outlineMarkdown(book.plan, book));
    await persist();
    await log(book, { type: "book.file", file: "book-outline.md", message: `Saved book-outline.md — ${book.plan.chapters.length} chapters mapped.` });
    await refreshProgress(book, expected);
    await setStage(book, "outline", "done", `${book.plan.chapters.length} chapters mapped`);
  }

  /* 4. Chapters ----------------------------------------------------------- */
  if (ctx.cancelled) return finish(book, ctx, expected);
  const plan = book.plan;
  const chapterNumbers = plan.chapters.map((chapter) => chapter.number);
  const already = [];
  const unfinished = [];
  for (const number of chapterNumbers) {
    const file = P.chapterFileName(number);
    if (!(await exists(bookId, file))) continue;
    already.push(number);
    try {
      const raw = await readBookFile(bookId, file);
      const body = raw.split("\n").slice(2).join("\n").trim();
      if (body && !P.endsComplete(body)) unfinished.push({ number, body });
    } catch {
      // Leave unreadable drafts to the draft loop below.
    }
  }
  if (already.length === chapterNumbers.length && !unfinished.length) {
    await setStage(book, "chapters", "done", `${already.length}/${N} chapters present`);
  } else {
    await setStage(
      book,
      "chapters",
      "running",
      already.length ? `${already.length} of ${N} chapters already drafted` : `Drafting ${N} chapter${N === 1 ? "" : "s"}`
    );
    const failures = [];
    const priorOpenings = [];
    // The chapters already on the page are the book's memory: their phrases
    // become the list every new chapter is told not to repeat.
    const manuscript = [];
    // A storyteller repeats character names on purpose; never report those as
    // overused words.
    const castWords = (plan.cast || [])
      .flatMap((person) => String(person.name || "").split(/\s+/))
      .map((word) => word.replace(/[^\p{L}'-]/gu, ""))
      .filter(Boolean);

    // Seed the opening list from chapters already on disk so a resumed run
    // still refuses to reuse an opening it has already written.
    for (const number of already.sort((a, b) => a - b)) {
      try {
        const existing = await readBookFile(bookId, P.chapterFileName(number));
        const body = existing.split("\n").slice(2).join("\n").trim();
        priorOpenings.push(P.firstLine(body));
        if (body) {
          manuscript.push({
            number,
            title: plan.chapters.find((chapter) => chapter.number === number)?.title || "",
            body,
          });
        }
      } catch {
        // Ignore unreadable drafts.
      }
    }

    // Chapters written before the completeness check can stop mid-sentence.
    // Continue them from where they were cut instead of rewriting them.
    for (const item of unfinished) {
      if (ctx.cancelled) break;
      const chapter = plan.chapters.find((entry) => entry.number === item.number);
      if (!chapter) continue;
      const file = P.chapterFileName(item.number);
      try {
        await log(book, {
          type: "book.working",
          stage: "chapters",
          message: `Chapter ${item.number} stops mid-sentence — writing its ending.`,
        });
        const body = await finishChapter(book, ctx, { plan, chapter, body: item.body });
        await writeBookFile(bookId, file, P.chapterFile(chapter, body));
        priorOpenings.push(P.firstLine(body));
        manuscript.push({ number: item.number, title: chapter.title, body });
        await log(book, {
          type: "book.file",
          file,
          message: `Chapter ${item.number} finished (${P.wordCount(body).toLocaleString()} words, ends on a complete sentence).`,
        });
        await refreshProgress(book, expected);
      } catch (err) {
        if (ctx.cancelled) break;
        await log(book, {
          type: "book.warn",
          stage: "chapters",
          message: `Could not finish chapter ${item.number}: ${err.message || err}.`,
        });
      }
    }

    for (const chapter of plan.chapters) {
      if (ctx.cancelled) break;
      const file = P.chapterFileName(chapter.number);
      if (await exists(bookId, file)) continue;

      await log(book, {
        type: "book.working",
        stage: "chapters",
        message: `Drafting chapter ${chapter.number}: ${chapter.title} (${chapter.targetWords.toLocaleString()} words)…`,
      });

      try {
        const previous = await previousChapterText(bookId, plan, chapter.number);
        const raw = await ask(ctx, book, {
          system: "You are a professional novelist and ghostwriter. You write vivid, disciplined prose and never summarise.",
          user: P.chapterPrompt({
            book,
            plan,
            chapter,
            previous,
            priorOpenings: priorOpenings.slice(-12),
            digest: R.repetitionDigest(manuscript, { exclude: castWords }),
          }),
          temperature: 0.85,
          numPredict: Math.ceil(chapter.targetWords * 1.6) + 700,
          numCtx: 16384,
          label: `Chapter ${chapter.number}`,
        });
        // Cut-off responses are trimmed to a sentence and continued below.
        let body = await finishChapter(book, ctx, { plan, chapter, body: P.cleanChapter(raw) });
        // Models sometimes re-serve a paragraph from an earlier chapter. The
        // book should not say the same thing twice.
        const pruned = R.pruneRepeatedParagraphs(body, manuscript);
        if (pruned.removed) {
          body = pruned.body;
          await log(book, {
            type: "book.warn",
            stage: "chapters",
            message: `Chapter ${chapter.number} repeated ${pruned.removed} paragraph${
              pruned.removed === 1 ? "" : "s"
            } from earlier chapters — removed before saving.`,
          });
        }

        const words = P.wordCount(body);
        await writeBookFile(bookId, file, P.chapterFile(chapter, body));
        priorOpenings.push(P.firstLine(body));
        manuscript.push({ number: chapter.number, title: chapter.title, body });
        await log(book, {
          type: "book.file",
          file,
          words,
          message: `Chapter ${chapter.number} saved as ${file} (${words.toLocaleString()} words).`,
        });
        await refreshProgress(book, expected);
        const stage = book.stages.find((item) => item.id === "chapters");
        if (stage) stage.note = `${await countChapters(bookId, plan)} of ${N} chapters drafted`;
        await persist();
      } catch (err) {
        if (ctx.cancelled) break;
        failures.push(chapter.number);
        await log(book, {
          type: "book.warn",
          stage: "chapters",
          message: `Chapter ${chapter.number} failed: ${err.message || err}. Build continues; run again to retry it.`,
        });
      }
    }

    if (!ctx.cancelled) {
      const written = await countChapters(bookId, plan);
      await setStage(
        book,
        "chapters",
        written === chapterNumbers.length ? "done" : "failed",
        `${written} of ${N} chapters drafted${failures.length ? ` · failed: ${failures.join(", ")}` : ""}`
      );
    }
  }

  /* 5. Front & back matter ------------------------------------------------ */
  if (ctx.cancelled) return finish(book, ctx, expected);
  const matterFiles = [
    "title-page.txt",
    "copyright.txt",
    "dedication.txt",
    "also-by.txt",
    "author-note.txt",
  ];
  const matterMissing = [];
  for (const file of matterFiles) if (!(await exists(bookId, file))) matterMissing.push(file);
  if (!matterMissing.length) {
    await setStage(book, "matter", "done", "Front and back matter present");
  } else {
    await setStage(
      book,
      "matter",
      "running",
      "Writing the title page, copyright, dedication, also-by and author note"
    );

    const deterministic = [
      ["title-page.txt", P.titlePageText(book, plan)],
      ["copyright.txt", P.copyrightPageText(book, plan)],
      ["also-by.txt", P.alsoByText(book, plan)],
    ];
    for (const [file, content] of deterministic) {
      if (await exists(bookId, file)) continue;
      await writeBookFile(bookId, file, content);
      await log(book, { type: "book.file", file, message: `Saved ${file}.` });
      await refreshProgress(book, expected);
    }

    const needDedication = !(await exists(bookId, "dedication.txt"));
    const needNote = !(await exists(bookId, "author-note.txt"));
    if (needDedication || needNote) {
      let dedication = "";
      let authorNote = "";
      try {
        const raw = await ask(ctx, book, {
          system:
            "You are the author of this book. You write front and back matter in a warm, specific, unsentimental voice.",
          user: P.matterPrompt(book, plan),
          temperature: 0.85,
          numPredict: 1100,
          numCtx: 8192,
          label: "Front & back matter",
        });
        const parsed = P.parseMatter(raw);
        dedication = parsed.dedication;
        authorNote = parsed.authorNote;
        if ((needDedication && !dedication) || (needNote && P.wordCount(authorNote) < 80)) {
          await log(book, {
            type: "book.warn",
            stage: "matter",
            message: "The dedication or author note came back short — using the built-in draft for the missing piece.",
          });
        }
      } catch (err) {
        if (ctx.cancelled) return finish(book, ctx, expected);
        await log(book, {
          type: "book.warn",
          stage: "matter",
          message: `Author note call failed (${err.message || err}) — using the built-in draft.`,
        });
      }
      if (needDedication) {
        await writeBookFile(bookId, "dedication.txt", dedication || P.dedicationFallback(book));
        await log(book, { type: "book.file", file: "dedication.txt", message: "Saved dedication.txt." });
        await refreshProgress(book, expected);
      }
      if (needNote) {
        await writeBookFile(
          bookId,
          "author-note.txt",
          P.authorNoteFile(P.wordCount(authorNote) >= 80 ? authorNote : P.authorNoteFallback(book, plan))
        );
        await log(book, { type: "book.file", file: "author-note.txt", message: "Saved author-note.txt." });
        await refreshProgress(book, expected);
      }
    }
    await setStage(book, "matter", "done", "Title page, copyright, dedication, also-by and author note ready");
  }

  /* 6. Metadata ----------------------------------------------------------- */
  if (ctx.cancelled) return finish(book, ctx, expected);
  const metaFiles = ["book-description.txt", "backend-keywords.txt", "book-categories.txt"];
  const metaPresent = [];
  let categoryLines = [];
  let descriptionLength = 0;
  for (const file of metaFiles) metaPresent.push(await exists(bookId, file));
  if (metaPresent.every(Boolean)) {
    await setStage(book, "metadata", "done", "Listing copy present");
  } else {
    await setStage(book, "metadata", "running", "Writing the Amazon listing");
    try {
      if (!(await exists(bookId, "book-description.txt"))) {
        await log(book, { type: "book.working", stage: "metadata", message: "Writing the book description (max 4,000 characters)…" });
        const raw = await ask(ctx, book, {
          system: "You are a direct-response copywriter for books. You write listing copy that sells without hype or spoilers.",
          user: P.descriptionPrompt(book, plan),
          temperature: 0.7,
          numPredict: 1900,
          numCtx: 8192,
          label: "Book description",
        });
        const description = P.capDescription(raw);
        descriptionLength = description.length;
        await writeBookFile(bookId, "book-description.txt", description);
        await log(book, {
          type: "book.file",
          file: "book-description.txt",
          message: `Saved book-description.txt (${description.length.toLocaleString()}/4,000 characters).`,
        });
        await refreshProgress(book, expected);
      }

      if (!(await exists(bookId, "backend-keywords.txt"))) {
        await log(book, { type: "book.working", stage: "metadata", message: "Choosing 7 backend keywords…" });
        let keywords = P.parseKeywords(
          await ask(ctx, book, {
            system: "You are a KDP metadata specialist. You follow Amazon's keyword rules exactly.",
            user: P.keywordsPrompt(book, plan),
            temperature: 0.5,
            numPredict: 500,
            numCtx: 4096,
            label: "Backend keywords",
          })
        );
        let keywordIssue = keywordProblem(keywords, book);
        if (keywordIssue) {
          await log(book, {
            type: "book.working",
            stage: "metadata",
            message: `Keyword list rejected — asking once more. ${keywordIssue}`,
          });
          keywords = P.parseKeywords(
            await ask(ctx, book, {
              system: "You are a KDP metadata specialist. Output only lines of keyword phrases.",
              user: `${P.keywordsPrompt(book, plan)}\n\nYour previous answer was rejected: ${keywordIssue}\n\nReturn exactly 7 plain search phrases, 2-5 words each, 50 characters or fewer, one per line. Do not name any book, author or competitor. No labels, no numbering.`,
              temperature: 0.4,
              numPredict: 400,
              numCtx: 4096,
              label: "Backend keywords retry",
            })
          );
          keywordIssue = keywordProblem(keywords, book);
        }
        if (keywordIssue) {
          // Keep the usable lines rather than writing a competitor name into the listing.
          const comparable = String(book.comparableTitle || "")
            .trim()
            .toLowerCase()
            .replace(/^(the|a|an)\s+/, "");
          keywords = keywords.filter(
            (line) =>
              !KEYWORD_BANNED.test(line) &&
              !(comparable.length >= 6 && line.toLowerCase().includes(comparable))
          );
          await log(book, { type: "book.warn", stage: "metadata", message: `Keyword warning: ${keywordIssue}` });
        }
        await writeBookFile(bookId, "backend-keywords.txt", keywords.join("\n"));
        await log(book, {
          type: "book.file",
          file: "backend-keywords.txt",
          message: `Saved backend-keywords.txt (${keywords.length} keywords).`,
        });
        await refreshProgress(book, expected);
      }

      if (!(await exists(bookId, "book-categories.txt"))) {
        await log(book, { type: "book.working", stage: "metadata", message: "Picking 3 current Amazon categories…" });
        let categories = P.parseCategories(
          await ask(ctx, book, {
            system: "You are a KDP metadata specialist. You know Amazon's live category tree and never use retired BISAC codes.",
            user: P.categoriesPrompt(book, plan),
            temperature: 0.4,
            numPredict: 400,
            numCtx: 8192,
            label: "Amazon categories",
          })
        );
        let problem = categoryProblem(categories);
        if (problem) {
          await log(book, {
            type: "book.working",
            stage: "metadata",
            message: `Category paths rejected — asking once more. ${problem}`,
          });
          categories = P.parseCategories(
            await ask(ctx, book, {
              system: "You are a KDP metadata specialist. Output only category browse paths that exist in Amazon's current tree.",
              user: `${P.categoriesPrompt(book, plan)}\n\nYour previous answer was rejected: ${problem}\n\nReturn exactly 3 full paths beginning "Books > " followed by one of the current top-level shelves. Do not use "Genre Fiction". One path per line, no other text.`,
              temperature: 0.3,
              numPredict: 300,
              numCtx: 8192,
              label: "Amazon categories retry",
            })
          );
          problem = categoryProblem(categories);
        }
        if (problem) {
          categories = fallbackCategories(book, plan);
          problem = categoryProblem(categories);
          await log(book, {
            type: "book.warn",
            stage: "metadata",
            message: `The model would not stay inside the verified list, so the pipeline chose the nearest current shelves: ${categories.join(
              " · "
            )}`,
          });
        }
        categories = canonicalCategories(categories);
        categoryLines = categories;
        await writeBookFile(bookId, "book-categories.txt", categories.join("\n"));
        await log(book, {
          type: "book.file",
          file: "book-categories.txt",
          message: `Saved book-categories.txt (${categories.length} categories${
            problem ? " — verify these in the KDP selector: one may be a legacy path" : " — verify in the KDP selector before publishing"
          }).`,
        });
        await refreshProgress(book, expected);
      }

      if (!descriptionLength) {
        try {
          descriptionLength = (await readBookFile(bookId, "book-description.txt")).length;
        } catch {
          descriptionLength = 0;
        }
      }
      if (!categoryLines.length) {
        try {
          categoryLines = P.parseCategories(await readBookFile(bookId, "book-categories.txt"));
        } catch {
          categoryLines = [];
        }
      }
      await writeBookFile(
        bookId,
        "publishing-checklist.md",
        publishingChecklist(book, plan, categoryLines, descriptionLength)
      );
      await setStage(book, "metadata", "done", "Description, keywords and categories ready — verify the paths in KDP");
    } catch (err) {
      if (ctx.cancelled) return finish(book, ctx, expected);
      await log(book, { type: "book.warn", stage: "metadata", message: `Listing stage failed: ${err.message || err}` });
      await setStage(book, "metadata", "failed", String(err.message || err));
    }
  }

  /* 7. Cover concepts ----------------------------------------------------- */
  if (ctx.cancelled) return finish(book, ctx, expected);
  if (await exists(bookId, "cover-prompts.txt")) {
    await setStage(book, "cover", "done", "Five cover directions present");
  } else {
    await setStage(book, "cover", "running", "Writing five front & back cover prompts");
    try {
      const cover = await ask(ctx, book, {
        system: "You are an art director for commercial fiction and nonfiction. You write image-generation prompts that work at thumbnail size.",
        user: P.coverPrompt(book, plan),
        temperature: 0.9,
        numPredict: 3200,
        numCtx: 8192,
        label: "Cover concepts",
      });
      await writeBookFile(bookId, "cover-prompts.txt", cover);
      await log(book, { type: "book.file", file: "cover-prompts.txt", message: "Saved cover-prompts.txt — 5 front & back concepts." });
      await refreshProgress(book, expected);
      await setStage(book, "cover", "done", "Five directions ready");
    } catch (err) {
      if (ctx.cancelled) return finish(book, ctx, expected);
      await setStage(book, "cover", "failed", String(err.message || err));
    }
  }

  return finish(book, ctx, expected);
}

async function countChapters(bookId, plan) {
  let count = 0;
  for (const chapter of plan.chapters) {
    if (await exists(bookId, P.chapterFileName(chapter.number))) count += 1;
  }
  return count;
}

async function writeRepetitionReport(book) {
  const plan = book.plan;
  if (!plan?.chapters?.length) return null;
  const chapters = [];
  for (const chapter of plan.chapters) {
    const file = P.chapterFileName(chapter.number);
    if (!(await exists(book.id, file))) continue;
    try {
      const raw = await readBookFile(book.id, file);
      const body = raw.split("\n").slice(2).join("\n").trim();
      if (body) chapters.push({ number: chapter.number, title: chapter.title, body });
    } catch {
      // Skip an unreadable draft; the rest of the report is still useful.
    }
  }
  if (!chapters.length) return null;
  const castWords = (plan.cast || [])
    .flatMap((person) => String(person.name || "").split(/\s+/))
    .map((word) => word.replace(/[^\p{L}'-]/gu, ""))
    .filter(Boolean);
  await writeBookFile(
    book.id,
    "repetition-report.md",
    R.repetitionReport(chapters, { title: plan.title || book.title, exclude: castWords })
  );
  return "repetition-report.md";
}

async function previousChapterText(bookId, plan, number) {  const earlier = plan.chapters
    .filter((chapter) => chapter.number < number)
    .sort((a, b) => b.number - a.number);
  for (const chapter of earlier) {
    if (!(await exists(bookId, P.chapterFileName(chapter.number)))) continue;
    try {
      const text = await readBookFile(bookId, P.chapterFileName(chapter.number));
      return text.split("\n").slice(2).join("\n").trim();
    } catch {
      // Try the chapter before it.
    }
  }
  return "";
}

async function finish(book, ctx, expected) {
  activeRuns.delete(book.id);
  const present = await refreshProgress(book, expected);
  const chapters = book.plan ? await countChapters(book.id, book.plan) : 0;
  if (ctx.cancelled) {
    book.status = "cancelled";
    book.error = null;
    for (const stage of book.stages) {
      if (stage.status === "running") {
        stage.status = "pending";
        stage.note = "Stopped";
      }
    }
  } else if (!chapters) {
    book.status = "failed";
    book.error =
      book.error ||
      "No chapters were written. Check the OpenRouter key and model, raise the response length if the model hit its limit, then build again.";
    const stage = book.stages.find((item) => item.id === "chapters");
    if (stage) stage.status = "failed";
  } else {
    book.status = "completed";
    book.error = null;
    const report = await writeRepetitionReport(book);
    if (report) {
      await log(book, {
        type: "book.file",
        file: report,
        message: `Saved ${report} — phrases and sentences the book repeats, so the next chapter avoids them.`,
      });
    }
  }
  book.progress = present;
  book.finishedAt = now();
  book.updatedAt = now();
  await syncBookCampaign(book);
  await persist();
  await log(book, {
    type: ctx.cancelled ? "book.cancelled" : book.status === "completed" ? "book.completed" : "book.failed",
    message:
      book.status === "cancelled"
        ? `Build stopped. ${chapters} chapter${chapters === 1 ? "" : "s"} kept.`
        : book.status === "completed"
        ? `Book complete. ${chapters} chapter${chapters === 1 ? "" : "s"} written, plus front and back matter, the analyses, outline and listing files.`
        : book.error,
  });
}

/* ---------------------------------------------------------------- checklist */

function publishingChecklist(book, plan, categoryLines = [], descriptionLength = 0) {
  const categories = categoryLines;
  return `# KDP publishing checklist — ${plan.title}

Generated ${new Date().toLocaleString()}. Amazon changes its category tree and metadata rules; the KDP dashboard is the final authority. Verify everything there before you publish.

## Current KDP metadata rules
- You choose **3 categories per format** (ebook, paperback, hardcover are separate listings) directly from Amazon's store tree. BISAC codes and emailing KDP for extra categories were retired in 2023.
- Category availability differs by marketplace and format, and a new choice can take **up to 72 hours** to display.
- You have **7 backend keyword fields, 50 characters each**, one phrase per field.
- Keywords and categories must accurately describe the book. Amazon can move a book out of a category it considers inaccurate.

## Your listing copy
The description is in \`book-description.txt\` (${descriptionLength.toLocaleString()}/4,000 characters). The 7 keyword phrases are in \`backend-keywords.txt\`; the 3 recommended category paths are in \`book-categories.txt\`.

${categories.length ? `Categories to enter:\n${categories.map((line) => `- ${line}`).join("\n")}\n` : ""}${
    categoryProblem(categories)
      ? `**Verify these paths before publishing.** ${categoryProblem(
          categories
        )} Amazon changes its tree and this pipeline cannot see the live selector. If a path is missing, choose the nearest current shelf — for genre fiction that is usually the dedicated genre top level (for example Books > Romance or Books > Science Fiction & Fantasy).\n`
      : "Confirm all three paths in the KDP selector. If a path has moved, choose the nearest current shelf.\n"
  }
## Upload order
1. **eBook** — upload the manuscript (EPUB, or DOCX and let KDP convert), then the cover.
2. **Paperback** — upload an interior PDF and a cover PDF. Use the KDP template for your trim size; do not guess the spine width.
3. **Hardcover** — a separate listing with its own 3 categories and 7 keywords.

## Manuscript handoff
- The four analysis reports are \`book-strength.txt\`, \`discourse-analysis.txt\`, \`thematic-analysis.txt\` and \`structural-analysis.txt\`.
- The blueprint is \`book-outline.md\`.
- Front matter is \`title-page.txt\`, \`copyright.txt\`, \`dedication.txt\` and \`also-by.txt\`; import them before chapter one.
- Chapters are separate \`.txt\` files named \`chapter-one.txt\`${
    book.settings.chapters > 1 ? ` through \`chapter-${P.numberWord(book.settings.chapters)}.txt\`` : ""
  }, ready to import into Atticus in order.
- \`author-note.txt\` is back matter and goes after the final chapter.
- \`cover-prompts.txt\` holds 5 front & back art directions with space reserved for type.

## Before you hit publish
- [ ] Add the KDP-assigned ISBN to \`copyright.txt\` if you want it printed, and make the dedication and author note your own where needed.
- [ ] Read every chapter aloud once for rhythm and repeated openings.
- [ ] Confirm the chapter order and that no chapter opens with the same sentence shape.
- [ ] Check the description against Amazon's content guidelines. No review quotes you cannot verify, no claims about bestseller status.
- [ ] Enter 3 categories and 7 keywords per format, then check where the book actually lands after 72 hours.
- [ ] Match the cover to the genre promise at thumbnail size.
- [ ] Set the price, royalty and territory, and preview the Look Inside.
`;
}

/* -------------------------------------------------------------------- bundle */

export async function bookBundle(book) {
  const slug =
    String(book.plan?.title || book.title || "book")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "book";
  const folder = `${slug}-${book.id.slice(0, 8)}`;
  const files = await listBookFiles(book.id);
  const entries = [];
  for (const file of files) {
    try {
      entries.push({ name: `${folder}/${file.filename}`, data: await readBookFile(book.id, file.filename) });
    } catch {
      // A file removed mid-export should not fail the bundle.
    }
  }
  entries.push({
    name: `${folder}/book.json`,
    data: JSON.stringify(
      {
        id: book.id,
        title: book.title,
        subtitle: book.subtitle,
        author: book.author,
        backlist: book.backlist,
        genre: book.genre,
        kind: book.kind,
        specialists: book.specialists,
        campaignId: book.campaignId,
        topic: book.topic,
        settings: book.settings,
        plan: book.plan,
        status: book.status,
      },
      null,
      2
    ),
  });
  return { zip: createZip(entries), name: folder };
}
