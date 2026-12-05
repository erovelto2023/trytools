// Story Bible Builder: the author's canon — premise, world, cast, timeline,
// structure and chapter plan — stored as one project. The finished bible is
// handed to Book Studio, whose outline and chapter prompts treat it as canon.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { DATA_DIR } from "./store.js";
import { chat } from "./ai.js";
import { createBook, bookDir } from "./books.js";
import {
  ACT_BLOCKS,
  BIBLE_SCHEMA,
  PREMISE_FIELDS,
  QUESTION_INDEX,
  SNOWFLAKE_STEPS,
  STORY_BEATS,
  TOTAL_QUESTIONS,
} from "./bible-schema.js";

const BIBLES_FILE = path.join(DATA_DIR, "bibles.json");
const MAX_ANSWER = 4000;
const MAX_CAST = 40;
const MAX_TIMELINE = 200;
const MAX_CHAPTERS = 60;

let bibles = [];

const now = () => new Date().toISOString();
const fail = (status, message) => Object.assign(new Error(message), { status });
const clean = (value, max = MAX_ANSWER) => String(value ?? "").trim().slice(0, max);
const id = () => crypto.randomUUID();
const clip = (value, max) => {
  const text = String(value || "").trim();
  return text.length <= max ? text : `${text.slice(0, max)}…`;
};

const PREMISE_IDS = new Set(PREMISE_FIELDS.map((field) => field.id));
const BEAT_IDS = new Set(STORY_BEATS.map((beat) => beat.id));
const ACT_IDS = new Set(ACT_BLOCKS.flatMap((block) => block.items.map((item) => item.id)));
const SNOWFLAKE_IDS = new Set(SNOWFLAKE_STEPS.map((step) => step.id));

const answerMap = (input, allowed) => {
  const out = {};
  if (!input || typeof input !== "object") return out;
  for (const [key, value] of Object.entries(input)) {
    if (!allowed.has(key)) continue;
    const text = clean(value);
    if (text) out[key] = text;
  }
  return out;
};

function normaliseCast(input) {
  const rows = Array.isArray(input) ? input : [];
  return rows
    .map((row) => ({
      id: /^[a-zA-Z0-9-]{6,80}$/.test(String(row?.id || "")) ? String(row.id) : id(),
      name: clean(row?.name, 120),
      age: clean(row?.age, 40),
      role: clean(row?.role, 240),
      want: clean(row?.want, 600),
      flaw: clean(row?.flaw, 600),
      secret: clean(row?.secret, 600),
      arc: clean(row?.arc, 600),
    }))
    .filter((row) => row.name || row.role || row.want || row.flaw || row.secret || row.arc)
    .slice(0, MAX_CAST);
}

function normaliseChapters(input) {
  const rows = Array.isArray(input) ? input : [];
  return rows
    .map((row) => ({
      id: /^[a-zA-Z0-9-]{6,80}$/.test(String(row?.id || "")) ? String(row.id) : id(),
      title: clean(row?.title, 200),
      summary: clean(row?.summary, 2000),
    }))
    .slice(0, MAX_CHAPTERS);
}

function normaliseTimeline(input) {
  const rows = Array.isArray(input) ? input : [];
  return rows
    .map((row) => ({
      id: /^[a-zA-Z0-9-]{6,80}$/.test(String(row?.id || "")) ? String(row.id) : id(),
      date: clean(row?.date, 80),
      day: clean(row?.day, 40),
      events: clean(row?.events, 2000),
    }))
    .slice(0, MAX_TIMELINE);
}

function normalise(raw = {}) {
  return {
    id: /^[a-zA-Z0-9-]{6,80}$/.test(String(raw.id || "")) ? String(raw.id) : id(),
    title: clean(raw.title, 180) || "Untitled bible",
    author: clean(raw.author, 140),
    kind: raw.kind === "nonfiction" ? "nonfiction" : "fiction",
    genre: clean(raw.genre, 160),
    audience: clean(raw.audience, 800),
    logline: clean(raw.logline, 600),
    pov: clean(raw.pov, 120),
    tense: clean(raw.tense, 60),
    themes: clean(raw.themes, 1200),
    styleGuide: clean(raw.styleGuide, 6000),
    storySummary: clean(raw.storySummary, 8000),
    notes: clean(raw.notes, 4000),
    premise: answerMap(raw.premise, PREMISE_IDS),
    world: answerMap(raw.world, new Set(QUESTION_INDEX.keys())),
    cast: normaliseCast(raw.cast),
    timeline: normaliseTimeline(raw.timeline),
    acts: answerMap(raw.acts, ACT_IDS),
    beats: answerMap(raw.beats, BEAT_IDS),
    snowflake: answerMap(raw.snowflake, SNOWFLAKE_IDS),
    chapters: normaliseChapters(raw.chapters),
    bookId: raw.bookId ? String(raw.bookId) : null,
    createdAt: raw.createdAt || now(),
    updatedAt: raw.updatedAt || now(),
  };
}

async function persist() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${BIBLES_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(bibles, null, 2));
  await fs.rename(tmp, BIBLES_FILE);
}

export async function initBibles() {
  try {
    const parsed = JSON.parse(await fs.readFile(BIBLES_FILE, "utf8"));
    bibles = Array.isArray(parsed) ? parsed.map(normalise) : [];
  } catch {
    bibles = [];
  }
}

/* ------------------------------------------------------------------ progress */

export function bibleProgress(bible) {
  const premiseFilled = PREMISE_FIELDS.filter((field) => bible.premise[field.id]).length;
  const worldStarted = BIBLE_SCHEMA.filter((section) =>
    section.questions.some((question) => bible.world[question.id])
  ).length;
  const beatsFilled = STORY_BEATS.filter((beat) => bible.beats[beat.id]).length;
  const chaptersReady = bible.chapters.filter((chapter) => chapter.title || chapter.summary).length;
  const castReady = bible.cast.filter((row) => row.name).length;

  const parts = [
    { weight: 0.3, ratio: premiseFilled / PREMISE_FIELDS.length, done: premiseFilled === PREMISE_FIELDS.length, label: "Premise" },
    { weight: 0.25, ratio: worldStarted / BIBLE_SCHEMA.length, done: worldStarted === BIBLE_SCHEMA.length, label: "World" },
    { weight: 0.15, ratio: Math.min(1, castReady / 3), done: castReady >= 3, label: "Cast" },
    { weight: 0.2, ratio: beatsFilled / STORY_BEATS.length, done: beatsFilled === STORY_BEATS.length, label: "Structure" },
    { weight: 0.1, ratio: Math.min(1, chaptersReady / 3), done: chaptersReady > 0, label: "Chapters" },
  ];
  return {
    percent: Math.round(parts.reduce((sum, part) => sum + part.weight * Math.min(1, part.ratio), 0) * 100),
    missing: parts.filter((part) => !part.done).map((part) => part.label),
    answered: Object.keys(bible.world).length,
    questions: TOTAL_QUESTIONS,
    cast: castReady,
    beats: beatsFilled,
    chapters: chaptersReady,
  };
}

export function listBibles() {
  return [...bibles]
    .map((bible) => ({
      id: bible.id,
      title: bible.title,
      author: bible.author,
      genre: bible.genre,
      logline: bible.logline,
      bookId: bible.bookId,
      chapters: bible.chapters.length,
      cast: bible.cast.length,
      progress: bibleProgress(bible),
      updatedAt: bible.updatedAt,
    }))
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export const getBible = (bibleId) => bibles.find((bible) => bible.id === bibleId) || null;

export async function createBible(body = {}) {
  const title = clean(body.title, 180);
  if (!title) throw fail(400, "Give the bible a working title.");
  const bible = normalise({
    ...body,
    id: id(),
    title,
    createdAt: now(),
    updatedAt: now(),
  });
  bibles.push(bible);
  await persist();
  return bible;
}

export function bibleClient(bible) {
  return { ...bible, progress: bibleProgress(bible) };
}

export async function updateBible(bibleId, body = {}) {
  const index = bibles.findIndex((bible) => bible.id === bibleId);
  if (index === -1) throw fail(404, "Bible not found.");
  const merged = normalise({ ...bibles[index], ...body, id: bibleId, updatedAt: now() });
  merged.createdAt = bibles[index].createdAt;
  bibles[index] = merged;
  await persist();
  return bibleClient(merged);
}

export async function deleteBible(bibleId) {
  const before = bibles.length;
  bibles = bibles.filter((bible) => bible.id !== bibleId);
  if (bibles.length === before) return false;
  await persist();
  return true;
}

/* ------------------------------------------------------------------ markdown */

export function bibleMarkdown(bible) {
  const out = [`# ${bible.title}`];
  if (bible.logline) out.push("", `*${bible.logline}*`);
  const facts = [
    bible.author ? `**Author:** ${bible.author}` : "",
    bible.genre ? `**Genre:** ${bible.genre}` : "",
    bible.audience ? `**Audience:** ${bible.audience}` : "",
    bible.pov ? `**Point of view:** ${bible.pov}` : "",
    bible.tense ? `**Tense:** ${bible.tense}` : "",
  ].filter(Boolean);
  if (facts.length) out.push("", facts.join("  \n"));

  const premise = PREMISE_FIELDS.filter((field) => bible.premise[field.id]);
  if (premise.length) {
    out.push("", "## Premise", "");
    for (const field of premise) out.push(`- **${field.label}:** ${bible.premise[field.id]}`);
  }

  const beats = STORY_BEATS.filter((beat) => bible.beats[beat.id]);
  if (beats.length) {
    out.push("", "## Fifteen story beats", "");
    for (const beat of beats) out.push(`${beat.n}. **${beat.label}** — ${bible.beats[beat.id]}`);
  }

  const acts = ACT_BLOCKS.map((block) => ({
    block,
    items: block.items.filter((item) => bible.acts[item.id]),
  })).filter((entry) => entry.items.length);
  if (acts.length) {
    out.push("", "## Three-act structure", "");
    for (const { block, items } of acts) {
      out.push(`### ${block.label}`, "");
      for (const item of items) out.push(`- **${item.label}:** ${bible.acts[item.id]}`);
      out.push("");
    }
  }

  if (bible.world && Object.keys(bible.world).length) {
    out.push("", "## World", "");
    for (const section of BIBLE_SCHEMA) {
      const answered = section.questions.filter((question) => bible.world[question.id]);
      if (!answered.length) continue;
      out.push(`### ${section.label}`, "");
      let group = "";
      for (const question of answered) {
        if (question.group !== group) {
          group = question.group;
          out.push(`#### ${group}`, "");
        }
        out.push(`- **${question.text}** ${bible.world[question.id]}`);
      }
      out.push("");
    }
  }

  const cast = bible.cast.filter((row) => row.name);
  if (cast.length) {
    out.push("", "## Cast", "", "| Name | Age | Role | Wants | Flaw | Secret or cost | Arc |", "| --- | --- | --- | --- | --- | --- | --- |");
    for (const row of cast) {
      out.push(
        `| ${row.name} | ${row.age || "—"} | ${row.role || "—"} | ${row.want || "—"} | ${row.flaw || "—"} | ${
          row.secret || "—"
        } | ${row.arc || "—"} |`
      );
    }
  }

  const timeline = bible.timeline.filter((row) => row.date || row.events);
  if (timeline.length) {
    out.push("", "## Timeline", "", "| Date | Day | Events |", "| --- | --- | --- |");
    for (const row of timeline) {
      out.push(`| ${row.date || "—"} | ${row.day || "—"} | ${String(row.events || "—").replace(/\n/g, "<br>")} |`);
    }
  }

  if (bible.storySummary) out.push("", "## Story summary", "", bible.storySummary);

  const chapters = bible.chapters.filter((chapter) => chapter.title || chapter.summary);
  if (chapters.length) {
    out.push("", "## Chapter & scene breakdown", "");
    chapters.forEach((chapter, index) => {
      out.push(`### Chapter ${index + 1}${chapter.title ? ` — ${chapter.title}` : ""}`, "");
      if (chapter.summary) out.push(chapter.summary, "");
    });
  }

  if (bible.themes) out.push("", "## Themes", "", bible.themes);
  if (bible.styleGuide) out.push("", "## Voice & style guide", "", bible.styleGuide);
  if (bible.notes) out.push("", "## Notes", "", bible.notes);

  return `${out.join("\n").replace(/\n{3,}/g, "\n\n")}\n`;
}

// The seed text a Book Studio project receives as its topic.
function bibleTopic(bible) {
  const parts = [
    bible.logline,
    bible.premise.situation,
    bible.premise.inciting,
    bible.premise.conflict,
    bible.premise.stakes,
    bible.premise.choice,
    bible.themes ? `Themes: ${bible.themes}` : "",
    bible.cast.length ? `Central cast: ${bible.cast.filter((c) => c.name).map((c) => `${c.name} (${c.role || "role"})`).join("; ")}` : "",
    bible.storySummary,
  ];
  return parts.filter(Boolean).join("\n\n").slice(0, 12000) || bible.title;
}

/* ---------------------------------------------------------------- AI drafting */

const extractJson = (raw) => {
  const text = String(raw || "").replace(/```[a-z]*/gi, "");
  const starts = [text.indexOf("["), text.indexOf("{")].filter((index) => index !== -1);
  if (!starts.length) return null;
  const start = Math.min(...starts);
  const end = Math.max(text.lastIndexOf("]"), text.lastIndexOf("}"));
  if (end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
};

// Numbered question block + "answer with [{n, a}]" is far more reliable from a
// local model than asking it to invent JSON keys.
function numberedPrompt({ intro, items, shape, tone }) {
  const lines = items.map((item, index) => `${index + 1}. ${item}`).join("\n");
  return `${intro}\n\n${lines}\n\n${tone ? `${tone}\n\n` : ""}Reply with JSON only — no prose, no code fence — in this exact shape:\n${shape}`;
}

function canon(bible) {
  const parts = [`TITLE: ${bible.title}`];
  if (bible.author) parts.push(`AUTHOR: ${bible.author}`);
  parts.push(`TYPE: ${bible.kind === "nonfiction" ? "Nonfiction" : "Fiction"}`);
  if (bible.genre) parts.push(`GENRE: ${bible.genre}`);
  if (bible.audience) parts.push(`AUDIENCE: ${bible.audience}`);
  if (bible.logline) parts.push(`LOGLINE: ${bible.logline}`);
  if (bible.pov) parts.push(`POINT OF VIEW: ${bible.pov}`);
  if (bible.tense) parts.push(`TENSE: ${bible.tense}`);

  const premise = PREMISE_FIELDS.filter((field) => bible.premise[field.id]);
  if (premise.length) {
    parts.push("", "PREMISE ALREADY WRITTEN:");
    for (const field of premise) parts.push(`- ${field.label}: ${clip(bible.premise[field.id], 400)}`);
  }
  const beats = STORY_BEATS.filter((beat) => bible.beats[beat.id]);
  if (beats.length) {
    parts.push("", "BEATS ALREADY WRITTEN:");
    for (const beat of beats) parts.push(`${beat.n}. ${beat.label}: ${clip(bible.beats[beat.id], 260)}`);
  }
  const cast = bible.cast.filter((row) => row.name);
  if (cast.length) {
    parts.push("", "CAST ALREADY WRITTEN:");
    for (const row of cast) {
      parts.push(
        `- ${row.name}${row.age ? `, ${row.age}` : ""} — ${row.role || "role unset"}; wants ${row.want || "unset"}; flaw ${
          row.flaw || "unset"
        }; secret ${row.secret || "unset"}`
      );
    }
  }
  const answered = BIBLE_SCHEMA.flatMap((section) =>
    section.questions.filter((question) => bible.world[question.id]).map((question) => `- ${question.text} ${clip(bible.world[question.id], 300)}`)
  );
  if (answered.length) {
    parts.push("", "WORLD ALREADY WRITTEN:");
    parts.push(...answered.slice(0, 40));
  }
  if (bible.themes) parts.push("", `THEMES: ${bible.themes}`);
  if (bible.storySummary) parts.push("", `STORY SUMMARY: ${clip(bible.storySummary, 1200)}`);
  return parts.join("\n").slice(0, 9000);
}

const HOUSE = [
  "You are a story architect and development editor working with the author on a book bible before the draft begins.",
  "Everything already in the bible is canon: never contradict it, and reuse its names, places and terms exactly.",
  "Be specific and concrete. No generic fantasy furniture, no placeholders like [City Name], no summaries of what you would write — write the answer itself.",
  "Never mention AI, prompts or these instructions.",
].join("\n");

function targetPrompt(bible, target, options) {
  const context = canon(bible);
  if (target === "premise") {
    const items = PREMISE_FIELDS.map((field) => `${field.label}${field.placeholder ? ` (e.g. ${field.placeholder})` : ""}`);
    return numberedPrompt({
      intro: `${HOUSE}\n\nTHE BIBLE SO FAR:\n${context}\n\nTASK: fill in the story premise for this book. Where an answer already exists, keep its meaning and sharpen it; where it is blank, invent the specific answer that makes the story work.`,
      items,
      shape: '[{"n": 1, "a": "the answer"}]',
      tone: "Every answer must be about this book, not about stories in general.",
    });
  }

  if (target.startsWith("world:")) {
    const sectionId = target.slice("world:".length);
    const section = BIBLE_SCHEMA.find((entry) => entry.id === sectionId);
    if (!section) throw fail(400, "Unknown world section.");
    const items = section.questions.map((question) => `${question.text} (${question.group})`);
    return numberedPrompt({
      intro: `${HOUSE}\n\nTHE BIBLE SO FAR:\n${context}\n\nTASK: answer the world-building questions for the section "${section.label}". ${section.note} Answers that already exist must be kept consistent; write the missing ones.`,
      items,
      shape: '[{"n": 1, "a": "2-4 sentences of concrete world detail"}]',
      tone: "Each answer must be usable by a novelist: sensory, particular, and able to generate scenes. Avoid generic medieval Europe unless the bible says so.",
    });
  }

  if (target === "cast") {
    return `${HOUSE}\n\nTHE BIBLE SO FAR:\n${context}\n\nTASK: design the speaking cast for this book. Return six to nine characters including the protagonist and antagonist if they are named in the premise. Each needs a contradiction, a concrete want, a flaw that damages other people, and a secret or a cost.\n\nDo not repeat a character already in the cast list; add to it.\n\nReply with JSON only:\n[{"name": "...", "age": "...", "role": "...", "want": "...", "flaw": "...", "secret": "...", "arc": "from X to Y"}]`;
  }

  if (target === "structure") {
    return numberedPrompt({
      intro: `${HOUSE}\n\nTHE BIBLE SO FAR:\n${context}\n\nTASK: lay out the fifteen story beats for this book. One or two sentences each, specific to this story, escalating from beat to beat.`,
      items: STORY_BEATS.map((beat) => `${beat.label} — ${beat.hint}`),
      shape: '[{"n": 1, "a": "what happens in this beat"}]',
    });
  }

  if (target === "chapters") {
    const count = Math.max(3, Math.min(40, Number(options?.count) || bible.chapters.length || 12));
    return `${HOUSE}\n\nTHE BIBLE SO FAR:\n${context}\n\nTASK: break this book into exactly ${count} chapters that cover the whole story, beginning to end. Each chapter gets a short title and a summary of 2-4 sentences: what happens, what changes, and the turn that launches the next chapter. No chapter may repeat the shape of another, and the last chapter must resolve the central question.\n\nReply with JSON only:\n[{"title": "...", "summary": "..."}]`;
  }

  if (target === "voice") {
    return `${HOUSE}\n\nTHE BIBLE SO FAR:\n${context}\n\nTASK: write the voice section for this bible: a logline under 35 words, four themes as a list, the point of view and tense that suit this story, and a style guide of 250-400 words the ghostwriter can follow — voice, sentence rhythm, diction, dialogue rules, description density, how scenes end, plus 6-8 specific banned phrases or habits.\n\nReply with JSON only:\n{"logline": "...", "themes": ["...", "..."], "pov": "...", "tense": "...", "styleGuide": "..."}`;
  }

  throw fail(400, "Unknown draft target.");
}

const castFrom = (rows) =>
  (Array.isArray(rows) ? rows : [])
    .map((row) => ({
      name: clean(row?.name, 120),
      age: clean(row?.age, 40),
      role: clean(row?.role, 240),
      want: clean(row?.want, 600),
      flaw: clean(row?.flaw, 600),
      secret: clean(row?.secret, 600),
      arc: clean(row?.arc, 600),
    }))
    .filter((row) => row.name);

export async function draftBible(bibleId, options = {}) {
  const bible = getBible(bibleId);
  if (!bible) throw fail(404, "Bible not found.");
  const target = clean(options.target, 80);
  if (!target) throw fail(400, "Choose what to draft.");
  const model = clean(options.model, 120) || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";
  const prompt = targetPrompt(bible, target, options);

  let raw;
  try {
    raw = await chat({
      model,
      messages: [
        { role: "system", content: "You write story bibles for novelists. You answer in the exact format requested." },
        { role: "user", content: prompt },
      ],
      temperature: 0.8,
      numPredict: target === "chapters" ? 2600 : target === "voice" ? 1800 : 2200,
      numCtx: 12288,
      signal: AbortSignal.timeout(600000),
    });
  } catch (err) {
    throw fail(502, `The local model could not draft this section: ${err.message}`);
  }

  const data = extractJson(raw);
  if (!data) throw fail(502, "The local model's answer was not usable. Try again, or pick another model.");

  if (target === "premise") {
    const values = {};
    PREMISE_FIELDS.forEach((field, index) => {
      const hit = (Array.isArray(data) ? data : []).find((row) => Number(row?.n) === index + 1);
      const text = clean(hit?.a, 1200);
      if (text) values[field.id] = text;
    });
    return { target, model, values };
  }

  if (target.startsWith("world:")) {
    const section = BIBLE_SCHEMA.find((entry) => entry.id === target.slice("world:".length));
    const values = {};
    section.questions.forEach((question, index) => {
      const hit = (Array.isArray(data) ? data : []).find((row) => Number(row?.n) === index + 1);
      const text = clean(hit?.a, 1200);
      if (text) values[question.id] = text;
    });
    return { target, model, values };
  }

  if (target === "structure") {
    const values = {};
    STORY_BEATS.forEach((beat, index) => {
      const hit = (Array.isArray(data) ? data : []).find((row) => Number(row?.n) === index + 1);
      const text = clean(hit?.a, 900);
      if (text) values[beat.id] = text;
    });
    return { target, model, values };
  }

  if (target === "cast") {
    const cast = castFrom(data);
    if (!cast.length) throw fail(502, "The model returned no characters. Try again.");
    return { target, model, cast };
  }

  if (target === "chapters") {
    const chapters = (Array.isArray(data) ? data : [])
      .map((row) => ({ title: clean(row?.title, 200), summary: clean(row?.summary, 1500) }))
      .filter((row) => row.title || row.summary);
    if (!chapters.length) throw fail(502, "The model returned no chapters. Try again.");
    return { target, model, chapters };
  }

  const voice = {
    logline: clean(data.logline, 600),
    themes: Array.isArray(data.themes) ? data.themes.map((theme) => clean(theme, 160)).filter(Boolean).join("\n") : clean(data.themes, 800),
    pov: clean(data.pov, 120),
    tense: clean(data.tense, 60),
    styleGuide: clean(data.styleGuide, 6000),
  };
  if (!voice.styleGuide && !voice.logline) throw fail(502, "The model returned no voice section. Try again.");
  return { target, model, voice };
}

/* ------------------------------------------------------------- to Book Studio */

const clampInt = (value, fallback, min, max) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
};

export async function bibleToBook(bibleId, options = {}) {
  const bible = getBible(bibleId);
  if (!bible) throw fail(404, "Bible not found.");
  // A bible can seed more than one book; remember the latest and say so.
  const previous = bible.bookId && !options.force ? bible.bookId : null;
  const chapters = bible.chapters.filter((chapter) => chapter.title || chapter.summary);
  const markdown = bibleMarkdown(bible);
  const book = await createBook({
    title: bible.title,
    subtitle: clean(options.subtitle, 220),
    author: bible.author,
    kind: bible.kind,
    genre: bible.genre,
    audience: bible.audience,
    topic: bibleTopic(bible),
    bible: markdown,
    bibleId: bible.id,
    settings: {
      chapters: clampInt(chapters.length || options.chapters, 12, 1, 40),
      wordsPerChapter: clampInt(options.wordsPerChapter, 2000, 400, 6000),
      pov: bible.pov || "Third person limited",
      tense: bible.tense || "Past",
      style: bible.styleGuide,
      mustInclude: bible.storySummary,
      model: clean(options.model, 120),
      temperature: 0.8,
    },
  });

  await fs.mkdir(bookDir(book.id), { recursive: true });
  await fs.writeFile(path.join(bookDir(book.id), "bible.md"), markdown, "utf8");

  bible.bookId = book.id;
  bible.updatedAt = now();
  await persist();

  return { book, bible: bibleClient(bible), existing: previous };
}

export const BIBLE_META = {
  premise: PREMISE_FIELDS,
  sections: BIBLE_SCHEMA,
  beats: STORY_BEATS,
  acts: ACT_BLOCKS,
  snowflake: SNOWFLAKE_STEPS,
  totalQuestions: TOTAL_QUESTIONS,
};
