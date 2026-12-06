import type {
  DoublePhraseLetter,
  DoublePlacement,
  DoublePuzzle,
  DoubleSpec,
  DoubleWord,
} from "./types";
import { cleanDoubleWords, normalizePhrase, phraseLetters } from "./presets";
import { mulberry32 } from "../word-search/generator";

function scrambleWord(answer: string, random: () => number): string {
  if (answer.length < 3) return answer;

  const letters = answer.split("");
  let candidate = answer;
  for (let attempt = 0; attempt < 12 && candidate === answer; attempt += 1) {
    for (let index = letters.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [letters[index], letters[swap]] = [letters[swap], letters[index]];
    }
    candidate = letters.join("");
  }
  return candidate;
}

/**
 * Maximum bipartite matching between phrase blanks and answer words: every
 * blank needs a different word that contains its letter. Ungreedy matching
 * means a rare letter ("Y" in GALAXY) is not stolen by an earlier blank.
 */
function matchSlots(letters: string[], words: DoubleWord[]): {
  wordSlots: (number | null)[];
  slotWords: (number | null)[];
} {
  const edges = letters.map((letter) => words.map((word) => word.answer.includes(letter)));
  const wordSlots: (number | null)[] = words.map(() => null);

  const augment = (slot: number, used: boolean[]): boolean => {
    if (used[slot]) return false;
    used[slot] = true;

    for (let index = 0; index < words.length; index += 1) {
      if (!edges[slot][index]) continue;
      const current = wordSlots[index];
      if (current === null || augment(current, used)) {
        wordSlots[index] = slot;
        return true;
      }
    }

    return false;
  };

  for (let slot = 0; slot < letters.length; slot += 1) {
    augment(slot, letters.map(() => false));
  }

  const slotWords: (number | null)[] = letters.map(() => null);
  wordSlots.forEach((slot, index) => {
    if (slot !== null) slotWords[slot] = index;
  });

  return { wordSlots, slotWords };
}

/** Deterministic for a given spec and seed. */
export function generateDouble(spec: DoubleSpec): DoublePuzzle {
  const words = cleanDoubleWords(spec.words);
  const phrase = normalizePhrase(spec.phrase);
  const letters = phraseLetters(phrase);
  const { wordSlots, slotWords } = matchSlots(letters, words);

  const random = mulberry32((spec.seed >>> 0) || 1);
  const placements: DoublePlacement[] = words.map((word, index) => {
    const slot = wordSlots[index];
    return {
      answer: word.answer,
      clue: word.clue,
      scrambled: scrambleWord(word.answer, random),
      keyLetter: slot === null ? null : letters[slot],
      slot: slot === null ? null : slot + 1,
    };
  });

  // The phrase keeps its word breaks so the blanks can be laid out in groups.
  const phraseGroups: DoublePhraseLetter[][] = [];
  let number = 0;
  for (const chunk of phrase.split(" ").filter(Boolean)) {
    const group: DoublePhraseLetter[] = [];
    for (let index = 0; index < chunk.length; index += 1) {
      const slot = number;
      number += 1;
      const sourceWord = slotWords[slot];
      group.push({
        letter: chunk[index],
        number: slot + 1,
        source: sourceWord === null ? null : words[sourceWord].answer,
      });
    }
    phraseGroups.push(group);
  }

  const missing: number[] = [];
  letters.forEach((_, slot) => {
    if (slotWords[slot] === null) missing.push(slot + 1);
  });

  return {
    spec: { ...spec, phrase, words },
    words: placements,
    phrase: phraseGroups,
    missing,
    unusedWords: placements.filter((placement) => placement.slot === null).map((placement) => placement.answer),
  };
}

export function doubleFromSnapshot(snapshot: { title: string; subtitle: string; spec: DoubleSpec }): DoublePuzzle {
  const puzzle = generateDouble(snapshot.spec);
  return { ...puzzle, spec: { ...puzzle.spec, title: snapshot.title, subtitle: snapshot.subtitle } };
}

/** Where the circled letter sits in a word (the first occurrence). */
export function keyIndex(text: string, letter: string | null): number {
  if (!letter) return -1;
  return text.indexOf(letter);
}

/** Phrase letters as a flat list, ready for blank number lookups. */
export function phraseBlankCount(puzzle: DoublePuzzle): number {
  return puzzle.phrase.reduce((sum, group) => sum + group.length, 0);
}
