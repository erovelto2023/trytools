// AI continuation for a chapter that breaks off mid-sentence.
// The model rereads the chapter, finishes the interrupted paragraph and writes
// the rest of the chapter so it lands on a complete ending and still leads into
// the next chapter. It returns prose only: the caller decides whether to keep
// it, so the user's manuscript is never rewritten behind their back.
import { chat } from "./ai.js";
import { countWords, getBuilderProject } from "./book-builder.js";
import { repeatedPhrases, repeatedSentences } from "./book-repeat.js";

const MAX_CHAPTER_CHARS = 26000;
const BEFORE_CHARS = 1600;
const AFTER_CHARS = 1200;
const DEFAULT_WORDS = 900;
const MAX_WORDS = 2000;

const fail = (status, message) => Object.assign(new Error(message), { status });
const clean = (value) => String(value ?? "").replace(/\r\n?/g, "\n").trim();

const paragraphs = (body) =>
  clean(body)
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

const clipTail = (value, max) => {
  const text = clean(value).replace(/[ \t]+/g, " ");
  return text.length <= max ? text : `…${text.slice(-max)}`;
};

const clipHead = (value, max) => {
  const text = clean(value).replace(/[ \t]+/g, " ");
  return text.length <= max ? text : `${text.slice(0, max)}…`;
};

// Whole chapter when it fits; the last stretch of it when it does not, because
// the place the chapter stops is what the model has to pick up.
export function chapterExcerpt(body, max = MAX_CHAPTER_CHARS) {
  const text = clean(body);
  if (text.length <= max) return text;
  return `[…earlier part of the chapter omitted…]\n\n${text.slice(-max)}`;
}

const SYSTEM = [
  "You are finishing a novel that is already written. You write in the author's own voice and you never summarise the story.",
  "",
  "Rules:",
  "- Output only manuscript prose. No heading, no chapter title, no notes, no commentary, no markdown, no scene markers, no word counts.",
  "- Never restate or repeat text that is already on the page. The one exception is the chapter's unfinished last sentence: keep its exact wording and complete it.",
  "- Do not reuse a phrase, metaphor, simile, gesture or sensory image that already appears in the chapter. Find a specific new one.",
  "- Match the chapter's point of view, tense, tone, sentence rhythm, dialogue style and spelling.",
  "- Keep every name, place, object and factual detail already established. Never contradict anything earlier in the chapter or the book.",
  "- End the chapter at a natural stopping point, on a complete sentence, in a way that leaves the story ready for the next chapter.",
].join("\n");

function buildBrief(project, section, { direction, targetWords }) {
  const chapters = project.sections.filter((item) => item.kind === "chapter");
  const position = chapters.findIndex((item) => item.id === section.id);
  const before = position > 0 ? chapters[position - 1] : null;
  const after = position >= 0 && position < chapters.length - 1 ? chapters[position + 1] : null;
  const body = clean(section.body);
  const lastBlock = paragraphs(body).slice(-1)[0] || "";
  const pieces = [];

  pieces.push(`BOOK: ${project.title}${project.subtitle ? ` — ${project.subtitle}` : ""}`);
  if (project.author) pieces.push(`AUTHOR: ${project.author}`);
  if (project.description) pieces.push(`BLURB: ${project.description}`);
  pieces.push("");
  pieces.push(`CHAPTER: ${section.title || `Chapter ${position + 1}`}`);

  if (before) {
    const ending = paragraphs(before.body).slice(-2).join("\n\n");
    pieces.push("");
    pieces.push(`THE CHAPTER BEFORE THIS ONE (“${before.title || "untitled"}”) ENDS WITH:`);
    pieces.push(clipTail(ending, BEFORE_CHARS));
  }

  if (after) {
    pieces.push("");
    pieces.push(`THE NEXT CHAPTER (“${after.title || "untitled"}”) ALREADY BEGINS LIKE THIS — your ending must lead into it without repeating it:`);
    pieces.push(clipHead(after.body, AFTER_CHARS));
  }

  pieces.push("");
  pieces.push("THIS CHAPTER AS WRITTEN SO FAR:");
  pieces.push(chapterExcerpt(body));
  pieces.push("");
  pieces.push("IT BREAKS OFF HERE:");
  pieces.push(clipTail(lastBlock, 400));

  const tics = repeatedPhrases([{ number: position + 1, title: section.title || "", body }], {
    minCount: 2,
    limit: 12,
  });
  const echoes = repeatedSentences([{ number: position + 1, title: section.title || "", body }], {
    minCount: 2,
    limit: 4,
  });
  const echoed = echoes.map((item) => item.text.toLowerCase());
  const phraseTics = tics.filter((item) => !echoed.some((text) => text.includes(item.phrase.toLowerCase())));
  if (phraseTics.length || echoes.length) {
    pieces.push("");
    pieces.push("ALREADY ON THE PAGE — never write any of this again, and do not paraphrase it:");
    for (const item of phraseTics) pieces.push(`- "${item.phrase}" (${item.count} times)`);
    for (const item of echoes) pieces.push(`- the sentence "${item.text}" (${item.count} times)`);
  }

  pieces.push("");
  pieces.push("TASK:");
  pieces.push(
    "Read the whole chapter, then finish it. Your first paragraph must be the chapter's final paragraph completed: begin with that paragraph's existing words and carry straight on from the point where it stops mid-sentence. After that paragraph, write as much new prose as the chapter needs to reach a real ending — about " +
      `${targetWords} words, and never more than ${Math.round(targetWords * 1.5)}. Fewer than that is fine if the chapter only needs a short close. Then stop.`
  );
  if (direction) {
    pieces.push("");
    pieces.push(`WHAT THE AUTHOR WANTS TO HAPPEN NEXT (follow it, but keep it in the story's voice): ${direction}`);
  }
  return pieces.join("\n");
}

// Model output often arrives with a fence, a "Continuation:" label or a stray
// chapter heading. Strip those so only prose reaches the manuscript.
export function cleanContinuation(raw) {
  let text = clean(raw)
    .replace(/^```[a-z]*\s*\n?/i, "")
    .replace(/\n?```\s*$/, "")
    .trim();
  const lines = text.split("\n");
  while (lines.length > 1 && /^(?:#{1,3}\s|continuation\b|chapter\s+\d+\b|the rest of the chapter\b)/i.test(lines[0].trim()) && lines[0].trim().length < 80) {
    lines.shift();
    while (lines.length && !lines[0].trim()) lines.shift();
  }
  text = lines
    .join("\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text;
}

export async function continueChapter(projectId, sectionId, options = {}) {
  const project = getBuilderProject(projectId);
  if (!project) throw fail(404, "Book builder project not found.");
  const section = project.sections.find((item) => item.id === sectionId && item.kind === "chapter");
  if (!section) throw fail(404, "Chapter not found.");
  if (!clean(section.body)) throw fail(400, "This chapter is empty — there is nothing to continue from.");

  const model = String(options.model || "").trim() || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";
  const targetWords = Math.max(200, Math.min(MAX_WORDS, Number(options.words) || DEFAULT_WORDS));
  const direction = String(options.direction || "").slice(0, 600).trim();
  const user = buildBrief(project, section, { direction, targetWords });

  let raw;
  try {
    raw = await chat({
      model,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: user },
      ],
      temperature: 0.75,
      numPredict: Math.round(targetWords * 2.6) + 400,
      numCtx: 16384,
      signal: AbortSignal.timeout(600000),
    });
  } catch (err) {
    throw fail(502, `The local model could not write the chapter: ${err.message}`);
  }

  const continuation = cleanContinuation(raw);
  if (!continuation) throw fail(502, "The local model returned no usable prose. Try again, or pick another model.");

  return { continuation, model, words: countWords(continuation), chapter: section.title || "" };
}

/* ------------------------------------------------------- ending review */

// A chapter can end on a perfectly formed sentence and still break off in the
// middle of a scene (“She stopped in the middle of the office.”). Grammar
// checks cannot see that, so the model reads every ending and says whether it
// lands as a chapter ending.
const REVIEW_BATCH = 7;

const REVIEW_SYSTEM = [
  "You are a line editor auditing the chapter endings of a finished novel.",
  "You judge only whether an ending reads as a finished chapter ending, not whether you like it or what you would have written.",
  "A tense ending, a reveal or a cliffhanger still lands. An ending that stops in the middle of an action, a thought, a conversation, a gesture or a sentence does not land.",
  "Each excerpt below may be trimmed at the front to fit; ignore how the excerpt begins and judge only how the chapter's last paragraph ends.",
  "Your verdict and your reason must agree.",
].join("\n");

// Keeps the END of the excerpt and cuts at a word boundary: the ending is what
// is being judged, and a slice in the middle of a word reads as a cut-off.
function clipWords(value, max) {
  const text = clean(value).replace(/[ \t]+/g, " ");
  if (text.length <= max) return text;
  const start = text.lastIndexOf(" ", text.length - max);
  return `[…earlier text omitted…]\n${text.slice(start > 0 ? start : text.length - max).trim()}`;
}

function endingSample(section) {
  return clipWords(paragraphs(section.body).slice(-4).join("\n\n"), 1600);
}

function parseVerdicts(raw, allowed) {
  const text = String(raw || "");
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end <= start) return null;
  let parsed;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  const out = [];
  for (const item of parsed) {
    const chapter = allowed.get(Number(item?.n));
    if (!chapter) continue;
    const verdict = String(item.verdict || "").toLowerCase();
    const lands = verdict ? verdict === "ends" : item.lands === true || item.lands === "true";
    out.push({
      sectionId: chapter.id,
      chapter: Number(item.n),
      title: chapter.title || `Chapter ${item.n}`,
      lands,
      lastLine: String(item.last_line || "").slice(0, 300).trim(),
      why: String(item.why || "").slice(0, 240).trim(),
    });
  }
  return out;
}

export async function reviewEndings(projectId, options = {}) {
  const project = getBuilderProject(projectId);
  if (!project) throw fail(404, "Book builder project not found.");
  const chapters = project.sections.filter((section) => section.kind === "chapter" && clean(section.body));
  if (!chapters.length) throw fail(400, "There are no chapters to review.");

  const numbers = new Map();
  for (const section of chapters) numbers.set(section.id, numbers.size + 1);
  const model = String(options.model || "").trim() || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";

  const results = [];
  let judged = 0;
  let failed = 0;

  for (let start = 0; start < chapters.length; start += REVIEW_BATCH) {
    const batch = chapters.slice(start, start + REVIEW_BATCH);
    const allowed = new Map(batch.map((section) => [numbers.get(section.id), section]));
    const user = [
      `NOVEL: ${project.title}${project.author ? ` by ${project.author}` : ""}`,
      "",
      "For each chapter below you are given the final paragraphs of its text. Decide whether that ending reads as a finished chapter ending.",
      "- lands true: the scene or beat concludes and the chapter hands off to what comes next, even if it is tense or a cliffhanger.",
      "- lands false: it stops in the middle of an action, a thought, a conversation or a gesture, so the chapter breaks off instead of ending.",
      "",
      ...batch.flatMap((section) => [
        `CHAPTER ${numbers.get(section.id)} — "${section.title || "untitled"}"`,
        endingSample(section),
        "",
      ]),
      'Reply with JSON only, no prose and no code fence: one object per chapter.',
      'Use exactly this shape: [{"n": 10, "last_line": "<the chapter\'s final sentence, quoted>", "verdict": "breaks off", "why": "<one clause saying what happens at the end>"}]',
      'verdict is the word "ends" or the words "breaks off" — nothing else. Use "breaks off" only when the last line leaves an action, thought, question or conversation hanging with nothing after it. If the last line closes the chapter\'s beat, even tensely or on a cliffhanger, the verdict is "ends".',
    ].join("\n");

    let raw;
    try {
      raw = await chat({
        model,
        messages: [
          { role: "system", content: REVIEW_SYSTEM },
          { role: "user", content: user },
        ],
        temperature: 0.1,
        numPredict: 900,
        numCtx: 8192,
        signal: AbortSignal.timeout(300000),
      });
    } catch {
      failed += batch.length;
      continue;
    }

    const parsed = parseVerdicts(raw, allowed);
    if (!parsed) {
      failed += batch.length;
      continue;
    }
    judged += parsed.length;
    results.push(...parsed);
  }

  if (!judged) throw fail(502, "The local model could not read the endings. Try again, or pick another model.");

  return {
    model,
    reviewed: chapters.length,
    judged,
    failed,
    results: results.sort((a, b) => a.chapter - b.chapter),
  };
}
