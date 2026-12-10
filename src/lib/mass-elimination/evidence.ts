import { hashSeed, randomFor } from "../deduction/random";
import { entryLabel } from "./types";
import type { MassEliminationBook } from "./types";

export type EvidenceRow = { entry: number; name: string; page: number; chapter: number };

const EDGE_STOP = new Set([
  "a", "an", "the", "of", "in", "on", "at", "to", "with", "and", "or", "as", "is", "are",
  "was", "were", "be", "for", "by", "from", "that", "this", "its",
]);

/** The sentences of a rule, as words, without the shared opening of every card. */
function ruleSentences(text: string): string[][] {
  return text
    .replace(/at least one of these is true of the killer:/gi, " ")
    .replace(/\bthe killer's\b/gi, " ")
    .replace(/\bthe killer\b/gi, " ")
    .split(/(?<=[.!?;:])\s+/)
    .map((part) =>
      part.replace(/[.,;:!?"'’]+/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean)
    )
    .filter((words) => words.length > 0);
}

function trimEdges(words: string[]): string[] {
  let start = 0;
  let end = words.length;
  while (start < end && EDGE_STOP.has(words[start].toLowerCase())) start += 1;
  while (end > start && EDGE_STOP.has(words[end - 1].toLowerCase())) end -= 1;
  return words.slice(start, end);
}

function sentenceCase(value: string): string {
  const text = value.trim();
  if (!text) return "";
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

function titleFrom(words: string[]): string {
  return sentenceCase(trimEdges(words.slice(0, 12)).join(" "));
}

/**
 * A short title for each card, taken from its own rule. The first sentence is the
 * first choice. When several rules start the same way, the last sentence is used
 * instead, because it holds the detail that tells those cards apart. No two
 * cards get the same title.
 */
export function evidenceCardTitles(clues: { number: number; text: string }[]): Record<number, string> {
  const items = clues.map((clue) => {
    const sentences = ruleSentences(clue.text);
    return { number: clue.number, sentences, flat: sentences.flat() };
  });
  const titles: Record<number, string> = {};
  const used = new Set<string>();

  const heads = new Map<number, string>();
  for (const item of items) heads.set(item.number, titleFrom(item.sentences[0] ?? item.flat));

  const counts = new Map<string, number>();
  for (const head of heads.values()) {
    if (head) counts.set(head.toLowerCase(), (counts.get(head.toLowerCase()) ?? 0) + 1);
  }
  for (const item of items) {
    const head = heads.get(item.number) ?? "";
    if (head && (counts.get(head.toLowerCase()) ?? 0) === 1) {
      titles[item.number] = head;
      used.add(head.toLowerCase());
    }
  }

  for (const item of items) {
    if (titles[item.number]) continue;
    const candidates = [
      titleFrom(item.sentences[item.sentences.length - 1] ?? []),
      titleFrom(item.flat.slice(-10)),
      titleFrom(item.flat.slice(-14)),
      titleFrom([...item.flat.slice(0, 3), ...item.flat.slice(-8)]),
    ];
    let picked = candidates.find((value) => value && !used.has(value.toLowerCase())) ?? "";
    if (!picked) {
      const base = candidates[0] || "Rule";
      let counter = 1;
      let unique = base;
      while (used.has(unique.toLowerCase())) {
        counter += 1;
        unique = `${base} ${counter}`;
      }
      picked = unique;
    }
    titles[item.number] = picked;
    used.add(picked.toLowerCase());
  }
  return titles;
}

/**
 * Shortens a name until it fits the width, cuts only between words, and ends
 * the result with "...". The caller passes a measure that uses the real font.
 */
export function fitName(
  name: string,
  measure: (value: string) => number,
  maxWidth: number
): string {
  const full = name.trim();
  if (!full || measure(full) <= maxWidth) return full;
  const words = full.split(/\s+/).filter(Boolean);
  for (let count = words.length - 1; count >= 1; count -= 1) {
    const candidate = `${words.slice(0, count).join(" ")}...`;
    if (measure(candidate) <= maxWidth) return candidate;
  }
  // One long word: there is no word boundary left, so trim characters.
  let cut = words[0] ?? full;
  while (cut.length > 1 && measure(`${cut}...`) > maxWidth) cut = cut.slice(0, -1);
  return `${cut}...`;
}

/** Rows in a card's example table. */
export const EVIDENCE_ROWS = 3;

/**
 * Three real entries from the register for a card's example table. They show
 * the record columns the reader must use. The answer is never in the table.
 */
export function evidenceRows(
  book: MassEliminationBook,
  clueNumber: number,
  count = EVIDENCE_ROWS
): EvidenceRow[] {
  const random = randomFor(hashSeed(`${book.settings.seed}:evidence:${clueNumber}`));
  const rows: EvidenceRow[] = [];
  const used = new Set<number>();
  let guard = 0;
  while (rows.length < count && guard < count * 60) {
    guard += 1;
    const candidate = book.candidates[Math.floor(random() * book.candidates.length)];
    if (!candidate) continue;
    if (candidate.id === book.answerId) continue;
    if (used.has(candidate.globalIndex)) continue;
    used.add(candidate.globalIndex);
    rows.push({
      entry: candidate.globalIndex + 1,
      name: entryLabel(candidate),
      page: candidate.pageNumber,
      chapter: candidate.chapterNumber,
    });
  }
  return rows.sort((a, b) => a.entry - b.entry);
}
