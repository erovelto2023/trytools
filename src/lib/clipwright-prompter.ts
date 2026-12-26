/**
 * Pure helpers for the Prompter module: script markup and parsing, import from
 * the Storyboard, local script assistance, versions, speech matching, display
 * settings, shortcuts, and recording metadata. Nothing here touches the DOM.
 */
import {
  MAX_PROMPTER_RECORDINGS,
  MAX_PROMPTER_VERSIONS,
  estimateSeconds,
  formatClock,
  makeId,
  type PrompterDoc,
  type PrompterRecording,
  type PrompterRecordingMode,
  type PrompterVersion,
  type Project,
  type Scene,
} from "./clipwright.ts";
import { visibleScenes } from "./clipwright-storyboard.ts";

/* ------------------------------------------------------------------ */
/* Script markup and parsing                                           */
/* ------------------------------------------------------------------ */

export type PrompterBlockKind = "heading" | "paragraph" | "speaker" | "pause" | "scene-break" | "pronunciation";

export type PrompterSentence = {
  id: string;
  text: string;
  wordStart: number;
  wordEnd: number;
  words: string[];
};

export type PrompterBlock = {
  id: string;
  kind: PrompterBlockKind;
  text: string;
  level?: 1 | 2;
  seconds?: number;
  sceneIndex: number;
  sceneId: string;
  sentences: PrompterSentence[];
  notes: string[];
};

export type PrompterScript = {
  blocks: PrompterBlock[];
  spokenWords: string[];
  wordToSentence: string[];
  sentenceCount: number;
  sceneCount: number;
  wordCount: number;
  characterCount: number;
  readingSeconds: number;
};

/** A word as speech tools see it: lowercase, no accents, no punctuation. */
export function normalizeWord(word: string): string {
  return String(word ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9']/g, "")
    .replace(/^'+|'+$/g, "");
}

export function tokenizeWords(text: string): string[] {
  return String(text ?? "")
    .split(/\s+/)
    .map(normalizeWord)
    .filter(Boolean);
}

function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const found = clean.match(/[^.!?…]+(?:[.!?…]+["')\]]*|$)/g);
  return (found ?? [clean]).map((part) => part.trim()).filter(Boolean);
}

const INLINE_PRONUNCIATION = /\[say:\s*([^\]]+)\]/gi;
const INLINE_PAUSE = /\[pause(?:\s+\d+(?:\.\d+)?\s*s)?\]/gi;

function stripInlineMarkers(text: string, notes: string[]): string {
  return text
    .replace(INLINE_PRONUNCIATION, (_match, note: string) => {
      notes.push(note.trim());
      return " ";
    })
    .replace(INLINE_PAUSE, " ")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Parses the script markup into display blocks, sentences, and spoken words.
 * Markup lines: "# Heading", "## Subheading", "---" (scene break),
 * "[pause]" or "[pause 2s]", "[speaker: Name]", "[say: word = hint]".
 * Headings, speaker labels, pauses and notes are not spoken words.
 */
export function parsePrompterScript(text: string, sceneIds: readonly string[] = []): PrompterScript {
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks: PrompterBlock[] = [];
  const spokenWords: string[] = [];
  const wordToSentence: string[] = [];
  let sceneIndex = 0;
  let sentenceCounter = 0;
  let blockCounter = 0;

  function pushBlock(kind: PrompterBlockKind, content: string, extra: { level?: 1 | 2; seconds?: number; notes?: string[] } = {}) {
    const block: PrompterBlock = {
      id: `b${blockCounter++}`,
      kind,
      text: content,
      level: extra.level,
      seconds: extra.seconds,
      sceneIndex,
      sceneId: sceneIds[sceneIndex] ?? "",
      sentences: [],
      notes: extra.notes ?? [],
    };
    blocks.push(block);
    return block;
  }

  function addParagraph(raw: string) {
    const notes: string[] = [];
    const cleaned = stripInlineMarkers(raw, notes);
    if (!cleaned) {
      if (notes.length > 0) pushBlock("paragraph", "", { notes });
      return;
    }
    const block = pushBlock("paragraph", cleaned, { notes });
    for (const sentenceText of splitSentences(cleaned)) {
      const words = tokenizeWords(sentenceText);
      if (words.length === 0) continue;
      const id = `s${sentenceCounter++}`;
      const wordStart = spokenWords.length;
      spokenWords.push(...words);
      for (let i = 0; i < words.length; i += 1) wordToSentence.push(id);
      block.sentences.push({ id, text: sentenceText, wordStart, wordEnd: spokenWords.length, words });
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^-{3,}$/.test(line)) {
      sceneIndex += 1;
      pushBlock("scene-break", "");
      continue;
    }
    let match = line.match(/^(#{1,2})\s+(.+)$/);
    if (match) {
      pushBlock("heading", match[2].trim().slice(0, 200), { level: match[1].length === 1 ? 1 : 2 });
      continue;
    }
    match = line.match(/^\[pause(?:\s+(\d+(?:\.\d+)?)\s*s)?\]$/i);
    if (match) {
      const seconds = match[1] ? Math.min(30, Math.max(0.1, Number(match[1]))) : 2;
      pushBlock("pause", "", { seconds });
      continue;
    }
    match = line.match(/^\[speaker:\s*(.+)\]$/i);
    if (match) {
      pushBlock("speaker", match[1].trim().slice(0, 60));
      continue;
    }
    match = line.match(/^\[say:\s*(.+)\]$/i);
    if (match) {
      pushBlock("pronunciation", match[1].trim().slice(0, 200));
      continue;
    }
    // A plain "Name:" line is a speaker label.
    if (/^[A-Z][A-Za-z0-9 .'-]{0,28}:$/.test(line)) {
      pushBlock("speaker", line.slice(0, -1).trim());
      continue;
    }
    // "Name: words" on one line becomes a speaker label plus spoken words.
    match = line.match(/^([A-Z][A-Za-z0-9 .'-]{0,24}):\s+(.+)$/);
    if (match && match[1].split(/\s+/).length <= 3) {
      pushBlock("speaker", match[1].trim());
      addParagraph(match[2]);
      continue;
    }
    addParagraph(line);
  }

  const sceneCount = Math.max(1, blocks.reduce((max, block) => Math.max(max, block.sceneIndex + 1), 0));
  return {
    blocks,
    spokenWords,
    wordToSentence,
    sentenceCount: sentenceCounter,
    sceneCount,
    wordCount: spokenWords.length,
    characterCount: String(text ?? "").length,
    readingSeconds: spokenWords.length > 0 ? Math.max(1, Math.round(spokenWords.length / 2.5)) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Import from the Storyboard                                          */
/* ------------------------------------------------------------------ */

export type StoryboardImportOptions = {
  includeTitles?: boolean;
  includePauses?: boolean;
  includeSpeakers?: boolean;
};

/** Builds the teleprompter script from the visible Storyboard scenes. */
export function prompterTextFromScenes(scenes: readonly Scene[], options: StoryboardImportOptions = {}): string {
  const includeTitles = options.includeTitles !== false;
  const includePauses = options.includePauses !== false;
  const includeSpeakers = options.includeSpeakers !== false;
  const visible = visibleScenes(scenes);
  const out: string[] = [];

  visible.forEach((scene, index) => {
    if (index > 0) out.push("---");
    const number = index + 1;
    const title = scene.title.trim();
    if (includeTitles) out.push(title ? `## Scene ${number} · ${title}` : `## Scene ${number}`);
    if (includePauses && scene.pauseBefore > 0) out.push(`[pause ${scene.pauseBefore}s]`);

    const narration = scene.narration.replace(/\r\n?/g, "\n").trim();
    if (narration) out.push(narration);

    const dialogue = scene.dialogue.replace(/\r\n?/g, "\n").trim();
    if (dialogue) {
      const speaker = dialogue.match(/^([A-Za-z][A-Za-z0-9 .'-]{0,30}):\s+([\s\S]+)$/);
      if (speaker && includeSpeakers) {
        out.push(`[speaker: ${speaker[1].trim()}]`);
        out.push(speaker[2].trim());
      } else {
        out.push(dialogue);
      }
    }
    if (includePauses && scene.pauseAfter > 0) out.push(`[pause ${scene.pauseAfter}s]`);
  });

  return out.join("\n").trim();
}

/** The script that the Prompter shows when no saved Prompter script exists. */
export function derivedPrompterDoc(project: Pick<Project, "id" | "scenes" | "prompterHandoff" | "updatedAt">): PrompterDoc {
  const handoff = project.prompterHandoff;
  if (handoff) {
    return {
      text: handoff.text,
      origin: "handoff",
      sourceProjectId: project.id,
      sourceVersionId: handoff.sourceVersionId,
      sceneIds: handoff.sceneIds,
      updatedAt: handoff.createdAt || project.updatedAt,
    };
  }
  const visible = visibleScenes(project.scenes);
  return {
    text: prompterTextFromScenes(project.scenes),
    origin: "storyboard",
    sourceProjectId: project.id,
    sourceVersionId: "",
    sceneIds: visible.map((scene) => scene.id),
    updatedAt: project.updatedAt,
  };
}

export function currentPrompterDoc(project: Pick<Project, "id" | "scenes" | "prompterHandoff" | "prompterScript" | "updatedAt">): PrompterDoc {
  return project.prompterScript ?? derivedPrompterDoc(project);
}

/** True when the Storyboard has a different script than the saved Prompter script. */
export function storyboardHasNewerScript(project: Pick<Project, "scenes" | "prompterScript">): boolean {
  if (!project.prompterScript) return false;
  if (project.prompterScript.origin === "custom") return false;
  const latest = prompterTextFromScenes(project.scenes);
  return latest.trim() !== "" && latest.trim() !== project.prompterScript.text.trim();
}

/* ------------------------------------------------------------------ */
/* Script editing helpers                                              */
/* ------------------------------------------------------------------ */

export function replaceScriptText(
  text: string,
  find: string,
  replacement: string,
  options: { matchCase?: boolean; wholeWord?: boolean; all?: boolean } = {}
): { text: string; count: number } {
  if (!find) return { text, count: 0 };
  const flags = `g${options.matchCase ? "" : "i"}`;
  const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(options.wholeWord ? `\\b${escaped}\\b` : escaped, flags);
  let count = 0;
  const next = text.replace(pattern, (matched) => {
    if (!options.all && count > 0) return matched;
    count += 1;
    return replacement;
  });
  return { text: next, count };
}

/** Inserts markup at the cursor or wraps the selection. */
export function insertMarkup(
  text: string,
  selectionStart: number,
  selectionEnd: number,
  before: string,
  after: string = "",
  placeholder: string = ""
): { text: string; caret: number; selectionStart: number; selectionEnd: number } {
  const start = Math.max(0, Math.min(text.length, selectionStart));
  const end = Math.max(start, Math.min(text.length, selectionEnd));
  const selected = text.slice(start, end) || placeholder;
  const inserted = `${before}${selected}${after}`;
  const next = `${text.slice(0, start)}${inserted}${text.slice(end)}`;
  return { text: next, caret: start + inserted.length, selectionStart: start + before.length, selectionEnd: start + before.length + selected.length };
}

function mapProseLines(text: string, fn: (line: string) => string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (/^(#{1,2}\s|---+$|\[)/.test(trimmed)) return line;
      if (/^[A-Z][A-Za-z0-9 .'-]{0,28}:$/.test(trimmed)) return line;
      return fn(line);
    })
    .join("\n");
}

/* ------------------------------------------------------------------ */
/* Local script assistance                                             */
/* ------------------------------------------------------------------ */

export const PROMPTER_AI_ACTIONS: { id: string; label: string; hint: string }[] = [
  { id: "rewrite", label: "Rewrite", hint: "Say the same ideas in new words." },
  { id: "shorten", label: "Shorten", hint: "Keep the key lines and cut the rest." },
  { id: "expand", label: "Expand", hint: "Add a short explanation to each line." },
  { id: "simplify", label: "Simplify", hint: "Use shorter words and shorter sentences." },
  { id: "conversational", label: "Conversational tone", hint: "Use the way people speak out loud." },
  { id: "pronunciation", label: "Pronunciation", hint: "Add spoken hints for hard words." },
  { id: "pauses", label: "Add pauses", hint: "Add pause markers at natural stops." },
  { id: "improve", label: "Improve script", hint: "Tidy spacing, doubled words and punctuation." },
  { id: "feedback", label: "Delivery feedback", hint: "Get notes on pace, sentence length and filler words." },
];

export type PrompterProposal = {
  id: string;
  action: string;
  label: string;
  kind: "text" | "feedback";
  text: string;
  notes: string[];
  summary: string;
  createdAt: number;
};

const REWRITE_LEADS = ["Let me be direct.", "Here is the simple version.", "Put it this way.", "The short answer is this.", "Look at it from another side.", "Now the useful part."];

const SIMPLE_SWAPS: [RegExp, string][] = [
  [/\butilize\b/gi, "use"],
  [/\bapproximately\b/gi, "about"],
  [/\bdemonstrate\b/gi, "show"],
  [/\bimplement\b/gi, "set up"],
  [/\bfacilitate\b/gi, "help"],
  [/\badditional\b/gi, "more"],
  [/\bcommence\b/gi, "start"],
  [/\bterminate\b/gi, "end"],
  [/\bprior to\b/gi, "before"],
  [/\bin order to\b/gi, "to"],
  [/\bsubsequently\b/gi, "then"],
  [/\bnumerous\b/gi, "many"],
  [/\bleverage\b/gi, "use"],
  [/\boptimize\b/gi, "improve"],
  [/\bensure\b/gi, "make sure"],
  [/\bpurchase\b/gi, "buy"],
  [/\brequire\b/gi, "need"],
  [/\bassistance\b/gi, "help"],
  [/\bindividuals\b/gi, "people"],
  [/\bnevertheless\b/gi, "still"],
  [/\bfurthermore\b/gi, "also"],
  [/\btherefore\b/gi, "so"],
  [/\bhowever\b/gi, "but"],
];

const SPEAK_SWAPS: [RegExp, string][] = [
  // Whole phrases first, so the short swaps below do not break them apart.
  [/\bIt is important to note that\s/gi, "Remember, "],
  [/\bIn conclusion,?\s/gi, "To wrap up, "],
  [/\bAdditionally,?\s/gi, "Also, "],
  [/\bFurthermore,?\s/gi, "And "],
  [/\bIn addition,?\s/gi, "Plus, "],
  [/\bdo not\b/gi, "don't"],
  [/\bcannot\b/gi, "can't"],
  [/\bit is\b/gi, "it's"],
  [/\byou are\b/gi, "you're"],
  [/\bwe are\b/gi, "we're"],
  [/\bthat is\b/gi, "that's"],
  [/\bI will\b/gi, "I'll"],
  [/\bwe will\b/gi, "we'll"],
];

const FILLER_WORDS = ["um", "uh", "like", "basically", "actually", "really", "very", "just", "literally"];

function swapAll(text: string, swaps: [RegExp, string][]): string {
  let out = text;
  for (const [pattern, replacement] of swaps) out = out.replace(pattern, replacement);
  return out;
}

/** Splits a word into rough syllables so the reader can say it aloud. */
export function syllableHint(word: string): string {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (clean.length < 4) return clean;
  const parts = clean.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy](?=[aeiouy]))*/g);
  if (!parts || parts.length <= 1) return clean;
  return parts.join("-");
}

function hardWordsOf(text: string): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const raw of text.match(/[A-Za-z][A-Za-z'-]{8,}/g) ?? []) {
    const word = raw.replace(/^[-']+|[-']+$/g, "");
    const key = word.toLowerCase();
    if (key.length < 9 || seen.has(key)) continue;
    seen.add(key);
    words.push(word);
    if (words.length >= 6) break;
  }
  return words;
}

export type DeliveryFeedback = { score: number; notes: string[]; stats: { words: number; sentences: number; avgWords: number; longSentences: number; fillers: number; questions: number; minutes: number } };

export function deliveryFeedback(text: string, targetSeconds: number = 60): DeliveryFeedback {
  const parsed = parsePrompterScript(text);
  // Sentences come from the prose blocks only, without markup.
  const prose = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      return t && !/^(#{1,2}\s|---+$|\[|([A-Z][A-Za-z0-9 .'-]{0,28}:)$)/.test(t);
    })
    .join(" ");
  const sentences = splitSentences(prose);
  const words = parsed.wordCount;
  const wordsPerSentence = sentences.map((sentence) => tokenizeWords(sentence).length).filter((n) => n > 0);
  const longSentences = wordsPerSentence.filter((n) => n > 24).length;
  const fillers = tokenizeWords(prose).filter((word) => FILLER_WORDS.includes(word)).length;
  const questions = sentences.filter((sentence) => sentence.trim().endsWith("?")).length;
  const avgWords = wordsPerSentence.length > 0 ? Math.round((words / wordsPerSentence.length) * 10) / 10 : 0;
  const minutes = words / 150;
  const targetMinutes = Math.max(0.1, targetSeconds / 60);
  const notes: string[] = [];
  let score = 100;

  if (words === 0) return { score: 0, notes: ["There is no script to review yet."], stats: { words: 0, sentences: 0, avgWords: 0, longSentences: 0, fillers: 0, questions: 0, minutes: 0 } };
  if (longSentences > 0) {
    notes.push(`${longSentences} ${longSentences === 1 ? "sentence is" : "sentences are"} longer than 24 words. Split ${longSentences === 1 ? "it" : "them"} for easier reading.`);
    score -= Math.min(20, longSentences * 5);
  }
  if (fillers > 0) {
    notes.push(`${fillers} filler ${fillers === 1 ? "word" : "words"} found (um, uh, like, really…). Cut ${fillers === 1 ? "it" : "them"} for a tighter read.`);
    score -= Math.min(15, fillers * 3);
  }
  if (minutes > targetMinutes * 1.25) {
    notes.push(`The script reads in about ${formatClock(Math.round(minutes * 60))}, longer than the target ${formatClock(targetSeconds)}. Shorten it or raise the speed.`);
    score -= 12;
  } else if (minutes < targetMinutes * 0.65) {
    notes.push(`The script reads in about ${formatClock(Math.round(minutes * 60))}, shorter than the target ${formatClock(targetSeconds)}. Add a detail or slow down.`);
    score -= 8;
  } else {
    notes.push(`Length fits the target: about ${formatClock(Math.round(minutes * 60))} for ${formatClock(targetSeconds)}.`);
  }
  if (avgWords > 20) {
    notes.push(`Average sentence length is ${avgWords} words. Aim for 12 to 18 words per sentence.`);
    score -= 8;
  } else if (avgWords > 0 && avgWords < 6) {
    notes.push(`Average sentence length is ${avgWords} words. Short lines are fine, but join a few for flow.`);
    score -= 4;
  } else {
    notes.push(`Sentence length is comfortable (about ${avgWords} words each).`);
  }
  if (questions === 0) {
    notes.push("No question in the script. Add one to keep the viewer with you.");
    score -= 4;
  } else {
    notes.push(`${questions} ${questions === 1 ? "question keeps" : "questions keep"} the viewer listening.`);
  }
  if (parsed.blocks.some((block) => block.kind === "pause")) {
    notes.push("Pause markers are in place for natural stops.");
  } else {
    notes.push("No pause markers yet. Add a pause after a key line.");
  }
  return { score: Math.max(0, Math.min(100, score)), notes, stats: { words, sentences: sentences.length, avgWords, longSentences, fillers, questions, minutes: Math.round(minutes * 10) / 10 } };
}

/** Builds a local proposal. It never changes the script by itself. */
export function makePrompterProposal(action: string, text: string, targetSeconds: number = 60): PrompterProposal | null {
  const meta = PROMPTER_AI_ACTIONS.find((entry) => entry.id === action);
  if (!meta) return null;
  const source = String(text ?? "").replace(/\r\n?/g, "\n").trim();
  if (!source) return null;
  const id = makeId("pp");
  const createdAt = Date.now();
  const notes: string[] = [];
  let next = source;
  let kind: "text" | "feedback" = "text";

  if (action === "rewrite") {
    let index = 0;
    next = mapProseLines(source, (line) => {
      const trimmed = line.trim();
      const lead = REWRITE_LEADS[index % REWRITE_LEADS.length];
      index += 1;
      return `${lead} ${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`;
    });
  } else if (action === "shorten") {
    next = mapProseLines(source, (line) => {
      const trimmed = line.trim();
      const words = trimmed.split(/\s+/);
      if (words.length <= 6) return line;
      const target = Math.max(4, Math.round(words.length * 0.65));
      const sentences = splitSentences(trimmed);
      const kept: string[] = [];
      let count = 0;
      for (const sentence of sentences) {
        const size = sentence.split(/\s+/).filter(Boolean).length;
        if (kept.length > 0 && count + size > target + 2) break;
        if (kept.length === 0 && size > target + 2) {
          kept.push(`${sentence.split(/\s+/).slice(0, target).join(" ").replace(/[,;:.]?$/, "")}.`);
          break;
        }
        kept.push(sentence);
        count += size;
      }
      return kept.join(" ") || line;
    });
  } else if (action === "expand") {
    next = mapProseLines(source, (line) => `${line.trim()} In practice, that means one clear step you can repeat.`);
  } else if (action === "simplify") {
    next = mapProseLines(source, (line) => {
      let out = swapAll(line, SIMPLE_SWAPS);
      const sentences = splitSentences(out).flatMap((sentence) => {
        const words = sentence.split(/\s+/);
        if (words.length <= 24) return [sentence];
        const cut = sentence.search(/,\s+(and|but|so|because|which|that)\s+/i);
        if (cut > 20) return [sentence.slice(0, cut).trim() + ".", sentence.slice(cut).replace(/^,\s*/, "").replace(/^(and|but|so|because|which|that)\s+/i, (m) => m.charAt(0).toUpperCase() + m.slice(1))].map((s) => s.charAt(0).toUpperCase() + s.slice(1));
        return [sentence];
      });
      return sentences.join(" ");
    });
  } else if (action === "conversational") {
    next = mapProseLines(source, (line) => swapAll(line, SPEAK_SWAPS));
  } else if (action === "pronunciation") {
    const words = hardWordsOf(source);
    if (words.length === 0) {
      notes.push("No long or hard words were found. Nothing to add.");
    }
    for (const word of words) {
      const hint = syllableHint(word);
      notes.push(`${word}: ${hint}`);
      const pattern = new RegExp(`\\b(${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\b`);
      next = next.replace(pattern, `$1 [say: ${word} = ${hint}]`);
    }
  } else if (action === "pauses") {
    const lines = source.split("\n");
    const out: string[] = [];
    let added = 0;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      out.push(line);
      const trimmed = line.trim();
      const isProse = trimmed && !/^(#{1,2}\s|---+$|\[|([A-Z][A-Za-z0-9 .'-]{0,28}:)$)/.test(trimmed);
      const nextTrimmed = (lines[i + 1] ?? "").trim();
      if (isProse && !/^\[pause/i.test(nextTrimmed)) {
        out.push("[pause 2s]");
        added += 1;
      }
    }
    next = out.join("\n");
    notes.push(`Added ${added} pause ${added === 1 ? "marker" : "markers"}.`);
  } else if (action === "improve") {
    next = source
      .split("\n")
      .map((line) => line.replace(/[ \t]+$/g, "").replace(/[ \t]{2,}/g, " ").replace(/\b(\w+)\s+\1\b/gi, "$1").replace(/([a-z])([A-Z])/g, "$1 $2"))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/([,.;:!?])(?=[A-Za-z])/g, "$1 ");
    const wordsBefore = source.split(/\s+/).length;
    const wordsAfter = next.split(/\s+/).length;
    notes.push(String(next) === source ? "The script is already tidy." : `Tidied spacing, punctuation and doubled words (${wordsBefore} → ${wordsAfter} words).`);
  } else if (action === "feedback") {
    kind = "feedback";
    const feedback = deliveryFeedback(source, targetSeconds);
    notes.push(...feedback.notes);
    return {
      id,
      action,
      label: meta.label,
      kind,
      text: source,
      notes,
      summary: `Delivery score ${feedback.score} / 100`,
      createdAt,
    };
  }

  const before = parsePrompterScript(source).wordCount;
  const after = parsePrompterScript(next);
  const summary = `${before} words → ${after.wordCount} words · about ${formatClock(after.readingSeconds)} to read`;
  if (next === source) {
    if (notes.length === 0) notes.push("This action made no change.");
    return { id, action, label: meta.label, kind: "feedback", text: source, notes, summary: "No change needed", createdAt };
  }
  return { id, action, label: meta.label, kind: "text", text: next, notes, summary, createdAt };
}

/* ------------------------------------------------------------------ */
/* Script versions                                                     */
/* ------------------------------------------------------------------ */

export function makePrompterVersion(text: string, options: { label: string; origin: string; id?: string; createdAt?: number }): PrompterVersion {
  return {
    id: options.id || makeId("pv"),
    label: String(options.label || "Version").replace(/\s+/g, " ").trim().slice(0, 80) || "Version",
    origin: String(options.origin || "manual").replace(/\s+/g, " ").trim().slice(0, 40) || "manual",
    createdAt: options.createdAt ?? Date.now(),
    text: String(text ?? "").slice(0, 40000),
  };
}

export function addPrompterVersion(versions: readonly PrompterVersion[], version: PrompterVersion): PrompterVersion[] {
  return [version, ...versions].slice(0, MAX_PROMPTER_VERSIONS);
}

/* ------------------------------------------------------------------ */
/* Speech matching for voice-paced scrolling                           */
/* ------------------------------------------------------------------ */

export function isApproxWord(spoken: string, heard: string): boolean {
  if (!spoken || !heard) return false;
  if (spoken === heard) return true;
  if (spoken.length < 4 || heard.length < 4) return false;
  if (Math.abs(spoken.length - heard.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < spoken.length && j < heard.length) {
    if (spoken[i] === heard[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (spoken.length > heard.length) i += 1;
    else if (heard.length > spoken.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  return edits <= 1;
}

export type SpeechMatch = { cursor: number; matched: number; score: number };

/**
 * Compares the last few heard words with the script words near the cursor.
 * Returns the new reading position (index after the matched words), or null
 * when the heard words do not match anything in the search window.
 */
export function findSpeechMatch(spoken: readonly string[], heard: readonly string[], cursor: number, windowSize: number = 25): SpeechMatch | null {
  const heardWords = heard.map(normalizeWord).filter(Boolean);
  if (heardWords.length === 0 || spoken.length === 0) return null;
  const k = Math.min(5, heardWords.length);
  const tail = heardWords.slice(heardWords.length - k);
  const start = Math.max(k - 1, cursor - 1);
  const end = Math.min(spoken.length - 1, cursor + windowSize);
  let best: SpeechMatch | null = null;
  for (let candidate = start; candidate <= end; candidate += 1) {
    let matched = 0;
    for (let j = 0; j < k; j += 1) {
      const scriptWord = spoken[candidate - k + 1 + j] ?? "";
      if (isApproxWord(scriptWord, tail[j])) matched += 1;
    }
    const score = matched / k;
    const enough = k === 1 ? matched === 1 : score >= 0.5;
    if (!enough) continue;
    const option: SpeechMatch = { cursor: candidate + 1, matched, score };
    if (!best || option.score > best.score || (option.score === best.score && option.cursor < best.cursor)) best = option;
  }
  return best;
}

export function sentenceForWord(script: PrompterScript, cursor: number): string {
  if (cursor <= 0 || script.wordToSentence.length === 0) return script.wordToSentence[0] ?? "";
  const index = Math.min(script.wordToSentence.length - 1, cursor - 1);
  return script.wordToSentence[index] ?? "";
}

export const SPEECH_LANGUAGES: { id: string; label: string }[] = [
  { id: "en-US", label: "English (US)" },
  { id: "en-GB", label: "English (UK)" },
  { id: "en-AU", label: "English (Australia)" },
  { id: "es-ES", label: "Spanish (Spain)" },
  { id: "fr-FR", label: "French" },
  { id: "de-DE", label: "German" },
  { id: "pt-BR", label: "Portuguese (Brazil)" },
  { id: "id-ID", label: "Indonesian" },
];

/* ------------------------------------------------------------------ */
/* Keyboard shortcuts                                                  */
/* ------------------------------------------------------------------ */

export type PrompterShortcutId = "playPause" | "speedUp" | "speedDown" | "back" | "forward" | "restart" | "prevScene" | "nextScene" | "fullscreen" | "mirror" | "record" | "stop";
export type PrompterShortcutMap = Record<PrompterShortcutId, string>;

export const PROMPTER_SHORTCUTS: { id: PrompterShortcutId; label: string; hint: string; key: string }[] = [
  { id: "playPause", label: "Play or pause", hint: "Start or pause automatic scrolling.", key: "space" },
  { id: "speedUp", label: "Faster scroll", hint: "Raise the scroll speed.", key: "arrowup" },
  { id: "speedDown", label: "Slower scroll", hint: "Lower the scroll speed.", key: "arrowdown" },
  { id: "back", label: "Scroll back", hint: "Move the script up a little.", key: "arrowleft" },
  { id: "forward", label: "Scroll forward", hint: "Move the script down a little.", key: "arrowright" },
  { id: "restart", label: "Restart script", hint: "Go back to the top and stop.", key: "home" },
  { id: "prevScene", label: "Previous scene", hint: "Jump to the scene before this one.", key: "pageup" },
  { id: "nextScene", label: "Next scene", hint: "Jump to the next scene.", key: "pagedown" },
  { id: "fullscreen", label: "Full screen", hint: "Enter or leave the distraction-free prompter.", key: "f" },
  { id: "mirror", label: "Mirror text", hint: "Flip the script for a mirror rig.", key: "m" },
  { id: "record", label: "Start or stop recording", hint: "Start or stop the current recording mode.", key: "r" },
  { id: "stop", label: "Stop reading", hint: "Stop scrolling and return to the top.", key: "x" },
];

export const DEFAULT_SHORTCUTS: PrompterShortcutMap = PROMPTER_SHORTCUTS.reduce((map, item) => {
  map[item.id] = item.key;
  return map;
}, {} as PrompterShortcutMap);

export function normalizeEventKey(key: string): string {
  if (key === " " || key === "Spacebar") return "space";
  return String(key ?? "").toLowerCase();
}

export function keyLabel(key: string): string {
  const names: Record<string, string> = {
    space: "Space",
    arrowup: "↑ Arrow Up",
    arrowdown: "↓ Arrow Down",
    arrowleft: "← Arrow Left",
    arrowright: "→ Arrow Right",
    pageup: "Page Up",
    pagedown: "Page Down",
    home: "Home",
    end: "End",
    escape: "Escape",
    enter: "Enter",
    tab: "Tab",
    backspace: "Backspace",
  };
  return names[key] ?? (key.length === 1 ? key.toUpperCase() : key);
}

export function sanitizeShortcutMap(raw: unknown): PrompterShortcutMap {
  const out: PrompterShortcutMap = { ...DEFAULT_SHORTCUTS };
  if (!raw || typeof raw !== "object") return out;
  const row = raw as Record<string, unknown>;
  for (const item of PROMPTER_SHORTCUTS) {
    const value = row[item.id];
    if (typeof value === "string" && value.trim() && value.length <= 24) out[item.id] = value.toLowerCase();
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Display settings and presets                                        */
/* ------------------------------------------------------------------ */

export type PrompterFontId = "sans" | "serif" | "mono" | "rounded";

export const PROMPTER_FONTS: { id: PrompterFontId; label: string; stack: string }[] = [
  { id: "sans", label: "Sans (clean)", stack: 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif' },
  { id: "serif", label: "Serif (classic)", stack: 'Georgia, "Times New Roman", serif' },
  { id: "mono", label: "Mono (even spacing)", stack: 'ui-monospace, Consolas, "Courier New", monospace' },
  { id: "rounded", label: "Rounded (friendly)", stack: '"Arial Rounded MT Bold", "Trebuchet MS", "Segoe UI", sans-serif' },
];

export function prompterFontStack(id: string): string {
  return PROMPTER_FONTS.find((font) => font.id === id)?.stack ?? PROMPTER_FONTS[0].stack;
}

export type PrompterDisplay = {
  fontFamily: PrompterFontId;
  fontSize: number;
  fontColor: string;
  background: string;
  maxWidth: number;
  lineHeight: number;
  paragraphSpacing: number;
  align: "left" | "center";
  guide: boolean;
  highlightColor: string;
  readingPosition: number;
  textTop: number;
  mirror: boolean;
};

export const DEFAULT_DISPLAY: PrompterDisplay = {
  fontFamily: "sans",
  fontSize: 50,
  fontColor: "#f2f7ff",
  background: "#050b15",
  maxWidth: 768,
  lineHeight: 1.5,
  paragraphSpacing: 0.6,
  align: "center",
  guide: true,
  highlightColor: "#5aa9ff",
  readingPosition: 34,
  textTop: 19,
  mirror: false,
};

export type PrompterPreset = { id: string; name: string; display: PrompterDisplay };

function hexOr(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(text) ? text : fallback;
}

function clampTo(value: unknown, min: number, max: number, fallback: number): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function sanitizeDisplay(raw: unknown): PrompterDisplay {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_DISPLAY };
  const row = raw as Record<string, unknown>;
  const base = DEFAULT_DISPLAY;
  const font = PROMPTER_FONTS.some((entry) => entry.id === row.fontFamily) ? (row.fontFamily as PrompterFontId) : base.fontFamily;
  return {
    fontFamily: font,
    fontSize: Math.round(clampTo(row.fontSize, 24, 140, base.fontSize) / 2) * 2,
    fontColor: hexOr(row.fontColor, base.fontColor),
    background: hexOr(row.background, base.background),
    maxWidth: Math.round(clampTo(row.maxWidth, 420, 1400, base.maxWidth) / 20) * 20,
    lineHeight: Math.round(clampTo(row.lineHeight, 1, 2.4, base.lineHeight) * 20) / 20,
    paragraphSpacing: Math.round(clampTo(row.paragraphSpacing, 0, 2.4, base.paragraphSpacing) * 10) / 10,
    align: row.align === "left" ? "left" : "center",
    guide: row.guide !== false,
    highlightColor: hexOr(row.highlightColor, base.highlightColor),
    readingPosition: Math.round(clampTo(row.readingPosition, 15, 60, base.readingPosition)),
    textTop: Math.round(clampTo(row.textTop, 5, 50, base.textTop)),
    mirror: row.mirror === true,
  };
}

export function sanitizePresets(raw: unknown): PrompterPreset[] {
  if (!Array.isArray(raw)) return [];
  const out: PrompterPreset[] = [];
  for (const item of raw.slice(0, 20)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const name = String(row.name ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!name) continue;
    out.push({ id: String(row.id ?? makeId("preset")).slice(0, 60), name, display: sanitizeDisplay(row.display) });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Recording helpers                                                   */
/* ------------------------------------------------------------------ */

export function prompterModeLabel(mode: PrompterRecordingMode): string {
  if (mode === "camera") return "Camera";
  if (mode === "screen") return "Screen";
  if (mode === "camera-screen") return "Camera + screen";
  if (mode === "voiceover") return "Voiceover";
  return "Practice";
}

export function recordingExtensionFor(mime: string): string {
  const type = String(mime ?? "").toLowerCase();
  if (type.includes("mp4") && type.startsWith("audio/")) return "m4a";
  if (type.includes("mp4")) return "mp4";
  if (type.startsWith("audio/")) return "webm";
  if (type.includes("webm")) return "webm";
  return "webm";
}

export function isAudioRecording(mode: PrompterRecordingMode, mime: string): boolean {
  return mode === "voiceover" || String(mime ?? "").toLowerCase().startsWith("audio/");
}

export function nextTakeNumber(recordings: readonly PrompterRecording[], sceneId: string, mode: PrompterRecordingMode): number {
  let max = 0;
  const scoped = sceneId || "all";
  for (const recording of recordings) {
    const recScene = recording.sceneId || "all";
    if (recScene !== scoped) continue;
    if (recording.mode !== mode) continue;
    if (recording.take > max) max = recording.take;
  }
  return max + 1;
}

export function prompterRecordingName(mode: PrompterRecordingMode, take: number, sceneTitle: string = ""): string {
  const base = mode === "voiceover" ? "Voiceover" : mode === "camera" ? "Camera take" : mode === "screen" ? "Screen take" : mode === "camera-screen" ? "Screen + camera take" : "Practice take";
  const title = sceneTitle.trim();
  return (title ? `${title} · ${base} ${take}` : `${base} ${take}`).slice(0, 120);
}

export function ensureExtension(name: string, extension: string): string {
  const ext = String(extension || "webm").replace(/[^a-z0-9]/gi, "").toLowerCase() || "webm";
  const trimmed = String(name || "Recording").replace(/\s+/g, " ").trim().slice(0, 110) || "Recording";
  return trimmed.toLowerCase().endsWith(`.${ext}`) ? trimmed : `${trimmed}.${ext}`;
}

export function prompterRecordingFileName(projectName: string, recording: Pick<PrompterRecording, "name" | "extension">): string {
  const safe = (value: string) => value.replace(/[^A-Za-z0-9._ -]+/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "Recording";
  return `${safe(projectName)}-${safe(recording.name)}.${String(recording.extension || "webm").replace(/[^a-z0-9]/gi, "").toLowerCase() || "webm"}`;
}

export function formatBytesShort(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(value / 1024))} KB`;
}

/** Adds a recording to the library list. New recordings go to the front. */
export function addPrompterRecording(list: readonly PrompterRecording[], recording: PrompterRecording): PrompterRecording[] {
  return [recording, ...list].slice(0, MAX_PROMPTER_RECORDINGS);
}

/** Text for a recovered draft: a short plain hint of the first line. */
export function recordingPreviewLine(recording: Pick<PrompterRecording, "sceneTitle" | "name">): string {
  return recording.sceneTitle || recording.name;
}

export { estimateSeconds };
