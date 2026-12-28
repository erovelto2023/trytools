/**
 * Whole-book wording check for Book Studio.
 * Pure helpers with no React, browser or server imports so the same code
 * runs in the page and in node tests.
 *
 * Checks every chapter of one book for words and phrases that repeat.
 * Each match keeps its position in the chapter text so the page can open
 * the match in the chapter editor. Ignored words and phrases are kept
 * out of the result.
 */

export const WORDING_LIMITS = {
  minWordLength: 4,
  minWordCount: 4,
  phraseMinWords: 3,
  phraseMaxWords: 6,
  minPhraseCount: 2,
  maxWordFlags: 40,
  maxPhraseFlags: 40,
  maxMatchesPerFlag: 100,
  maxIgnored: 200,
  maxIgnoreEntryLength: 100,
} as const;

export type WordingKind = "word" | "phrase";

/** Words and phrases hidden from the check for one book. Keys are normalized. */
export type WordingIgnore = {
  words: string[];
  phrases: string[];
};

export type WordingChapter = {
  id: string;
  text: string;
};

export type WordingMatch = {
  chapterId: string;
  /** Start index in the chapter text. */
  start: number;
  /** End index in the chapter text, not inclusive. */
  end: number;
  /** Short text around the match, with … where it was cut. */
  snippet: string;
};

export type WordingFlag = {
  kind: WordingKind;
  /** Normalized key. Use this for the ignore list. */
  key: string;
  /** Text to show: the word in lowercase, or the first phrase as written. */
  text: string;
  /** Total times the word or phrase appears in the checked chapters. */
  count: number;
  chapterIds: string[];
  /** The first matches, in chapter then text order. */
  matches: WordingMatch[];
};

export type WordingReport = {
  chaptersChecked: number;
  wordsChecked: number;
  words: WordingFlag[];
  phrases: WordingFlag[];
};

export type WordingOptions = {
  ignore?: Partial<WordingIgnore>;
  /** Names or words to skip in the repeated word list, such as character names. */
  excludeWords?: string[];
};

/** Grammar words that carry no style signal on their own. */
const STOP_WORDS = new Set(
  (
    "a an the and or but if of to in on at by for from with as into onto over under up down out off about after " +
    "before between during through he she it they we you i his her its their our your my me him them us is are was " +
    "were be been being am has have had do does did will would could should can may might must shall not no so this " +
    "that these those then than there here when where why how what which who whom all any both each few more most " +
    "other some such only own same too"
  ).split(" ")
);

const TOKEN_PATTERN = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

type Token = {
  raw: string;
  norm: string;
  start: number;
  end: number;
};

function norm(value: string): string {
  return value.replace(/[’‘]/g, "'").toLowerCase();
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const start = match.index ?? 0;
    tokens.push({ raw: match[0], norm: norm(match[0]), start, end: start + match[0].length });
  }
  return tokens;
}

/** Lowercase, straighten apostrophes and collapse spaces for an ignore entry. */
export function normalizeIgnoreEntry(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .slice(0, WORDING_LIMITS.maxIgnoreEntryLength)
    .trim();
}

/** Cleans a saved ignore list: strings only, normalized, no repeats, capped. */
export function cleanIgnoreList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const list: string[] = [];
  const seen = new Set<string>();
  for (const item of value.slice(0, WORDING_LIMITS.maxIgnored * 2)) {
    const key = normalizeIgnoreEntry(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    list.push(key);
    if (list.length >= WORDING_LIMITS.maxIgnored) break;
  }
  return list;
}

export function emptyWordingIgnore(): WordingIgnore {
  return { words: [], phrases: [] };
}

function excerpt(text: string, start: number, end: number): string {
  const from = Math.max(0, start - 32);
  const to = Math.min(text.length, end + 32);
  const body = text.slice(from, to).replace(/\s+/g, " ").trim();
  return `${from > 0 ? "…" : ""}${body}${to < text.length ? "…" : ""}`;
}

function skipWordSet(words: string[] | undefined): Set<string> {
  const out = new Set<string>();
  for (const item of words ?? []) {
    if (typeof item !== "string") continue;
    for (const token of tokenize(item)) out.add(token.norm);
  }
  return out;
}

/** True when `inner` appears word for word, in order, inside `outer`. */
function includesPhrase(outer: string[], inner: string[]): boolean {
  if (inner.length > outer.length) return false;
  const last = outer.length - inner.length;
  for (let i = 0; i <= last; i += 1) {
    let same = true;
    for (let j = 0; j < inner.length; j += 1) {
      if (outer[i + j] !== inner[j]) {
        same = false;
        break;
      }
    }
    if (same) return true;
  }
  return false;
}

type WordEntry = {
  key: string;
  count: number;
  chapterIds: string[];
  seen: Set<string>;
  matches: WordingMatch[];
};

type PhraseEntry = {
  key: string;
  words: string[];
  count: number;
  sample: string;
  chapterIds: string[];
  seen: Set<string>;
  matches: WordingMatch[];
};

export function checkWording(chapters: WordingChapter[] = [], options: WordingOptions = {}): WordingReport {
  const ignore = options.ignore ?? {};
  const ignoredWords = new Set(cleanIgnoreList(ignore.words));
  const ignoredPhrases = new Set(cleanIgnoreList(ignore.phrases));
  const excluded = skipWordSet(options.excludeWords);
  const limits = WORDING_LIMITS;

  const usable = chapters.filter(
    (chapter) => chapter && typeof chapter.id === "string" && typeof chapter.text === "string" && chapter.text.trim()
  );

  const wordCounts = new Map<string, WordEntry>();
  const phraseCounts = new Map<string, PhraseEntry>();
  let wordsChecked = 0;

  for (const chapter of usable) {
    const tokens = tokenize(chapter.text);
    wordsChecked += tokens.length;

    /* Single words. */
    for (const token of tokens) {
      if (token.norm.length < limits.minWordLength) continue;
      if (STOP_WORDS.has(token.norm) || excluded.has(token.norm)) continue;
      let entry = wordCounts.get(token.norm);
      if (!entry) {
        entry = { key: token.norm, count: 0, chapterIds: [], seen: new Set(), matches: [] };
        wordCounts.set(token.norm, entry);
      }
      entry.count += 1;
      if (!entry.seen.has(chapter.id)) {
        entry.seen.add(chapter.id);
        entry.chapterIds.push(chapter.id);
      }
      if (entry.matches.length < limits.maxMatchesPerFlag) {
        entry.matches.push({
          chapterId: chapter.id,
          start: token.start,
          end: token.end,
          snippet: excerpt(chapter.text, token.start, token.end),
        });
      }
    }

    /* Phrases of 3 to 6 words. Phrases made only of grammar words are skipped. */
    for (let size = limits.phraseMinWords; size <= limits.phraseMaxWords; size += 1) {
      for (let start = 0; start + size <= tokens.length; start += 1) {
        const slice = tokens.slice(start, start + size);
        if (slice.every((token) => STOP_WORDS.has(token.norm))) continue;
        const key = slice.map((token) => token.norm).join(" ");
        if (ignoredPhrases.has(key)) continue;
        let entry = phraseCounts.get(key);
        if (!entry) {
          entry = {
            key,
            words: slice.map((token) => token.norm),
            count: 0,
            sample: slice.map((token) => token.raw).join(" "),
            chapterIds: [],
            seen: new Set(),
            matches: [],
          };
          phraseCounts.set(key, entry);
        }
        entry.count += 1;
        if (!entry.seen.has(chapter.id)) {
          entry.seen.add(chapter.id);
          entry.chapterIds.push(chapter.id);
        }
        if (entry.matches.length < limits.maxMatchesPerFlag) {
          const matchStart = slice[0].start;
          const matchEnd = slice[size - 1].end;
          entry.matches.push({
            chapterId: chapter.id,
            start: matchStart,
            end: matchEnd,
            snippet: excerpt(chapter.text, matchStart, matchEnd),
          });
        }
      }
    }
  }

  const words: WordingFlag[] = [...wordCounts.values()]
    .filter((entry) => entry.count >= limits.minWordCount && !ignoredWords.has(entry.key))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, limits.maxWordFlags)
    .map((entry) => ({
      kind: "word" as const,
      key: entry.key,
      text: entry.key,
      count: entry.count,
      chapterIds: entry.chapterIds,
      matches: entry.matches,
    }));

  /* Longer phrases first, so a phrase that sits inside a longer repeated phrase is listed once. */
  const candidates = [...phraseCounts.values()]
    .filter((entry) => entry.count >= limits.minPhraseCount)
    .sort((a, b) => b.words.length - a.words.length || b.count - a.count || a.key.localeCompare(b.key));

  const kept: PhraseEntry[] = [];
  for (const candidate of candidates) {
    if (kept.length >= limits.maxPhraseFlags) break;
    if (kept.some((entry) => includesPhrase(entry.words, candidate.words))) continue;
    kept.push(candidate);
  }

  const phrases: WordingFlag[] = kept
    .sort((a, b) => b.count - a.count || b.words.length - a.words.length || a.key.localeCompare(b.key))
    .map((entry) => ({
      kind: "phrase" as const,
      key: entry.key,
      text: entry.sample,
      count: entry.count,
      chapterIds: entry.chapterIds,
      matches: entry.matches,
    }));

  return { chaptersChecked: usable.length, wordsChecked, words, phrases };
}
