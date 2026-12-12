import type { GuessRow, Mark } from "./types";

export const DEFAULT_WORD_LENGTH = 5;
export const DEFAULT_ATTEMPTS = 6;
export const MIN_ATTEMPTS = 4;
export const MAX_ATTEMPTS = 10;
export const MIN_WORD_LENGTH = 3;
export const MAX_WORD_LENGTH = 12;

/** Trim, uppercase and reject anything that is not A–Z. */
export function normalizeWord(value: string): string {
  return value.trim().toUpperCase();
}

export function isPlainWord(value: string): boolean {
  return /^[A-Z]+$/.test(value);
}

/**
 * Wordle-style feedback. Two passes:
 * 1. Mark exact matches and count only the answer letters left over.
 * 2. Mark present while an unused copy of that letter remains.
 */
export function scoreGuess(answer: string, guess: string): Mark[] {
  const a = normalizeWord(answer);
  const g = normalizeWord(guess);
  if (a.length !== g.length || a.length === 0) {
    throw new Error("Answer and guess must have the same non-zero length.");
  }

  const marks: Mark[] = Array.from({ length: g.length }, () => "absent");
  const remaining = new Map<string, number>();

  for (let i = 0; i < a.length; i += 1) {
    if (a[i] === g[i]) {
      marks[i] = "correct";
    } else {
      remaining.set(a[i], (remaining.get(a[i]) ?? 0) + 1);
    }
  }

  for (let i = 0; i < g.length; i += 1) {
    if (marks[i] === "correct") continue;
    const left = remaining.get(g[i]) ?? 0;
    if (left > 0) {
      marks[i] = "present";
      remaining.set(g[i], left - 1);
    }
  }

  return marks;
}

/** Build rows from guesses, stopping at the winning row. */
export function scoreRows(answer: string, guesses: string[]): GuessRow[] {
  const rows: GuessRow[] = [];
  for (const guess of guesses) {
    rows.push({ guess: normalizeWord(guess), marks: scoreGuess(answer, guess) });
    if (normalizeWord(guess) === normalizeWord(answer)) break;
  }
  return rows;
}

export function isSolved(row: GuessRow, answer: string): boolean {
  return row.guess === normalizeWord(answer) && row.marks.every((mark) => mark === "correct");
}

/**
 * Best state for each letter on the keyboard: correct beats present, present
 * beats absent.
 */
export function keyboardStates(rows: GuessRow[]): Record<string, Mark> {
  const rank: Record<Mark, number> = { absent: 1, present: 2, correct: 3 };
  const states: Record<string, Mark> = {};
  for (const row of rows) {
    row.guess.split("").forEach((letter, index) => {
      const mark = row.marks[index];
      if (!states[letter] || rank[mark] > rank[states[letter]]) states[letter] = mark;
    });
  }
  return states;
}

export function isValidWordForLength(word: string, length: number): boolean {
  const value = normalizeWord(word);
  return value.length === length && isPlainWord(value);
}

export function toggleLetter(current: string, letter: string, length: number): string {
  if (current.length >= length) return current;
  return current + letter.toUpperCase();
}

export function removeLetter(current: string): string {
  return current.slice(0, -1);
}
