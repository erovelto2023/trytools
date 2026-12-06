import type { LabSpec, LabToolConfig } from "../types";
import { makeRandom, sheet, shuffle, table, text } from "../sheet";

type Choice = { value: string; label: string };

const choiceField = (options: Choice[]): LabToolConfig["fields"][number] => ({
  key: "option",
  label: "Puzzle set",
  options,
  hint: "Each set is a complete, self-contained puzzle with its own solution.",
});

function pickCase<T>(spec: { option: string }, cases: T[]): T {
  const index = cases.findIndex((_, position) => spec.option === `case-${position + 1}`);
  return cases[index >= 0 ? index : 0];
}

/* --------------------------------------------------------------- escape room */

type EscapeLock = { title: string; clue: string; solution: string; digit: string };
type EscapeCase = { label: string; story: string; locks: EscapeLock[]; finalCode: string };

const ESCAPE_CASES: EscapeCase[] = [
  {
    label: "The clockmaker's workshop",
    story:
      "The workshop door has a four-digit lock. Four clues are pinned around the room. Solve each lock to reveal one digit, then enter the code.",
    locks: [
      {
        title: "The tool board",
        clue: "A triangle has 3 sides and a square has 4. Add them, then subtract the number of sides on a pentagon. Use the last digit.",
        solution: "3 + 4 − 5 = 2",
        digit: "2",
      },
      {
        title: "The brass plate",
        clue: "Decode WKH using a Caesar shift of 3. How many letters are in the decoded word?",
        solution: "THE — 3 letters",
        digit: "3",
      },
      {
        title: "The clock face",
        clue: "The minute hand points at 9. How many minutes past the hour is that? Use the last digit.",
        solution: "45 minutes — last digit 5",
        digit: "5",
      },
      {
        title: "The sequence",
        clue: "What comes next: 2, 4, 8, 16, …? Use the last digit of the answer.",
        solution: "32 — last digit 2",
        digit: "2",
      },
    ],
    finalCode: "2352",
  },
  {
    label: "The museum at midnight",
    story:
      "A storm has sealed the museum. The night safe needs a four-digit code, and four exhibits hold the clues. Work through them in order.",
    locks: [
      {
        title: "The Roman frame",
        clue: "The label on the frame reads XIV. What is its value? Use the last digit.",
        solution: "14 — last digit 4",
        digit: "4",
      },
      {
        title: "The Atbash note",
        clue: "Decode XIB using Atbash, where A↔Z, B↔Y and C↔X. How many letters are in the decoded word?",
        solution: "CRY — 3 letters",
        digit: "3",
      },
      {
        title: "The three crates",
        clue: "Three crates stand in a row. Blue is in the middle. Red is not on the left. Number the colours red = 1, blue = 2, green = 3, then give the number of the left-hand crate.",
        solution: "Green is on the left — 3",
        digit: "3",
      },
      {
        title: "The hexagon",
        clue: "How many sides does a hexagon have? Use the last digit.",
        solution: "6 sides",
        digit: "6",
      },
    ],
    finalCode: "4336",
  },
  {
    label: "The lighthouse",
    story:
      "The lighthouse keeper has left a four-digit code for the supply locker. Four notes are tucked into the logbook. Solve each one for a digit.",
    locks: [
      {
        title: "The beam",
        clue: "The light flashes every 6 seconds. How many flashes are there in one minute? Use the last digit.",
        solution: "10 flashes — last digit 0",
        digit: "0",
      },
      {
        title: "The Caesar log",
        clue: "Decode UIF by shifting each letter back 1 place. How many letters are in the decoded word?",
        solution: "THE — 3 letters",
        digit: "3",
      },
      {
        title: "The rectangle",
        clue: "How many right angles are in a rectangle? Use the last digit.",
        solution: "4 right angles",
        digit: "4",
      },
      {
        title: "The spiral",
        clue: "What comes next: 1, 1, 2, 3, 5, 8, …? Use the last digit of the answer.",
        solution: "13 — last digit 3",
        digit: "3",
      },
    ],
    finalCode: "0343",
  },
];

const escapeRoom: LabToolConfig = {
  slug: "escape-room",
  tagline: "Solve four locks to escape the room and reveal the final code.",
  instructions:
    "Read the story, solve each lock in order, and write its digit in the box. Then read the four digits as the final code.",
  fields: [choiceField(ESCAPE_CASES.map((entry, index) => ({ value: `case-${index + 1}`, label: entry.label })))],
  defaults: { option: "case-1" },
  examples: [
    { label: "Clockmaker", spec: { option: "case-1" } },
    { label: "Museum", spec: { option: "case-2" } },
  ],
  build(spec) {
    const chosen = pickCase(spec, ESCAPE_CASES);
    const puzzleRows = chosen.locks.map((lock, index) => ({
      cells: [String(index + 1), lock.title, lock.clue, ""],
      blanks: [false, false, false, true],
    }));
    const answerRows = chosen.locks.map((lock, index) => ({
      cells: [String(index + 1), lock.title, lock.solution, lock.digit],
    }));
    return {
      puzzle: sheet([
        text(chosen.story, { size: "small" }),
        table(puzzleRows, {
          header: ["Lock", "Place", "Clue", "Digit"],
          widths: [0.07, 0.2, 0.59, 0.14],
        }),
        text(`Final code: ${"_".repeat(4)}`, { bold: true, align: "center" }),
      ]),
      answer: sheet([
        table(answerRows, {
          header: ["Lock", "Place", "Solution", "Digit"],
          widths: [0.07, 0.2, 0.59, 0.14],
        }),
        text(`Final code: ${chosen.finalCode}`, { bold: true, align: "center" }),
      ]),
      stats: [
        { label: "Locks", value: chosen.locks.length },
        { label: "Final code", value: `${chosen.finalCode.length} digits` },
        { label: "Room", value: chosen.label },
      ],
      answerNote: "Answer key — every lock, digit and final code",
    };
  },
};

/* -------------------------------------------------------------- codebreaking */

const CODE_PHRASES = [
  "THE EARLY BIRD CATCHES THE WORM",
  "THE MAP IS NOT THE TERRITORY",
  "THE TRUTH IS OUT THERE",
  "THE CLOCK STRIKES AT MIDNIGHT",
  "THE RIVER RUNS TO THE SEA",
  "THE KEY IS UNDER THE MAT",
  "THE STARS ARE HIDDEN BY CLOUDS",
  "THE FINAL CODE IS SEVEN",
  "THE SILENT ROOM HOLDS A SECRET",
  "THE LAST TRAIN LEAVES AT NINE",
];

function caesarEncode(value: string, shift: number): string {
  return value.replace(/[A-Z]/g, (letter) => {
    const index = letter.charCodeAt(0) - 65;
    return String.fromCharCode(((index + shift) % 26) + 65);
  });
}

const codebreaking: LabToolConfig = {
  slug: "codebreaking",
  tagline: "Break Caesar-shifted messages using a known crib.",
  instructions:
    "Each message is encoded with one Caesar shift. The word THE appears in every plaintext; use it to work out the shift, then decode the whole message.",
  fields: [{ key: "number", label: "Messages", min: 5, max: 8, hint: "Messages on the page." }],
  defaults: { number: 6 },
  examples: [
    { label: "Six messages", spec: { number: 6 } },
    { label: "Eight messages", spec: { number: 8 } },
  ],
  build(spec) {
    const random = makeRandom(spec.seed + 401);
    const count = Math.max(5, Math.min(8, Math.round(spec.number) || 6));
    const chosen = shuffle(CODE_PHRASES, random).slice(0, count).map((plain) => {
      const shift = 1 + Math.floor(random() * 25);
      return { plain, cipher: caesarEncode(plain, shift), shift };
    });
    const puzzleRows = chosen.map((item, index) => ({
      cells: [String(index + 1), item.cipher, "The word THE is present."],
    }));
    const answerRows = chosen.map((item, index) => ({
      cells: [String(index + 1), item.plain, `Shift ${item.shift}`],
    }));
    return {
      puzzle: sheet([
        text("Decode each message. A Caesar shift moves every letter by the same number of places.", { size: "small" }),
        table(puzzleRows, {
          header: ["#", "Ciphertext", "Crib"],
          widths: [0.07, 0.68, 0.25],
        }),
      ]),
      answer: sheet([
        table(answerRows, {
          header: ["#", "Plaintext", "Shift"],
          widths: [0.07, 0.7, 0.23],
        }),
      ]),
      stats: [
        { label: "Messages", value: chosen.length },
        { label: "Cipher", value: "Caesar shift" },
      ],
      answerNote: "Answer key — plaintext and shift for every message",
    };
  },
};

/* ---------------------------------------------------------------- secret cipher */

type CipherKind = "atbash" | "number" | "caesar";

const SECRET_PHRASES = [
  "MEET AT DAWN",
  "THE VAULT IS OPEN",
  "FOLLOW THE NORTH STAR",
  "TRUST NO ONE",
  "THE EAGLE HAS LANDED",
  "LOOK BEHIND THE CLOCK",
  "SEVEN BRIDGES",
  "THE CODE IS AMBER",
  "SILENCE IS GOLDEN",
  "BENEATH THE OLD OAK",
];

function atbashEncode(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => String.fromCharCode(90 - (letter.charCodeAt(0) - 65)));
}

function numberEncode(value: string): string {
  return value
    .split(" ")
    .map((word) => word.split("").map((letter) => String(letter.charCodeAt(0) - 64)).join(" "))
    .join(" / ");
}

const secretCipher: LabToolConfig = {
  slug: "secret-cipher",
  tagline: "Decode mixed Atbash, number and Caesar ciphers.",
  instructions:
    "Use the decoder key to read each message. Atbash mirrors the alphabet, numbers stand for letters (A=1 … Z=26), and Caesar rows show how far to shift each letter back.",
  fields: [
    {
      key: "option",
      label: "Cipher mix",
      options: [
        { value: "mixed", label: "Mixed ciphers" },
        { value: "atbash", label: "Atbash only" },
        { value: "number", label: "Number cipher only" },
        { value: "caesar", label: "Caesar only" },
      ],
    },
    { key: "number", label: "Messages", min: 5, max: 8 },
  ],
  defaults: { option: "mixed", number: 6 },
  examples: [
    { label: "Mixed six", spec: { option: "mixed", number: 6 } },
    { label: "Atbash only", spec: { option: "atbash", number: 6 } },
  ],
  build(spec) {
    const random = makeRandom(spec.seed + 433);
    const count = Math.max(5, Math.min(8, Math.round(spec.number) || 6));
    const phrases = shuffle(SECRET_PHRASES, random).slice(0, count);
    const types: CipherKind[] =
      spec.option === "atbash" || spec.option === "number" || spec.option === "caesar"
        ? Array(count).fill(spec.option)
        : shuffle(["atbash", "number", "caesar"], random).flatMap((type) => [type]);

    const rows = phrases.map((plain, index) => {
      const type = types[index % types.length];
      if (type === "atbash") {
        return { plain, cipher: atbashEncode(plain), method: "Atbash", detail: "A↔Z, B↔Y …" };
      }
      if (type === "number") {
        return { plain, cipher: numberEncode(plain), method: "Number cipher", detail: "A=1 … Z=26" };
      }
      const shift = 1 + Math.floor(random() * 25);
      return { plain, cipher: caesarEncode(plain, shift), method: "Caesar", detail: `Shift +${shift} to encode` };
    });

    const puzzleRows = rows.map((row, index) => ({
      cells: [String(index + 1), row.cipher, `${row.method}${row.detail.startsWith("Shift") ? ` (${row.detail})` : ""}`],
    }));
    const answerRows = rows.map((row, index) => ({
      cells: [String(index + 1), row.plain, `${row.method} — ${row.detail}`],
    }));

    return {
      puzzle: sheet([
        text("Each row names its cipher. A slash in the number cipher marks a word break.", { size: "small" }),
        table(puzzleRows, {
          header: ["#", "Cipher", "Method"],
          widths: [0.07, 0.66, 0.27],
        }),
        text("Decoder key", { bold: true, size: "small" }),
        text("Atbash: A↔Z, B↔Y, C↔X, D↔W, E↔V, F↔U, G↔T, H↔S, I↔R, J↔Q, K↔P, L↔O, M↔N.", { size: "small" }),
        text("Numbers: A=1, B=2, C=3, D=4, E=5, F=6, G=7, H=8, I=9, J=10, K=11, L=12, M=13, N=14, O=15, P=16, Q=17, R=18, S=19, T=20, U=21, V=22, W=23, X=24, Y=25, Z=26.", { size: "small" }),
        text("Caesar: move each letter back by the number shown in the method column.", { size: "small" }),
      ]),
      answer: sheet([
        table(answerRows, {
          header: ["#", "Plaintext", "Cipher used"],
          widths: [0.07, 0.62, 0.31],
        }),
        text("Every row has been decoded above.", { size: "small" }),
      ]),
      stats: [
        { label: "Messages", value: rows.length },
        { label: "Cipher types", value: new Set(rows.map((row) => row.method)).size },
      ],
      answerNote: "Answer key — plaintext and cipher method for every message",
    };
  },
};

/* ---------------------------------------------------------------- treasure hunt */

const TREASURE_DIRECTIONS = ["north", "south", "east", "west"] as const;
type TreasureDirection = (typeof TREASURE_DIRECTIONS)[number];

const treasureDelta: Record<TreasureDirection, [number, number]> = {
  north: [0, 1],
  south: [0, -1],
  east: [1, 0],
  west: [-1, 0],
};

const oppositeDirection: Record<TreasureDirection, TreasureDirection> = {
  north: "south",
  south: "north",
  east: "west",
  west: "east",
};

const columnName = (index: number) => String.fromCharCode(65 + index);
const squareName = (x: number, y: number) => `${columnName(x)}${y + 1}`;

type TreasureLeg = { direction: TreasureDirection; distance: number; to: [number, number] };

function treasureHunt(spec: LabSpec) {
  const random = makeRandom(spec.seed + 467);
  const count = Math.max(5, Math.min(8, Math.round(spec.number) || 6));
  let position: [number, number] = [1 + Math.floor(random() * 4), 1 + Math.floor(random() * 4)];
  const start: [number, number] = [position[0], position[1]];
  const legs: TreasureLeg[] = [];
  let previous: TreasureDirection | null = null;

  for (let index = 0; index < count; index += 1) {
    const choices = TREASURE_DIRECTIONS.filter((direction) => {
      if (previous && direction === oppositeDirection[previous]) return false;
      const [dx, dy] = treasureDelta[direction];
      return position[0] + dx >= 0 && position[0] + dx < 6 && position[1] + dy >= 0 && position[1] + dy < 6;
    });
    const direction = choices[Math.floor(random() * choices.length)];
    const [dx, dy] = treasureDelta[direction];
    const maxDistance = direction === "north" || direction === "south" ? (dy > 0 ? 5 - position[1] : position[1]) : dx > 0 ? 5 - position[0] : position[0];
    const distance = 1 + Math.floor(random() * Math.max(1, Math.min(3, maxDistance)));
    position = [position[0] + dx * distance, position[1] + dy * distance];
    legs.push({ direction, distance, to: [position[0], position[1]] });
    previous = direction;
  }

  const pathSquares = new Set<string>([squareName(start[0], start[1])]);
  let pathCursor: [number, number] = [start[0], start[1]];
  for (const leg of legs) {
    const [dx, dy] = treasureDelta[leg.direction];
    for (let step = 1; step <= leg.distance; step += 1) {
      pathSquares.add(squareName(pathCursor[0] + dx * step, pathCursor[1] + dy * step));
    }
    pathCursor = leg.to;
  }
  const freeSquares: [number, number][] = [];
  for (let x = 0; x < 6; x += 1) {
    for (let y = 0; y < 6; y += 1) if (!pathSquares.has(squareName(x, y))) freeSquares.push([x, y]);
  }
  const landmarks = shuffle(freeSquares, random).slice(0, 3);
  const markers = new Map<string, string>();
  markers.set(squareName(start[0], start[1]), "S");
  markers.set(squareName(landmarks[0][0], landmarks[0][1]), "T");
  markers.set(squareName(landmarks[1][0], landmarks[1][1]), "W");
  markers.set(squareName(landmarks[2][0], landmarks[2][1]), "B");

  const gridRows = [];
  for (let y = 5; y >= 0; y -= 1) {
    const cells = [String(y + 1)];
    for (let x = 0; x < 6; x += 1) cells.push(markers.get(squareName(x, y)) ?? "·");
    gridRows.push({ cells });
  }

  const puzzleRows = legs.map((leg, index) => ({
    cells: [
      String(index + 1),
      index === 0
        ? `Start at S (${squareName(start[0], start[1])}). Walk ${leg.distance} square${leg.distance === 1 ? "" : "s"} ${leg.direction}.`
        : `Then walk ${leg.distance} square${leg.distance === 1 ? "" : "s"} ${leg.direction}.`,
      "",
    ],
    blanks: [false, false, true],
  }));
  const answerRows = legs.map((leg, index) => ({
    cells: [String(index + 1), `${leg.distance} ${leg.direction}`, squareName(leg.to[0], leg.to[1])],
  }));

  return {
    puzzle: sheet([
      text("North is up. Start at S and follow each direction in order. Mark the final square.", { size: "small" }),
      table(gridRows, {
        header: ["", "A", "B", "C", "D", "E", "F"],
        widths: [0.16, 0.14, 0.14, 0.14, 0.14, 0.14, 0.14],
      }),
      text("S = start · T = tree · W = well · B = bridge (landmarks are for orientation only)", { size: "small" }),
      text("Clues", { bold: true }),
      table(puzzleRows, { header: ["#", "Move", "End square"], widths: [0.07, 0.73, 0.2] }),
      text("Final location: ______________________", { bold: true }),
    ]),
    answer: sheet([
      table(answerRows, { header: ["#", "Move", "End square"], widths: [0.07, 0.6, 0.33] }),
      text(`Final location: ${squareName(position[0], position[1])}`, { bold: true }),
      text(`Path: ${squareName(start[0], start[1])} → ${legs.map((leg) => squareName(leg.to[0], leg.to[1])).join(" → ")}`, { size: "small" }),
    ]),
    stats: [
      { label: "Clues", value: legs.length },
      { label: "Grid", value: "6 × 6" },
      { label: "Final square", value: squareName(position[0], position[1]) },
    ],
    answerNote: "Answer key — every move and the final square",
  };
}

const treasureHuntTool: LabToolConfig = {
  slug: "treasure-hunt",
  tagline: "Follow the direction clues across a coordinate map to the treasure.",
  instructions:
    "North is up. Start at the S square and follow the clues in order. Write the ending square for each move, then name the final location.",
  fields: [{ key: "number", label: "Clues", min: 5, max: 8 }],
  defaults: { number: 6 },
  examples: [
    { label: "Six clues", spec: { number: 6 } },
    { label: "Eight clues", spec: { number: 8 } },
  ],
  build: (spec) => treasureHunt(spec),
};

/* ----------------------------------------------------------- mystery investigation */

type MysterySuspect = {
  name: string;
  motive: string;
  opportunity: string;
  alibi: string;
  alibiHolds: boolean;
};

type MysteryCase = {
  label: string;
  story: string;
  suspects: MysterySuspect[];
  clues: string[];
  culprit: string;
  method: string;
  keyClue: string;
};

const MYSTERY_CASES: MysteryCase[] = [
  {
    label: "The vanished violin",
    story:
      "A priceless violin disappeared from the concert hall between rehearsals. Four people had access backstage. Three alibis are confirmed; one is not.",
    suspects: [
      {
        name: "The first violinist",
        motive: "Furious at being demoted",
        opportunity: "On stage during rehearsal",
        alibi: "In front of the full orchestra",
        alibiHolds: true,
      },
      {
        name: "The conductor",
        motive: "Hoped for the insurance payout",
        opportunity: "In the hall",
        alibi: "In the sound booth with the engineer",
        alibiHolds: true,
      },
      {
        name: "The stagehand",
        motive: "Gambling debts",
        opportunity: "Held the master key",
        alibi: "Claims he stayed on the loading dock",
        alibiHolds: false,
      },
      {
        name: "The ticket clerk",
        motive: "None known",
        opportunity: "At the front desk",
        alibi: "Front-desk CCTV and a supervisor",
        alibiHolds: true,
      },
    ],
    clues: [
      "The violin case was locked and showed no sign of force; it was opened with the hall master key.",
      "Only the stagehand carried the master key during the rehearsal.",
      "The first violinist was on stage in front of the orchestra when the violin was last seen.",
      "The conductor was in the sound booth with the engineer; the intercom log confirms it.",
      "The ticket clerk never left the front desk; CCTV covers the whole period.",
      "The loading-dock sensor logged an opening at 2:10, but the stagehand says he never went through that door.",
    ],
    culprit: "The stagehand",
    method: "Used the master key to open the case and hid the violin on the loading dock.",
    keyClue: "Only the stagehand had the master key, and his loading-dock alibi is contradicted by the door sensor.",
  },
  {
    label: "The erased formula",
    story:
      "A rival laboratory's formula was wiped from a whiteboard during a power cut. Four people were in the building, and one account does not match the access log.",
    suspects: [
      {
        name: "The chemist",
        motive: "Passed over for promotion",
        opportunity: "Had full lab access",
        alibi: "Claims he left for the canteen at 8:06",
        alibiHolds: false,
      },
      {
        name: "The intern",
        motive: "None known",
        opportunity: "Had lab access",
        alibi: "On a recorded video call",
        alibiHolds: true,
      },
      {
        name: "The cleaner",
        motive: "None known",
        opportunity: "On the evening cleaning round",
        alibi: "In the east wing, seen by security",
        alibiHolds: true,
      },
      {
        name: "The rival researcher",
        motive: "Would gain the credit",
        opportunity: "Had a visitor badge",
        alibi: "At a conference across town; sign-in sheet confirms",
        alibiHolds: true,
      },
    ],
    clues: [
      "The power cut began at 8:05 and ended at 8:15.",
      "The whiteboard was wiped during the blackout, when the lab cameras were offline; a lab coat with the chemist's name tag was left beside it.",
      "The chemist's keycard opened the lab at 8:02 and did not open it again until 8:20, placing him inside through the blackout.",
      "The intern's video call recording runs from 8:00 to 8:30.",
      "Security saw the cleaner in the east wing at 8:10.",
      "The rival researcher signed in at a conference forty miles away at 8:05.",
    ],
    culprit: "The chemist",
    method: "Used lab access during the blackout to wipe the whiteboard.",
    keyClue: "The keycard log keeps the chemist inside the lab throughout the blackout, contradicting his claim that he left at 8:06.",
  },
  {
    label: "The stolen painting",
    story:
      "A small painting vanished from a gallery during a private viewing. The alarm was disabled with a restoration code, and four people were nearby.",
    suspects: [
      {
        name: "The owner",
        motive: "Had insured the painting heavily",
        opportunity: "Was in the gallery",
        alibi: "At dinner with the mayor",
        alibiHolds: true,
      },
      {
        name: "The restorer",
        motive: "Owed a large debt",
        opportunity: "Knew the alarm code",
        alibi: "Claims he was alone in the workshop",
        alibiHolds: false,
      },
      {
        name: "The security guard",
        motive: "None known",
        opportunity: "On the gallery rounds",
        alibi: "Timestamped rounds with the supervisor",
        alibiHolds: true,
      },
      {
        name: "The critic",
        motive: "None known",
        opportunity: "In the café",
        alibi: "Café receipt and waiter",
        alibiHolds: true,
      },
    ],
    clues: [
      "The alarm was disabled with the restoration code, which only the restorer knew.",
      "The frame had a fresh smear of restoration varnish on its lower edge.",
      "The owner was at dinner with the mayor; the restaurant confirms the booking.",
      "The guard's rounds are timestamped every ten minutes by the supervisor.",
      "The critic was in the café; the receipt and waiter place him there.",
      "The restorer says he was alone in the workshop, but no one saw him there.",
    ],
    culprit: "The restorer",
    method: "Disabled the alarm with the restoration code and carried the painting out through the workshop.",
    keyClue: "Only the restorer knew the restoration code, and his workshop alibi has no witness.",
  },
];

const mysteryInvestigation: LabToolConfig = {
  slug: "mystery-investigation",
  tagline: "Read the alibis and evidence to identify the culprit.",
  instructions:
    "Read the case, suspects and clues. Complete the suspect table, mark the one alibi that does not hold, and name the culprit.",
  fields: [choiceField(MYSTERY_CASES.map((entry, index) => ({ value: `case-${index + 1}`, label: entry.label })))],
  defaults: { option: "case-1" },
  examples: [
    { label: "Vanished violin", spec: { option: "case-1" } },
    { label: "Erased formula", spec: { option: "case-2" } },
  ],
  build(spec) {
    const chosen = pickCase(spec, MYSTERY_CASES);
    const puzzleRows = chosen.suspects.map((suspect) => ({
      cells: [suspect.name, "", "", ""],
      blanks: [false, true, true, true],
    }));
    const answerRows = chosen.suspects.map((suspect) => ({
      cells: [
        suspect.name,
        suspect.motive,
        suspect.opportunity,
        `${suspect.alibi} (${suspect.alibiHolds ? "holds" : "fails"})`,
      ],
    }));
    return {
      puzzle: sheet([
        text(chosen.story, { size: "small" }),
        text("Clues", { bold: true, size: "small" }),
        ...chosen.clues.map((clue, index) => text(`${index + 1}. ${clue}`, { size: "small" })),
        table(puzzleRows, {
          header: ["Suspect", "Motive", "Opportunity", "Alibi holds?"],
          widths: [0.26, 0.25, 0.23, 0.26],
        }),
        text("Culprit: ______________________________", { bold: true }),
        text("Method: ______________________________", { bold: true }),
      ]),
      answer: sheet([
        table(answerRows, {
          header: ["Suspect", "Motive", "Opportunity", "Alibi"],
          widths: [0.17, 0.23, 0.24, 0.36],
        }),
        text(`Culprit: ${chosen.culprit}`, { bold: true }),
        text(`Method: ${chosen.method}`),
        text(`Key clue: ${chosen.keyClue}`, { size: "small" }),
      ]),
      stats: [
        { label: "Suspects", value: chosen.suspects.length },
        { label: "Clues", value: chosen.clues.length },
        { label: "Case", value: chosen.label },
      ],
      answerNote: "Answer key — completed suspect table, culprit, method and key clue",
    };
  },
};

/* ---------------------------------------------------------------- rebus books */

type RebusItem = { picture: string; answer: string };

const REBUS_ITEMS: RebusItem[] = [
  { picture: "SUN + FLOWER", answer: "SUNFLOWER" },
  { picture: "STAR + FISH", answer: "STARFISH" },
  { picture: "RAIN + BOW", answer: "RAINBOW" },
  { picture: "DOG + HOUSE", answer: "DOGHOUSE" },
  { picture: "I under STAND", answer: "I UNDERSTAND" },
  { picture: "MAN over BOARD", answer: "MAN OVERBOARD" },
  { picture: "WATER under THE BRIDGE", answer: "WATER UNDER THE BRIDGE" },
  { picture: "TRI + CYCLE", answer: "TRICYCLE" },
  { picture: "TIME × 3", answer: "THREE TIMES" },
  { picture: "HEART → HEART", answer: "HEART TO HEART" },
  { picture: "FIRE + FLY", answer: "FIREFLY" },
  { picture: "BUTTER + FLY", answer: "BUTTERFLY" },
];

const rebusBooks: LabToolConfig = {
  slug: "rebus-books",
  tagline: "A little book of word-picture rebuses with a full answer key.",
  instructions:
    "Read each little picture as a phrase. + joins two words into one, × 3 means three of the word, → means “to”, and over and under are read as position words.",
  fields: [{ key: "number", label: "Rebuses", min: 6, max: 10 }],
  defaults: { number: 8 },
  examples: [
    { label: "Eight rebuses", spec: { number: 8 } },
    { label: "Ten rebuses", spec: { number: 10 } },
  ],
  build(spec) {
    const random = makeRandom(spec.seed + 499);
    const count = Math.max(6, Math.min(10, Math.round(spec.number) || 8));
    const chosen = shuffle(REBUS_ITEMS, random).slice(0, count);
    const puzzleRows = chosen.map((item, index) => ({
      cells: [String(index + 1), item.picture, ""],
      blanks: [false, false, true],
    }));
    const answerRows = chosen.map((item, index) => ({
      cells: [String(index + 1), item.picture, item.answer],
    }));
    return {
      puzzle: sheet([
        text("A Little Book of Rebuses", { bold: true, align: "center" }),
        text("Read each picture as a common word or phrase.", { size: "small", align: "center" }),
        text("Key: + joins words · × 3 means three of the word · → means “to”.", { size: "small", align: "center" }),
        table(puzzleRows, {
          header: ["#", "Picture", "Your answer"],
          widths: [0.08, 0.58, 0.34],
        }),
      ]),
      answer: sheet([
        table(answerRows, {
          header: ["#", "Picture", "Answer"],
          widths: [0.08, 0.5, 0.42],
        }),
      ]),
      stats: [
        { label: "Rebuses", value: chosen.length },
        { label: "Answer key", value: "Included" },
      ],
      answerNote: "Answer key — every rebus phrase",
    };
  },
};

/* ----------------------------------------------------------- board game logic */

type BoardClue = { text: string; test: (columns: number[]) => boolean };
type BoardPiece = { name: string; row: number; col: number };

function boardPieceNames(count: number): string[] {
  return ["A", "B", "C", "D", "E", "F"].slice(0, count);
}

function countColumnSolutions(pieces: BoardPiece[], clues: BoardClue[], boardSize: number, cap = 2): number {
  const columns = Array(pieces.length).fill(-1);
  const used = new Set<number>();
  let solutions = 0;
  const search = (index: number) => {
    if (solutions >= cap) return;
    if (index === pieces.length) {
      if (clues.every((clue) => clue.test(columns))) solutions += 1;
      return;
    }
    for (let column = 0; column < boardSize; column += 1) {
      if (used.has(column)) continue;
      columns[index] = column;
      used.add(column);
      search(index + 1);
      used.delete(column);
      columns[index] = -1;
      if (solutions >= cap) return;
    }
  };
  search(0);
  return solutions;
}

function boardGameLogic(spec: LabSpec) {
  const random = makeRandom(spec.seed + 523);
  const count = Math.max(4, Math.min(6, Math.round(spec.number) || 5));
  const boardSize = count === 6 ? 6 : 5;
  const names = boardPieceNames(count);
  const rows = shuffle(Array.from({ length: boardSize }, (_, index) => index), random).slice(0, count);
  const columns = shuffle(Array.from({ length: boardSize }, (_, index) => index), random).slice(0, count);
  const pieces: BoardPiece[] = names.map((name, index) => ({ name, row: rows[index], col: columns[index] }));

  const rowClues = pieces.map((piece) => `${piece.name} is in row ${piece.row + 1}.`);
  const candidates: BoardClue[] = [];
  for (const piece of pieces) {
    candidates.push({
      text: `${piece.name} is in column ${columnName(piece.col)}.`,
      test: (cols) => cols[pieces.indexOf(piece)] === piece.col,
    });
    for (let column = 0; column < boardSize; column += 1) {
      if (column === piece.col) continue;
      candidates.push({
        text: `${piece.name} is not in column ${columnName(column)}.`,
        test: (cols) => cols[pieces.indexOf(piece)] !== column,
      });
    }
  }
  for (let first = 0; first < pieces.length; first += 1) {
    for (let second = first + 1; second < pieces.length; second += 1) {
      const a = pieces[first];
      const b = pieces[second];
      const aBeforeB = a.col < b.col;
      candidates.push({
        text: `${a.name} is somewhere to the ${aBeforeB ? "left" : "right"} of ${b.name}.`,
        test: (cols) => (aBeforeB ? cols[first] < cols[second] : cols[first] > cols[second]),
      });
      if (Math.abs(a.col - b.col) === 1) {
        const left = aBeforeB ? a : b;
        const right = aBeforeB ? b : a;
        candidates.push({
          text: `${left.name} is immediately to the left of ${right.name}.`,
          test: (cols) => cols[pieces.indexOf(left)] + 1 === cols[pieces.indexOf(right)],
        });
      }
    }
  }

  const selected: BoardClue[] = [];
  const selectedText = new Set<string>();
  const shuffledCandidates = shuffle(candidates, random);
  for (const candidate of shuffledCandidates) {
    if (selectedText.has(candidate.text)) continue;
    selected.push(candidate);
    selectedText.add(candidate.text);
    if (countColumnSolutions(pieces, selected, boardSize) === 1) break;
  }

  // Drop any clue the puzzle does not need, so the printed list stays short but still unique.
  for (let index = selected.length - 1; index >= 0; index -= 1) {
    const trial = selected.filter((_, position) => position !== index);
    if (countColumnSolutions(pieces, trial, boardSize) === 1) selected.splice(index, 1);
  }

  const clues = [...rowClues, ...selected.map((clue) => clue.text)];
  const clueRows = clues.map((clue, index) => ({ cells: [String(index + 1), clue] }));
  const boardRows = [];
  for (let row = boardSize - 1; row >= 0; row -= 1) {
    const cells = [String(row + 1)];
    for (let column = 0; column < boardSize; column += 1) cells.push("·");
    boardRows.push({ cells });
  }
  const answerRows = pieces.map((piece) => ({
    cells: [piece.name, String(piece.row + 1), columnName(piece.col), squareName(piece.col, piece.row)],
  }));

  return {
    puzzle: sheet([
      text(
        `Place ${count} labelled pieces on the ${boardSize} × ${boardSize} board. Every piece has its own square, and every clue is true.`,
        { size: "small" }
      ),
      table(boardRows, {
        header: ["", ...Array.from({ length: boardSize }, (_, index) => columnName(index))],
        widths: [0.16, ...Array.from({ length: boardSize }, () => 0.84 / boardSize)],
      }),
      text("Clues", { bold: true }),
      table(clueRows, { widths: [0.07, 0.93] }),
    ]),
    answer: sheet([
      table(answerRows, {
        header: ["Piece", "Row", "Column", "Square"],
        widths: [0.2, 0.16, 0.2, 0.44],
      }),
      text("Each clue is consistent with exactly this placement.", { size: "small" }),
    ]),
    stats: [
      { label: "Pieces", value: pieces.length },
      { label: "Board", value: `${boardSize} × ${boardSize}` },
      { label: "Clues", value: clues.length },
    ],
    answerNote: "Answer key — the unique square for every piece",
  };
}

const boardGameLogicTool: LabToolConfig = {
  slug: "board-game-logic",
  tagline: "Place labelled pieces on a board using positional clues.",
  instructions:
    "Every piece occupies a different square. Read the clues and write each piece's row and column; exactly one placement satisfies them all.",
  fields: [{ key: "number", label: "Pieces", min: 4, max: 6 }],
  defaults: { number: 5 },
  examples: [
    { label: "Five pieces", spec: { number: 5 } },
    { label: "Six pieces", spec: { number: 6 } },
  ],
  build: (spec) => boardGameLogic(spec),
};

export const specialityAFamily: LabToolConfig[] = [
  escapeRoom,
  codebreaking,
  secretCipher,
  treasureHuntTool,
  mysteryInvestigation,
  rebusBooks,
  boardGameLogicTool,
];
