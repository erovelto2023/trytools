import type { LabToolConfig } from "../types";
import { makeRandom, sheet, table, text } from "../sheet";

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

/* ------------------------------------------------------------------ family */

type FamilyCase = {
  label: string;
  story: string;
  clues: string[];
  people: { name: string; role: string }[];
};

export const FAMILY_CASES: FamilyCase[] = [
  {
    label: "The Harper family",
    story:
      "Four members of the Harper family are planning a reunion. Their invitations list only first names, so the family secretary has to work out who is related to whom.",
    clues: [
      "Alice is Ben's sister.",
      "Ben is Cara's father.",
      "Cara is Dan's granddaughter.",
      "Dan is Alice and Ben's father.",
      "Cara's grandmother is not at the reunion.",
    ],
    people: [
      { name: "Alice", role: "Ben's sister, Dan's daughter, Cara's aunt" },
      { name: "Ben", role: "Dan's son, Alice's brother, Cara's father" },
      { name: "Cara", role: "Ben's daughter, Dan's granddaughter, Alice's niece" },
      { name: "Dan", role: "Alice and Ben's father, Cara's grandfather" },
    ],
  },
  {
    label: "The Rivera family",
    story:
      "Maya, Leo, Nina and Omar are sending a family photo to a cousin who has never met them. The note on the back explains how everyone is related.",
    clues: [
      "Maya is Leo's mother.",
      "Leo is Nina's brother.",
      "Nina is Omar's granddaughter.",
      "Omar is Maya's father.",
      "Maya has exactly two children.",
    ],
    people: [
      { name: "Maya", role: "Leo and Nina's mother, Omar's daughter" },
      { name: "Leo", role: "Maya's son, Nina's brother, Omar's grandson" },
      { name: "Nina", role: "Maya's daughter, Leo's sister, Omar's granddaughter" },
      { name: "Omar", role: "Maya's father, Leo and Nina's grandfather" },
    ],
  },
  {
    label: "The Chen family",
    story:
      "A family tree worksheet gives four names and a handful of clues. Fill in each person's place in the family.",
    clues: [
      "Grace is Henry's daughter.",
      "Henry is Iris's grandfather.",
      "Iris is Jack's sister.",
      "Jack is Grace's son.",
      "Grace is Iris and Jack's mother.",
    ],
    people: [
      { name: "Grace", role: "Henry's daughter, Iris and Jack's mother" },
      { name: "Henry", role: "Grace's father, Iris and Jack's grandfather" },
      { name: "Iris", role: "Grace's daughter, Jack's sister, Henry's granddaughter" },
      { name: "Jack", role: "Grace's son, Iris's brother, Henry's grandson" },
    ],
  },
];

const familyRelationship: LabToolConfig = {
  slug: "family-relationship",
  tagline: "Read the family clues and work out how everyone is related.",
  instructions:
    "Read the family story and the clues, then write each person's relationship to the others in the table. Every clue is true and together they describe one family.",
  fields: [choiceField(FAMILY_CASES.map((entry, index) => ({ value: `case-${index + 1}`, label: entry.label })))],
  defaults: { option: "case-1" },
  examples: [
    { label: "Harper family", spec: { option: "case-1" } },
    { label: "Rivera family", spec: { option: "case-2" } },
  ],
  build(spec) {
    const chosen = pickCase(spec, FAMILY_CASES);
    const puzzleRows = chosen.people.map((person) => ({ cells: [person.name, ""], blanks: [false, true] }));
    const answerRows = chosen.people.map((person) => ({ cells: [person.name, person.role] }));
    return {
      puzzle: sheet([
        text(chosen.story),
        text("Clues", { bold: true, size: "small" }),
        ...chosen.clues.map((clue, index) => text(`${index + 1}. ${clue}`, { size: "small" })),
        table(puzzleRows, { widths: [0.24, 0.76], header: ["Person", "Relationship"] }),
      ]),
      answer: sheet([table(answerRows, { widths: [0.2, 0.8], header: ["Person", "Relationships"] })]),
      stats: [
        { label: "People", value: chosen.people.length },
        { label: "Clues", value: chosen.clues.length },
        { label: "Puzzle set", value: chosen.label },
      ],
      answerNote: "Answer key — every relationship",
    };
  },
};

/* ------------------------------------------------------------ knights/knaves */

export type KnightCase = {
  label: string;
  intro: string;
  proof: string;
  statements: { name: string; statement: string; kind: "Knight" | "Knave"; why: string }[];
};

export const KNIGHT_CASES: KnightCase[] = [
  {
    label: "Four islanders",
    intro:
      "On an island, knights always tell the truth and knaves always lie. Four islanders — A, B, C and D — make the statements below.",
    proof:
      "C must be a knight: if C were a knave, C's claim would make B a knight, and B's true claim would make A a knight; but then A's 'both are knaves' claim would be false, contradicting A being a knight. So C is a knight. Then B is a knave, A's claim is false (A is a knave), and D's claim is false (D is a knave).",
    statements: [
      { name: "A", statement: "B and C are both knaves.", kind: "Knave", why: "C is a knight, so 'both are knaves' is false." },
      { name: "B", statement: "A is a knight.", kind: "Knave", why: "A is a knave, so B's claim is false." },
      { name: "C", statement: "B is a knave.", kind: "Knight", why: "B is indeed a knave." },
      { name: "D", statement: "C is a knave.", kind: "Knave", why: "C is a knight, so D's claim is false." },
    ],
  },
  {
    label: "The ferry queue",
    intro:
      "Four travellers waiting for the ferry make statements about one another. Knights always tell the truth; knaves always lie.",
    proof:
      "D's claim ties D to the opposite of A, so C's claim that A and D are the same kind is always false; C is a knave. B's claim that C is a knave is therefore true, making B a knight. A's claim that B is a knave is false, so A is a knave; D's claim about A is true, so D is a knight.",
    statements: [
      { name: "A", statement: "B is a knave.", kind: "Knave", why: "B is a knight, so A's claim is false." },
      { name: "B", statement: "C is a knave.", kind: "Knight", why: "C is a knave, so B tells the truth." },
      { name: "C", statement: "A and D are the same kind.", kind: "Knave", why: "A is a knave and D is a knight, so the claim is false." },
      { name: "D", statement: "A is a knave.", kind: "Knight", why: "A is a knave, so D tells the truth." },
    ],
  },
  {
    label: "Three islanders",
    intro:
      "Three islanders make claims about one another. Remember: a knight's statement is always true and a knave's is always false.",
    proof:
      "If Nia were a knight, her 'same kind' claim would require Mia also to be a knight, but Mia says Nia is a knave — a contradiction. So Nia is a knave. Mia's and Pia's statements are then true, so both are knights.",
    statements: [
      { name: "Mia", statement: "Nia is a knave.", kind: "Knight", why: "Nia is a knave, so Mia tells the truth." },
      { name: "Nia", statement: "Mia and I are the same kind.", kind: "Knave", why: "Mia is a knight and Nia is a knave, so the claim is false." },
      { name: "Pia", statement: "Nia is a knave.", kind: "Knight", why: "Nia is a knave, so Pia tells the truth." },
    ],
  },
];

const knightsKnaves: LabToolConfig = {
  slug: "knights-knaves",
  tagline: "Decide who always tells the truth and who always lies.",
  instructions:
    "Knights always tell the truth and knaves always lie. Read each islander's statement and decide which kind each person is. Explain the deduction that proves your answer.",
  fields: [choiceField(KNIGHT_CASES.map((entry, index) => ({ value: `case-${index + 1}`, label: entry.label })))],
  defaults: { option: "case-1" },
      examples: [
      { label: "Four islanders", spec: { option: "case-1" } },
      { label: "Ferry queue", spec: { option: "case-2" } },
    ],
  build(spec) {
    const chosen = pickCase(spec, KNIGHT_CASES);
    const puzzleRows = chosen.statements.map((person) => ({
      cells: [person.name, person.statement, ""],
      blanks: [false, false, true],
    }));
    const answerRows = chosen.statements.map((person) => ({ cells: [person.name, person.kind, person.why] }));
    return {
      puzzle: sheet([
        text(chosen.intro),
        table(puzzleRows, { widths: [0.15, 0.53, 0.32], header: ["Islander", "Statement", "Knight or knave?"] }),
        text("Show your reasoning", { bold: true, size: "small" }),
        table([{ cells: ["", ""], blank: true }, { cells: ["", ""], blank: true }, { cells: ["", ""], blank: true }], {
          widths: [1],
        }),
      ]),
      answer: sheet([
        table(answerRows, { widths: [0.14, 0.18, 0.68], header: ["Islander", "Kind", "Why"] }),
        text("Proof", { bold: true, size: "small" }),
        text(chosen.proof, { size: "small" }),
      ]),
      stats: [
        { label: "Islanders", value: chosen.statements.length },
        { label: "Knights", value: chosen.statements.filter((person) => person.kind === "Knight").length },
        { label: "Knaves", value: chosen.statements.filter((person) => person.kind === "Knave").length },
      ],
      answerNote: "Answer key — with the proof",
    };
  },
};

/* --------------------------------------------------------- sequence deduction */

type SequenceCase = {
  label: string;
  intro: string;
  items: string[];
  solution: string[];
  clues: string[];
  explanation: string;
};

export const SEQUENCE_CASES: SequenceCase[] = [
  {
    label: "Books on a shelf",
    intro: "Five books stand in a row on a shelf. Use the clues to put them in order from left to right.",
    items: ["Red book", "Blue book", "Green book", "Yellow book", "White book"],
    solution: ["Red book", "Blue book", "Green book", "Yellow book", "White book"],
    clues: [
      "The red book is first.",
      "The blue book is immediately to the right of the red book.",
      "The green book is somewhere between the blue book and the yellow book.",
      "The yellow book is immediately to the left of the white book.",
      "The white book is last.",
    ],
    explanation:
      "Red is first and blue is next. White is last, so yellow must be fourth. Green is between blue and yellow, which leaves third place for green.",
  },
  {
    label: "Five runners",
    intro: "Five runners finished a race in a unique order. Use the clues to rank them from first to fifth.",
    items: ["Ava", "Ben", "Chloe", "Dev", "Ella"],
    solution: ["Ava", "Ben", "Chloe", "Dev", "Ella"],
    clues: [
      "Ava finished immediately before Ben.",
      "Chloe finished third.",
      "Dev did not finish first or last.",
      "Ella finished after Chloe.",
      "Ben finished before Chloe.",
    ],
    explanation:
      "Chloe is third, so Ava and Ben must be first and second. Dev cannot be first or last, so Dev is fourth and Ella is fifth.",
  },
  {
    label: "A row of houses",
    intro: "Five houses stand side by side. Use the clues to work out the colour of each house from left to right.",
    items: ["Cream house", "Mint house", "Coral house", "Blue house", "Grey house"],
    solution: ["Blue house", "Coral house", "Grey house", "Mint house", "Cream house"],
    clues: [
      "The grey house is in the middle.",
      "The cream house is at one end.",
      "The mint house is immediately next to the grey house on the right.",
      "The coral house is not at either end.",
      "The blue house is at the left end.",
    ],
    explanation:
      "Blue is at the left end, so cream must be at the right end. Grey is third and mint is fourth. The only place left for coral is second.",
  },
];

const sequenceDeduction: LabToolConfig = {
  slug: "sequence-deduction",
  tagline: "Use ordered clues to put five items in exactly the right order.",
  instructions:
    "Read the clues and arrange the items in order from first to last. Write one item in each numbered position, then note the clue that fixed each place.",
  fields: [choiceField(SEQUENCE_CASES.map((entry, index) => ({ value: `case-${index + 1}`, label: entry.label })))],
  defaults: { option: "case-1" },
  examples: [
    { label: "Books on a shelf", spec: { option: "case-1" } },
    { label: "Five runners", spec: { option: "case-2" } },
  ],
  build(spec) {
    const chosen = pickCase(spec, SEQUENCE_CASES);
    const puzzleRows = chosen.solution.map((_, index) => ({ cells: [String(index + 1), ""], blanks: [false, true] }));
    const answerRows = chosen.solution.map((item, index) => ({ cells: [String(index + 1), item] }));
    return {
      puzzle: sheet([
        text(chosen.intro),
        text("Clues", { bold: true, size: "small" }),
        ...chosen.clues.map((clue, index) => text(`${index + 1}. ${clue}`, { size: "small" })),
        table(puzzleRows, { widths: [0.15, 0.85], header: ["Position", "Item"] }),
      ]),
      answer: sheet([
        table(answerRows, { widths: [0.15, 0.85], header: ["Position", "Item"] }),
        text("How the order follows", { bold: true, size: "small" }),
        text(chosen.explanation, { size: "small" }),
      ]),
      stats: [
        { label: "Positions", value: chosen.items.length },
        { label: "Clues", value: chosen.clues.length },
        { label: "Puzzle set", value: chosen.label },
      ],
      answerNote: "Answer key — order and deduction",
    };
  },
};

/* ------------------------------------------------------------- murder mystery */

type MurderSuspect = {
  name: string;
  motive: string;
  opportunity: string;
  alibi: string;
  alibiHolds: boolean;
};

export type MurderCase = {
  label: string;
  story: string;
  suspects: MurderSuspect[];
  clues: string[];
  culprit: string;
  method: string;
  keyClue: string;
};

export const MURDER_CASES: MurderCase[] = [
  {
    label: "The library at nine",
    story:
      "Mr Black was found in the library at nine o'clock, poisoned by a cup of evening tea. Four people were in the house. Each has an alibi, but one alibi cannot be true.",
    suspects: [
      {
        name: "The butler",
        motive: "Dismissed that afternoon",
        opportunity: "Prepared and carried the tea",
        alibi: "Alone in the pantry — no alibi",
        alibiHolds: false,
      },
      {
        name: "The niece",
        motive: "Stands to inherit",
        opportunity: "In the house",
        alibi: "Theatre until ten, confirmed by the box office",
        alibiHolds: true,
      },
      {
        name: "The gardener",
        motive: "None known",
        opportunity: "Outside the house",
        alibi: "Greenhouse, seen by two neighbours",
        alibiHolds: true,
      },
      {
        name: "The doctor",
        motive: "None known",
        opportunity: "Carried digitalis",
        alibi: "With a patient across town, 8:15–9, confirmed",
        alibiHolds: true,
      },
    ],
    clues: [
      "The poison was in the evening tea, poured at half past eight.",
      "Only the butler prepared and carried the tea.",
      "The niece was at the theatre until ten o'clock; the box office confirms it.",
      "The gardener was in the greenhouse, seen by two neighbours.",
      "The doctor's bag was missing a vial of digitalis, but he reported it stolen at eight.",
      "The doctor was with a patient across town from 8:15 to 9; the patient confirms it.",
      "The butler had been dismissed that afternoon and was due to leave in the morning.",
    ],
    culprit: "The butler",
    method: "Poisoned the tea before carrying it to the library.",
    keyClue: "Only the butler handled the tea, he had just been dismissed, and he has no alibi for 8:30.",
  },
  {
    label: "The locked study",
    story:
      "A collector was struck down in his study during a power cut. The study door was locked, and the housekeeper's only spare key stayed in her locked cupboard. The weapon was a brass clock from the desk.",
    suspects: [
      {
        name: "The business partner",
        motive: "Faces ruin if the will changes",
        opportunity: "Alone during the blackout",
        alibi: "None — no alibi",
        alibiHolds: false,
      },
      {
        name: "The cousin",
        motive: "None known",
        opportunity: "In the house",
        alibi: "On the telephone to the police, call log confirms",
        alibiHolds: true,
      },
      {
        name: "The housekeeper",
        motive: "None known",
        opportunity: "Held the spare key",
        alibi: "In the kitchen with the cook",
        alibiHolds: true,
      },
      {
        name: "The antiques dealer",
        motive: "None known",
        opportunity: "Had handled the clock",
        alibi: "In the dining room with two guests",
        alibiHolds: true,
      },
    ],
    clues: [
      "The study door was locked; the housekeeper's spare key stayed in her locked cupboard until she opened the door.",
      "The victim's own key was found in the business partner's jacket.",
      "The cousin was on the telephone to the police when the lights failed; the call log confirms it.",
      "The dealer's fingerprints were on the clock because he had valued it that afternoon.",
      "The dealer was in the dining room with two guests during the blackout.",
      "The business partner stood to lose everything if the collector changed his will.",
      "The housekeeper was in the kitchen with the cook throughout the blackout.",
    ],
    culprit: "The business partner",
    method:
      "Struck the collector with the brass clock, locked the study with the victim's key, and hid the key in his jacket.",
    keyClue: "The victim's key was in the partner's jacket, and only the partner had no alibi during the blackout.",
  },
  {
    label: "The garden party",
    story:
      "During a garden party, a guest's trophy vanished and the host was pushed into the pond. Four guests were near the terrace when it happened.",
    suspects: [
      {
        name: "The photographer",
        motive: "None known",
        opportunity: "At the party",
        alibi: "Front-gate portraits, timestamps confirm",
        alibiHolds: true,
      },
      {
        name: "The caterer",
        motive: "None known",
        opportunity: "At the terrace",
        alibi: "Carving before six guests",
        alibiHolds: true,
      },
      {
        name: "The tennis coach",
        motive: "None known",
        opportunity: "At the party",
        alibi: "Filmed on the far lawn",
        alibiHolds: true,
      },
      {
        name: "The neighbour",
        motive: "Owed the host money",
        opportunity: "On the terrace",
        alibi: "Claims he stayed on the lawn; wet prints and trophy contradict him",
        alibiHolds: false,
      },
    ],
    clues: [
      "The pond path was muddy, and only one set of fresh footprints led to the terrace.",
      "The caterer was carving a joint in front of six guests.",
      "The photographer's camera recorded the tennis coach on the far lawn at the time.",
      "The photographer was at the front gate taking arrival portraits; his timestamps confirm it.",
      "The neighbour's shoes matched the muddy prints and were still wet.",
      "The trophy was found in the neighbour's bag.",
      "The neighbour owed the host a large sum and had argued with him that afternoon.",
    ],
    culprit: "The neighbour",
    method: "Took the trophy, pushed the host into the pond, and hid the trophy in his bag.",
    keyClue:
      "The wet shoes matched the only fresh prints, the trophy was in the neighbour's bag, and he had argued with the host over a debt.",
  },
];

const murderMystery: LabToolConfig = {
  slug: "murder-mystery",
  tagline: "Read the alibis and clues to identify the culprit.",
  instructions:
    "Read the case, the suspects and the clues. Decide who had motive, means and opportunity, then complete the table. Cross out every alibi that the clues disprove.",
  fields: [choiceField(MURDER_CASES.map((entry, index) => ({ value: `case-${index + 1}`, label: entry.label })))],
  defaults: { option: "case-1" },
  examples: [
    { label: "The library", spec: { option: "case-1" } },
    { label: "The locked study", spec: { option: "case-2" } },
  ],
  build(spec) {
    const chosen = pickCase(spec, MURDER_CASES);
    const puzzleRows = chosen.suspects.map((suspect) => ({
      cells: [suspect.name, "", "", ""],
      blanks: [false, true, true, true],
    }));
    const answerRows = chosen.suspects.map((suspect) => ({
      cells: [suspect.name, suspect.motive, suspect.opportunity, `${suspect.alibi} (${suspect.alibiHolds ? "holds" : "fails"})`],
    }));
    return {
      puzzle: sheet([
        text(chosen.story),
        text("Clues", { bold: true, size: "small" }),
        ...chosen.clues.map((clue, index) => text(`${index + 1}. ${clue}`, { size: "small" })),
        table(puzzleRows, { widths: [0.28, 0.24, 0.22, 0.26], header: ["Suspect", "Motive", "Opportunity", "Alibi holds?"] }),
      ]),
      answer: sheet([
        table(answerRows, { widths: [0.18, 0.24, 0.26, 0.32], header: ["Suspect", "Motive", "Opportunity", "Alibi"] }),
        text(`Culprit: ${chosen.culprit}`, { bold: true }),
        text(`Method: ${chosen.method}`),
        text(`Key clue: ${chosen.keyClue}`, { size: "small" }),
      ]),
      stats: [
        { label: "Suspects", value: chosen.suspects.length },
        { label: "Clues", value: chosen.clues.length },
        { label: "Puzzle set", value: chosen.label },
      ],
      answerNote: "Answer key — completed suspect table, culprit, method and key clue",
    };
  },
};

/* ----------------------------------------------------------------- matchstick */

export type Equation = { equation: string; result: string; note: string };
export type MatchMove = { removeAt: number; addAt: number; removeSeg: string; addSeg: string };
export type MatchSolution = { result: string; note: string; move: MatchMove };

const DIGIT_SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abdeg",
  "3": "abcdg",
  "4": "bcfg",
  "5": "acdfg",
  "6": "acdefg",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
};
const PLUS = "hv";
const MINUS = "h";
const DIGIT_CHARS = "0123456789";

function maskFor(char: string): string | null {
  if (DIGIT_SEGMENTS[char]) return DIGIT_SEGMENTS[char];
  if (char === "+") return PLUS;
  if (char === "-") return MINUS;
  if (char === "=") return "ee";
  return null;
}

function charForMask(mask: string): string | null {
  if (mask === PLUS) return "+";
  if (mask === MINUS) return "-";
  if (mask === "ee") return "=";
  for (const digit of DIGIT_CHARS) {
    if (DIGIT_SEGMENTS[digit] === mask) return digit;
  }
  return null;
}

function isValidEquation(chars: string[]): boolean {
  if (chars.length !== 5) return false;
  if (!/[0-9]/.test(chars[0]) || !/[0-9]/.test(chars[2]) || !/[0-9]/.test(chars[4])) return false;
  if (chars[3] !== "=" || (chars[1] !== "+" && chars[1] !== "-")) return false;
  const left = chars[1] === "+" ? Number(chars[0]) + Number(chars[2]) : Number(chars[0]) - Number(chars[2]);
  return left === Number(chars[4]);
}

function formatEquation(chars: string[]): string {
  return `${chars[0]} ${chars[1]} ${chars[2]} = ${chars[4]}`;
}

function labelFor(chars: string[], index: number): string {
  const symbol = chars[index];
  const positions = chars.map((char, position) => (char === symbol ? position : -1)).filter((position) => position >= 0);
  if (positions.length <= 1) return `the ${symbol}`;
  const ordinals = ["first", "second", "third", "fourth"];
  return `the ${ordinals[positions.indexOf(index)] ?? `${positions.indexOf(index) + 1}th`} ${symbol}`;
}

function describeMove(chars: string[], next: string[], move: MatchMove): string {
  const fromLabel = labelFor(chars, move.removeAt);
  const toLabel = labelFor(chars, move.addAt);
  if (move.removeAt === move.addAt) {
    return `Move one match inside ${fromLabel} to turn it into ${next[move.removeAt]}.`;
  }
  const from = chars[move.removeAt];
  const to = chars[move.addAt];
  const fromAfter = next[move.removeAt];
  const toAfter = next[move.addAt];
  if (from === "+") {
    return `Move the upright match from the + to ${toLabel}, turning the + into − and ${toLabel} into ${toAfter}.`;
  }
  if (to === "-") {
    return `Move one match from ${fromLabel} to the − sign, turning ${fromLabel} into ${fromAfter} and the − into +.`;
  }
  if (from === to) {
    return `Move one match from ${fromLabel} to ${toLabel}, turning them into ${fromAfter} and ${toAfter}.`;
  }
  return `Move one match from ${fromLabel} to ${toLabel}, turning them into ${fromAfter} and ${toAfter}.`;
}

export function solveMatchstick(equation: string): MatchSolution | null {
  const chars = equation.split("");
  if (chars.length !== 5) return null;
  const masks = chars.map(maskFor);
  if (masks.some((mask) => mask === null)) return null;

  for (let removeAt = 0; removeAt < 5; removeAt += 1) {
    if (chars[removeAt] === "=") continue;
    const sourceMask = masks[removeAt]!;
    for (const removeSeg of sourceMask) {
      const remaining = sourceMask.replace(removeSeg, "");
      const sourceAfter = charForMask(remaining);
      if (!sourceAfter) continue;

      for (let addAt = 0; addAt < 5; addAt += 1) {
        if (addAt === removeAt || chars[addAt] === "=") continue;
        const targetMask = masks[addAt]!;
        if (targetMask.includes(removeSeg)) continue;
        const targetAfter = charForMask([...targetMask, removeSeg].sort().join(""));
        if (!targetAfter) continue;
        if (sourceAfter === chars[removeAt] && targetAfter === chars[addAt]) continue;
        const next = [...chars];
        next[removeAt] = sourceAfter;
        next[addAt] = targetAfter;
        if (!isValidEquation(next)) continue;
        const move = { removeAt, addAt, removeSeg, addSeg: removeSeg };
        return { result: formatEquation(next), note: describeMove(chars, next, move), move };
      }

      if (!DIGIT_CHARS.includes(chars[removeAt])) continue;
      for (const addSeg of "abcdefg") {
        if (addSeg === removeSeg || sourceMask.includes(addSeg)) continue;
        const nextMask = [...remaining, addSeg].sort().join("");
        const nextChar = charForMask(nextMask);
        if (!nextChar || !DIGIT_CHARS.includes(nextChar) || nextChar === chars[removeAt]) continue;
        const next = [...chars];
        next[removeAt] = nextChar;
        if (!isValidEquation(next)) continue;
        const move = { removeAt, addAt: removeAt, removeSeg, addSeg };
        return { result: formatEquation(next), note: describeMove(chars, next, move), move };
      }
    }
  }
  return null;
}

let MATCHSTICK_POOL: Equation[] | null = null;

export function matchstickPool(): Equation[] {
  if (MATCHSTICK_POOL) return MATCHSTICK_POOL;
  const pool: Equation[] = [];
  const seen = new Set<string>();
  for (let left = 0; left <= 9; left += 1) {
    for (const operator of ["+", "-"]) {
      for (let right = 0; right <= 9; right += 1) {
        for (let total = 0; total <= 9; total += 1) {
          const equation = `${left}${operator}${right}=${total}`;
          if (seen.has(equation)) continue;
          seen.add(equation);
          if (isValidEquation(equation.split(""))) continue;
          const solution = solveMatchstick(equation);
          if (!solution) continue;
          pool.push({
            equation: formatEquation(equation.split("")),
            result: solution.result,
            note: solution.note,
          });
        }
      }
    }
  }
  MATCHSTICK_POOL = pool;
  return pool;
}

const matchstick: LabToolConfig = {
  slug: "matchstick",
  tagline: "Move exactly one match to make each equation true.",
  instructions:
    "Each digit is built from matchsticks. Move exactly one match in each equation to make it correct — you may change a digit or a sign, but no match may be added or removed.",
  fields: [
    { key: "number", label: "Equations on the page", min: 4, max: 10, hint: "A new set is chosen from the puzzle bank." },
  ],
  defaults: { number: 8 },
  examples: [
    { label: "Eight equations", spec: { number: 8 } },
    { label: "Ten equations", spec: { number: 10 } },
  ],
  build(spec) {
    const pool = matchstickPool();
    const random = makeRandom(spec.seed);
    const count = Math.max(4, Math.min(10, Math.round(spec.number) || 8));
    const shuffled = [...pool];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
    }
    const chosen = shuffled.slice(0, Math.min(count, shuffled.length));
    const puzzleRows = chosen.map((item, index) => ({ cells: [String(index + 1), item.equation, ""], blanks: [false, false, true] }));
    const answerRows = chosen.map((item, index) => ({ cells: [String(index + 1), item.result, item.note] }));

    return {
      puzzle: chosen.length
        ? sheet([
            text("Move exactly one match in each equation.", { size: "small" }),
            table(puzzleRows, { widths: [0.08, 0.34, 0.58], header: ["#", "Equation", "What moves?"] }),
          ])
        : sheet([text("No matchstick equations could be generated — try Reshuffle.")]),
      answer: sheet([table(answerRows, { widths: [0.07, 0.27, 0.66], header: ["#", "Corrected", "Move"] })]),
      stats: [
        { label: "Equations", value: chosen.length },
        { label: "Matches per move", value: 1 },
        { label: "Answer key", value: "Included" },
      ],
      warning: chosen.length < 4 ? "Not enough equations were available — try Reshuffle." : undefined,
      answerNote: "Answer key — corrected equation and the move",
    };
  },
};

export const logicBFamily: LabToolConfig[] = [
  familyRelationship,
  knightsKnaves,
  sequenceDeduction,
  murderMystery,
  matchstick,
];
