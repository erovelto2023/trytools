import type { CryptogramSpec, CryptogramStyle } from "./types";

export { defaultDesign, PAGE_PRESETS, FONTS, PALETTES, BORDERS, PATTERNS, paletteFor } from "../word-search/presets";

export const MAX_PHRASE_LENGTH = 500;
export const MAX_GIVE_AWAY = 13;

export const CRYPTOGRAM_STYLES: { value: CryptogramStyle; label: string }[] = [
  { value: "numbers", label: "Numbers" },
  { value: "letters", label: "English letters" },
];

export const INSTRUCTIONS_NUMBERS =
  "Each letter of the message has been replaced with a number. Write the decoded message in the boxes below the numbers.";
export const INSTRUCTIONS_LETTERS =
  "Each letter of the message has been replaced with a different letter. Write the decoded message in the boxes below the cipher letters.";

export function clampStyle(value: unknown): CryptogramStyle {
  return value === "letters" ? "letters" : "numbers";
}

/** Uppercase, straight quotes, single spaces, and only printable punctuation. */
export function normalizeCryptogramPhrase(input: string): string {
  return String(input ?? "")
    .toUpperCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^A-Z0-9 .,!?'":;()/&-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_PHRASE_LENGTH);
}

/** Only A-Z, unique, in the order typed, up to MAX_GIVE_AWAY letters. */
export function normalizeGiveAway(input: string): string {
  const seen = new Set<string>();
  let result = "";
  for (const char of String(input ?? "").toUpperCase()) {
    if (!/[A-Z]/.test(char) || seen.has(char)) continue;
    seen.add(char);
    result += char;
    if (result.length === MAX_GIVE_AWAY) break;
  }
  return result;
}

export function defaultCryptogramSpec(phrase = ""): CryptogramSpec {
  return {
    title: "Cryptogram",
    subtitle: "",
    phrase: normalizeCryptogramPhrase(phrase),
    style: "numbers",
    giveAway: "",
    // Fixed seed keeps server and first client render identical; the studio
    // randomises it after mount.
    seed: 11,
  };
}

export type CryptogramPack = {
  id: string;
  name: string;
  phrases: string[];
};

/** Ready-made messages, the cryptogram equivalent of a word list. */
export const CRYPTOGRAM_PACKS: CryptogramPack[] = [
  {
    id: "proverbs",
    name: "Proverbs",
    phrases: [
      "A JOURNEY OF A THOUSAND MILES BEGINS WITH A SINGLE STEP",
      "ACTIONS SPEAK LOUDER THAN WORDS",
      "A PENNY SAVED IS A PENNY EARNED",
      "WHERE THERE IS A WILL THERE IS A WAY",
      "GOOD THINGS COME TO THOSE WHO WAIT",
    ],
  },
  {
    id: "kindness",
    name: "Kindness",
    phrases: [
      "A LITTLE KINDNESS MAKES A BIG DIFFERENCE",
      "BE THE REASON SOMEONE SMILES TODAY",
      "KIND WORDS ARE FREE TO GIVE AND PRICELESS TO RECEIVE",
      "HELPING HANDS ARE HAPPIER HANDS",
      "THE BEST DAYS ARE THE ONES YOU MAKE BRIGHTER FOR SOMEONE ELSE",
    ],
  },
  {
    id: "classroom",
    name: "Classroom",
    phrases: [
      "READING OPENS DOORS TO NEW WORLDS",
      "EVERY MISTAKE IS A STEP TOWARD LEARNING",
      "ASK QUESTIONS AND STAY CURIOUS",
      "TODAY A READER TOMORROW A LEADER",
      "GREAT WORK TAKES TIME AND A LITTLE COURAGE",
    ],
  },
  {
    id: "nature",
    name: "Nature",
    phrases: [
      "THE EARTH LAUGHS IN FLOWERS",
      "SAVE WATER AND PROTECT THE OCEANS",
      "PLANT A TREE AND WATCH THE FUTURE GROW",
      "EVERY LEAF IS A SMALL FACTORY OF LIFE",
      "UNDER THE OCEAN THERE IS A WORLD OF WONDER",
    ],
  },
  {
    id: "wisdom",
    name: "Wise words",
    phrases: [
      "THE ONLY WAY TO DO GREAT WORK IS TO LOVE WHAT YOU DO",
      "IMAGINATION IS MORE IMPORTANT THAN KNOWLEDGE",
      "NOTHING IS IMPOSSIBLE, THE WORD ITSELF SAYS I'M POSSIBLE",
      "THE FUTURE BELONGS TO THOSE WHO BELIEVE IN THEIR DREAMS",
      "BE THE CHANGE THAT YOU WISH TO SEE IN THE WORLD",
    ],
  },
];
