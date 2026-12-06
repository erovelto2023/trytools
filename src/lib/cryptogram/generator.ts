import { mulberry32 } from "../word-search/generator";
import { clampStyle, normalizeCryptogramPhrase, normalizeGiveAway } from "./presets";
import type { CryptogramPuzzle, CryptogramSpec } from "./types";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function shuffle<T>(items: T[], random: () => number): T[] {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [items[index], items[swap]] = [items[swap], items[index]];
  }
  return items;
}

function numbersCipher(random: () => number): Record<string, string> {
  const numbers = shuffle(
    Array.from({ length: 26 }, (_, index) => index + 1),
    random
  );
  const cipher: Record<string, string> = {};
  LETTERS.forEach((letter, index) => {
    cipher[letter] = String(numbers[index]);
  });
  return cipher;
}

/** A substitution where no letter stands for itself. */
function lettersCipher(random: () => number): Record<string, string> {
  const targets = shuffle([...LETTERS], random);
  for (let index = 0; index < targets.length; index += 1) {
    if (targets[index] !== LETTERS[index]) continue;
    for (let swap = index + 1; swap < targets.length; swap += 1) {
      if (targets[swap] !== LETTERS[index] && targets[index] !== LETTERS[swap]) {
        [targets[index], targets[swap]] = [targets[swap], targets[index]];
        break;
      }
    }
  }
  const cipher: Record<string, string> = {};
  LETTERS.forEach((letter, index) => {
    cipher[letter] = targets[index];
  });
  return cipher;
}

/** Deterministic for a given spec and seed. */
export function generateCryptogram(spec: CryptogramSpec): CryptogramPuzzle {
  const phrase = normalizeCryptogramPhrase(spec.phrase);
  const style = clampStyle(spec.style);
  const random = mulberry32(((spec.seed >>> 0) + 733) >>> 0);
  const cipher = style === "letters" ? lettersCipher(random) : numbersCipher(random);

  return {
    spec: { ...spec, phrase, style, giveAway: normalizeGiveAway(spec.giveAway) },
    phrase,
    cipher,
  };
}

export function cryptogramFromSnapshot(snapshot: {
  title: string;
  subtitle: string;
  spec: CryptogramSpec;
}): CryptogramPuzzle {
  const puzzle = generateCryptogram(snapshot.spec);
  return { ...puzzle, spec: { ...puzzle.spec, title: snapshot.title, subtitle: snapshot.subtitle } };
}

/** The symbol printed above a plain letter. */
export function symbolFor(puzzle: CryptogramPuzzle, letter: string): string {
  return puzzle.cipher[letter] ?? letter;
}

/** Letters that appear in the message, in alphabetical order. */
export function lettersInPhrase(phrase: string): string[] {
  return [...new Set(phrase.split("").filter((char) => /[A-Z]/.test(char)))].sort();
}
