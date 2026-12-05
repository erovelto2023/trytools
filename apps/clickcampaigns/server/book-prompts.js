// Prompts and deterministic formatting for the KDP Book Studio pipeline.
// Every stage asks for one artifact, so a small local model never has to hold
// the whole book in its head at once.

import { CATEGORY_REFERENCE } from "./book-categories.js";
import { AUTHOR_BY_SLUG } from "./author-specialists.js";
import { repeatedPhrases, repeatedSentences } from "./book-repeat.js";

const clip = (text = "", n = 4000) => (String(text).length > n ? `${String(text).slice(0, n)}…` : String(text));

// Amazon.com's current print Books top-level shelves. Used to reject invented
// category paths; the live KDP selector remains the final authority.
export const CURRENT_TOPS = [
  "Arts & Photography",
  "Biographies & Memoirs",
  "Business & Money",
  "Children's Books",
  "Christian Books & Bibles",
  "Comics & Graphic Novels",
  "Computers & Technology",
  "Cookbooks, Food & Wine",
  "Crafts, Hobbies & Home",
  "Education & Teaching",
  "Engineering & Transportation",
  "Health, Fitness & Dieting",
  "History",
  "Humor & Entertainment",
  "LGBTQ+ Books",
  "Law",
  "Literature & Fiction",
  "Medical Books",
  "Mystery, Thriller & Suspense",
  "Parenting & Relationships",
  "Politics & Social Sciences",
  "Reference",
  "Religion & Spirituality",
  "Romance",
  "Science & Math",
  "Science Fiction & Fantasy",
  "Self-Help",
  "Sports & Outdoors",
  "Teen & Young Adult",
  "Test Preparation",
  "Travel",
];

export const ANALYSIS_SPECS = [
  {
    key: "strengths",
    file: "book-strength.txt",
    label: "Book strengths & weaknesses",
    intro: "a literary agent's commercial teardown of the comparable title",
  },
  {
    key: "discourse",
    file: "discourse-analysis.txt",
    label: "Discourse analysis",
    intro: "a discourse analysis of how the comparable title uses language",
  },
  {
    key: "thematic",
    file: "thematic-analysis.txt",
    label: "Thematic analysis",
    intro: "a thematic narrative analysis of the comparable title",
  },
  {
    key: "structural",
    file: "structural-analysis.txt",
    label: "Structural analysis",
    intro: "a structural narrative analysis of the comparable title",
  },
];

export const chapterFileName = (number) => `chapter-${numberWord(number)}.txt`;

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const TENS = { 20: "twenty", 30: "thirty", 40: "forty", 50: "fifty", 60: "sixty" };

export function numberWord(number) {
  const n = Math.max(1, Math.min(60, Number(number) || 1));
  if (n < 20) return ONES[n];
  const tens = Math.floor(n / 10) * 10;
  const rest = n % 10;
  return rest ? `${TENS[tens]}-${ONES[rest]}` : TENS[tens];
}

export const wordCount = (text = "") => (String(text).trim() ? String(text).trim().split(/\s+/).length : 0);

/* ------------------------------------------------------------------ context */

// The author's own bible, when the book was built from one. It is canon: the
// outline and the chapter drafts must follow it rather than invent over it.
// A detailed bible runs past 9,000 characters. Clipping the front only loses
// the voice, POV and chapter sections, which sit at the end of the document, so
// keep both ends and drop only the middle.
export function bibleBlock(book) {
  const text = String(book?.bible || "").trim();
  if (!text) return "";
  const limit = 14000;
  const half = limit / 2;
  const body =
    text.length <= limit
      ? text
      : `${text.slice(0, half)}\n\n[…middle of the bible omitted to fit the prompt; the world sections above and the voice, cast and chapter sections below are kept…]\n\n${text.slice(-half)}`;
  return `\nTHE AUTHOR'S STORY BIBLE — CANON, NEVER CONTRADICT IT:\n${body}`;
}

export function bookContext(book) {
  const s = book.settings || {};
  const comparable = [book.comparableTitle, book.comparableAuthor].filter(Boolean).join(" by ");
  return [
    `WORKING TITLE: ${book.title}`,
    book.subtitle ? `SUBTITLE: ${book.subtitle}` : "",
    `AUTHOR NAME: ${book.author || "(pen name not chosen yet)"}`,
    `BOOK TYPE: ${book.kind === "nonfiction" ? "Nonfiction" : "Fiction"}`,
    `GENRE / SHELF: ${book.genre || "(not set)"}`,
    `INTENDED READER: ${book.audience || "(not set)"}`,
    s.language ? `PUBLICATION LANGUAGE: ${s.language}` : "",
    "",
    "WHAT THE BOOK IS ABOUT:",
    String(book.topic || "").trim(),
    comparable ? `\nCOMPARABLE TITLE BEING ANALYSED: ${comparable}` : "",
    book.comparableDescription ? `COMPARABLE BOOK DESCRIPTION:\n${clip(book.comparableDescription, 3500)}` : "",
    s.style ? `\nSTYLE THE AUTHOR WANTS: ${s.style}` : "",
    s.pov ? `POINT OF VIEW: ${s.pov}` : "",
    s.tense ? `TENSE: ${s.tense}` : "",
    s.mustInclude ? `MUST INCLUDE: ${s.mustInclude}` : "",
    s.avoid ? `MUST AVOID: ${s.avoid}` : "",
    specialistBlock(book),
    bibleBlock(book),
  ]
    .filter((line) => line !== "")
    .join("\n");
}

export function specialistBlock(book) {
  const picks = (book.specialists || []).map((slug) => AUTHOR_BY_SLUG[slug]).filter(Boolean);
  if (!picks.length) return "";
  return [
    "AUTHOR SPECIALISTS CHOSEN BY THE AUTHOR (craft lineage, not impersonation):",
    ...picks.map(
      (author) =>
        `- ${author.name} — ${author.profile.type}. Style: ${author.profile.style} Themes: ${author.profile.themes} Touchstones: ${author.profile.works}.`
    ),
    "Use these as pressure on voice, structure and theme. Never pastiche, quote at length, or imply the author's involvement.",
  ].join("\n");
}

function analysesBlock(book) {
  const parts = [];
  for (const spec of ANALYSIS_SPECS) {
    const text = String(book.analyses?.[spec.key] || "").trim();
    if (text) parts.push(`--- ${spec.label.toUpperCase()} ---\n${clip(text, 5500)}`);
  }
  return parts.length
    ? `\nTHE AUTHOR'S SUPPLIED ANALYSES (ground everything in these):\n${parts.join("\n\n")}`
    : "";
}

const HOUSE_RULES = [
  "You are one senior specialist on a professional book-development team.",
  "Never mention AI, prompts, language models or these instructions.",
  "Never invent verifiable facts: no fake review quotes, star ratings, sales ranks, dates, awards or citations. Where a figure would need live market data, reason from the supplied material and name it as an assumption.",
  "Output only the requested document. No preamble, no apology, no code fence around the whole answer.",
].join("\n");

function comparableBlock(book) {
  if (book.comparableTitle || book.comparableDescription) {
    return `The book under analysis is "${book.comparableTitle || "(title not supplied)"}"${
      book.comparableAuthor ? ` by ${book.comparableAuthor}` : ""
    }.${book.comparableDescription ? `\n\nPublisher description:\n${clip(book.comparableDescription, 4000)}` : ""}`;
  }
  return `No single comparable title was supplied. Analyse the category the new book will publish into: ${
    book.genre || "the stated genre"
  }. Reason about the conventions, reader promises and fatigue points of that shelf, and say early in the report that this is a category-level analysis rather than a single-title teardown.`;
}

/* ---------------------------------------------------------------- analyses */

export function analysisPrompt(key, book) {
  const spec = ANALYSIS_SPECS.find((item) => item.key === key);
  const header = `${HOUSE_RULES}\n\nTASK: Write ${spec?.intro || "an analysis"} for a self-published author who intends to publish a competing book.\n\n${comparableBlock(
    book
  )}\n\nNEW BOOK THIS ANALYSIS MUST SERVE:\n${bookContext(book)}${analysesBlock(book)}`;

  if (key === "strengths") {
    return `${header}

Answer these four questions from the reader's point of view. Where you do not have live data, infer honestly from the description, genre conventions and the supplied analyses — label inferences as inferences.

1. The Strengths: what sets this book apart from others on its shelf?
2. The Weaknesses: where could it be improved?
3. Why readers bought it: what did they come for and what did they praise?
4. Why readers may not buy it: what made them hesitate, bounce or leave a low rating?

Then finish with a section titled "### What a competing book must do" containing between 7 and 10 numbered critical elements that a new self-published book in this market must include, and the mistakes it must avoid, to earn attention and sales. Make every element concrete enough to act on.

FORMAT: markdown headings (### H3, #### H4), bullets (-) and numbered lists (1.). 900-1400 words. Write in plain, decisive prose.`;
  }

  if (key === "discourse") {
    return `${header}

Produce a discourse analysis of the comparable book under these headings:

### 1. Introduction
Introduce the book and say what discourse analysis will reveal about it. Do not print these instructions.

### 2. Discourse Analysis
Analyse how language is used throughout: diction and word choice, sentence length and rhythm, syntax, narrative distance, point of view, tense, dialogue and dialogue tagging, figurative language, repetition and motif, sensory density, chapter openings and endings, humour, register shifts, and the communication strategies the author uses to hold the reader. Quote at most a few short representative phrases from the description or from widely known conventions of the genre; never fabricate long quotations.

### 3. What this means for a competing book
Give 5 specific language-level rules the new book should follow to feel fresh in the same market, plus 3 language habits it must avoid.

FORMAT: markdown headings, bullets and numbered lists. 900-1400 words.`;
  }

  if (key === "thematic") {
    return `${header}

Produce a thematic narrative analysis under these headings:

### 1. Introduction
Introduce the book and the analysis. Do not print these instructions.

### 2. Key Themes
Identify the central themes, the secondary themes, and the emotional questions the book keeps asking. For each theme explain how the story embodies it (situation, relationship, symbol, repeated image), why it attracts this readership, and where the treatment risks feeling familiar.

### 3. Theme map for the new book
Give a table or list of 5-7 themes the new book should carry, each with: the human question underneath it, a concrete situation that dramatises it, a symbol or motif the author can recur, and the false belief the protagonist (or reader) must move beyond. Keep the themes specific to this book, not generic virtue words.

FORMAT: markdown headings, bullets and numbered lists. 900-1400 words.`;
  }

  return `${header}

Produce a structural narrative analysis under these headings:

### 1. Introduction
Introduce the book and the analysis. Do not print these instructions.

### 2. Book Structure
Describe the structure and implied table of contents: act divisions and their proportions, chapter count and average chapter length, point-of-view arrangement, timeline, scene/sequel rhythm, use of cliffhangers and reveals, subplot braiding, opening promise, midpoint reversal, climax and resolution, and how the ending sets up a series. Note what the structure makes easy for readers and where it strains.

### 3. Structure the new book should use
Recommend a chapter budget and an act ratio for the new book's chosen chapter count, a repeatable chapter shape, and 5 structural rules that create momentum without copying the comparable book. Include a sample chapter-shape template (opening beat, escalation, turn, exit hook).

FORMAT: markdown headings, bullets and numbered lists. 900-1400 words.`;
}

/* ----------------------------------------------------------------- research */

export function researchPrompt(book) {
  return `${HOUSE_RULES}

TASK: Turn the supplied market analyses into a research brief that will let a novelist build an original, commercially sharp book for this shelf. This is desk research from the material supplied plus your knowledge of the genre — do not pretend to have live Amazon or Goodreads data, and never invent specific ranks, review counts or quotations.

NEW BOOK:
${bookContext(book)}${analysesBlock(book)}

Produce a markdown report with these sections:

### 1. The reader
Demographics, psychographics and reading situation. What they are looking for on the first page, what makes them one-click, what makes them abandon, and what they tell friends about.

### 2. The shelf today
The conventions a book on this shelf must deliver, the tropes readers expect, and the tropes that now read as tired. Name the promises the cover and description must keep.

### 3. The gap
The specific unmet appetite the new book can own. State it as one sentence a publisher could repeat, then explain the evidence for it from the supplied analyses.

### 4. Seven to ten critical elements
A numbered list of elements the new book must include, and the mistakes it must avoid, to sell in this market. Be concrete about execution, not just topic.

### 5. Originality plan
At least 8 specific moves that make this book feel unlike its comparables: character contradictions, setting pressures, structural choices, moral questions, set pieces, and a central relationship that is not a stock dynamic. No cliché characters, no chosen-one, no amnesia, no secret heir, no love triangle used as filler, no sassy sidekick, no villain who is evil for its own sake.

### 6. Positioning
One-sentence positioning statement, 5 title directions, 5 subtitle or series directions, and the single promise the first chapter must make.

### 7. Commercial risks
What could make this book expensive to write or hard to sell, and how to mitigate it.

FORMAT: markdown, headings and lists. 1200-1800 words. Specific over general.`;
}

/* ------------------------------------------------------------------ outline */

function outlineShape(book) {
  const s = book.settings || {};
  const chapters = Math.max(1, Number(s.chapters) || 12);
  const words = Math.max(400, Number(s.wordsPerChapter) || 2000);
  return `SHAPE: exactly ${chapters} chapters. Target ${words} words per chapter (about ${
    chapters * words
  } words total). ${
    book.kind === "nonfiction"
      ? "This is narrative nonfiction: chapters are arguments built from scenes, examples and evidence, not invented citations."
      : "This is fiction: every chapter must dramatise action, not summarise it."
  }`;
}

export function outlinePrompt(book, research = "") {
  return `${HOUSE_RULES}

TASK: Design a complete, original book and its chapter-by-chapter beat sheet, using the market research and the author's analyses. This outline is the blueprint a ghostwriter will follow, so it must be unambiguous.

NEW BOOK:
${bookContext(book)}${analysesBlock(book)}${
    research ? `\n\nMARKET RESEARCH BRIEF (build the book on this):\n${clip(research, 7000)}` : ""
  }

${outlineShape(book)}

ORIGINALITY RULES — these are hard requirements:
- The premise, characters and central relationship must be specific to this book, not a reskin of the comparable title.
- No cliché characters: no chosen one, no amnesiac, no secret heir, no brooding love interest with no interior life, no sassy best friend, no dead-parents convenience, no love triangle as a substitute for tension, no cartoon villain.
- Every named character needs a contradiction, a concrete want, a flaw that causes damage, and a secret or cost. Names must feel human and particular, not like genre placeholders.
- Chapters must not open the same way. Give each chapter a distinct opening strategy (an image, an action already in progress, a line of dialogue, a document, a smell, a decision, a lie) and state it in OPENING.
- Do not open any chapter with weather, waking up, a mirror, a summary of the previous chapter, or a restatement of the last line.
- Each chapter must end on a turn: a decision, a revelation, a reversal, a cost, or a door closing.
- The ending must resolve the book's central question while leaving the world alive. No cliffhanger that withholds the ending to force a sequel.

STRUCTURE:
- Act I is roughly the first quarter, Act II the middle half, Act III the last quarter.
- Each chapter needs PURPOSE (why it exists), OPENING (its distinct first beat), BEGINNING (how it starts and what is established), MIDDLE (the complication that changes the scene), and END (the turn that launches the next chapter).
- Make the middle escalate rather than repeat. Every chapter must change the protagonist's situation or understanding.

OUTPUT FORMAT — follow it exactly, with no commentary before or after:

TITLE: <the book's title>
SUBTITLE: <subtitle or series line, or NONE>
GENRE: <precise shelf>
LOGLINE: <one sentence, under 40 words>
PREMISE: <150-250 words of story engine: who, what they want, what stands in the way, what it costs>
AUDIENCE: <who this is for and what they already read>
THEMES: <theme one> | <theme two> | <theme three> | <theme four>
POV: <point of view>
TENSE: <tense>
STYLE_GUIDE: <500-800 words: voice, sentence rhythm, diction, interiority, dialogue rules, description density, pacing per act, how scenes end, chapter-opening rules, and 8-12 specific banned phrases or habits. This must be usable as a style bible.>
WORLD: <150-250 words: setting, social pressure, rules of the world, sensory signature, and what ordinary life feels like>
CAST:
- <Name> | <role in the story> | <what they want> | <flaw that causes damage> | <secret or cost> | <arc from X to Y>
- <at least four more named characters>
CHAPTERS:
CHAPTER 1 | <chapter title> | <target words>
PURPOSE: <one sentence>
OPENING: <the distinct opening strategy and first beat>
BEGINNING: <2-4 sentences>
MIDDLE: <2-4 sentences>
END: <2-4 sentences, ending on a turn>
CHAPTER 2 | <chapter title> | <target words>
PURPOSE: ...
OPENING: ...
BEGINNING: ...
MIDDLE: ...
END: ...
<continue through CHAPTER ${Math.max(1, Number(book.settings?.chapters) || 12)}>

Use only the labels above. Do not skip a chapter. Do not use bullet dashes for chapter fields.`;
}

export function outlineFixPrompt(book, plan, missing) {
  return `${HOUSE_RULES}

The outline below is incomplete or malformed. Rebuild ONLY the missing chapter blocks for chapters ${missing.join(
    ", "
  )} of a ${Math.max(1, Number(book.settings?.chapters) || 12)}-chapter book.

TITLE: ${plan.title || book.title}
PREMISE: ${clip(plan.premise, 900)}
STYLE_GUIDE: ${clip(plan.styleGuide, 1200)}
CAST: ${plan.cast.map((c) => c.name).join(", ") || "(use the characters already established)"}

Return nothing except chapter blocks in this exact shape, one per missing chapter, in order:

CHAPTER <number> | <chapter title> | <target words>
PURPOSE: <one sentence>
OPENING: <distinct opening strategy>
BEGINNING: <2-4 sentences>
MIDDLE: <2-4 sentences>
END: <2-4 sentences ending on a turn>

Target ${Math.max(400, Number(book.settings?.wordsPerChapter) || 2000)} words per chapter. Keep continuity with the existing plan. No commentary, no headings, no code fence.`;
}

/* ------------------------------------------------------------------ parsing */

function normalizeKey(raw = "") {
  return String(raw).toLowerCase().replace(/[\s-]+/g, "_").replace(/[^a-z_]/g, "").trim();
}

const HEADER_KEYS = new Set([
  "title", "subtitle", "genre", "logline", "premise", "audience", "themes",
  "pov", "tense", "style_guide", "style", "world", "comparable", "comparables",
]);

const CHAPTER_KEYS = new Set(["purpose", "opening", "beginning", "middle", "end"]);

function stripFence(text = "") {
  const trimmed = String(text).trim();
  if (!trimmed.startsWith("```")) return trimmed;
  return trimmed.replace(/^```[a-z]*\n?/i, "").replace(/```\s*$/, "").trim();
}

export function parseOutline(raw, book, { fallbackTitle = "" } = {}) {
  const text = stripFence(raw).replace(/\r\n/g, "\n");
  const plan = {
    title: fallbackTitle || book.title,
    subtitle: "",
    genre: book.genre || "",
    logline: "",
    premise: "",
    audience: book.audience || "",
    comparables: "",
    themes: [],
    pov: book.settings?.pov || "",
    tense: book.settings?.tense || "",
    styleGuide: "",
    world: "",
    cast: [],
    chapters: [],
  };

  let scope = "header";
  let currentChapter = null;
  let currentKey = null;
  let buffer = [];

  const flush = () => {
    if (!currentKey) {
      buffer = [];
      return;
    }
    const value = buffer.join("\n").trim();
    if (currentChapter) {
      if (CHAPTER_KEYS.has(currentKey)) currentChapter[currentKey] = value;
    } else if (currentKey === "style_guide") {
      // Models often split the guide into "Voice:", "Rhythm:" sub-labels.
      plan.styleGuide = plan.styleGuide ? `${plan.styleGuide}\n${value}` : value;
    } else if (HEADER_KEYS.has(currentKey)) {
      plan[currentKey === "style" ? "styleGuide" : currentKey] = value;
    }
    currentKey = null;
    buffer = [];
  };

  const pushCast = (line) => {
    const body = line.replace(/^\s*[-*•]\s*/, "").trim();
    if (!body) return;
    const parts = body.split("|").map((part) => part.trim());
    if (parts.length < 2 && !body.includes("|")) {
      plan.cast.push({ name: body, role: "", want: "", flaw: "", secret: "", arc: "" });
      return;
    }
    plan.cast.push({
      name: parts[0] || "Unnamed",
      role: parts[1] || "",
      want: parts[2] || "",
      flaw: parts[3] || "",
      secret: parts[4] || "",
      arc: parts[5] || "",
    });
  };

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line) {
      if (currentKey) buffer.push("");
      continue;
    }
    if (/^```/.test(line)) continue;

    if (/^(CAST|CHARACTERS|CHARACTER LIST):\s*$/i.test(line)) {
      flush();
      scope = "cast";
      currentChapter = null;
      continue;
    }
    if (/^(CHAPTERS|CHAPTER LIST|CHAPTER BREAKDOWN|CHAPTER OUTLINE|TABLE OF CONTENTS):\s*$/i.test(line)) {
      flush();
      scope = "chapters";
      currentChapter = null;
      continue;
    }

    const chapterLine = line.match(/^CHAPTER\s+(\d{1,2})\s*\|(.*)$/i);
    if (chapterLine) {
      flush();
      scope = "chapter";
      const parts = chapterLine[2].split("|").map((part) => part.trim());
      const title = (parts[0] || "")
        .replace(/\s*\|\s*[\d,]+\s*words?.*$/i, "")
        .replace(/^[\s|]+|[\s|]+$/g, "")
        .trim();
      const target = Number(String(parts[1] || "").replace(/[^\d]/g, ""));
      currentChapter = {
        number: Number(chapterLine[1]),
        title: title || `Chapter ${chapterLine[1]}`,
        targetWords: target || Number(book.settings?.wordsPerChapter) || 2000,
        purpose: "",
        opening: "",
        beginning: "",
        middle: "",
        end: "",
      };
      plan.chapters.push(currentChapter);
      continue;
    }

    const kv = line.match(/^([A-Za-z][A-Za-z _&-]{1,40}):\s*(.*)$/);
    if (kv) {
      let key = normalizeKey(kv[1]);
      // Accept the labels models actually write for the style bible.
      if (/style|voice/.test(key) && key !== "style_guide") key = "style_guide";
      if (scope === "cast" && /^[-*•]/.test(line)) {
        pushCast(line);
        continue;
      }
      if (currentChapter && CHAPTER_KEYS.has(key)) {
        flush();
        scope = "chapter";
        currentKey = key;
        buffer = [kv[2]];
        continue;
      }
      if (!currentChapter && (HEADER_KEYS.has(key) || key === "style_guide")) {
        flush();
        scope = "header";
        currentKey = key;
        buffer = [kv[2]];
        continue;
      }
      if (scope === "cast") {
        pushCast(line);
        continue;
      }
      // An unknown labelled line inside a chapter is continuation prose.
      if (currentKey) buffer.push(line);
      continue;
    }

    if (scope === "cast" && /^[-*•]/.test(line)) {
      flush();
      pushCast(line);
      continue;
    }

    if (currentKey) buffer.push(line);
    else if (scope === "cast" && plan.cast.length) {
      const last = plan.cast[plan.cast.length - 1];
      last.arc = `${last.arc} ${line}`.trim();
    }
  }
  flush();

  // De-duplicate and renumber in reading order, then fill defaults.
  const seen = new Set();
  plan.chapters = plan.chapters
    .filter((chapter) => {
      if (!chapter || seen.has(chapter.number)) return false;
      seen.add(chapter.number);
      return true;
    })
    .sort((a, b) => a.number - b.number);

  for (const chapter of plan.chapters) {
    for (const key of CHAPTER_KEYS) chapter[key] = String(chapter[key] || "").trim();
    chapter.purpose = chapter.purpose || chapter.beginning || "";
    // The author chose the length; the model's suggestion never overrides it.
    chapter.targetWords = Math.max(
      200,
      Number(book.settings?.wordsPerChapter) || Number(chapter.targetWords) || 2000
    );
  }

  const themes = String(plan.themes || "");
  plan.themes = Array.isArray(plan.themes)
    ? plan.themes
    : themes
        .split(/[|;\n]/)
        .map((theme) => theme.replace(/^\s*[-*•\d.)]+\s*/, "").trim())
        .filter(Boolean)
        .slice(0, 8);

  plan.title = String(plan.title || book.title).replace(/^["']|["']$/g, "").trim() || book.title;
  plan.subtitle = String(plan.subtitle || "").trim();
  if (/^none$/i.test(plan.subtitle)) plan.subtitle = "";
  plan.genre = String(plan.genre || book.genre || "").trim();
  plan.pov = String(plan.pov || book.settings?.pov || "Third person limited").trim();
  plan.tense = String(plan.tense || book.settings?.tense || "Past").trim();
  plan.styleGuide = String(plan.styleGuide || "").trim();
  plan.world = String(plan.world || "").trim();
  plan.audience = String(plan.audience || book.audience || "").trim();

  if (!plan.styleGuide) {
    plan.styleGuide = [
      `Voice: ${book.settings?.style || "specific, grounded, emotionally precise."}`,
      `Point of view: ${plan.pov}. Tense: ${plan.tense}.`,
      "Chapters open in scene, with a distinct first beat, and never with weather, waking, mirrors or recap.",
      "Every chapter ends on a turn. No chapter repeats the shape of the one before it.",
    ].join("\n");
  }

  return plan;
}

export function mergePlans(plan, extra) {
  const byNumber = new Map(plan.chapters.map((chapter) => [chapter.number, chapter]));
  for (const chapter of extra.chapters) {
    if (!byNumber.has(chapter.number)) byNumber.set(chapter.number, chapter);
  }
  const merged = { ...plan, chapters: [...byNumber.values()].sort((a, b) => a.number - b.number) };
  for (const key of ["title", "subtitle", "genre", "logline", "premise", "audience", "themes", "pov", "tense", "styleGuide", "world"]) {
    if (!merged[key] || (Array.isArray(merged[key]) && !merged[key].length)) merged[key] = extra[key] || merged[key];
  }
  if (!merged.cast.length) merged.cast = extra.cast || [];
  return merged;
}

/* --------------------------------------------------------------- formatting */

const escCell = (value = "") => String(value).replace(/\|/g, "\\|").trim();

export function outlineMarkdown(plan, book) {
  const chapters = plan.chapters;
  const chaptersPerAct = Math.max(1, Math.round(chapters.length / 4));
  const lines = [
    `# ${plan.title}`,
    plan.subtitle ? `*${plan.subtitle}*` : "",
    "",
    `**Genre:** ${plan.genre || book.genre || "—"}  `,
    `**Point of view:** ${plan.pov} · **Tense:** ${plan.tense}  `,
    `**Target:** ${chapters.length} chapters · ${book.settings?.wordsPerChapter || "—"} words each  `,
    `**Logline:** ${plan.logline || "—"}`,
    "",
    "## Premise",
    plan.premise || "—",
    "",
    "## Audience",
    plan.audience || "—",
    "",
    "## Themes",
    plan.themes?.length ? plan.themes.map((theme) => `- ${theme}`).join("\n") : "- —",
    "",
    "## Cast",
    plan.cast?.length
      ? [
          "| Character | Role | Wants | Flaw | Secret / cost | Arc |",
          "| --- | --- | --- | --- | --- | --- |",
          ...plan.cast.map(
            (c) =>
              `| ${escCell(c.name)} | ${escCell(c.role)} | ${escCell(c.want)} | ${escCell(c.flaw)} | ${escCell(
                c.secret
              )} | ${escCell(c.arc)} |`
          ),
        ].join("\n")
      : "_No cast list returned._",
    "",
    "## World",
    plan.world || "—",
    "",
    "## Voice & style guide",
    plan.styleGuide || "—",
    "",
    "## Structure at a glance",
    `| Act | Chapters | Job |`,
    `| --- | --- | --- |`,
    chapters.length < 4
      ? `| Whole book | 1-${chapters.length} | Establish, escalate, resolve — the chapter count is short enough that the acts compress. |`
      : [
          `| Act I | 1-${chaptersPerAct} | Establish the promise, the want, and the cost of wanting it. |`,
          `| Act II | ${chaptersPerAct + 1}-${Math.max(chaptersPerAct + 1, chapters.length - chaptersPerAct)} | Escalate, complicate, force choices; the midpoint reverses the ground. |`,
          `| Act III | ${Math.max(chapters.length - chaptersPerAct + 1, 1)}-${chapters.length} | Pay the cost, resolve the question, land the ending. |`,
        ].join("\n"),
    "",
    "## Chapter beats",
  ];

  for (const chapter of chapters) {
    lines.push(
      "",
      `### Chapter ${numberWord(chapter.number)} — ${chapter.title}`,
      "",
      `**Target:** ${chapter.targetWords.toLocaleString()} words · **Purpose:** ${chapter.purpose || "—"}`,
      chapter.opening ? `\n**Opening:** ${chapter.opening}` : "",
      chapter.beginning ? `\n**Beginning:** ${chapter.beginning}` : "",
      chapter.middle ? `\n**Middle:** ${chapter.middle}` : "",
      chapter.end ? `\n**End:** ${chapter.end}` : ""
    );
  }

  return `${lines.filter((line) => line !== "").join("\n").replace(/\n{3,}/g, "\n\n")}\n`;
}

/* ------------------------------------------------------------------ chapters */

const chapterRefs = (chapters = []) =>
  chapters.length > 6 ? `${chapters.slice(0, 6).join(", ")} +${chapters.length - 6} more` : chapters.join(", ");

// Everything the book has already put on the page, in the shortest form that
// still stops the next chapter from writing it again.
function repetitionBlock(digest) {
  if (!digest) return "";
  const parts = [];

  if (digest.story) {
    parts.push(`WHAT HAS ALREADY HAPPENED (never re-dramatise, re-explain or recap any of it):\n${digest.story}`);
  }

  const banned = [];
  for (const item of digest.phrases || []) {
    banned.push(
      `- "${item.phrase}" — already used ${item.count} time${item.count === 1 ? "" : "s"}${
        item.chapters?.length ? ` (chapters ${chapterRefs(item.chapters)})` : ""
      }`
    );
  }
  for (const item of digest.sentences || []) {
    banned.push(`- the sentence "${clip(item.text, 220)}" — already written ${item.count} times`);
  }
  if (banned.length) {
    parts.push(
      `THE BOOK ALREADY USES THESE WORDS AND LINES. Do not write any of them again, do not paraphrase them, and do not reuse their imagery or sentence shape:\n${banned.join(
        "\n"
      )}`
    );
  }

  if (digest.overused?.length) {
    parts.push(
      `WORDS THE BOOK KEEPS REACHING FOR — use each only where the scene honestly needs it, never as filler, decoration or rhythm:\n${digest.overused
        .map((item) => `- "${item.word}" — already used ${item.count} times`)
        .join("\n")}`
    );
  }

  if (digest.openers?.length) {
    parts.push(
      `PARAGRAPHS THROUGHOUT THE BOOK ALREADY OPEN WITH THESE WORDS — do not open a paragraph with them in this chapter:\n${digest.openers
        .map((item) => `- "${item.word}" — ${item.count} paragraphs (${item.share}% of the book)`)
        .join("\n")}`
    );
  }

  if (!parts.length) return "";
  return `\n${parts.join("\n\n")}\n`;
}

export function chapterPrompt({ book, plan, chapter, previous, priorOpenings, digest }) {
  const settings = book.settings || {};
  const target = Number(chapter.targetWords) || Number(settings.wordsPerChapter) || 2000;
  const openingWarning = priorOpenings?.length
    ? `\nOPENINGS ALREADY USED (your first sentence must not resemble any of these, in wording, rhythm or image):\n${priorOpenings
        .map((line) => `- "${clip(line, 130)}"`)
        .join("\n")}\n`
    : "";

  return `You are the ghostwriter of this book. Write the complete text of Chapter ${chapter.number}, "${chapter.title}", in the voice defined below. You dramatise; you never summarise.

THE BOOK
Title: ${plan.title}
${plan.subtitle ? `Subtitle: ${plan.subtitle}\n` : ""}Genre: ${plan.genre || book.genre || "—"}
Premise: ${plan.premise || book.topic}
Themes: ${(plan.themes || []).join("; ") || "—"}
Point of view: ${plan.pov} · Tense: ${plan.tense}
Language: ${settings.language || "English (US)"}

THE WORLD
${plan.world || "Use the setting implied by the premise."}
${bibleBlock(book)}

CAST
${plan.cast?.length ? plan.cast.map((c) => `- ${c.name} — ${c.role}; wants ${c.want}; flaw: ${c.flaw}; secret/cost: ${c.secret}; arc: ${c.arc}`).join("\n") : "- Use the characters established in the outline."}

VOICE & STYLE GUIDE
${plan.styleGuide}

${specialistBlock(book)}

${settings.style ? `AUTHOR'S OWN STYLE INSTRUCTION (overrides the guide where they conflict): ${settings.style}\n` : ""}${
    settings.avoid ? `MUST AVOID: ${settings.avoid}\n` : ""
  }${settings.mustInclude ? `MUST INCLUDE: ${settings.mustInclude}\n` : ""}

WHAT HAPPENS IN THIS CHAPTER
Purpose: ${chapter.purpose || "—"}
Opening beat: ${chapter.opening || "Open in scene, in the middle of something already happening."}
Beginning: ${chapter.beginning || "—"}
Middle: ${chapter.middle || "—"}
End: ${chapter.end || "End on a turn."}

CONTINUITY
${
  previous
    ? `The previous chapter ends with:\n"""${clip(previous, 1100)}"""\n\nUse this only for continuity. Do not borrow its sentences, imagery, rhythm or gestures, and do not recap it. Start after it, or in a deliberately different time and place if the outline calls for it.`
    : "This is the opening chapter. Establish the world through action, not explanation. The first line must earn the next line."
}
${repetitionBlock(digest)}${openingWarning}
HARD RULES
- Write at least ${Math.max(
    Math.round(target * 0.92),
    300
  )} words and no more than ${Math.round(target * 1.25)} words. Aim for ${target} words.
- Every chapter must open differently from every previous chapter. No weather openings, no waking up, no mirrors, no "little did they know", no recap, no rhetorical questions to the reader.
- Never reuse a phrase, sentence, metaphor, simile, gesture or sensory image listed above, and never restate a scene, fact or detail from an earlier chapter as though the reader were hearing it for the first time.
- Do not fall into a rhythm: no two paragraphs may start the same way, and do not repeat a sentence pattern ("She looked at... He said, his voice...") once it has been used in this chapter.
- Ration the words listed as overused: a word that appears three times in one chapter reads as a tic, not as emphasis. Prefer the specific noun or verb this moment needs.
- Every paragraph must add new action, information or pressure. If a sentence only restates something the book already established, cut it.
- No cliché characters or stock dynamics. No chosen one, no amnesia, no secret heir, no love triangle as filler, no sassy best friend, no villain who is evil for no reason.
- Never imitate a named author's exact prose. Use the selected author profiles for craft decisions, not pastiche.
- Concrete sensory detail, specific nouns, active verbs. Cut generic emotion words in favour of behaviour.
- Dialogue must do work: each exchange changes leverage, reveals character, or both.
- Do not write "Chapter ${chapter.number}" or the chapter title at the top. The file already has it.
- Do not use markdown. Plain prose with paragraph breaks and scene breaks marked by a single blank line.
- End on the turn described above, with a final line that makes the next chapter inevitable.
- The last line must be a complete sentence. Never stop mid-sentence, mid-quote or mid-word.

Return only the chapter text. No notes, no headings, no code fence.`;
}

// A response that ran out of tokens stops mid-sentence. These two helpers let
// the pipeline recognise that and land the chapter on a finished sentence.
const TRAILING_CLOSERS = /[\s"'’”»)\]]+$/u;
const SCENE_BREAK_LINE = /^(?:\*\s*){1,3}$|^(?:⁂|#+|-{3,}|_{3,}|~{3,})$/u;

export function endsComplete(body = "") {
  const text = String(body || "").replace(/\s+$/, "");
  if (!text) return false;
  const lastLine = text.split("\n").pop().trim();
  if (SCENE_BREAK_LINE.test(lastLine)) return true;
  const stripped = text.replace(TRAILING_CLOSERS, "");
  return /[.!?…]$/u.test(stripped);
}

/** Cut an unfinished tail back to the last complete sentence. */
export function trimToCompleteSentence(body = "") {
  const text = String(body || "").replace(/\s+$/, "");
  if (!text || endsComplete(text)) return text;
  const match = text.match(/[\s\S]*[.!?…](?=["'’”»)\]]*(?:\s|$))/u);
  if (!match) return text;
  let cut = match[0];
  const closers = text.slice(cut.length).match(/^["'’”»)\]]+/u);
  if (closers) cut += closers[0];
  return cut.trim();
}

export function continuationPrompt({ book, plan, chapter, existing }) {
  const target = Number(chapter.targetWords) || Number(book.settings?.wordsPerChapter) || 2000;
  const written = wordCount(existing);
  const need = Math.max(300, target - written);
  // A model that is already looping will loop again in the continuation, so
  // show it the phrases it has been repeating in this very chapter.
  const tics = repeatedPhrases([{ number: chapter.number, title: chapter.title, body: existing }], {
    minCount: 2,
    limit: 10,
  });
  const echoes = repeatedSentences([{ number: chapter.number, title: chapter.title, body: existing }], {
    minCount: 2,
    limit: 4,
  });
  // A phrase that only appears inside a repeated sentence is already covered by
  // that sentence; listing both just crowds the prompt.
  const echoed = echoes.map((item) => item.text.toLowerCase());
  const phraseTics = tics.filter((item) => !echoed.some((text) => text.includes(item.phrase.toLowerCase())));
  const ticBlock = [
    phraseTics.length
      ? `PHRASES YOU HAVE ALREADY USED IN THIS CHAPTER — never use them again, and do not paraphrase them:\n${phraseTics
          .map((item) => `- "${item.phrase}" (${item.count} times)`)
          .join("\n")}`
      : "",
    echoes.length
      ? `SENTENCES ALREADY ON THE PAGE — do not repeat or reword them:\n${echoes
          .map((item) => `- "${clip(item.text, 200)}" (${item.count} times)`)
          .join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const ticSection = ticBlock ? `\n${ticBlock}\n` : "";
  // Paragraph openings are enough to remind the model what it has already
  // staged, so it finishes the chapter instead of replaying it.
  const covered = String(existing || "")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim().split(/\s+/).slice(0, 9).join(" "))
    .filter((line) => line.split(/\s+/).length >= 4)
    .slice(-16);
  const coveredBlock =
    covered.length > 2
      ? `\nBEATS ALREADY ON THE PAGE — do not replay, re-describe or re-open any of them:\n${covered
          .map((line) => `- ${clip(line, 90)}`)
          .join("\n")}\n`
      : "";
  const remaining = written / Math.max(target, 1) >= 0.6
    ? `End: ${chapter.end}`
    : `Middle: ${chapter.middle}\nEnd: ${chapter.end}`;
  return `Continue the chapter you are writing. It currently stops mid-scene, below its target length.

BOOK: ${plan.title} — ${plan.genre || book.genre || ""}
CHAPTER: ${chapter.number}, "${chapter.title}"
VOICE:
${clip(plan.styleGuide, 1500)}

THE CHAPTER SO FAR ENDS WITH:
"""${clip(existing.slice(-2200), 2200)}"""
${coveredBlock}
Write the next ${need} words (at least ${Math.min(need, 300)}, no more than ${Math.round(
    need * 1.3
  )}), continuing seamlessly from that exact point. Do not repeat any sentence, phrase, image or gesture already written, do not summarise, do not restart the scene, and do not add a heading. Write only the beats still to come:${ticSection}
${remaining}

FINISH IT PROPERLY: this continuation is what completes the chapter. Bring it to the end beat above and stop on a finished sentence — the last line must complete the thought and the scene. Never end mid-sentence, mid-quote or mid-word, and do not announce that the chapter is over.

Plain prose only. Return only the continuation.`;
}

// Continuations sometimes re-emit the paragraph they were handed. Appending
// that verbatim would publish the same prose twice, so drop a leading echo.
export function stripLeadingEcho(existing = "", extra = "") {
  let text = String(extra || "").trim();
  if (!text) return text;
  const tokens = (value) =>
    String(value)
      .toLowerCase()
      .replace(/[^a-z0-9' ]+/g, " ")
      .split(/\s+/)
      .filter(Boolean);
  const similarity = (a, b) => {
    const left = new Set(tokens(a));
    const right = new Set(tokens(b));
    if (!left.size || !right.size) return 0;
    let shared = 0;
    for (const word of left) if (right.has(word)) shared += 1;
    return shared / Math.min(left.size, right.size);
  };

  const paragraphs = String(existing || "").trim().split(/\n{2,}/).filter(Boolean);
  const lastParagraph = paragraphs[paragraphs.length - 1] || "";
  const tail = String(existing || "").slice(-600);

  const blocks = text.split(/\n{2,}/);
  if (
    blocks.length &&
    tokens(blocks[0]).length >= 12 &&
    similarity(blocks[0], lastParagraph) >= 0.75
  ) {
    blocks.shift();
  }
  text = blocks.join("\n\n").trim();
  if (!text) return "";

  const sentences = text.split(/(?<=[.!?…])\s+/);
  const priorSentences = tail.split(/(?<=[.!?…])\s+/);
  if (
    sentences.length &&
    tokens(sentences[0]).length >= 6 &&
    priorSentences.some((line) => tokens(line).length >= 6 && similarity(sentences[0], line) >= 0.85)
  ) {
    sentences.shift();
  }
  return sentences.join(" ").trim();
}

export function cleanChapter(raw = "") {
  let text = stripFence(raw).trim();
  text = text
    .replace(/^(?:chapter\s+[a-z0-9-]+\s*:?[^\n]*\n+)/i, "")
    .replace(/^#+\s*[^\n]*\n+/, "")
    .trim();
  return text.replace(/\n{3,}/g, "\n\n");
}

export function chapterFile(chapter, body) {
  return `CHAPTER ${numberWord(chapter.number).toUpperCase()}\n${chapter.title}\n\n${cleanChapter(body).trim()}\n`;
}

export function firstLine(text = "") {
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const match = clean.match(/^.{20,160}?[.!?](?=\s|$)/);
  return (match ? match[0] : clean.slice(0, 140)).trim();
}

/* ------------------------------------------------------------------ metadata */

export function descriptionPrompt(book, plan) {
  return `${HOUSE_RULES}

TASK: Write the Amazon KDP book description for this finished book. It must sell the book without spoiling it, and it must read like a human publisher wrote it.

BOOK
Title: ${plan.title}
${plan.subtitle ? `Subtitle: ${plan.subtitle}\n` : ""}Author: ${book.author || "(pen name)"}
Genre: ${plan.genre || book.genre}
Logline: ${plan.logline}
Premise: ${clip(plan.premise, 1800)}
Themes: ${(plan.themes || []).join("; ")}
Audience: ${plan.audience || book.audience}
Comparable titles the reader already loves: ${book.comparableTitle || "not supplied"}
Style: ${clip(plan.styleGuide, 1200)}

REQUIREMENTS
- 4000 characters maximum INCLUDING spaces. Aim for 1800-2600 characters.
- Plain text only: no markdown, no HTML, no emojis, no all-caps shouting, no review quotes, no star ratings, no bestseller claims, no invented awards.
- Open with a hook of one or two short sentences under 200 characters that states the central tension.
- Next, 2-3 short paragraphs that put the reader inside the story: who wants what, what stands in the way, what it costs. Present tense is usually strongest.
- Name the tropes and the reading experience naturally, in a sentence a browsing reader would recognise ("For readers who like ...").
- Include one short bulleted section of 3-5 "in this book" promises, using a simple hyphen at the start of each line.
- Close with a call to action and who will love it. Do not mention AI, the author's process, or this brief.
- Do not reveal the ending or the final-act reversal.

Return only the description text.`;
}

export function keywordsPrompt(book, plan) {
  return `${HOUSE_RULES}

TASK: Write the 7 backend keywords for this book's KDP listing.

BOOK: ${plan.title} — ${plan.genre || book.genre}
Premise: ${clip(plan.premise, 1200)}
Themes: ${(plan.themes || []).join("; ")}
Audience: ${plan.audience || book.audience}
Tropes / selling points: ${clip(plan.logline, 300)}
Comparable: ${book.comparableTitle || "not supplied"}

RULES (current KDP practice)
- Exactly 7 keyword phrases, one per line, no numbering, no bullets, no quotation marks.
- Each phrase is 50 characters or fewer, including spaces.
- Each phrase must be 2-5 words and read like a search a shopper would type, not a sentence or a plot summary. Bad: "a woman inherits a salt farm and must marry her enemy". Good: "salt farm fantasy romance".
- Use at least four different angles: genre + trope, setting or world, character or relationship, reader identity. Do not write seven variants of the same phrase.
- Write them in the order a shopper would type them, not as a label ("enemies to lovers fantasy romance", not "romance fantasy lovers enemies").
- No competitor book titles or author names. No "free", "bestseller", "new", "sale", "kindle unlimited", "book tok" or subjective claims. No repeated phrase.
- Cover the strongest search angles: genre + trope, setting, character type, emotional promise, reader identity, format/occasion. Use natural language, lowercase except proper nouns.
- They must accurately describe this book. Do not keyword-stuff unrelated niches.

Return only the 7 lines, nothing else.`;
}

export function categoriesPrompt(book, plan) {
  return `${HOUSE_RULES}

TASK: Choose the 3 Amazon KDP categories for this book.

BOOK: ${plan.title} — ${plan.genre || book.genre}
Premise: ${clip(plan.premise, 1400)}
Themes: ${(plan.themes || []).join("; ")}
Audience: ${plan.audience || book.audience}
Comparable: ${book.comparableTitle || "not supplied"}

CURRENT AMAZON RULES (verified 2026)
- KDP gives the author exactly 3 category slots per format (ebook, paperback, hardcover separately). Pick the 3 best, not 10.
- Categories are chosen directly from Amazon's live store-category tree. BISAC codes and emailing KDP support for extra categories were retired in 2023. Do not reference BISAC.
- Availability differs by marketplace and format, and a new choice can take up to 72 hours to display.
- Choose accurate shelves a real reader would browse. Do not chase an empty category that does not describe the book.
- The paths are print "Books" shelves from Amazon.com. For the eBook format, choose the matching shelf shown in the KDP picker.

CHOOSE ONLY FROM THIS VERIFIED AMAZON.COM REFERENCE
${CATEGORY_REFERENCE.map((path) => `- ${path}`).join("\n")}

OUTPUT
- Exactly 3 lines.
- Copy each chosen path EXACTLY as it appears in the reference above, including capitalisation and ampersands.
- Do not invent, shorten, merge, rename or extend a path. Do not add a subcategory that is not on the list.
- Do not choose a parent and its own child (for example, both "Books > Romance" and "Books > Romance > Romantasy").
- Choose the 3 shelves that best describe the book and reach its actual reader. If nothing fits precisely, choose the closest broader shelf from the list.
- No commentary, no numbering, no bullets, no quotation marks.

Return only the 3 category paths.`;
}

export const DESCRIPTION_LIMIT = 4000;

export function capDescription(text, limit = DESCRIPTION_LIMIT) {
  let clean = stripFence(text)
    .replace(/^description:\s*/i, "")
    .replace(/<[^>]+>/g, "")
    .trim();
  if (clean.length <= limit) return clean;
  const slice = clean.slice(0, limit);
  const paragraph = slice.lastIndexOf("\n\n");
  const sentence = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
  const cut = paragraph > limit * 0.55 ? paragraph : sentence > limit * 0.55 ? sentence + 1 : limit;
  return slice.slice(0, cut).trim();
}

export function parseKeywords(text) {
  return stripFence(text)
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "")
        .replace(/^["'`]|["'`]$/g, "")
        .trim()
    )
    .filter((line) => line && !/^keywords?:?$/i.test(line))
    .slice(0, 7)
    .map((line) => line.slice(0, 50).trim());
}

export function parseCategories(text) {
  return stripFence(text)
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "")
        .replace(/^["'`]|["'`]$/g, "")
        .replace(/[›→]/g, ">")
        .replace(/\s*>\s*/g, " > ")
        .replace(/^books\s*>\s*/i, "Books > ")
        .trim()
    )
    .filter((line) => line.includes(">") && line.length > 8)
    .slice(0, 3);
}

/* -------------------------------------------------------------------- covers */

export function coverPrompt(book, plan) {
  return `${HOUSE_RULES}

TASK: Write 5 book-cover art directions for this book. Each direction must be usable as an image-generation prompt for the FRONT cover and the BACK cover, and must signal the genre instantly at thumbnail size.

BOOK
Title: ${plan.title}
${plan.subtitle ? `Subtitle: ${plan.subtitle}\n` : ""}Author: ${book.author || "(pen name)"}
Genre: ${plan.genre || book.genre}
Audience: ${plan.audience || book.audience}
Premise: ${clip(plan.premise, 1400)}
Themes: ${(plan.themes || []).join("; ")}
Comparable: ${book.comparableTitle || "not supplied"}
Mood: ${clip(plan.styleGuide, 900)}

RULES
- Give 5 genuinely different concepts, not 5 colour swaps.
- Every image prompt must describe subject, framing, lighting, palette, texture and mood, and must explicitly leave negative space where the title and author name will be placed. Say "no text, no lettering, no logos" in each prompt — type is added later in Atticus or a design tool.
- The front must work at 120px tall: one dominant silhouette or image, high contrast, readable shape.
- The back prompt must describe a quieter companion image, space for a blurb, and a clean barcode area in the lower right.
- Include a spine suggestion (colour, texture, type direction) for each concept.
- No clichéd genre covers: no headless torso, no glowing-eyed wolf, no lone hooded figure on a cliff, no generic sword, no stock couple embrace. Find an image specific to THIS book's premise.

OUTPUT FORMAT — repeat this block 5 times, with nothing before or after:

CONCEPT <number> — <short name>
Genre promise: <one line>
Palette: <3-5 colours with names and hex>
FRONT PROMPT: <a single detailed image-generation prompt, 80-140 words, ending with "no text, no lettering, no logos">
BACK PROMPT: <a single detailed image-generation prompt, 60-110 words, describing the quieter back image, blurb space and barcode area, ending with "no text, no lettering, no logos">
SPINE: <colour, texture, type direction>
TYPOGRAPHY: <2-3 typefaces or type styles for title, author, subtitle, and how they sit in the negative space>
WHY IT SELLS: <one sentence on the shelf signal>`;
}

/* --------------------------------------------------- front & back matter */

function matterMeta(book, plan = {}) {
  return {
    title: String(plan.title || book.title || "Untitled").trim(),
    subtitle: String(plan.subtitle || book.subtitle || "").trim(),
    author: String(book.author || "").trim(),
    fiction: book.kind !== "nonfiction",
    year: new Date().getFullYear(),
  };
}

export function titlePageText(book, plan) {
  const m = matterMeta(book, plan);
  return `${[m.title, m.subtitle, m.author ? `by ${m.author}` : ""]
    .filter(Boolean)
    .join("\n\n")}\n`;
}

export function copyrightPageText(book, plan) {
  const m = matterMeta(book, plan);
  return `${[
    `Copyright © ${m.year}${m.author ? ` ${m.author}` : ""}`,
    "All rights reserved.",
    "No part of this book may be reproduced or transmitted in any form or by any means, electronic or mechanical, including photocopying, recording, or by any information storage and retrieval system, without written permission from the author, except for the use of brief quotations in a book review.",
    m.fiction
      ? "This is a work of fiction. Names, characters, places, and incidents are the product of the author's imagination or are used fictitiously. Any resemblance to actual persons, living or dead, events, or locales is entirely coincidental."
      : "",
    `First edition, ${m.year}`,
  ]
    .filter(Boolean)
    .join("\n\n")}\n`;
}

export function alsoByText(book, plan) {
  const m = matterMeta(book, plan);
  const titles = String(book.backlist || "")
    .split("\n")
    .map((line) => line.replace(/^[-*•]\s*/, "").trim())
    .filter(Boolean);
  return `${m.author ? `ALSO BY ${m.author.toUpperCase()}` : "ALSO BY THE AUTHOR"}\n\n${(
    titles.length ? titles : [m.title]
  ).join("\n")}\n`;
}

export function dedicationFallback(book) {
  return book.kind === "nonfiction"
    ? "For the readers who keep asking better questions.\n"
    : "For everyone who has ever had to choose between the life they were handed and the life they want.\n";
}

export function authorNoteFallback(book, plan) {
  const m = matterMeta(book, plan);
  const themes = (plan.themes || []).map((theme) => String(theme).trim()).filter(Boolean).slice(0, 3);
  const startingPoint = String(plan.logline || "").trim() || "what it costs to tell the truth";
  const themeLine = themes.length ? themes.join(", ") : "the choices that define a life";
  return `AUTHOR'S NOTE

Every book begins with a question. For ${m.title}, it began here: ${startingPoint}

I wanted to write about ${themeLine} — not as ideas to be explained, but as pressures that change what people do when no one is watching. The story is built from small decisions, the kind that look ordinary until you see what they cost.

If the book stays with you, I hope it is because you recognised something in the people inside it, or because it made a familiar question feel new. That is the most any writer can ask.${
    m.author ? `\n\n— ${m.author}` : ""
  }`;
}

export function authorNoteFile(text = "") {
  const clean = stripFence(text).trim();
  if (!clean) return "";
  return /^author'?s?\s*note\b/i.test(clean) ? `${clean}\n` : `AUTHOR'S NOTE\n\n${clean}\n`;
}

export function matterPrompt(book, plan) {
  const m = matterMeta(book, plan);
  const themes = (plan.themes || []).join("; ") || "not specified";
  const cast = (plan.cast || [])
    .slice(0, 6)
    .map((person) => `${person.name} (${person.role})`)
    .join("; ");
  return `${HOUSE_RULES}

TASK: Write the dedication and the author's note for this finished book. The title page, copyright page and also-by page are generated separately.

BOOK
Title: ${m.title}
${m.subtitle ? `Subtitle: ${m.subtitle}\n` : ""}Author: ${m.author || "(pen name not set)"}
Type: ${m.fiction ? "Fiction" : "Nonfiction"}
Genre: ${plan.genre || book.genre || "—"}
Premise: ${clip(plan.premise || book.topic, 1800)}
Themes: ${themes}
${cast ? `Cast: ${cast}\n` : ""}Voice: ${clip(plan.styleGuide, 900)}
Audience: ${plan.audience || book.audience || "—"}

DEDICATION
- One to three lines, 35 words maximum. No heading, no quotation marks, no attribution.
- Be specific to this book's emotional territory. It may address a person, a place, a feeling or a kind of reader, but do not invent a real name.
- Avoid "To my readers", "For everyone who...", "This one is for...", thanks to editors, and generic inspirational lines.

AUTHOR'S NOTE
- 180-320 words, first person, warm, specific and unsentimental.
- Say what drew you to this story or subject, one or two concrete craft or research choices, and what you hope a reader carries out of the book.
- Do not invent a biography, credentials, awards, sales, reviews or personal trauma. Do not thank anyone by name.
- No spoilers beyond the premise. Never mention AI, prompts or this pipeline.
- End with a one-line sign-off using the author name${m.author ? ` (${m.author})` : ""} when one is set; otherwise no sign-off.

OUTPUT — exactly this shape, with nothing before or after:
DEDICATION:
<text>

AUTHOR'S NOTE:
<text>`;
}

export function parseMatter(raw = "") {
  const clean = stripFence(raw).replace(/\r\n/g, "\n").trim();
  const section = (start, end) => {
    const pattern = new RegExp(
      `(?:^|\\n)\\s*${start}\\s*:?\\s*\\n?([\\s\\S]*?)(?=\\n\\s*${end}\\s*:|$)`,
      "i"
    );
    const match = clean.match(pattern);
    return match ? match[1] : "";
  };
  const tidy = (value) =>
    String(value)
      .replace(/^\s*(?:dedication|author'?s?\s*note)\s*:?\s*/i, "")
      .replace(/^["“”'‘’]+|["“”'‘’]+$/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  return {
    dedication: tidy(section("DEDICATION", "AUTHOR'?S?\\s*NOTE")),
    authorNote: tidy(section("AUTHOR'?S?\\s*NOTE", "DEDICATION")),
  };
}
