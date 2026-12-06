import { hashSeed, randomFor, shuffled } from "../deduction/random";
import {
  MASS_CLUE_COMPLEXITIES,
  MASS_CLUE_KINDS,
  MASS_DIFFICULTIES,
  MASS_MYSTERY_TYPES,
  themeMassText,
} from "./types";
import type {
  MassCandidate,
  MassChapter,
  MassClue,
  MassClueKind,
  MassDifficulty,
  MassBookDesign,
  MassEliminationBook,
  MassEliminationSettings,
  MassEliminationStep,
  MassMysteryType,
  MassPage,
  MassQualityCheck,
} from "./types";

const PAGES_PER_CHAPTER = 5;

const DEFAULT_MASS_BOOK_DESIGN: MassBookDesign = {
  coverStyle: "classic",
  coverTagline: "Every name is a suspect. Only one is the answer.",
  accentColor: "#9d773f",
  printPreset: "digital",
  kdpBleed: true,
  pageBorder: "hairline",
  printFriendlyPages: true,
  showRegisterPageExtras: true,
  pageNoteHeading: "Page notes",
  pageNoteText: "",
  pageNoteLines: 4,
  showToc: true,
  showCopyright: true,
  copyrightText:
    "Copyright © 2026 TryTools Press. All rights reserved. No part of this book may be reproduced or distributed in any form without written permission, except brief quotations for review. This is a work of fiction; names and references are used as puzzle material.",
  dedication: "",
  introduction: "",
  showClueTypes: true,
  cluesHeading: "The questions",
  cluesIntro:
    "Cross off the names that fail each question. Read carefully: every question is true for the answer, and only one name survives the full set.",
  answerKeyHeading: "Answer key",
  showAudit: true,
  backMatterHeading: "About the book",
  backMatterText:
    "This mass-elimination mystery was generated with TryTools. Every clue is true for the solution, and the final question leaves exactly one name standing.",
  showNotesPage: true,
  notesHeading: "Notes",
};

export const MASS_ELIMINATION_REFERENCES = {
  presidents: [
    "George",
    "John",
    "Thomas",
    "James",
    "Andrew",
    "Martin",
    "William",
    "Zachary",
    "Millard",
    "Franklin",
    "Abraham",
    "Ulysses",
    "Rutherford",
    "Chester",
    "Grover",
    "Benjamin",
    "Theodore",
    "Woodrow",
    "Warren",
    "Calvin",
    "Herbert",
    "Harry",
    "Dwight",
    "Lyndon",
    "Richard",
    "Gerald",
    "Jimmy",
    "Ronald",
  ],
  kardashians: ["Kim", "Kourtney", "Khloe", "Kendall", "Kylie", "Kris", "Caitlyn", "Rob"],
  beatles: ["John", "Paul", "George", "Ringo"],
};

const PRESIDENT_FIRST_NAMES = new Set(MASS_ELIMINATION_REFERENCES.presidents.map((name) => name.toUpperCase()));
const BEATLES = MASS_ELIMINATION_REFERENCES.beatles;
const RESERVED_ANSWER_NAMES = new Set(
  ["Asasha", "Anna", "Zach", "Kim", "Franklin", ...BEATLES, "Nora"].map((name) => name.toUpperCase())
);

const FIRST_NAMES = Array.from(new Set([
  "Ada", "Adele", "Adrian", "Aiden", "Alice", "Alma", "Amara", "Amelia", "Anna", "Asasha",
  "Aurora", "Ava", "Beatrice", "Ben", "Bella", "Bobby", "Caleb", "Camille", "Cara", "Celeste",
  "Clara", "Cora", "Damian", "Daniel", "Daphne", "Daria", "Delia", "Elias", "Eli", "Elsie",
  "Elvira", "Emmett", "Enid", "Estelle", "Evander", "Evelyn", "Felix", "Fiona", "Freya", "Gabriel",
  "Gemma", "Gideon", "Greta", "Hazel", "Helena", "Hugo", "Ian", "Imogen", "Iris", "Isaac",
  "Isla", "Ivy", "Jacob", "James", "Jasper", "Joanna", "Joel", "John", "Jonah", "Julia",
  "Julian", "June", "Kai", "Kara", "Kendra", "Kim", "Lara", "Lena", "Leo", "Levi",
  "Lila", "Lily", "Lincoln", "Lucy", "Mabel", "Mae", "Magnus", "Mara", "Marcus", "Margot",
  "Maria", "Mason", "Max", "Maya", "Mia", "Miles", "Mina", "Mira", "Molly", "Nadia",
  "Naomi", "Nathan", "Nell", "Nora", "Olive", "Oliver", "Opal", "Oscar", "Owen", "Paul",
  "Pearl", "Penny", "Phoebe", "Quentin", "Rachel", "Ralph", "Rebecca", "Rex", "Rita", "Robin",
  "Rosa", "Ruby", "Ruth", "Sam", "Sara", "Scarlett", "Selma", "Seth", "Silas", "Simon",
  "Sophie", "Stella", "Tessa", "Theo", "Thomas", "Tilda", "Toby", "Vera", "Violet", "Vivian",
  "Walter", "Willa", "Zoe", "Zach", "Franklin", "George", "Ringo",
  "Abigail", "Adeline", "Agatha", "Aisha", "Alana", "Albert", "Alexandra", "Alfred", "Alison", "Amanda",
  "Amber", "Andre", "Angela", "Anita", "Annette", "Anthony", "April", "Aria", "Ariel", "Arlo", "Arthur",
  "Ashlyn", "Astrid", "Audrey", "Autumn", "Barbara", "Barry", "Bianca", "Blake", "Bonnie", "Bradley",
  "Brenda", "Brielle", "Bruce", "Byron", "Camila", "Carmen", "Carol", "Cassidy", "Cecilia", "Charlene",
  "Charles", "Charlotte", "Chloe", "Christian", "Claire", "Claudia", "Colleen", "Connor", "Constance",
  "Cynthia", "Daisy", "Dakota", "Dale", "Dana", "Darcy", "Darlene", "Dawn", "Dean", "Debra", "Dennis",
  "Diana", "Dolores", "Dominic", "Donna", "Doris", "Dorothy", "Douglas", "Dylan", "Edith", "Edward",
  "Eileen", "Elaine", "Eleanor", "Elena", "Elise", "Elliot", "Emily", "Emma", "Eric", "Erin", "Esther",
  "Ethan", "Ethel", "Eugene", "Eva", "Faith", "Florence", "Frances", "Fred", "Frederick", "Gail", "Gary",
  "Gavin", "Genevieve", "Georgia", "Gerald", "Gilbert", "Gloria", "Grace", "Graham", "Grant", "Gregory",
  "Gwen", "Hailey", "Hannah", "Harriet", "Harvey", "Heidi", "Henry", "Holly", "Hope", "Howard", "Hugh",
  "Isabelle", "Ivan", "Jade", "Jane", "Janet", "Jasmine", "Jason", "Jean", "Jeffrey", "Jennifer",
  "Jeremy", "Jesse", "Jessica", "Jillian", "Joan", "Jocelyn", "Jodie", "Joe", "Josephine", "Joy", "Joyce",
  "Judith", "Judy", "Kaitlyn", "Karen", "Katherine", "Kathleen", "Kathryn", "Katie", "Kayla", "Keith",
  "Kelly", "Kenneth", "Kevin", "Kiera", "Kirk", "Kristen", "Kyle", "Lacey", "Lana", "Laura", "Lauren",
  "Leah", "Leanne", "Leslie", "Lillian", "Linda", "Lindsay", "Lisa", "Logan", "Lois", "Lorna", "Louis",
  "Louise", "Lucas", "Lydia", "Lynn", "Madeline", "Madelyn", "Mallory", "Marc", "Margaret", "Marie",
  "Marilyn", "Marion", "Marjorie", "Martha", "Martin", "Marvin", "Mary", "Matthew", "Maureen", "Megan",
  "Melanie", "Melody", "Meredith", "Michael", "Michelle", "Miranda", "Monica", "Morgan", "Nancy", "Natalie",
  "Natasha", "Neil", "Nicholas", "Nicole", "Noah", "Noel", "Norma", "Olivia", "Paige", "Pamela",
  "Patricia", "Patrick", "Peggy", "Peter", "Philip", "Phyllis", "Priscilla", "Randall", "Raymond", "Regina",
  "Renee", "Rhonda", "Ricardo", "Rick", "Robert", "Roberta", "Rodney", "Roger", "Roland", "Rose", "Ross",
  "Russell", "Sabrina", "Sally", "Samantha", "Samuel", "Sandra", "Sarah", "Scott", "Sean", "Sebastian",
  "Serena", "Shannon", "Sharon", "Sheila", "Shirley", "Sidney", "Sonia", "Stacy", "Stanley", "Stephanie",
  "Stephen", "Sue", "Susan", "Suzanne", "Sydney", "Sylvia", "Tamara", "Tanya", "Tara", "Teresa", "Terrence",
  "Terry", "Tina", "Todd", "Tracy", "Travis", "Trevor", "Tristan", "Valerie", "Vanessa", "Victor", "Vincent",
  "Virginia", "Wade", "Wallace", "Wendy", "Wesley", "Whitney", "Yvonne", "Yvette",
]));

const ANSWER_NAMES = [
  "Celestine",
  "Evander",
  "Ophelia",
  "Lysandra",
  "Peregrine",
  "Isadora",
  "Cassius",
  "Theodora",
  "Valentina",
  "Aurelio",
  "Magnolia",
  "Seraphine",
  "Bartholomew",
  "Quintessa",
  "Zephyrine",
  "Ptolemy",
  "Clementine",
  "Anastasia",
];

const PLACES = ["Venice", "Marrakesh", "Prague", "Lisbon", "Kyoto", "Vienna", "Istanbul", "Amsterdam", "Florence", "Oslo"];
const GENERIC_CHAPTER_TITLES = [
  "The Long Guest List",
  "A Study in Silence",
  "After Midnight",
  "The Locked Room",
  "A Season of Whispers",
  "The Uninvited Guest",
  "A Question of Time",
  "The Empty Chair",
  "A Quiet Arrival",
  "The Red Notebook",
  "A Matter of Trust",
  "The Missing Hour",
  "A House Divided",
  "The Final Rehearsal",
  "The Last Word",
];

export function defaultMassEliminationSettings(overrides: Partial<MassEliminationSettings> = {}): MassEliminationSettings {
  return {
    title: "The Killer Isn't...",
    subtitle: "A mass elimination mystery",
    author: "TryTools Press",
    description:
      "One long register of first names. One killer. A chain of questions that sends the reader through the pages, crossing off every name that cannot be the answer.",
    chapters: 8,
    namesPerPage: 240,
    pageSizeVariation: 0,
    questionCount: 18,
    seed: 20261206,
    answerName: "",
    clueKinds: [...MASS_CLUE_KINDS],
    mystery: "killer",
    difficulty: "medium",
    clueComplexity: "moderate",
    design: { ...DEFAULT_MASS_BOOK_DESIGN },
    ...overrides,
  };
}

export function normalizeMassEliminationSettings(settings: MassEliminationSettings): MassEliminationSettings {
  const clueKinds = Array.isArray(settings.clueKinds)
    ? MASS_CLUE_KINDS.filter((kind) => settings.clueKinds.includes(kind))
    : [...MASS_CLUE_KINDS];
  const mystery = MASS_MYSTERY_TYPES.some((item) => item.value === settings.mystery)
    ? settings.mystery
    : "killer";
  const difficulty = MASS_DIFFICULTIES.some((item) => item.value === settings.difficulty)
    ? settings.difficulty
    : "medium";
  const clueComplexity = MASS_CLUE_COMPLEXITIES.some((item) => item.value === settings.clueComplexity)
    ? settings.clueComplexity
    : "moderate";
  const design: MassBookDesign = {
    ...DEFAULT_MASS_BOOK_DESIGN,
    ...(settings.design ?? {}),
    coverStyle: settings.design?.coverStyle === "modern" || settings.design?.coverStyle === "minimal"
      ? settings.design.coverStyle
      : "classic",
    pageBorder:
      settings.design?.pageBorder === "none" || settings.design?.pageBorder === "double"
        ? settings.design.pageBorder
        : "hairline",
    accentColor: /^#[0-9a-f]{6}$/i.test(settings.design?.accentColor ?? "")
      ? settings.design.accentColor
      : DEFAULT_MASS_BOOK_DESIGN.accentColor,
    printPreset: settings.design?.printPreset === "kdp-6x9" ? "kdp-6x9" : "digital",
    kdpBleed: settings.design?.kdpBleed !== false,
    showRegisterPageExtras: settings.design?.showRegisterPageExtras !== false,
    printFriendlyPages: settings.design?.printFriendlyPages !== false,
    pageNoteLines: [0, 3, 4, 5, 8].includes(Number(settings.design?.pageNoteLines))
      ? Number(settings.design.pageNoteLines)
      : DEFAULT_MASS_BOOK_DESIGN.pageNoteLines,
  };
  return {
    ...settings,
    chapters: Math.max(6, Math.min(12, Math.round(Number(settings.chapters) || 8))),
    namesPerPage: Math.max(40, Math.min(240, Math.round(Number(settings.namesPerPage) || 240))),
    pageSizeVariation: Math.max(0, Math.min(40, Math.round(Number(settings.pageSizeVariation) || 0))),
    questionCount: Math.max(18, Math.min(30, Math.round(Number(settings.questionCount) || 18))),
    seed: Math.round(Number(settings.seed) || 1),
    answerName: String(settings.answerName ?? "").trim(),
    clueKinds,
    mystery,
    difficulty,
    clueComplexity,
    design,
  };
}

function normalizeAnswerName(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (!/^[A-Za-z]{3,14}$/.test(trimmed)) {
    throw new Error("The solution must be a single first name of 3 to 14 letters.");
  }
  const pretty = trimmed[0].toUpperCase() + trimmed.slice(1).toLowerCase();
  if (RESERVED_ANSWER_NAMES.has(pretty.toUpperCase())) {
    throw new Error(
      "That name is used as a reference in the book (Asasha, Anna, Zach, Kim, Franklin, John, Paul, George, Ringo or Nora). Choose another first name."
    );
  }
  return pretty;
}

function lettersOf(value: string): string {
  return value.toUpperCase().replace(/[^A-Z]/g, "");
}

function startsWithVowel(value: string): boolean {
  return /^[AEIOU]/.test(lettersOf(value));
}

function vowelCount(value: string): number {
  return (lettersOf(value).match(/[AEIOU]/g) ?? []).length;
}

function hasConsecutiveRepeat(value: string): boolean {
  return /([A-Z])\1/.test(lettersOf(value));
}

function hasConsecutiveVowels(value: string): boolean {
  return /[AEIOU]{2}/.test(lettersOf(value));
}

function hasAlphabetRun(value: string): boolean {
  const letters = [...new Set(lettersOf(value))].sort();
  return letters.some((letter, index) => {
    const next = letters[index + 1];
    return Boolean(next && next.charCodeAt(0) - letter.charCodeAt(0) === 1);
  });
}

function countLetter(value: string, letter: string): number {
  return (lettersOf(value).match(new RegExp(letter, "g")) ?? []).length;
}

function finalLetter(value: string): string {
  return lettersOf(value).slice(-1);
}

function sharesAtLeastOneLetter(a: string, b: string): boolean {
  const aLetters = new Set(lettersOf(a));
  return [...lettersOf(b)].some((letter) => aLetters.has(letter));
}

function countInitial(page: MassPage, initial: string): number {
  return page.candidates.filter((candidate) => lettersOf(candidate.name).startsWith(initial)).length;
}

function syllableCount(value: string): number {
  const word = lettersOf(value).toLowerCase();
  const groups = word.match(/[aeiouy]+/g)?.length ?? 1;
  return Math.max(1, /[^aeiouy]e$/.test(word) && groups > 1 ? groups - 1 : groups);
}

function rhymeKey(value: string): string {
  const letters = lettersOf(value);
  return letters.slice(Math.max(0, letters.length - 2));
}

function sharedLetterCount(a: string, b: string): number {
  const other = new Set(lettersOf(b));
  return new Set(lettersOf(a).split("").filter((letter) => other.has(letter))).size;
}

function digitSum(value: number): number {
  return String(value)
    .split("")
    .reduce((sum, digit) => sum + Number(digit), 0);
}

function isPrime(value: number): boolean {
  if (value < 2) return false;
  for (let divisor = 2; divisor * divisor <= value; divisor += 1) {
    if (value % divisor === 0) return false;
  }
  return true;
}

function isFibonacci(value: number): boolean {
  let a = 0;
  let b = 1;
  while (b < value) {
    [a, b] = [b, a + b];
  }
  return value === b;
}

function shiftLetter(letter: string, amount: number): string {
  const code = letter.charCodeAt(0) - 65;
  return String.fromCharCode(65 + ((code + amount + 26) % 26));
}

const KNOWLEDGE_REFERENCES: Record<string, Record<string, string>> = {
  geography: {
    A: "Argentina", B: "Brazil", C: "Canada", D: "Denmark", E: "Egypt", F: "France",
    G: "Greece", H: "Hungary", I: "India", J: "Japan", K: "Kenya", L: "Laos",
    M: "Mexico", N: "Norway", O: "Oman", P: "Peru", Q: "Qatar", R: "Rwanda",
    S: "Spain", T: "Turkey", U: "Uganda", V: "Vietnam", W: "Wales", X: "Xian",
    Y: "Yemen", Z: "Zambia",
  },
  history: {
    A: "Aristotle", B: "Beethoven", C: "Caesar", D: "Darwin", E: "Einstein", F: "Freud",
    G: "Gandhi", H: "Homer", I: "Isaac Newton", J: "Joan of Arc", K: "Kepler",
    L: "Lincoln", M: "Mozart", N: "Napoleon", O: "Orwell", P: "Plato", Q: "Quixote",
    R: "Raphael", S: "Shakespeare", T: "Tolstoy", U: "Ulysses", V: "Leonardo da Vinci",
    W: "Washington", X: "Xenophon", Y: "Yeats", Z: "Zola",
  },
  pop: {
    A: "Adele", B: "Beyonce", C: "Celine Dion", D: "Drake", E: "Elvis", F: "Frank Sinatra",
    G: "Gaga", H: "Harry Styles", I: "Iggy Pop", J: "Jay-Z", K: "Kobe Bryant",
    L: "Lennon", M: "Madonna", N: "Nina Simone", O: "Oprah", P: "Prince",
    Q: "Quavo", R: "Rihanna", S: "Shakira", T: "Taylor Swift", U: "Usher",
    V: "Venus Williams", W: "Whitney Houston", X: "Xzibit", Y: "Yoko Ono", Z: "Zendaya",
  },
  science: {
    A: "Archimedes", B: "Bohr", C: "Curie", D: "Darwin", E: "Einstein", F: "Faraday",
    G: "Galileo", H: "Hawking", I: "Isaac Newton", J: "Joule", K: "Kepler",
    L: "Lavoisier", M: "Mendel", N: "Newton", O: "Ohm", P: "Pasteur", Q: "Quetelet",
    R: "Rutherford", S: "Schrodinger", T: "Tesla", U: "Urey", V: "Volta",
    W: "Watson", X: "Xenocrates", Y: "Yukawa", Z: "Zernike",
  },
};

const HIDDEN_WORDS = [
  "AUGUST", "AMBER", "PEARL", "VIOLET", "HAZEL", "OLIVE", "ROBIN", "WREN", "LARK",
  "STAR", "MOON", "ROSE", "LILY", "JADE", "RUBY", "IRIS", "DAISY", "HOLLY", "GRACE",
  "FAITH", "HOPE", "JOY", "ART", "EAR", "ION", "SEA", "SUN", "AIR", "ONE", "TEN",
  "AM", "AN", "IN", "ON", "OR", "AT", "AS", "IS", "IT", "ME", "HE", "HER", "HIS",
];

const ACROSTIC_WORDS: Record<string, string> = {
  A: "ARC", B: "BAT", C: "CAR", D: "DOT", E: "EAR", F: "FAR", G: "GAP", H: "HAT",
  I: "INK", J: "JAM", K: "KIT", L: "LAP", M: "MAP", N: "NET", O: "OAK", P: "PEN",
  Q: "QUA", R: "RAT", S: "SUN", T: "TAP", U: "URN", V: "VAN", W: "WAX", X: "XIS",
  Y: "YAK", Z: "ZAP",
};

function pageHasRepeatedName(page: MassPage): boolean {
  return page.repeatedNames.length > 0;
}

type ClueDefinition = {
  kind: MassClueKind;
  text: string;
  test: (candidate: MassCandidate) => boolean;
  matches: MassCandidate[];
};

type EngineData = {
  candidates: MassCandidate[];
  pages: MassPage[];
  chapters: MassChapter[];
  answer: MassCandidate;
  answerPage: MassPage;
  answerChapter: MassChapter;
  sequence: string;
};

/** Pick a sequence that only the answer can contain, then reserve it from every filler. */
function chooseSequence(answerName: string, reservedNames: string[]): string {
  const letters = lettersOf(answerName);
  for (const length of [5, 4, 3]) {
    for (let start = 0; start + length <= letters.length; start += 1) {
      const sequence = letters.slice(start, start + length);
      if (reservedNames.every((name) => !lettersOf(name).includes(sequence))) return sequence;
    }
  }
  return letters.slice(0, Math.min(4, letters.length));
}

function answerPageFor(settings: MassEliminationSettings): { answerChapter: number; answerPage: number } {
  const rounded = Math.round(settings.chapters / 2);
  const evenChapter = rounded % 2 === 0 ? rounded : Math.min(settings.chapters - 1, rounded + 1);
  const answerChapter = Math.max(2, Math.min(settings.chapters - 1, evenChapter));
  return { answerChapter, answerPage: (answerChapter - 1) * PAGES_PER_CHAPTER + 4 };
}

function makeChapterTitles(settings: MassEliminationSettings, answerChapter: number, random: () => number) {
  const places = shuffled(PLACES, random);
  const generic = shuffled(GENERIC_CHAPTER_TITLES, random);
  let genericIndex = 0;
  return Array.from({ length: settings.chapters }, (_, index) => {
    const number = index + 1;
    if (number === answerChapter) {
      const place = places[0];
      return { title: `The ${place} Letter`, hasPlace: true, place };
    }
    const title = generic[genericIndex % generic.length];
    genericIndex += 1;
    return { title, hasPlace: false };
  });
}

function buildLayout(settings: MassEliminationSettings, answerName: string, random: () => number) {
  const totalPages = settings.chapters * PAGES_PER_CHAPTER;
  const { answerChapter, answerPage } = answerPageFor(settings);
  const chapterStart = answerPage - 3;
  const chapterTitles = makeChapterTitles(settings, answerChapter, random);
  const variation = settings.pageSizeVariation;
  const maxExtra = Math.round(settings.namesPerPage * (variation / 100));
  const pageSpecs = Array.from({ length: totalPages }, (_, index) => {
    const pageNumber = index + 1;
    const size =
      variation > 0
        ? settings.namesPerPage + Math.floor(random() * (maxExtra + 1))
        : settings.namesPerPage;
    return {
      pageNumber,
      chapterNumber: Math.floor(index / PAGES_PER_CHAPTER) + 1,
      slots: Array<string | null>(size).fill(null),
    };
  });

  const specialNames = [
    "Mabel",
    "Marcus",
    "Mina",
    "Penny",
    "Bobby",
    "Asasha",
    "Anna",
    "Zach",
    "Kim",
    "Franklin",
    "John",
    "Paul",
    "George",
    "Ringo",
    "Ada",
    "Nora",
    answerName,
  ];
  const reservedNames = new Set(specialNames.map((name) => name.toUpperCase()));
  const sequence = chooseSequence(
    answerName,
    specialNames.filter((name) => name !== answerName)
  );

  function placeName(pageNumber: number, preferredSlot: number, name: string) {
    const page = pageSpecs[pageNumber - 1];
    if (!page) throw new Error(`Page ${pageNumber} is outside the register.`);
    let slot = preferredSlot;
    while (slot < page.slots.length && page.slots[slot]) slot += 1;
    if (slot >= page.slots.length) {
      slot = page.slots.findIndex((entry) => !entry);
    }
    if (slot < 0) throw new Error(`Page ${pageNumber} has no room for ${name}.`);
    page.slots[slot] = name;
  }

  function placeReference(pageNumber: number, preferredSlot: number, name: string) {
    if (lettersOf(name) === lettersOf(answerName)) return;
    placeName(pageNumber, preferredSlot, name);
  }

  // Page 1 deliberately has three M names so the M-count question is useful.
  placeReference(1, 0, "Mabel");
  placeReference(1, 1, "Marcus");
  placeReference(1, 2, "Mina");
  // Page 2 has consecutive-letter names so the no-double-letters clue eliminates names.
  placeReference(2, 0, "Penny");
  placeReference(2, 1, "Bobby");

  placeReference(answerPage, 0, "Asasha");
  placeName(answerPage, 4, answerName);
  placeReference(answerPage, 7, "Ada");
  placeReference(answerPage, 8, "Nora");
  placeReference(answerPage, 12, "Nora");
  placeReference(answerPage - 2, 3, "Anna");
  placeReference(answerPage + 2, 3, "Zach");
  placeReference(answerPage + 2, 4, "Kim");
  placeReference(answerPage + 1, 4, "Franklin");

  placeReference(chapterStart, 5, "John");
  placeReference(chapterStart + 1, 5, "Paul");
  placeReference(chapterStart + 2, 5, "George");
  placeReference(chapterStart + 4, 5, "Ringo");

  let fillerIndex = 0;
  const fillerNames = shuffled(FIRST_NAMES, random);
  const firstCount = fillerNames.length;

  function nextFiller(pageUsed: Set<string>): string {
    for (let attempt = 0; attempt < firstCount * 3; attempt += 1) {
      const first = fillerNames[(fillerIndex * 7 + settings.seed) % firstCount];
      fillerIndex += 1;
      const key = first.toUpperCase();
      if (reservedNames.has(key)) continue;
      if (pageUsed.has(key)) continue;
      if (lettersOf(first).includes(sequence)) continue;
      return first;
    }
    throw new Error("The first-name pool ran out of names for this page. Reduce the number of names per page.");
  }

  const answerFirstInitial = lettersOf(answerName)[0];

  for (const page of pageSpecs) {
    const pageUsed = new Set(
      page.slots.filter((name): name is string => Boolean(name)).map((name) => name.toUpperCase())
    );
    for (let slot = 0; slot < page.slots.length; slot += 1) {
      if (page.slots[slot]) continue;
      let candidate = "";
      for (let attempt = 0; attempt < 4000; attempt += 1) {
        candidate = nextFiller(pageUsed);
        const firstInitial = lettersOf(candidate)[0];
        // Keep the answer page below three M names unless the answer itself starts with M.
        if (page.pageNumber === answerPage && firstInitial === "M" && answerFirstInitial !== "M") continue;
        break;
      }
      if (!candidate) throw new Error(`Could not fill page ${page.pageNumber}.`);
      page.slots[slot] = candidate;
      pageUsed.add(candidate.toUpperCase());
    }
  }

  // The first printed name on the killer's page should share a letter with the answer.
  const answerPageSpec = pageSpecs[answerPage - 1];
  if (answerPageSpec && !sharesAtLeastOneLetter(answerPageSpec.slots[0] ?? "", answerName)) {
    const swap = answerPageSpec.slots.findIndex(
      (name, index) => index > 0 && Boolean(name) && sharesAtLeastOneLetter(name!, answerName)
    );
    if (swap > 0) {
      [answerPageSpec.slots[0], answerPageSpec.slots[swap]] = [answerPageSpec.slots[swap], answerPageSpec.slots[0]];
    }
  }

  let globalIndex = 0;
  const pages: MassPage[] = pageSpecs.map((spec) => {
    const candidates: MassCandidate[] = spec.slots.map((name, indexOnPage) => {
      const displayName = name ?? "Unnamed Candidate";
      const candidate: MassCandidate = {
        id: `candidate-${spec.pageNumber}-${indexOnPage}-${settings.seed}`,
        name: displayName,
        pageNumber: spec.pageNumber,
        chapterNumber: spec.chapterNumber,
        indexOnPage,
        globalIndex,
      };
      globalIndex += 1;
      return candidate;
    });
    const counts = new Map<string, number>();
    candidates.forEach((candidate) => counts.set(candidate.name, (counts.get(candidate.name) ?? 0) + 1));
    const repeatedNames = [...counts.entries()]
      .filter(([, count]) => count > 1)
      .map(([name]) => name);
    return {
      pageNumber: spec.pageNumber,
      chapterNumber: spec.chapterNumber,
      facingPage: spec.pageNumber % 2 === 1 ? spec.pageNumber + 1 : spec.pageNumber - 1,
      candidates,
      repeatedNames,
    };
  });

  const chapters: MassChapter[] = Array.from({ length: settings.chapters }, (_, index) => {
    const number = index + 1;
    const pageStart = (number - 1) * PAGES_PER_CHAPTER + 1;
    const pageEnd = pageStart + PAGES_PER_CHAPTER - 1;
    const title = chapterTitles[index];
    return {
      number,
      title: title.title,
      hasPlace: title.hasPlace,
      place: title.place,
      pageStart,
      pageEnd,
      pageNumbers: pages.slice(pageStart - 1, pageEnd).map((page) => page.pageNumber),
    };
  });

  const candidates = pages.flatMap((page) => page.candidates);
  const answer = candidates.find((candidate) => candidate.pageNumber === answerPage && candidate.name === answerName);
  if (!answer) throw new Error("The answer could not be placed in the register.");

  return { pages, chapters, candidates, answer, answerPage, answerChapter, sequence };
}

function findUniqueSequenceDef(data: EngineData): ClueDefinition | null {
  const pageCandidates = data.answerPage.candidates;
  const sequence = data.sequence;
  const test = (candidate: MassCandidate) => lettersOf(candidate.name).includes(sequence);
  if (!test(data.answer)) return null;
  if (pageCandidates.filter(test).length !== 1) return null;
  const matches = data.candidates.filter(test);
  if (matches.length !== 1 || matches[0]?.id !== data.answer.id) return null;
  return {
    kind: "Name characteristics",
    text: `The killer's name contains the letter sequence "${sequence}".`,
    test,
    matches,
  };
}

function buildCluePool(data: EngineData): ClueDefinition[] {
  const { candidates, pages, chapters, answer, answerPage, answerChapter } = data;
  const pool: ClueDefinition[] = [];
  const seenText = new Set<string>();
  const pageByNumber = new Map(pages.map((page) => [page.pageNumber, page]));
  const pageOf = (candidate: MassCandidate) => pageByNumber.get(candidate.pageNumber)!;
  const answerLetters = lettersOf(answer.name);
  const answerFirstInitial = answerLetters[0] ?? "A";

  const add = (kind: MassClueKind, text: string, test: (candidate: MassCandidate) => boolean) => {
    if (!test(answer) || seenText.has(text)) return;
    const matches = candidates.filter(test);
    if (matches.length === 0 || matches.length === candidates.length) return;
    seenText.add(text);
    pool.push({ kind, text, test, matches });
  };

  const answerVowels = vowelCount(answerLetters);
  const answerDistinct = new Set(answerLetters).size;
  const answerLength = answerLetters.length;
  const answerPageObject = answerPage;
  const facingPage = pageByNumber.get(answerPageObject.facingPage);

  add(
    "Name characteristics",
    "The killer's name is longer than three letters.",
    (candidate) => lettersOf(candidate.name).length > 3
  );
  const initialCounts = new Map<string, number>();
  candidates.forEach((candidate) => {
    const initial = lettersOf(candidate.name)[0];
    if (initial) initialCounts.set(initial, (initialCounts.get(initial) ?? 0) + 1);
  });
  const notInitial = [...initialCounts.entries()]
    .filter(([initial]) => initial !== answerFirstInitial)
    .sort((a, b) => b[1] - a[1])[0]?.[0];
  if (notInitial) {
    add(
      "Name characteristics",
      `The killer's name does not start with ${notInitial}.`,
      (candidate) => lettersOf(candidate.name)[0] !== notInitial
    );
  }

  add(
    "Name characteristics",
    `The killer's name contains at least ${Math.max(2, answerVowels - 1)} vowels.`,
    (candidate) => vowelCount(lettersOf(candidate.name)) >= Math.max(2, answerVowels - 1)
  );
  if (!hasConsecutiveRepeat(answer.name)) {
    add(
      "Name characteristics",
      "The killer's name does not contain consecutive repeated letters.",
      (candidate) => !hasConsecutiveRepeat(candidate.name)
    );
  }
  const forbiddenNameLength = answerLength === 6 ? 5 : 6;
  add(
    "Name characteristics",
    `The killer's name is not ${forbiddenNameLength} letters long.`,
    (candidate) => lettersOf(candidate.name).length !== forbiddenNameLength
  );

  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const absentLetters = alphabet.filter((letter) => !answerLetters.includes(letter));
  add(
    "Name characteristics",
    `The letters ${absentLetters.slice(0, 3).join(", ")} do not appear in the killer's name.`,
    (candidate) =>
      absentLetters.slice(0, 3).every((letter) => !lettersOf(candidate.name).includes(letter))
  );

  add(
    "Name characteristics",
    `The killer's name has exactly ${answerLength} letters.`,
    (candidate) => lettersOf(candidate.name).length === answerLength
  );
  add(
    "Name characteristics",
    `The killer's name contains exactly ${answerVowels} vowels.`,
    (candidate) => vowelCount(candidate.name) === answerVowels
  );
  add(
    "Name characteristics",
    `The killer's name contains at least ${answerDistinct} different letters.`,
    (candidate) => new Set(lettersOf(candidate.name)).size >= answerDistinct
  );
  const presentCounts = new Map<string, number>();
  answerLetters.split("").forEach((letter) => presentCounts.set(letter, (presentCounts.get(letter) ?? 0) + 1));
  const rarestPresent = [...presentCounts.entries()].sort((a, b) => a[1] - b[1])[0]?.[0];
  if (rarestPresent) {
    add(
      "Name characteristics",
      `The killer's name contains the letter ${rarestPresent}.`,
      (candidate) => lettersOf(candidate.name).includes(rarestPresent)
    );
  }

  const firstPresent = [...new Set(answerLetters.split(""))].sort((a, b) => {
    const aCount = candidates.filter((candidate) => lettersOf(candidate.name).includes(a)).length;
    const bCount = candidates.filter((candidate) => lettersOf(candidate.name).includes(b)).length;
    return aCount - bCount;
  })[0];
  if (firstPresent) {
    add(
      "Name characteristics",
      `The killer's name contains the letter ${firstPresent}.`,
      (candidate) => lettersOf(candidate.name).includes(firstPresent)
    );
  }

  const referenceCandidates = candidates.filter((candidate) =>
    ["Asasha", "Anna", "Zach", "Kim", "Franklin"].includes(candidate.name)
  );
  for (const reference of referenceCandidates) {
    if (answer.name.localeCompare(reference.name) > 0) {
      add(
        "Alphabetical relationships",
        `The killer's name comes after ${reference.name} alphabetically.`,
        (candidate) => candidate.name.localeCompare(reference.name) > 0
      );
      break;
    }
  }
  for (const reference of referenceCandidates) {
    if (answer.name.localeCompare(reference.name) < 0) {
      add(
        "Alphabetical relationships",
        `The killer's name comes before ${reference.name} alphabetically.`,
        (candidate) => candidate.name.localeCompare(reference.name) < 0
      );
      break;
    }
  }

  add(
    "Page characteristics",
    "The killer's page contains a repeated name.",
    (candidate) => pageHasRepeatedName(pageOf(candidate))
  );
  add(
    "Page characteristics",
    "The killer's page number is odd.",
    (candidate) => candidate.pageNumber % 2 === 1
  );
  add(
    "Page characteristics",
    `The killer's page contains exactly ${answerPageObject.candidates.length} printed names.`,
    (candidate) => pageOf(candidate).candidates.length === answerPageObject.candidates.length
  );
  add(
    "Page characteristics",
    "The killer's page has fewer than three names beginning with M.",
    (candidate) => countInitial(pageOf(candidate), "M") < 3
  );
  add(
    "Page characteristics",
    "A three-letter name appears on the killer's page.",
    (candidate) => pageOf(candidate).candidates.some((other) => lettersOf(other.name).length === 3)
  );
  add(
    "Page characteristics",
    "The first name printed on the killer's page shares at least one letter with the killer's name.",
    (candidate) => {
      const first = pageOf(candidate).candidates[0];
      return first ? sharesAtLeastOneLetter(first.name, candidate.name) : false;
    }
  );
  const answerLastLetter = finalLetter(answer.name);
  add(
    "Page characteristics",
    `The killer's page contains a name ending in ${answerLastLetter}.`,
    (candidate) => pageOf(candidate).candidates.some((other) => finalLetter(other.name) === answerLastLetter)
  );
  const answerPageDouble = answerPageObject.candidates.some((candidate) => hasConsecutiveRepeat(candidate.name));
  if (answerPageDouble) {
    add(
      "Page characteristics",
      "The killer's page contains a name with consecutive repeated letters.",
      (candidate) => pageOf(candidate).candidates.some((other) => hasConsecutiveRepeat(other.name))
    );
  }
  add(
    "Page characteristics",
    `The killer's page contains a name longer than ${Math.max(8, answerLetters.length - 1)} letters.`,
    (candidate) =>
      pageOf(candidate).candidates.some(
        (other) => lettersOf(other.name).length > Math.max(8, answerLetters.length - 1)
      )
  );
  const pageVowelStarters = answerPageObject.candidates.filter((candidate) => startsWithVowel(candidate.name)).length;
  add(
    "Page characteristics",
    `The killer's page has fewer than ${pageVowelStarters + 1} names beginning with a vowel.`,
    (candidate) =>
      pageOf(candidate).candidates.filter((other) => startsWithVowel(other.name)).length <
      pageVowelStarters + 1
  );
  add(
    "Page characteristics",
    "The killer's page number is not a multiple of five.",
    (candidate) => candidate.pageNumber % 5 !== 0
  );

  const pageOfName = (name: string) =>
    pages.find((page) => page.candidates.some((candidate) => candidate.name === name))?.pageNumber ?? 0;
  const annaPage = pageOfName("Anna");
  const zachPage = pageOfName("Zach");
  const asashaPage = pageOfName("Asasha");
  const kimPage = pageOfName("Kim");
  const presidentPage = pageOfName("Franklin");

  add(
    "Proximity",
    "The killer's page lies between Anna's page and Zach's page.",
    (candidate) => candidate.pageNumber > annaPage && candidate.pageNumber < zachPage
  );
  add(
    "Proximity",
    "The killer's page is no more than one page from Asasha.",
    (candidate) => Math.abs(candidate.pageNumber - asashaPage) <= 1
  );
  add(
    "Proximity",
    "A three-letter name appears within ten entries of the killer.",
    (candidate) =>
      candidates.some(
        (other) =>
          lettersOf(other.name).length === 3 &&
          Math.abs(other.globalIndex - candidate.globalIndex) <= 10
      )
  );
  const presidentCandidate = candidates.find((candidate) => candidate.name === "Franklin");
  if (presidentCandidate) {
    add(
      "Proximity",
      "The killer appears within two pages of Franklin.",
      (candidate) => Math.abs(candidate.pageNumber - presidentPage) <= 2
    );
  }
  const repeatedCandidates = candidates.filter((candidate) => pageOf(candidate).repeatedNames.includes(candidate.name));
  const repeatedIndexes = repeatedCandidates.map((candidate) => candidate.globalIndex);
  add(
    "Proximity",
    "A repeated name appears within twenty entries of the killer.",
    (candidate) => repeatedIndexes.some((index) => Math.abs(index - candidate.globalIndex) <= 20)
  );
  const annaCandidate = candidates.find((candidate) => candidate.name === "Anna");
  const zachCandidate = candidates.find((candidate) => candidate.name === "Zach");
  if (annaCandidate) {
    add(
      "Proximity",
      "The killer appears after Anna in the register.",
      (candidate) => candidate.globalIndex > annaCandidate.globalIndex
    );
  }
  if (zachCandidate) {
    add(
      "Proximity",
      "The killer appears before Zach in the register.",
      (candidate) => candidate.globalIndex < zachCandidate.globalIndex
    );
  }

  add(
    "External knowledge",
    "A member of the Kardashian family is within four pages of the killer.",
    (candidate) => Math.abs(candidate.pageNumber - kimPage) <= 4
  );
  add(
    "Book layout relationships",
    "The page facing the killer's page contains the first name of a US president.",
    (candidate) => {
      const facing = pageByNumber.get(pageOf(candidate).facingPage);
      return Boolean(
        facing?.candidates.some((other) => PRESIDENT_FIRST_NAMES.has(lettersOf(other.name)))
      );
    }
  );
  if (facingPage?.candidates.some((candidate) => lettersOf(candidate.name)[0] === "F")) {
    add(
      "Book layout relationships",
      "The page facing the killer's page contains a name beginning with F.",
      (candidate) => {
        const facing = pageByNumber.get(pageOf(candidate).facingPage);
        return Boolean(facing?.candidates.some((other) => lettersOf(other.name)[0] === "F"));
      }
    );
  }
  add(
    "Book layout relationships",
    "The page facing the killer's page has an even page number.",
    (candidate) => pageOf(candidate).facingPage % 2 === 0
  );

  add(
    "Chapter relationships",
    "The killer's chapter has a place name in its title.",
    (candidate) => chapters.find((chapter) => chapter.number === candidate.chapterNumber)?.hasPlace === true
  );
  add(
    "Chapter relationships",
    "The killer's chapter contains all four Beatles.",
    (candidate) => {
      const chapterCandidates = candidates.filter((other) => other.chapterNumber === candidate.chapterNumber);
      return BEATLES.every((beatle) => chapterCandidates.some((other) => other.name === beatle));
    }
  );
  add(
    "Chapter relationships",
    "The killer's chapter number is even.",
    (candidate) => candidate.chapterNumber % 2 === 0
  );
  add(
    "Chapter relationships",
    "The killer's chapter is in the first half of the book.",
    (candidate) => candidate.chapterNumber <= Math.ceil(chapters.length / 2)
  );
  add(
    "Chapter relationships",
    "The killer's chapter contains a three-letter name.",
    (candidate) =>
      candidates.some(
        (other) =>
          other.chapterNumber === candidate.chapterNumber && lettersOf(other.name).length === 3
      )
  );
  add(
    "Chapter relationships",
    "The killer's chapter contains a page with a repeated name.",
    (candidate) =>
      pages.some(
        (page) =>
          page.chapterNumber === candidate.chapterNumber && pageHasRepeatedName(page)
      )
  );
  add(
    "Chapter relationships",
    "The killer's chapter contains a name ending in A.",
    (candidate) =>
      candidates.some(
        (other) =>
          other.chapterNumber === candidate.chapterNumber && finalLetter(other.name) === "A"
      )
  );
  add(
    "Chapter relationships",
    "The killer's chapter is not the first chapter.",
    (candidate) => candidate.chapterNumber > 1
  );

  if (facingPage) {
    const facingFirstVowel = facingPage.candidates.filter((candidate) => startsWithVowel(candidate.name)).length;
    add(
      "Book layout relationships",
      `The page facing the killer's page contains at least ${Math.max(1, facingFirstVowel - 1)} names beginning with a vowel.`,
      (candidate) => {
        const facing = pageByNumber.get(pageOf(candidate).facingPage);
        return Boolean(
          facing &&
            facing.candidates.filter((other) => startsWithVowel(other.name)).length >=
              Math.max(1, facingFirstVowel - 1)
        );
      }
    );
    const facingLast = finalLetter(facingPage.candidates[facingPage.candidates.length - 1]?.name ?? "");
    if (facingLast) {
      add(
        "Book layout relationships",
        `The last name printed on the facing page ends in ${facingLast}.`,
        (candidate) => {
          const facing = pageByNumber.get(pageOf(candidate).facingPage);
          const last = facing?.candidates[facing.candidates.length - 1];
          return Boolean(last && finalLetter(last.name) === facingLast);
        }
      );
    }
  }

  if (startsWithVowel(answer.name)) {
    add(
      "Name characteristics",
      "The killer's name starts with a vowel.",
      (candidate) => startsWithVowel(candidate.name)
    );
  }
  if (!startsWithVowel(answer.name)) {
    add(
      "Name characteristics",
      "The killer's name starts with a consonant.",
      (candidate) => !startsWithVowel(candidate.name)
    );
  }
  if (answerLength % 2 === 1) {
    add(
      "Name characteristics",
      "The killer's name has an odd number of letters.",
      (candidate) => lettersOf(candidate.name).length % 2 === 1
    );
  } else {
    add(
      "Name characteristics",
      "The killer's name has an even number of letters.",
      (candidate) => lettersOf(candidate.name).length % 2 === 0
    );
  }
  if (!hasConsecutiveRepeat(answer.name)) {
    add(
      "Name characteristics",
      "The killer's name uses every letter only once.",
      (candidate) => new Set(lettersOf(candidate.name)).size === lettersOf(candidate.name).length
    );
  }
  if (hasConsecutiveVowels(answer.name)) {
    add(
      "Name characteristics",
      "The killer's name contains two vowels in a row.",
      (candidate) => hasConsecutiveVowels(candidate.name)
    );
  }
  if (hasAlphabetRun(answer.name)) {
    add(
      "Name characteristics",
      "The killer's name contains two consecutive letters of the alphabet.",
      (candidate) => hasAlphabetRun(candidate.name)
    );
  }
  const repeatedLetter = answerLetters
    .split("")
    .find((letter, index) => answerLetters.indexOf(letter) !== index);
  if (repeatedLetter) {
    add(
      "Name characteristics",
      `The killer's name contains more than one ${repeatedLetter}.`,
      (candidate) => countLetter(candidate.name, repeatedLetter) > 1
    );
  }
  const answerFirstLetter = answerLetters[0];
  const answerLast = finalLetter(answer.name);
  if (answerFirstLetter === answerLast) {
    add(
      "Name characteristics",
      "The killer's name starts and ends with the same letter.",
      (candidate) => lettersOf(candidate.name)[0] === finalLetter(candidate.name)
    );
  }

  add(
    "Page characteristics",
    "The killer is the first name printed on their page.",
    (candidate) => pageOf(candidate).candidates[0]?.id === candidate.id
  );
  add(
    "Page characteristics",
    "The killer is the last name printed on their page.",
    (candidate) => pageOf(candidate).candidates.at(-1)?.id === candidate.id
  );
  add(
    "Page characteristics",
    "The killer's page number is divisible by five.",
    (candidate) => candidate.pageNumber % 5 === 0
  );
  const answerPageInitial = lettersOf(answer.name)[0];
  const answerPageInitialCount = countInitial(answerPageObject, answerPageInitial);
  add(
    "Page characteristics",
    `The killer's page contains exactly ${answerPageInitialCount} names beginning with ${answerPageInitial}.`,
    (candidate) => countInitial(pageOf(candidate), answerPageInitial) === answerPageInitialCount
  );
  add(
    "Chapter relationships",
    "The killer's chapter number is odd.",
    (candidate) => candidate.chapterNumber % 2 === 1
  );
  const answerChapterObject = chapters.find((chapter) => chapter.number === answerChapter.number);
  const answerChapterTitleLetter = answerChapterObject?.title
    .toUpperCase()
    .replace(/[^A-Z]/g, "")[0];
  if (answerChapterTitleLetter) {
    add(
      "Chapter relationships",
      `The killer's chapter title contains the letter ${answerChapterTitleLetter}.`,
      (candidate) => {
        const chapter = chapters.find((item) => item.number === candidate.chapterNumber);
        return Boolean(chapter?.title.toUpperCase().includes(answerChapterTitleLetter));
      }
    );
  }
  const proximityReference = ["Anna", "Zach", "Asasha", "Franklin", "Kim"]
    .map((name) => candidates.find((candidate) => candidate.name === name))
    .find(Boolean);
  if (proximityReference) {
    add(
      "Proximity",
      `The killer appears within five entries of ${proximityReference.name}.`,
      (candidate) => Math.abs(candidate.globalIndex - proximityReference.globalIndex) <= 5
    );
    add(
      "Proximity",
      `The killer appears immediately after ${proximityReference.name}.`,
      (candidate) => candidate.globalIndex === proximityReference.globalIndex + 1
    );
  }

  // Language mechanics
  const answerSyllables = syllableCount(answer.name);
  add(
    "Syllable characteristics",
    `The killer's name has ${answerSyllables === 1 ? "one" : answerSyllables} syllable${answerSyllables === 1 ? "" : "s"}.`,
    (candidate) => syllableCount(candidate.name) === answerSyllables
  );
  add(
    "Syllable characteristics",
    `The killer's name has at least ${Math.max(1, answerSyllables)} syllable${answerSyllables === 1 ? "" : "s"}.`,
    (candidate) => syllableCount(candidate.name) >= answerSyllables
  );
  const answerPhonetic = answerFirstInitial;
  const phoneticReference = candidates.find(
    (candidate) =>
      candidate.id !== answer.id &&
      lettersOf(candidate.name)[0] === answerPhonetic
  );
  if (phoneticReference) {
    add(
      "Phonetic clues",
      `The killer's name begins with the same sound as ${phoneticReference.name}.`,
      (candidate) => lettersOf(candidate.name)[0] === answerPhonetic
    );
  }
  const differentSoundReference = candidates.find(
    (candidate) =>
      lettersOf(candidate.name)[0] !== answerPhonetic
  );
  if (differentSoundReference) {
    add(
      "Phonetic clues",
      `The killer's name does not begin with the same sound as ${differentSoundReference.name}.`,
      (candidate) => lettersOf(candidate.name)[0] !== lettersOf(differentSoundReference.name)[0]
    );
  }
  const rhymeCandidate = candidates.find(
    (candidate) => candidate.id !== answer.id && rhymeKey(candidate.name) === rhymeKey(answer.name)
  );
  if (rhymeCandidate) {
    add(
      "Rhyming relationships",
      `The killer's name rhymes with ${rhymeCandidate.name}.`,
      (candidate) => rhymeKey(candidate.name) === rhymeKey(answer.name)
    );
  } else {
    const nonRhyme = candidates.find((candidate) => rhymeKey(candidate.name) !== rhymeKey(answer.name));
    if (nonRhyme) {
      add(
        "Rhyming relationships",
        `The killer's name does not rhyme with ${nonRhyme.name}.`,
        (candidate) => rhymeKey(candidate.name) !== rhymeKey(nonRhyme.name)
      );
    }
  }
  const answerFirst = answerLetters[0] ?? "A";
  add(
    "Word patterns",
    `The killer's name begins and ends with different letters.`,
    (candidate) => lettersOf(candidate.name)[0] !== finalLetter(candidate.name)
  );
  if (answerFirst === answerLast) {
    add(
      "Word patterns",
      "The killer's name begins and ends with the same letter.",
      (candidate) => lettersOf(candidate.name)[0] === finalLetter(candidate.name)
    );
  }
  add(
    "Word patterns",
    "The killer's name contains at least one repeated letter.",
    (candidate) => new Set(lettersOf(candidate.name)).size < lettersOf(candidate.name).length
  );
  add(
    "Initial combinations",
    `The killer's first and last initials are ${answerFirst} and ${answerLast}.`,
    (candidate) => lettersOf(candidate.name)[0] === answerFirst && finalLetter(candidate.name) === answerLast
  );
  add(
    "Initial combinations",
    `The killer's first initial comes ${answerFirst < answerLast ? "before" : "after"} the last initial in the alphabet.`,
    (candidate) => {
      const first = lettersOf(candidate.name)[0] ?? "";
      const last = finalLetter(candidate.name);
      return answerFirst < answerLast ? first < last : first > last;
    }
  );
  const hiddenWord = [...HIDDEN_WORDS]
    .sort((a, b) => b.length - a.length)
    .find((word) => answerLetters.includes(word));
  if (hiddenWord) {
    add(
      "Anagrams and hidden words",
      `The killer's name contains the hidden word "${hiddenWord.toLowerCase()}".`,
      (candidate) => lettersOf(candidate.name).includes(hiddenWord)
    );
  } else {
    const hiddenPair = answerLetters.slice(0, 2);
    add(
      "Anagrams and hidden words",
      `The killer's name contains the hidden letter pair "${hiddenPair.toLowerCase()}".`,
      (candidate) => lettersOf(candidate.name).includes(hiddenPair)
    );
  }
  const anagramWord = [...HIDDEN_WORDS]
    .filter((word) => word.length >= 4)
    .find((word) => [...word].sort().join("") === [...answerLetters].sort().join(""));
  if (anagramWord) {
    add(
      "Anagrams and hidden words",
      `The killer's name can be rearranged into the word "${anagramWord.toLowerCase()}".`,
      (candidate) => [...lettersOf(candidate.name)].sort().join("") === [...answerLetters].sort().join("")
    );
  }
  const letterFrequency = new Map<string, number>();
  answerLetters.split("").forEach((letter) => letterFrequency.set(letter, (letterFrequency.get(letter) ?? 0) + 1));
  const mostFrequentLetter = [...letterFrequency.entries()].sort((a, b) => b[1] - a[1])[0];
  if (mostFrequentLetter) {
    add(
      "Letter frequency",
      `The letter ${mostFrequentLetter[0]} appears ${mostFrequentLetter[1]} time${mostFrequentLetter[1] === 1 ? "" : "s"} in the killer's name.`,
      (candidate) => countLetter(candidate.name, mostFrequentLetter[0]) === mostFrequentLetter[1]
    );
  }

  // Numerical and page mechanics
  const answerPageNumber = answer.pageNumber;
  const pageDivisor = [2, 3, 4, 5, 6, 7, 8, 9].find((divisor) => answerPageNumber % divisor === 0);
  if (pageDivisor) {
    add(
      "Page mathematics",
      `The killer's page number is divisible by ${pageDivisor}.`,
      (candidate) => candidate.pageNumber % pageDivisor === 0
    );
  }
  add(
    "Page mathematics",
    `The killer's page number is greater than ${answerPageNumber - 1} and less than ${answerPageNumber + 1}.`,
    (candidate) => candidate.pageNumber > answerPageNumber - 1 && candidate.pageNumber < answerPageNumber + 1
  );
  if (isPrime(answerPageNumber)) {
    add("Number sequences", "The killer's page number is prime.", (candidate) => isPrime(candidate.pageNumber));
  }
  if (isFibonacci(answerPageNumber)) {
    add(
      "Number sequences",
      "The killer's page number is a Fibonacci number.",
      (candidate) => isFibonacci(candidate.pageNumber)
    );
  }
  const answerDigits = digitSum(answerPageNumber);
  add(
    "Digit relationships",
    `The digits of the killer's page number add up to ${answerDigits}.`,
    (candidate) => digitSum(candidate.pageNumber) === answerDigits
  );
  add(
    "Digit relationships",
    `The killer's page number contains the digit ${String(answerPageNumber).split("").sort()[0]}.`,
    (candidate) => String(candidate.pageNumber).includes(String(answerPageNumber).split("").sort()[0])
  );
  const answerPageSize = answerPageObject.candidates.length;
  add(
    "Counting patterns",
    `The killer's page contains exactly ${answerPageSize} names.`,
    (candidate) => pageOf(candidate).candidates.length === answerPageSize
  );
  const answerInitialCount = countInitial(answerPageObject, answerFirstInitial);
  add(
    "Counting patterns",
    `The killer's page contains exactly ${answerInitialCount} names beginning with ${answerFirstInitial}.`,
    (candidate) => countInitial(pageOf(candidate), answerFirstInitial) === answerInitialCount
  );
  const answerVowelStarters = answerPageObject.candidates.filter((candidate) => startsWithVowel(candidate.name)).length;
  add(
    "Counting patterns",
    `The killer's page contains exactly ${answerVowelStarters} names beginning with a vowel.`,
    (candidate) => pageOf(candidate).candidates.filter((other) => startsWithVowel(other.name)).length === answerVowelStarters
  );
  add(
    "Odd and even patterns",
    `The killer's page number is ${answerPageNumber % 2 === 0 ? "even" : "odd"}.`,
    (candidate) => candidate.pageNumber % 2 === (answerPageNumber % 2)
  );
  add(
    "Odd and even patterns",
    `The killer's position on the page is ${answer.indexOnPage % 2 === 0 ? "even" : "odd"}.`,
    (candidate) => candidate.indexOnPage % 2 === (answer.indexOnPage % 2)
  );
  add(
    "Pattern recognition",
    `The killer's page number follows the same ${answerPageNumber % 3 === 0 ? "multiples-of-three" : "non-multiples-of-three"} pattern.`,
    (candidate) => (candidate.pageNumber % 3 === 0) === (answerPageNumber % 3 === 0)
  );
  const previousPage = pageByNumber.get(answerPageNumber - 1);
  const nextPage = pageByNumber.get(answerPageNumber + 1);
  add(
    "Page density and distribution",
    `There are exactly ${answerPageSize} printed names on the killer's page.`,
    (candidate) => pageOf(candidate).candidates.length === answerPageSize
  );
  if (previousPage) {
    add(
      "Page density and distribution",
      `The killer's page contains ${answerPageSize > previousPage.candidates.length ? "more" : "fewer"} names than page ${previousPage.pageNumber}.`,
      (candidate) => {
        const page = pageOf(candidate);
        const previous = pageByNumber.get(page.pageNumber - 1);
        return Boolean(
          previous &&
            (answerPageSize > previousPage.candidates.length
              ? page.candidates.length > previous.candidates.length
              : page.candidates.length < previous.candidates.length)
        );
      }
    );
  }
  if (nextPage) {
    add(
      "Page density and distribution",
      `The killer's page contains ${answerPageSize > nextPage.candidates.length ? "more" : "fewer"} names than page ${nextPage.pageNumber}.`,
      (candidate) => {
        const page = pageOf(candidate);
        const next = pageByNumber.get(page.pageNumber + 1);
        return Boolean(
          next &&
            (answerPageSize > nextPage.candidates.length
              ? page.candidates.length > next.candidates.length
              : page.candidates.length < next.candidates.length)
        );
      }
    );
  }
  add(
    "Page density and distribution",
    `The killer's page is in the ${answerPageNumber <= pages.length / 2 ? "first" : "second"} half of the register.`,
    (candidate) =>
      answerPageNumber <= pages.length / 2
        ? candidate.pageNumber <= pages.length / 2
        : candidate.pageNumber > pages.length / 2
  );

  // Position families use the printed entry order; the register is continuous, not a grid.
  add(
    "Page positions",
    `The killer is in the ${answer.indexOnPage < answerPageSize / 3 ? "first" : answer.indexOnPage < (answerPageSize * 2) / 3 ? "middle" : "last"} third of the page.`,
    (candidate) => {
      const page = pageOf(candidate);
      const count = page.candidates.length;
      const band = answer.indexOnPage < count / 3 ? "first" : answer.indexOnPage < (count * 2) / 3 ? "middle" : "last";
      return (candidate.indexOnPage < count / 3 ? "first" : candidate.indexOnPage < (count * 2) / 3 ? "middle" : "last") === band;
    }
  );
  add(
    "Entry positions",
    `The killer is entry number ${answer.indexOnPage + 1} on the page.`,
    (candidate) => candidate.indexOnPage === answer.indexOnPage
  );
  add(
    "Entry positions",
    `The killer is ${answer.indexOnPage === 0 ? "first" : answer.indexOnPage === answerPageSize - 1 ? "last" : "neither first nor last"} on the page.`,
    (candidate) => candidate.indexOnPage === answer.indexOnPage
  );
  add(
    "Boundary positions",
    `The killer is on ${answer.chapterNumber === 1 ? "the first chapter's" : `chapter ${answer.chapterNumber}'s`} opening page.`,
    (candidate) => candidate.pageNumber === (candidate.chapterNumber - 1) * PAGES_PER_CHAPTER + 1
  );
  add(
    "Boundary positions",
    `The killer's page is ${answer.pageNumber === (answer.chapterNumber - 1) * PAGES_PER_CHAPTER + 1 ? "the first" : "not the first"} page of its chapter.`,
    (candidate) =>
      (candidate.pageNumber === (candidate.chapterNumber - 1) * PAGES_PER_CHAPTER + 1) ===
      (answer.pageNumber === (answer.chapterNumber - 1) * PAGES_PER_CHAPTER + 1)
  );
  if (facingPage) {
    const mirrorIndex = facingPage.candidates.length - 1 - answer.indexOnPage;
    const mirrorName = facingPage.candidates[mirrorIndex]?.name;
    if (mirrorName) {
      add(
        "Position symmetry",
        `The killer's position mirrors ${mirrorName} on the facing page.`,
        (candidate) => {
          const facing = pageByNumber.get(pageOf(candidate).facingPage);
          return Boolean(facing && facing.candidates[facing.candidates.length - 1 - candidate.indexOnPage]?.name === mirrorName);
        }
      );
    }
  }

  // Relationship mechanics
  const answerReference = referenceCandidates.find((candidate) => candidate.id !== answer.id);
  if (answerReference) {
    const sharedCount = sharedLetterCount(answer.name, answerReference.name);
    add(
      "Shared characteristics",
      `The killer shares exactly ${sharedCount} different letter${sharedCount === 1 ? "" : "s"} with ${answerReference.name}.`,
      (candidate) => sharedLetterCount(candidate.name, answerReference.name) === sharedCount
    );
    add(
      "Group membership",
      `The killer belongs to the group of names with ${answerLength} letters.`,
      (candidate) => lettersOf(candidate.name).length === answerLength
    );
    add(
      "Exclusion relationships",
      `The killer does not begin with the same letter as ${answerReference.name}.`,
      (candidate) => lettersOf(candidate.name)[0] !== lettersOf(answerReference.name)[0]
    );
  }
  const pageRanked = [...answerPageObject.candidates].sort((a, b) => {
    const lengthDiff = lettersOf(b.name).length - lettersOf(a.name).length;
    return lengthDiff || a.name.localeCompare(b.name);
  });
  const answerRank = pageRanked.findIndex((candidate) => candidate.id === answer.id) + 1;
  add(
    "Relative ranking",
    `The killer is the ${answerRank}${answerRank % 10 === 1 && answerRank !== 11 ? "st" : answerRank % 10 === 2 && answerRank !== 12 ? "nd" : answerRank % 10 === 3 && answerRank !== 13 ? "rd" : "th"} longest name on the page.`,
    (candidate) => {
      const ranked = [...pageOf(candidate).candidates].sort((a, b) => {
        const lengthDiff = lettersOf(b.name).length - lettersOf(a.name).length;
        return lengthDiff || a.name.localeCompare(b.name);
      });
      return ranked.findIndex((item) => item.id === candidate.id) + 1 === answerRank;
    }
  );
  const referenceA = referenceCandidates[0];
  const referenceB = referenceCandidates[1];
  if (referenceA && referenceB) {
    add(
      "Nearest neighbor",
      `The killer's name is alphabetically closer to ${referenceA.name} than to ${referenceB.name}.`,
      (candidate) =>
        Math.abs(candidate.name.localeCompare(referenceA.name)) <
        Math.abs(candidate.name.localeCompare(referenceB.name))
    );
    const referencePair = referenceCandidates
      .flatMap((first) => referenceCandidates.map((second) => [first, second] as const))
      .find(
        ([first, second]) =>
          first.id !== second.id &&
          answer.name.localeCompare(first.name) > 0 &&
          answer.name.localeCompare(second.name) < 0
      );
    if (referencePair) {
      add(
        "Multiple reference relationships",
        `The killer appears after ${referencePair[0].name} and before ${referencePair[1].name}.`,
        (candidate) =>
          candidate.name.localeCompare(referencePair[0].name) > 0 &&
          candidate.name.localeCompare(referencePair[1].name) < 0
      );
    }
    add(
      "Cross-chapter deductions",
      `The killer's chapter is after the chapter containing ${referenceA.name} and before the chapter containing ${referenceB.name}.`,
      (candidate) => {
        const a = candidates.find((item) => item.name === referenceA.name);
        const b = candidates.find((item) => item.name === referenceB.name);
        return Boolean(a && b && candidate.chapterNumber > a.chapterNumber && candidate.chapterNumber < b.chapterNumber);
      }
    );
  }
  const crossReference = referenceCandidates.find((reference) => {
    const found = candidates.find((candidate) => candidate.name === reference.name);
    return Boolean(found && found.chapterNumber !== answer.chapterNumber);
  });
  if (crossReference) {
    const found = candidates.find((candidate) => candidate.name === crossReference.name);
    if (found) {
      const after = answer.chapterNumber > found.chapterNumber;
      add(
        "Cross-chapter deductions",
        `The killer's chapter is ${after ? "after" : "before"} the chapter containing ${crossReference.name}.`,
        (candidate) => {
          const reference = candidates.find((item) => item.name === crossReference.name);
          return Boolean(reference && (after ? candidate.chapterNumber > reference.chapterNumber : candidate.chapterNumber < reference.chapterNumber));
        }
      );
  }
  }

  // Knowledge families use a reference initial so they work for every answer.
  const knowledge = (kind: MassClueKind, key: string, description: string) => {
    const reference = KNOWLEDGE_REFERENCES[key]?.[answerFirstInitial];
    if (!reference) return;
    const alternate = Object.entries(KNOWLEDGE_REFERENCES[key] ?? {}).find(([initial]) => initial !== answerFirstInitial)?.[1];
    add(
      kind,
      `The killer's name begins with the same letter as ${reference}, a ${description}.`,
      (candidate) => lettersOf(candidate.name)[0] === answerFirstInitial
    );
    if (alternate) {
      add(
        kind,
        `The killer's name does not begin with the same letter as ${alternate}, a ${description}.`,
        (candidate) => lettersOf(candidate.name)[0] !== lettersOf(alternate)[0]
      );
    }
  };
  knowledge("Geographical knowledge", "geography", "place or country");
  knowledge("Historical and literary references", "history", "historical or literary figure");
  knowledge("Pop culture and sports references", "pop", "musician, actor or athlete");
  knowledge("Scientific knowledge", "science", "scientist");
  const elementSymbol = ["H", "He", "Li", "Be", "B", "C", "N", "O", "F", "Ne", "Na", "Mg", "Al", "Si", "P", "S", "Cl", "K", "Ca", "Fe", "Co", "Ni", "Cu", "Zn", "Ag", "I", "Au", "Hg", "Pb", "U"].find((symbol) => answerLetters.includes(symbol));
  if (elementSymbol) {
    add(
      "Scientific knowledge",
      `The killer's name contains the chemical element symbol ${elementSymbol}.`,
      (candidate) => lettersOf(candidate.name).includes(elementSymbol)
    );
  }
  const shiftedInitial = shiftLetter(answerFirstInitial, 3);
  add(
    "Cipher and decoding",
    `Shift ${shiftedInitial} three places backward in the alphabet to reveal the killer's first initial.`,
    (candidate) => lettersOf(candidate.name)[0] === answerFirstInitial
  );
  const acrosticWord = ACROSTIC_WORDS[answerFirstInitial] ?? answerFirstInitial.repeat(3);
  const acrosticReferences = [...acrosticWord]
    .map((initial) => candidates.find((candidate) => lettersOf(candidate.name)[0] === initial))
    .filter((candidate): candidate is MassCandidate => Boolean(candidate));
  if (acrosticReferences.length === acrosticWord.length) {
    const acrostic = acrosticReferences.map((candidate) => lettersOf(candidate.name)[0]).join("");
    add(
      "Acrostics",
      `The first letters of ${acrosticReferences.map((candidate) => candidate.name).join(", ")} spell ${acrostic}. The killer's name has the same first letter as that acrostic.`,
      (candidate) => lettersOf(candidate.name)[0] === acrostic[0]
    );
  } else {
    add(
      "Acrostics",
      `The acrostic opens with ${answerFirstInitial}; the killer's name begins with the same letter.`,
      (candidate) => lettersOf(candidate.name)[0] === answerFirstInitial
    );
  }
  const traitLetter = answerFirstInitial;
  const conditionalThreshold = Math.max(1, answerPageNumber - 3);
  add(
    "Conditional logic",
    `If the killer's name contains ${traitLetter}, the killer's page is after page ${conditionalThreshold}; otherwise it is on or before that page.`,
    (candidate) =>
      candidate.name.toUpperCase().includes(traitLetter)
        ? candidate.pageNumber > conditionalThreshold
        : candidate.pageNumber <= conditionalThreshold
  );
  const negativeTraits: { text: string; test: (candidate: MassCandidate) => boolean }[] = [
    { text: "starts with the letter A", test: (candidate: MassCandidate) => lettersOf(candidate.name)[0] === "A" },
    { text: "contains the letter Z", test: (candidate: MassCandidate) => lettersOf(candidate.name).includes("Z") },
    { text: `has ${answerLength + 2} letters`, test: (candidate: MassCandidate) => lettersOf(candidate.name).length === answerLength + 2 },
    { text: "appears on a page divisible by five", test: (candidate: MassCandidate) => candidate.pageNumber % 5 === 0 },
  ].filter((trait) => !trait.test(answer)).slice(0, 3);
  if (negativeTraits.length >= 2) {
    add(
      "Negative logic",
      `The killer satisfies none of these traits: ${negativeTraits.map((trait) => trait.text).join("; ")}.`,
      (candidate) => !negativeTraits.some((trait) => trait.test(candidate))
    );
  }

  return pool;
}

function buildCombinationPool(data: EngineData, basePool: ClueDefinition[]): ClueDefinition[] {
  const combinations: ClueDefinition[] = [];
  const seen = new Set<string>();
  const base = basePool.filter(
    (clue) => clue.matches.length > 1 && clue.matches.length < data.candidates.length
  );

  for (let firstIndex = 0; firstIndex < base.length; firstIndex += 1) {
    const first = base[firstIndex];
    for (let secondIndex = firstIndex + 1; secondIndex < base.length; secondIndex += 1) {
      const second = base[secondIndex];
      if (first.kind === second.kind) continue;
      const text = `At least one of these is true of the killer: ${first.text} ${second.text}`;
      if (seen.has(text)) continue;
      const test = (candidate: MassCandidate) => first.test(candidate) || second.test(candidate);
      if (!test(data.answer)) continue;
      const matches = data.candidates.filter(test);
      if (matches.length <= 1 || matches.length >= data.candidates.length) continue;
      seen.add(text);
      combinations.push({ kind: "Combination clues", text, test, matches });
      if (combinations.length >= 80) return combinations;
    }
  }

  return combinations;
}

function chooseClues(
  data: EngineData,
  settings: MassEliminationSettings,
  pool: ClueDefinition[],
  pageRepeat: ClueDefinition | undefined,
  uniqueSequence: ClueDefinition
): ClueDefinition[] {
  if (!settings.clueKinds.includes("Name characteristics")) {
    throw new Error(
      "Include Name characteristics: its unique letter-sequence question is what leaves exactly one name."
    );
  }

  const selectionRandom = randomFor(hashSeed(`${settings.seed}-clue-selection`));
  const selectedKinds = new Set(settings.clueKinds);
  const pageSizeAnchor =
    settings.pageSizeVariation > 0 && selectedKinds.has("Page characteristics")
      ? pool.find(
          (clue) =>
            clue.kind === "Page characteristics" && clue.text.includes("printed names")
        )
      : undefined;
  const anchors = [uniqueSequence, ...(pageRepeat ? [pageRepeat] : []), ...(pageSizeAnchor ? [pageSizeAnchor] : [])];
  const available = pool.filter(
    (clue) => selectedKinds.has(clue.kind) && !anchors.includes(clue)
  );
  const needed = settings.questionCount - anchors.length;
  if (needed < 0) throw new Error("The selected clue types cannot fill this question count.");

  const chosen: ClueDefinition[] = [];
  const byKind = new Map<MassClueKind, ClueDefinition[]>();
  available.forEach((clue) => {
    const current = byKind.get(clue.kind) ?? [];
    current.push(clue);
    byKind.set(clue.kind, current);
  });

  const difficulty = MASS_DIFFICULTIES.find((item) => item.value === settings.difficulty) ?? MASS_DIFFICULTIES[2];
  const complexity =
    MASS_CLUE_COMPLEXITIES.find((item) => item.value === settings.clueComplexity) ??
    MASS_CLUE_COMPLEXITIES[1];
  const combinationTarget = selectedKinds.has("Combination clues")
    ? Math.min(needed, Math.round(settings.questionCount * complexity.combinationShare))
    : 0;
  chosen.push(...shuffled(byKind.get("Combination clues") ?? [], selectionRandom).slice(0, combinationTarget));

  const nonCombinationKinds = shuffled(
    MASS_CLUE_KINDS.filter((kind) => kind !== "Combination clues" && selectedKinds.has(kind)),
    selectionRandom
  );
  const kindPools = new Map<MassClueKind, ClueDefinition[]>(
    nonCombinationKinds.map((kind) => [
      kind,
      shuffled(byKind.get(kind) ?? [], selectionRandom).filter((clue) => !chosen.includes(clue)),
    ])
  );
  while (chosen.length < needed) {
    let added = false;
    for (const kind of nonCombinationKinds) {
      if (chosen.length >= needed) break;
      const option = kindPools.get(kind)?.shift();
      if (option) {
        chosen.push(option);
        added = true;
      }
    }
    if (!added) break;
  }

  if (chosen.length < needed) {
    const remaining = shuffled(
      available.filter((clue) => !chosen.includes(clue)),
      selectionRandom
    ).sort((a, b) => b.matches.length - a.matches.length);
    chosen.push(...remaining.slice(0, needed - chosen.length));
  }

  if (chosen.length !== needed) {
    throw new Error(
      `The selected clue types support only ${chosen.length + anchors.length} distinct questions for this book. Select more clue types or fewer questions.`
    );
  }

  const strongestFirst = settings.difficulty === "beginner" || settings.difficulty === "easy";
  const byStrength = (a: ClueDefinition, b: ClueDefinition) =>
    strongestFirst ? a.matches.length - b.matches.length : b.matches.length - a.matches.length;
  const context = chosen
    .filter((clue) => clue.kind !== "Name characteristics" && clue.kind !== "Combination clues")
    .sort(byStrength);
  const names = chosen
    .filter((clue) => clue.kind === "Name characteristics")
    .sort(byStrength);
  const combinations = chosen
    .filter((clue) => clue.kind === "Combination clues")
    .sort(byStrength);

  return [
    ...context,
    ...names,
    ...combinations,
    ...(pageRepeat ? [pageRepeat] : []),
    ...(pageSizeAnchor ? [pageSizeAnchor] : []),
    uniqueSequence,
  ];
}

function applyClues(data: EngineData, order: ClueDefinition[]) {
  let survivors = data.candidates;
  const clues: MassClue[] = [];
  const history: MassEliminationStep[] = [
    { stage: 0, label: "Starting register", remaining: survivors.length, eliminated: 0 },
  ];

  order.forEach((definition, index) => {
    const matchIds = new Set(definition.matches.map((candidate) => candidate.id));
    const before = survivors.length;
    survivors = survivors.filter((candidate) => matchIds.has(candidate.id));
    const eliminated = before - survivors.length;
    clues.push({
      number: index + 1,
      text: definition.text,
      kind: definition.kind,
      ruleOutCount: data.candidates.length - definition.matches.length,
      eliminated,
      remaining: survivors.length,
    });
    history.push({
      stage: index + 1,
      label: `After question ${index + 1}`,
      remaining: survivors.length,
      eliminated,
    });
  });

  const answer = survivors.length === 1 ? survivors[0] : undefined;
  return { clues, history, survivors, answer };
}

export function generateMassEliminationBook(input: MassEliminationSettings): MassEliminationBook {
  const settings = normalizeMassEliminationSettings(input);
  const random = randomFor(hashSeed(`${settings.seed}-mass-elimination`));
  const requestedAnswer = normalizeAnswerName(settings.answerName);
  const answerName =
    requestedAnswer || ANSWER_NAMES[hashSeed(`${settings.seed}-answer`) % ANSWER_NAMES.length];
  const { pages, chapters, candidates, answer, answerPage, answerChapter, sequence } = buildLayout(
    settings,
    answerName,
    random
  );

  const data: EngineData = {
    candidates,
    pages,
    chapters,
    answer,
    answerPage: pages[answerPage - 1],
    answerChapter: chapters[answerChapter - 1],
    sequence,
  };

  const basePool = buildCluePool(data);
  const pool = settings.clueKinds.includes("Combination clues")
    ? [...basePool, ...buildCombinationPool(data, basePool)]
    : basePool;
  const pageRepeat = settings.clueKinds.includes("Page characteristics")
    ? basePool.find((clue) => clue.text === "The killer's page contains a repeated name.")
    : undefined;
  if (settings.clueKinds.includes("Page characteristics") && !pageRepeat) {
    throw new Error("The register did not produce a repeated-name page clue.");
  }
  const uniqueSequence = findUniqueSequenceDef(data);
  if (!uniqueSequence) {
    throw new Error("Could not find a unique letter-sequence question for this register. Try another seed.");
  }

  const order = chooseClues(data, settings, pool, pageRepeat, uniqueSequence);
  const { clues, history, survivors, answer: survivingAnswer } = applyClues(data, order);
  if (survivors.length !== 1 || survivingAnswer?.id !== answer.id) {
    throw new Error("The generated questions did not leave exactly one name. Try another seed.");
  }

  const answerCandidates = data.answerChapter.pageNumbers.flatMap(
    (pageNumber) => pages[pageNumber - 1]?.candidates ?? []
  );
  const checks: MassQualityCheck[] = [
    {
      label: "Every question is true for the answer",
      passed: order.every((clue) => clue.test(answer)),
    },
    {
      label: "Every question rules out at least one name",
      passed: order.every((clue) => clue.matches.length < candidates.length),
    },
    {
      label: "The clue set has enough useful elimination questions",
      passed:
        history.slice(1).filter((step) => step.eliminated > 0).length >=
        Math.ceil((history.length - 1) * 0.2),
      detail: `${history.filter((step) => step.eliminated > 0).length} of ${history.length - 1} questions do useful work`,
    },
    {
      label: "Every question is worded differently",
      passed: new Set(clues.map((clue) => clue.text)).size === clues.length,
    },
    {
      label: "Exactly one name remains",
      passed: survivors.length === 1 && survivors[0]?.id === answer.id,
      detail: `${survivors.length} remaining after ${clues.length} questions`,
    },
    {
      label: "The register contains a repeated name",
      passed: pages.some((page) => page.repeatedNames.length > 0),
    },
    {
      label: "The answer page contains the repeated name",
      passed: data.answerPage.repeatedNames.length > 0,
    },
    {
      label: "Only the answer page contains a repeated name",
      passed:
        pages.filter((page) => page.repeatedNames.length > 0).length === 1 &&
        data.answerPage.repeatedNames.length > 0,
    },
    {
      label: "All named references appear in the register",
      passed: [
        "Asasha",
        "Anna",
        "Zach",
        "Kim",
        "Franklin",
        ...BEATLES,
      ].every((name) => candidates.some((candidate) => candidate.name === name)),
    },
    {
      label: "The answer chapter has a place in its title",
      passed: data.answerChapter.hasPlace,
    },
    {
      label: "The answer chapter contains all four Beatles",
      passed: BEATLES.every((beatle) => answerCandidates.some((candidate) => candidate.name === beatle)),
    },
    {
      label: "The page facing the answer has a president's first name",
      passed: Boolean(
        pages[data.answerPage.facingPage - 1]?.candidates.some((candidate) =>
          PRESIDENT_FIRST_NAMES.has(lettersOf(candidate.name))
        )
      ),
    },
    {
      label: "Every virtual page meets the minimum size",
      passed: pages.every((page) => page.candidates.length >= settings.namesPerPage),
      detail: `${Math.min(...pages.map((page) => page.candidates.length))}-${Math.max(...pages.map((page) => page.candidates.length))} names per page`,
    },
    {
      label: "The questions cover several deduction types",
      passed: new Set(clues.map((clue) => clue.kind)).size >= Math.min(4, settings.clueKinds.length),
      detail: `${new Set(clues.map((clue) => clue.kind)).size} types`,
    },
    {
      label: "Every question uses a selected clue type",
      passed: clues.every((clue) => settings.clueKinds.includes(clue.kind)),
    },
  ];

  const hasKardashian = candidates.some((candidate) => candidate.name === "Kim");
  checks.push({
    label: "The Kardashian reference appears in the register",
    passed: hasKardashian,
  });

  return {
    id: `mass-elimination-${settings.seed}`,
    title: settings.title || "The Killer Isn't...",
    subtitle: settings.subtitle,
    author: settings.author,
    description: themeMassText(settings.description, settings.mystery),
    createdAt: new Date().toISOString(),
    settings,
    candidates,
    pages,
    chapters,
    answerId: answer.id,
    answerName: answer.name,
    clues: clues.map((clue) => ({ ...clue, text: themeMassText(clue.text, settings.mystery) })),
    history,
    quality: {
      valid: checks.every((check) => check.passed),
      checks,
      totals: {
        candidates: candidates.length,
        pages: pages.length,
        chapters: chapters.length,
        clues: clues.length,
        answers: 1,
      },
    },
  };
}
