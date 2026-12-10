import { hashSeed, randomFor, shuffled } from "../deduction/random";
import { caseDetails } from "./caseFile";
import { entryLabel, massThemeInfo } from "./types";
import type { MassCandidate, MassEliminationBook } from "./types";

/**
 * A side case prints as a stack of small sections. The PDF and the preview
 * read the same sections, so the two cannot drift apart.
 */
export type SideCaseSection =
  | { kind: "text"; heading?: string; lines: string[]; italic?: boolean }
  | { kind: "list"; heading?: string; items: string[]; columns?: number; mono?: boolean }
  | { kind: "grid"; heading?: string; letters: string[][] }
  | { kind: "table"; heading?: string; head: string[]; rows: string[][]; widths?: number[] }
  | { kind: "lines"; heading?: string; items: string[] }
  | { kind: "note"; text: string };

export type SideCase = {
  id: string;
  number: number;
  label: string;
  /** Short type name, printed under the title. */
  kind: string;
  title: string;
  intro: string;
  sections: SideCaseSection[];
  /** A true fact about the answer, printed in the answer key. */
  reward: string;
  answer: string[];
};

type SideCaseBody = Omit<SideCase, "number" | "label" | "reward">;

const GRID_SIZE = 9;
const WORD_MIN = 4;
const WORD_MAX = 8;

/** Words the reader can uncover. Each one has common letters only. */
const HIDDEN_WORDS = ["CLUE", "ALIBI", "LIAR", "THIEF", "MOTIVE", "SECRET", "WITNESS"];

function lettersOnly(value: string): string {
  return value.toUpperCase().replace(/[^A-Z]/g, "");
}

function startsWithVowel(value: string): boolean {
  return /^[AEIOU]/.test(value.toUpperCase());
}

function ordinal(value: number): string {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  const mod10 = value % 10;
  return `${value}${mod10 === 1 ? "st" : mod10 === 2 ? "nd" : mod10 === 3 ? "rd" : "th"}`;
}

function shuffledTake<T>(list: T[], count: number, random: () => number): T[] {
  return shuffled(list, random).slice(0, count);
}

/* ------------------------------------------------------------------ */
/* Word search                                                         */
/* ------------------------------------------------------------------ */

/** Place words across the grid, forward or down, and fill the empty cells. */
function buildGrid(words: string[], random: () => number): { grid: string[][]; placed: string[] } {
  const size = GRID_SIZE;
  const cells: (string | null)[][] = Array.from({ length: size }, () => Array<string | null>(size).fill(null));
  const placed: string[] = [];

  for (const word of words) {
    let done = false;
    for (let attempt = 0; attempt < 400 && !done; attempt += 1) {
      const across = random() < 0.62;
      const maxStart = size - word.length;
      if (maxStart < 0) break;
      const row = Math.floor(random() * (across ? size : maxStart + 1));
      const col = Math.floor(random() * (across ? maxStart + 1 : size));
      let fits = true;
      for (let index = 0; index < word.length; index += 1) {
        const r = across ? row : row + index;
        const c = across ? col + index : col;
        const cell = cells[r][c];
        if (cell !== null && cell !== word[index]) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;
      for (let index = 0; index < word.length; index += 1) {
        const r = across ? row : row + index;
        const c = across ? col + index : col;
        cells[r][c] = word[index];
      }
      placed.push(word);
      done = true;
    }
  }

  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const grid = cells.map((row) =>
    row.map((cell) => cell ?? alphabet[Math.floor(random() * alphabet.length)])
  );
  return { grid, placed };
}

/** True when the word can be read across or down somewhere in the grid. */
function gridHas(grid: string[][], word: string): boolean {
  const size = grid.length;
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (col + word.length <= size) {
        let across = true;
        for (let index = 0; index < word.length; index += 1) {
          if (grid[row][col + index] !== word[index]) {
            across = false;
            break;
          }
        }
        if (across) return true;
      }
      if (row + word.length <= size) {
        let down = true;
        for (let index = 0; index < word.length; index += 1) {
          if (grid[row + index][col] !== word[index]) {
            down = false;
            break;
          }
        }
        if (down) return true;
      }
    }
  }
  return false;
}

/** A page with enough short, different names for a clean grid. */
function wordPage(book: MassEliminationBook, random: () => number): MassCandidate[] {
  const candidates = shuffled(book.pages, random)
    .map((page) =>
      page.candidates.filter((candidate) => {
        const letters = lettersOnly(candidate.name);
        return (
          candidate.id !== book.answerId &&
          letters.length >= WORD_MIN &&
          letters.length <= WORD_MAX &&
          letters.length === candidate.name.length
        );
      })
    )
    .find((list) => new Set(list.map((candidate) => candidate.name.toUpperCase())).size >= 7);
  return candidates ?? [];
}

function wordSearchBody(book: MassEliminationBook): SideCaseBody {
  const theme = massThemeInfo(book.settings.theme);
  const random = randomFor(hashSeed(`${book.settings.seed}:${book.answerId}:side-case-word-search`));
  const pool = wordPage(book, random);
  const unique: MassCandidate[] = [];
  const seen = new Set<string>();
  for (const candidate of shuffled(pool, random)) {
    const key = candidate.name.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(candidate);
    if (unique.length >= 6) break;
  }

  const order = shuffled(unique, random);
  const missingCandidate = order[5];
  const gridWords = order.slice(0, 5).map((candidate) => lettersOnly(candidate.name));
  const missingLetters = lettersOnly(missingCandidate?.name ?? "");

  let grid: string[][] = [];
  let placed: string[] = [];

  for (let attempt = 0; attempt < 24 && !grid.length; attempt += 1) {
    const result = buildGrid(gridWords, random);
    if (result.placed.length >= 4 && !gridHas(result.grid, missingLetters)) {
      grid = result.grid;
      placed = result.placed;
    }
  }

  if (!grid.length) {
    // Plain fallback: one word per row, so the page always reads correctly.
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (let lift = 0; lift < 8 && !grid.length; lift += 1) {
      const rows = Array.from({ length: GRID_SIZE }, (_, row) => {
        const word = gridWords[row] ?? "";
        return Array.from({ length: GRID_SIZE }, (_, col) =>
          word[col] ?? alphabet[Math.floor(random() * alphabet.length)]
        );
      });
      if (!gridHas(rows, missingLetters)) {
        grid = rows;
        placed = gridWords.slice(0, GRID_SIZE);
      }
    }
  }

  const missing = missingCandidate ?? unique[0];
  const words = shuffled([...placed, ...(missingLetters ? [missingLetters] : [])], random);
  const chapter = book.chapters.find((item) => item.number === missing?.chapterNumber);
  const page = book.pages.find((item) => item.pageNumber === missing?.pageNumber);

  return {
    id: "missing-name",
    kind: "Word search",
    title: "The missing entry",
    intro: `Five ${theme.many} from the ${theme.register} hide in this grid. The list has six ${theme.many}. One ${theme.one} on the list is not in the grid. Find the five, then look for the sixth ${theme.one} in the ${theme.register}.`,
    sections: [
      { kind: "grid", letters: grid },
      { kind: "list", heading: "The word list", items: words, columns: 3, mono: true },
      {
        kind: "note",
        text: `The missing ${theme.one} is your lead. Find it in the ${theme.register} and note its page and chapter.`,
      },
    ],
    answer: [
      `The ${theme.one} that is not in the grid is ${missing ? entryLabel(missing) : "?"}.`,
      `It is on page ${page?.pageNumber ?? "?"}${chapter ? `, chapter ${chapter.number}: ${chapter.title}` : ""}.`,
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Alibi logic grid                                                    */
/* ------------------------------------------------------------------ */

function alibiBody(book: MassEliminationBook): SideCaseBody {
  const details = caseDetails(book);
  const theme = massThemeInfo(book.settings.theme);
  const people = [details.detective, details.witnesses[0], details.witnesses[1], details.witnesses[2]];
  const columns = ["Car", "Colour", "Room"];
  const solution = [
    ["Ford", "Red", "Study"],
    ["Rover", "Blue", "Library"],
    ["Sunbeam", "Green", "Kitchen"],
    ["Vauxhall", "Black", "Cellar"],
  ];
  const clues = [
    "The black coat was in the cellar.",
    "The Rover was in the library.",
    "The Vauxhall was in the cellar.",
    "The red coat was in the study.",
    "The Sunbeam was in the kitchen.",
    "The blue coat drove the Rover.",
    `${people[0]} was in the study.`,
    `${people[2]} drove the Rover.`,
    `${people[3]} wore the black coat.`,
  ];

  return {
    id: "alibi-grid",
    kind: "Logic grid",
    title: "The alibi grid",
    intro: `Four ${theme.many} gave a statement about the night of the crime. Fill the grid so that each car, each colour and each room is used one time. Then read the statements again.`,
    sections: [
      {
        kind: "table",
        head: ["Who", "Car", "Colour", "Room"],
        rows: people.map((person) => [person, "", "", ""]),
      },
      { kind: "list", heading: "The statements", items: clues.map((clue, index) => `${index + 1}. ${clue}`) },
      { kind: "note", text: "Each car, colour and room belongs to one person only." },
    ],
    answer: [
      ...people.map(
        (person, index) =>
          `${person}: ${solution[index][0]}, ${solution[index][1].toLowerCase()}, ${solution[index][2].toLowerCase()}.`
      ),
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Contradiction statements                                            */
/* ------------------------------------------------------------------ */

function contradictionBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const pool = shuffled(
    book.candidates.filter((candidate) => candidate.name.length >= 3),
    random
  );
  const first = pool[0];
  const second = pool.find((candidate) => candidate.id !== first?.id);

  if (!first || !second) {
    return {
      id: "contradiction",
      kind: "Contradiction",
      title: "Two statements, one lie",
      intro: "Read the statements and check each one in the register.",
      sections: [
        {
          kind: "list",
          heading: "The statements",
          items: ["1. The register has one page.", "2. The register has two pages."],
        },
      ],
      answer: ["The book is too small for this case."],
    };
  }

  const theme = massThemeInfo(book.settings.theme);
  const firstEntry = first.indexOnPage + 1;
  const secondEntry = second.indexOnPage + 1;
  let falseStatement: string;
  if (book.chapters.length >= 2) {
    const wrongChapter = first.chapterNumber === 1 ? 2 : 1;
    falseStatement = `Page ${first.pageNumber} is in chapter ${wrongChapter}.`;
  } else {
    falseStatement = `The register has ${book.pages.length + 1} pages.`;
  }

  const statements = shuffled(
    [
      { text: `${entryLabel(first)} is entry ${firstEntry} on page ${first.pageNumber}.`, bad: false },
      { text: `Page ${first.pageNumber} is in chapter ${first.chapterNumber}.`, bad: false },
      { text: `${entryLabel(second)} is entry ${secondEntry} on page ${second.pageNumber}.`, bad: false },
      { text: `The register has ${book.pages.length} pages.`, bad: false },
      { text: falseStatement, bad: true },
    ],
    random
  );
  const badIndex = statements.findIndex((item) => item.bad);

  return {
    id: "contradiction",
    kind: "Contradiction",
    title: "The false statement",
    intro: `Five statements sit below. Four are true for the ${theme.register}. One is false. Check each ${theme.one} and each number, then mark the false statement.`,
    sections: [
      { kind: "list", heading: "The statements", items: statements.map((item, index) => `${index + 1}. ${item.text}`) },
      { kind: "note", text: "Two statements fight each other. Only one can be true." },
    ],
    answer: [
      `Statement ${badIndex + 1} is false: "${falseStatement}"`,
      `Page ${first.pageNumber} is in chapter ${first.chapterNumber}.`,
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Last will and ledger                                                */
/* ------------------------------------------------------------------ */

function willBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const theme = massThemeInfo(book.settings.theme);
  const details = caseDetails(book);
  const heirs = [details.detective, ...details.witnesses].slice(0, 4);
  const shares = heirs.map(() => 25 + 5 * Math.floor(random() * 15));
  const running: number[] = [];
  shares.forEach((share, index) => running.push((running[index - 1] ?? 0) + share));
  const badIndex = 1 + Math.floor(random() * (heirs.length - 1));
  const bump = random() < 0.5 ? -5 : 5;
  const printedTotal = Math.max(0, (running[badIndex] ?? 0) + bump);
  const shownTotals = running.map((total, index) => (index === badIndex ? printedTotal : total));

  return {
    id: "last-will",
    kind: "Ledger",
    title: "The last will",
    intro: `The will gives one share to each of four ${theme.many}. The clerk wrote a running total after each share. One total does not add up.`,
    sections: [
      {
        kind: "table",
        head: ["Heir", "Share", "Running total"],
        rows: heirs.map((heir, index) => [
          heir,
          `$${shares[index]}`,
          `$${shownTotals[index]}`,
        ]),
        widths: [0.44, 0.28, 0.28],
      },
      { kind: "note", text: "Add each share to the total above it. One row breaks the sum." },
    ],
    answer: [
      `Row ${badIndex + 1}, ${heirs[badIndex]}. The running total should be $${running[badIndex]}, not $${printedTotal}.`,
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Torn note                                                           */
/* ------------------------------------------------------------------ */

const NOUN_BANK: Record<string, string[]> = {
  A: ["alibi", "apron", "atlas"],
  B: ["book", "bell", "boot"],
  C: ["coat", "clock", "candle"],
  D: ["door", "diary", "dish"],
  E: ["envelope", "evidence", "elm"],
  F: ["file", "fork", "flask"],
  G: ["glove", "glass", "gate"],
  H: ["hat", "hammer", "hint"],
  I: ["ink", "iron", "ivy"],
  J: ["jacket", "jar", "journal"],
  K: ["key", "knife", "kettle"],
  L: ["letter", "lamp", "ledger"],
  M: ["map", "mask", "mirror"],
  N: ["note", "needle", "newspaper"],
  O: ["orange", "oil", "oar"],
  P: ["pen", "page", "pocket"],
  Q: ["quill", "quilt"],
  R: ["rope", "ring", "receipt"],
  S: ["scarf", "stamp", "shoe"],
  T: ["ticket", "towel", "torch"],
  U: ["umbrella", "uniform"],
  V: ["vase", "vest", "valve"],
  W: ["watch", "wallet", "window"],
  X: ["x-ray", "xylophone"],
  Y: ["yarn", "yeast"],
  Z: ["zip", "zinc"],
};

const NOTE_LINES = [
  "The ____ was found in the hall.",
  "A ____ lay under the chair.",
  "The maid moved the ____ before dawn.",
  "Two marks on the ____ were never explained.",
  "The ____ had been left in a hurry.",
  "No one could say how the ____ got there.",
];

function tornBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const words = shuffled(HIDDEN_WORDS.filter((word) => word.length >= 4 && word.length <= 6), random);
  const word = words[0] ?? "CLUE";
  const used = new Set<string>();
  const chosen: string[] = [];
  for (const letter of word) {
    const options = (NOUN_BANK[letter] ?? []).filter((item) => !used.has(item));
    const pick = options[Math.floor(random() * options.length)] ?? "item";
    used.add(pick);
    chosen.push(pick);
  }
  const decoyInitials = "BCDFGHJKLMNPQRSTVWXYZ".split("").filter((letter) => !word.includes(letter));
  const decoys = shuffled(decoyInitials, random)
    .slice(0, 3)
    .map((letter) => (NOUN_BANK[letter] ?? ["item"])[0]);
  const bank = shuffled([...chosen, ...decoys], random);
  const sentences = NOTE_LINES.slice(0, word.length);

  return {
    id: "torn-note",
    kind: "Fill the blanks",
    title: "The torn note",
    intro:
      "Damp has taken words from this note. Fill each blank with a word from the bank. Then read the first letter of each word down the page.",
    sections: [
      { kind: "list", heading: "The note", items: sentences.map((line, index) => `${index + 1}. ${line}`) },
      { kind: "list", heading: "The word bank", items: bank, columns: 3, mono: true },
      { kind: "lines", heading: "The hidden word", items: ["First letters:"] },
    ],
    answer: [
      `The hidden word is ${word}.`,
      `The missing words: ${chosen.join(", ")}.`,
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Spot the difference                                                 */
/* ------------------------------------------------------------------ */

function spotBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const theme = massThemeInfo(book.settings.theme);
  const pool = shuffled(
    book.candidates.filter((candidate) => candidate.name.length >= 3),
    random
  );
  const seen = new Set<string>();
  const picks: MassCandidate[] = [];
  for (const candidate of pool) {
    const key = candidate.name.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    picks.push(candidate);
    if (picks.length >= 8) break;
  }
  picks.sort((a, b) => a.pageNumber - b.pageNumber || a.indexOnPage - b.indexOnPage);
  const badIndex = picks.length > 2 ? 1 + Math.floor(random() * (picks.length - 2)) : 0;
  const bad = picks[badIndex];

  const rows = picks.map((candidate, index) => {
    const second = index === badIndex && candidate.chapterNumber === 1 ? 2 : index === badIndex ? 1 : candidate.chapterNumber;
    return [
      `${candidate.pageNumber}.${candidate.indexOnPage + 1}`,
      entryLabel(candidate),
      String(candidate.chapterNumber),
      String(second),
    ];
  });

  return {
    id: "spot-difference",
    kind: "Spot the difference",
    title: "Two lists",
    intro: `The clerk wrote the same list two times. One chapter number is wrong in the second list. Compare each line with the ${theme.register}.`,
    sections: [
      {
        kind: "table",
        head: ["Entry", "Name", "List A", "List B"],
        rows,
        widths: [0.26, 0.44, 0.15, 0.15],
      },
      { kind: "note", text: "A small change is easy to miss. Check every line." },
    ],
    answer: [
      `Row ${badIndex + 1}: ${bad ? entryLabel(bad) : "?"}. List B is wrong.`,
      `Page ${bad?.pageNumber ?? "?"}.${(bad?.indexOnPage ?? 0) + 1} is in chapter ${bad?.chapterNumber ?? "?"}.`,
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Book cipher                                                         */
/* ------------------------------------------------------------------ */

function firstLetter(candidate: MassCandidate): string {
  return lettersOnly(candidate.name)[0] ?? "";
}

function cipherBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const theme = massThemeInfo(book.settings.theme);
  const words = shuffled(HIDDEN_WORDS, random);
  let word = words[0] ?? "CLUE";
  let codes: { page: number; entry: number; name: string; letter: string }[] = [];

  for (const candidateWord of words) {
    const usedPages = new Set<number>();
    const found: { page: number; entry: number; name: string; letter: string }[] = [];
    let complete = true;
    for (const letter of candidateWord) {
      let hit: { page: number; entry: number; name: string; letter: string } | null = null;
      for (const page of shuffled(book.pages, random)) {
        if (usedPages.has(page.pageNumber)) continue;
        const entry = page.candidates.find((item) => firstLetter(item) === letter);
        if (!entry) continue;
        hit = { page: page.pageNumber, entry: entry.indexOnPage + 1, name: entryLabel(entry), letter };
        break;
      }
      if (!hit) {
        complete = false;
        break;
      }
      usedPages.add(hit.page);
      found.push(hit);
    }
    if (complete) {
      word = candidateWord;
      codes = found;
      break;
    }
    if (found.length > codes.length) codes = found;
  }

  return {
    id: "book-cipher",
    kind: "Book cipher",
    title: "The page code",
    intro: `Each code gives a page, then an entry on that page. Find the ${theme.one}, then take its first letter. Read the letters in order.`,
    sections: [
      {
        kind: "list",
        heading: "The codes",
        items: codes.map((code, index) => `${index + 1}. Page ${code.page}, entry ${code.entry}  ____`),
      },
      { kind: "note", text: "The code reads page first, then the entry number on that page." },
      { kind: "lines", heading: "The word", items: ["The letters spell:"] },
    ],
    answer: [
      ...codes.map((code) => `${code.page}.${code.entry} gives ${code.letter}, from ${code.name}.`),
      `The word is ${codes.map((code) => code.letter).join("") || word}.`,
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Shortest route                                                      */
/* ------------------------------------------------------------------ */

/** A fixed small map. Only the room names come from the book. */
const ROAD_EDGES: [number, number, number][] = [
  [0, 1, 2],
  [1, 2, 3],
  [2, 3, 2],
  [3, 4, 3],
  [0, 4, 12],
  [1, 3, 4],
  [0, 2, 7],
  [2, 4, 6],
];

function chapterRoom(title: string): string {
  return title.replace(/^The\s+/i, "").replace(/^A\s+/i, "");
}

function shortestRoute(
  rooms: string[],
  roads: { from: string; to: string; minutes: number }[],
  from: string,
  to: string
): { path: string[]; minutes: number } {
  const distance = new Map<string, number>();
  const previous = new Map<string, string>();
  rooms.forEach((room) => distance.set(room, Number.POSITIVE_INFINITY));
  distance.set(from, 0);
  const unvisited = new Set(rooms);

  while (unvisited.size) {
    let current: string | null = null;
    let best = Number.POSITIVE_INFINITY;
    unvisited.forEach((room) => {
      const value = distance.get(room) ?? Number.POSITIVE_INFINITY;
      if (value < best) {
        best = value;
        current = room;
      }
    });
    if (!current || best === Number.POSITIVE_INFINITY) break;
    unvisited.delete(current);
    if (current === to) break;
    for (const road of roads) {
      const next = road.from === current ? road.to : road.to === current ? road.from : null;
      if (!next) continue;
      const value = best + road.minutes;
      if (value < (distance.get(next) ?? Number.POSITIVE_INFINITY)) {
        distance.set(next, value);
        previous.set(next, current);
      }
    }
  }

  const path: string[] = [];
  let step: string | undefined = to;
  while (step) {
    path.unshift(step);
    step = previous.get(step);
  }
  if (path[0] !== from) return { path: [from, to], minutes: distance.get(to) ?? 0 };
  return { path, minutes: distance.get(to) ?? 0 };
}

function routeBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const placeChapter = book.chapters.find((chapter) => chapter.hasPlace && chapter.place);
  const place = placeChapter?.place ?? "the last room";
  const rooms: string[] = [];

  if (placeChapter) {
    const others = shuffled(
      book.chapters.filter((chapter) => chapter.number !== placeChapter.number),
      random
    );
    for (const chapter of others) {
      const label = chapterRoom(chapter.title);
      if (
        !label ||
        label.toLowerCase() === place.toLowerCase() ||
        rooms.some((room) => room.toLowerCase() === label.toLowerCase())
      ) {
        continue;
      }
      rooms.push(label);
      if (rooms.length >= 4) break;
    }
  }

  if (rooms.length < 3) {
    rooms.length = 0;
    rooms.push("Foyer", "Hall", "Study");
  }
  rooms.push(place);

  const roads = ROAD_EDGES.filter(([a, b]) => a < rooms.length && b < rooms.length).map(
    ([a, b, minutes]) => ({ from: rooms[a], to: rooms[b], minutes })
  );
  const route = shortestRoute(rooms, roads, rooms[0], place);

  return {
    id: "shortest-route",
    kind: "Map and route",
    title: "The shortest route",
    intro: placeChapter
      ? `The house map uses rooms named after chapters of this book. Find the shortest way from ${rooms[0]} to ${place}, the place named in chapter ${placeChapter.number}.`
      : `The house map has four rooms. Find the shortest way from ${rooms[0]} to ${place}.`,
    sections: [
      {
        kind: "table",
        head: ["Road", "Minutes"],
        rows: roads.map((road) => [`${road.from} to ${road.to}`, String(road.minutes)]),
      },
      { kind: "lines", heading: "The route", items: ["Rooms in order:", "Total minutes:"] },
      { kind: "note", text: "The shortest route is not always the one with the fewest rooms." },
    ],
    answer: [
      `The shortest route is ${route.path.join(" to ")}.`,
      `The total time is ${route.minutes} minutes.`,
      ...(placeChapter
        ? [`It ends at ${place}, in chapter ${placeChapter.number}: ${placeChapter.title}.`]
        : []),
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Sound translation                                                   */
/* ------------------------------------------------------------------ */

const SOUNDS: Record<string, string> = {
  A: "ay",
  B: "bee",
  C: "sea",
  D: "dee",
  E: "ee",
  F: "eff",
  G: "gee",
  H: "aitch",
  I: "eye",
  J: "jay",
  K: "kay",
  L: "ell",
  M: "em",
  N: "en",
  O: "oh",
  P: "pea",
  Q: "queue",
  R: "are",
  S: "ess",
  T: "tea",
  U: "you",
  V: "vee",
  W: "double you",
  X: "ex",
  Y: "why",
  Z: "zed",
};

function soundBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const theme = massThemeInfo(book.settings.theme);
  const pool = shuffled(
    book.candidates.filter((candidate) => {
      const letters = lettersOnly(candidate.name);
      return (
        candidate.id !== book.answerId &&
        letters.length >= 4 &&
        letters.length <= 6 &&
        letters.length === candidate.name.length
      );
    }),
    random
  );
  const pick = pool[0] ?? book.candidates.find((candidate) => candidate.id !== book.answerId);
  const name = pick ? lettersOnly(pick.name) : "CLUE";
  const sounds = name.split("").map((letter) => SOUNDS[letter] ?? letter);
  const chapter = book.chapters.find((item) => item.number === pick?.chapterNumber);

  return {
    id: "say-it-aloud",
    kind: "Sound code",
    title: "Say it aloud",
    intro: `This note was written by sound, not by letter. Say each word aloud. The letters form the first name of a ${theme.one} in the ${theme.register}.`,
    sections: [
      { kind: "list", heading: "The note", items: sounds, mono: false },
      { kind: "lines", heading: "The name", items: ["The name:"] },
      {
        kind: "note",
        text: `Read the words in order. Each sound is one letter. Then find the ${theme.one} in the ${theme.register}.`,
      },
    ],
    answer: [
      `The sounds spell ${name}.`,
      pick
        ? `${entryLabel(pick)} is entry ${pick.indexOnPage + 1} on page ${pick.pageNumber}${chapter ? `, chapter ${chapter.number}: ${chapter.title}` : ""}.`
        : "The register holds this name.",
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Red herring decoder                                                 */
/* ------------------------------------------------------------------ */

function redHerringBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const theme = massThemeInfo(book.settings.theme);
  const word = shuffled(HIDDEN_WORDS.filter((item) => item.length >= 4 && item.length <= 6), random)[0] ?? "CLUE";
  const pool = shuffled(
    book.candidates.filter((candidate) => candidate.name.length >= 3),
    random
  );
  const picks: MassCandidate[] = [];
  const seenEntries = new Set<string>();
  for (const candidate of pool) {
    const key = `${candidate.pageNumber}:${candidate.indexOnPage}`;
    if (seenEntries.has(key)) continue;
    seenEntries.add(key);
    picks.push(candidate);
    if (picks.length >= word.length) break;
  }
  const falseCandidate = pool.find((candidate) => !picks.includes(candidate)) ?? picks[0];
  const wrongPage = falseCandidate
    ? book.pages.find(
        (page) =>
          page.pageNumber !== falseCandidate.pageNumber &&
          page.candidates[falseCandidate.indexOnPage] &&
          entryLabel(page.candidates[falseCandidate.indexOnPage]) !== entryLabel(falseCandidate)
      )
    : undefined;
  const falseStatement = falseCandidate
    ? wrongPage
      ? `Entry ${falseCandidate.indexOnPage + 1} on page ${wrongPage.pageNumber} is ${entryLabel(falseCandidate)}.`
      : `The register has ${book.pages.length + 1} pages.`
    : "The register has one page.";

  const truths = shuffled(
    picks.map(
      (candidate) =>
        `Entry ${candidate.indexOnPage + 1} on page ${candidate.pageNumber} is ${entryLabel(candidate)}.`
    ),
    random
  );
  const statements: { text: string; letter: string; bad: boolean }[] = truths
    .slice(0, word.length)
    .map((text, index) => ({ text, letter: word[index] ?? "?", bad: false }));
  const insertAt = 1 + Math.floor(random() * statements.length);
  statements.splice(insertAt, 0, {
    text: falseStatement,
    letter: "?",
    bad: true,
  });
  const badIndex = statements.findIndex((statement) => statement.bad);

  return {
    id: "red-herring",
    kind: "Decoder",
    title: "The red herring",
    intro: `Each statement carries a letter. One statement is false. Check each ${theme.one} in the ${theme.register}, cross out the false statement, then read the other letters in number order.`,
    sections: [
      {
        kind: "list",
        heading: "The statements",
        items: statements.map((statement, index) => `${index + 1}. (${statement.letter})  ${statement.text}`),
      },
      { kind: "lines", heading: "The word", items: ["The letters spell:"] },
      { kind: "note", text: `The false statement does not match the ${theme.register}. Its letter is a decoy.` },
    ],
    answer: [
      `Statement ${badIndex + 1} is false: "${statements[badIndex]?.text ?? ""}"`,
      falseCandidate
        ? `${entryLabel(falseCandidate)} is entry ${falseCandidate.indexOnPage + 1} on page ${falseCandidate.pageNumber}.`
        : "",
      `The true letters spell ${statements.filter((statement) => !statement.bad).map((statement) => statement.letter).join("")}.`,
    ].filter(Boolean),
  };
}

/* ------------------------------------------------------------------ */
/* Timeline order                                                      */
/* ------------------------------------------------------------------ */

function timelineBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const theme = massThemeInfo(book.settings.theme);
  const pool = shuffled(book.candidates, random);
  const seen = new Set<string>();
  const picks: MassCandidate[] = [];
  for (const candidate of pool) {
    const key = `${candidate.pageNumber}:${candidate.indexOnPage}`;
    if (seen.has(key)) continue;
    seen.add(key);
    picks.push(candidate);
    if (picks.length >= 5) break;
  }
  const ordered = [...picks].sort(
    (a, b) => a.pageNumber - b.pageNumber || a.indexOnPage - b.indexOnPage
  );
  const shown = shuffled(picks, random);

  return {
    id: "event-order",
    kind: "Order the names",
    title: "The order of events",
    intro: `Five entries from the ${theme.register} are out of order. Read each entry, then write the ${theme.many} in ${theme.register} order: page first, then the entry on the page.`,
    sections: [
      {
        kind: "list",
        heading: "The entries",
        items: shown.map(
          (candidate) => `Page ${candidate.pageNumber}, entry ${candidate.indexOnPage + 1}  ____`
        ),
      },
      { kind: "lines", heading: "The right order", items: ["1st", "2nd", "3rd", "4th", "5th"] },
      { kind: "note", text: "A lower page number comes first. On one page, the first entry comes first." },
    ],
    answer: ordered.map(
      (candidate, index) =>
        `${index + 1}. ${entryLabel(candidate)}, page ${candidate.pageNumber}, entry ${candidate.indexOnPage + 1}.`
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Anagrams                                                            */
/* ------------------------------------------------------------------ */

function scramble(word: string, random: () => number): string {
  const original = word.toUpperCase();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const mixed = shuffled(word.split(""), random).join("");
    if (mixed.toUpperCase() !== original) return mixed;
  }
  return word.split("").reverse().join("");
}

function anagramBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const theme = massThemeInfo(book.settings.theme);
  const details = caseDetails(book);
  const names: string[] = [];
  for (const person of [details.detective, ...details.witnesses]) {
    const first = person.trim().split(/\s+/)[0] ?? "";
    if (first.length >= 3 && !names.some((name) => name.toUpperCase() === first.toUpperCase())) {
      names.push(first);
    }
  }
  for (const candidate of shuffled(book.candidates, random)) {
    if (names.length >= 4) break;
    const first = candidate.name.trim();
    if (first.length < 3 || first.length > 9) continue;
    if (names.some((name) => name.toUpperCase() === first.toUpperCase())) continue;
    names.push(first);
  }
  const items = names.slice(0, 4).map((name, index) => `${index + 1}. ${scramble(name, random).toUpperCase()}`);

  return {
    id: "anagram-cast",
    kind: "Anagrams",
    title: "The scrambled list",
    intro: `The first names of four ${theme.many} in this book are mixed up. Unscramble each one, then check it against the ${theme.register}.`,
    sections: [
      { kind: "list", heading: "The mixed names", items, columns: 2, mono: true },
      { kind: "lines", heading: "The names", items: ["1.", "2.", "3.", "4."] },
    ],
    answer: names.slice(0, 4).map((name, index) => `${index + 1}. ${name}`),
  };
}

/* ------------------------------------------------------------------ */
/* Odd one out                                                         */
/* ------------------------------------------------------------------ */

function oddOneBody(book: MassEliminationBook, random: () => number): SideCaseBody {
  const theme = massThemeInfo(book.settings.theme);
  const groups = new Map<number, MassCandidate[]>();
  for (const candidate of book.candidates) {
    const list = groups.get(candidate.chapterNumber) ?? [];
    list.push(candidate);
    groups.set(candidate.chapterNumber, list);
  }
  const sorted = [...groups.entries()]
    .filter(([, list]) => list.length >= 5)
    .sort((a, b) => b[1].length - a[1].length);

  let names: MassCandidate[] = [];
  let odd: MassCandidate | undefined;
  let property = "";

  const main = sorted[0];
  const other = sorted.find(([chapter]) => chapter !== main?.[0]);
  if (main && other) {
    names = shuffledTake(main[1], 4, random);
    odd = shuffledTake(other[1], 1, random)[0];
    property = `chapter ${main[0]}`;
  } else {
    const pool = shuffled(book.candidates, random);
    const even = pool.filter((candidate) => candidate.name.length % 2 === 0);
    const uneven = pool.filter((candidate) => candidate.name.length % 2 === 1);
    names = even.slice(0, 4);
    odd = uneven[0];
    property = "an even number of letters";
  }
  const shown = shuffled([...names, ...(odd ? [odd] : [])], random);

  return {
    id: "odd-one-out",
    kind: "Odd one out",
    title: "The odd one out",
    intro:
      property.startsWith("chapter")
        ? "Four of these entries sit in the same chapter. One entry sits in a different chapter. Find the odd one."
        : "Four of these names have an even number of letters. One has an odd number. Find the odd one.",
    sections: [
      {
        kind: "list",
        heading: "The entries",
        items: shown.map(
          (candidate, index) =>
            `${index + 1}. ${entryLabel(candidate)} — page ${candidate.pageNumber}, entry ${candidate.indexOnPage + 1}`
        ),
      },
      { kind: "lines", heading: "The odd one", items: ["The entry:", "Why:"] },
      { kind: "note", text: `Check each ${theme.one} in the ${theme.register} before you choose.` },
    ],
    answer: [
      `${odd ? entryLabel(odd) : "?"} (page ${odd?.pageNumber ?? "?"}, entry ${(odd?.indexOnPage ?? 0) + 1}) is the odd one out. It is in chapter ${odd?.chapterNumber ?? "?"}.`,
      property.startsWith("chapter")
        ? `The other four are in ${property}.`
        : `The other four each have ${property}.`,
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Reward facts                                                        */
/* ------------------------------------------------------------------ */

/** True facts about the answer. Each side case gives one of them. */
function answerFacts(book: MassEliminationBook): string[] {
  const answer = book.candidates.find((candidate) => candidate.id === book.answerId);
  if (!answer) {
    return Array.from({ length: 16 }, () => "The answer passes every question.");
  }
  const theme = massThemeInfo(book.settings.theme);
  const name = lettersOnly(answer.name);
  const page = answer.pageNumber;
  const chapter = book.chapters.find((item) => item.number === answer.chapterNumber);
  const pageData = book.pages.find((item) => item.pageNumber === page);
  const vowels = (name.match(/[AEIOU]/g) ?? []).length;
  const first = name[0] ?? "?";
  const last = name[name.length - 1] ?? "?";
  return [
    `The answer's first name has ${name.length} letters.`,
    `The answer is on page ${page}, in chapter ${answer.chapterNumber}.`,
    `The first letter of the answer is ${first}.`,
    `The last letter of the answer is ${last}.`,
    `The answer's first name has ${vowels} vowel${vowels === 1 ? "" : "s"}.`,
    `The answer is printed on an ${page % 2 === 0 ? "even" : "odd"} page number.`,
    `The answer is in an ${answer.chapterNumber % 2 === 0 ? "even" : "odd"}-numbered chapter.`,
    `The answer's first name has ${name.length % 2 === 0 ? "an even" : "an odd"} number of letters.`,
    `The answer is entry ${answer.indexOnPage + 1} on its page.`,
    `The answer's first letter, ${first}, is letter ${first.charCodeAt(0) - 64} of the alphabet.`,
    `The answer's first name ${startsWithVowel(name) ? "starts" : "does not start"} with a vowel.`,
    chapter
      ? `The chapter that holds the answer is "${chapter.title}".`
      : "The answer is in the last chapter of the book.",
    `The answer's page number has ${String(page).length} digit${String(page).length === 1 ? "" : "s"}.`,
    `The answer is in the ${ordinal(answer.chapterNumber)} chapter of the book.`,
    `The answer is ${answer.indexOnPage + 1} of ${pageData?.candidates.length ?? "?"} ${theme.many} on its page.`,
    `The answer is in chapter ${answer.chapterNumber} of ${book.chapters.length}.`,
  ];
}

function finish(book: MassEliminationBook, number: number, body: SideCaseBody): SideCase {
  const facts = answerFacts(book);
  const reward = facts[(number - 1) % facts.length];
  return {
    ...body,
    number,
    label: `Side case ${String(number).padStart(2, "0")}`,
    reward,
    answer: [...body.answer, `The reward fact: ${reward}`],
  };
}

export function sideCasePuzzles(book: MassEliminationBook): SideCase[] {
  const randomForCase = (id: string) =>
    randomFor(hashSeed(`${book.settings.seed}:${book.answerId}:side-case-${id}`));

  return [
    finish(book, 1, wordSearchBody(book)),
    finish(book, 2, alibiBody(book)),
    finish(book, 3, contradictionBody(book, randomForCase("contradiction"))),
    finish(book, 4, willBody(book, randomForCase("last-will"))),
    finish(book, 5, tornBody(book, randomForCase("torn-note"))),
    finish(book, 6, spotBody(book, randomForCase("spot-difference"))),
    finish(book, 7, cipherBody(book, randomForCase("book-cipher"))),
    finish(book, 8, routeBody(book, randomForCase("shortest-route"))),
    finish(book, 9, soundBody(book, randomForCase("say-it-aloud"))),
    finish(book, 10, redHerringBody(book, randomForCase("red-herring"))),
    finish(book, 11, timelineBody(book, randomForCase("event-order"))),
    finish(book, 12, anagramBody(book, randomForCase("anagram-cast"))),
    finish(book, 13, oddOneBody(book, randomForCase("odd-one-out"))),
  ];
}
