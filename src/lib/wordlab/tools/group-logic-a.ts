import type { LabShape, LabToolConfig } from "../types";
import { figure, makeRandom, sheet, shuffle, table, text } from "../sheet";

type Row = { cells: string[]; blanks?: boolean[] };

const clueBlock = (clues: string[]) =>
  table(
    clues.map((clue, index) => ({ cells: [String(index + 1), clue] })),
    { widths: [0.06, 0.94] }
  );

/** Adds true spare clues without repeating a sentence or exceeding the requested count. */
function withExtras(base: string[], extras: string[], count: number): string[] {
  const seen = new Set(base);
  const result = [...base];
  for (const clue of extras) {
    if (result.length >= count) break;
    if (seen.has(clue)) continue;
    result.push(clue);
    seen.add(clue);
  }
  return result.slice(0, count);
}

const people = ["Alice", "Ben", "Cara", "Dev"];
const colours = ["Red", "Blue", "Green", "Yellow"];
const pets = ["Cat", "Dog", "Fish", "Bird"];
const drinks = ["Tea", "Coffee", "Juice", "Milk"];

function logicGrid(spec: { seed: number; number: number; option: string }) {
  const random = makeRandom(spec.seed);
  const colour = shuffle(colours, random);
  const pet = shuffle(pets, random);
  const drink = shuffle(drinks, random);
  const order = shuffle([0, 1, 2, 3], random);
  const [a, b, c, d] = order;

  // A and B are fully described. C's colour is anchored; the two relational
  // clues then fix C's pet and D's drink, leaving the rest by elimination.
  const base = [
    `${people[a]}'s favourite colour is ${colour[a]}.`,
    `${people[a]} keeps the ${pet[a]}.`,
    `${people[a]} drinks ${drink[a]}.`,
    `${people[b]}'s favourite colour is ${colour[b]}.`,
    `${people[b]} keeps the ${pet[b]}.`,
    `${people[b]} drinks ${drink[b]}.`,
    `${people[c]}'s favourite colour is ${colour[c]}.`,
    `The ${colour[c]} lover keeps the ${pet[c]}.`,
    `The ${colour[d]} lover drinks ${drink[d]}.`,
  ];
  const extras = [
    `${people[a]} does not drink ${drink[b]}.`,
    `The ${colour[a]} lover keeps the ${pet[a]}.`,
    `${people[b]} does not keep the ${pet[c]}.`,
    `The ${colour[b]} lover drinks ${drink[b]}.`,
    `${people[c]} does not keep the ${pet[d]}.`,
  ];
  const count = Math.max(9, Math.min(12, Math.round(spec.number) || 10));
  const shown = withExtras(base, extras, count);

  const puzzleRows: Row[] = people.map((name) => ({
    cells: [name, "", "", ""],
    blanks: [false, true, true, true],
  }));
  const answerRows: Row[] = people.map((name, index) => ({
    cells: [name, colour[index], pet[index], drink[index]],
  }));

  return {
    puzzle: sheet([
      text("Four friends each have a favourite colour, a pet and a drink. Use the clues to match them.", { size: "small" }),
      table(puzzleRows, { header: ["Person", "Colour", "Pet", "Drink"], widths: [0.28, 0.24, 0.24, 0.24] }),
      text("Clues", { bold: true }),
      clueBlock(shown),
    ]),
    answer: sheet([
      table(answerRows, { header: ["Person", "Colour", "Pet", "Drink"], widths: [0.28, 0.24, 0.24, 0.24] }),
      text("Each row is forced by the clues; the last remaining values fill the final row.", { size: "small" }),
    ]),
    stats: [
      { label: "People", value: people.length },
      { label: "Clues", value: shown.length },
    ],
    answerNote: "Answer key — the completed grid",
  };
}

const nationalities = ["Briton", "Swede", "Dane", "German"];
const houseColours = ["Yellow", "Blue", "Red", "Green"];
const houseDrinks = ["Water", "Tea", "Milk", "Coffee"];
const housePets = ["Dog", "Bird", "Horse", "Fish"];

function einstein(spec: { seed: number; number: number; option: string }) {
  const random = makeRandom(spec.seed);
  const colour = shuffle(houseColours, random);
  const nat = shuffle(nationalities, random);
  const drink = shuffle(houseDrinks, random);
  const pet = shuffle(housePets, random);

  // Houses 1 and 2 are fully described. The remaining colours must occupy
  // houses 3 and 4, so the left-of clue fixes them; the last clues fill the rest.
  const base = [
    `House 1 is the ${colour[0]} house.`,
    `The ${colour[0]} house is home to the ${nat[0]}.`,
    `The ${colour[0]} house drinks ${drink[0]}.`,
    `The ${colour[0]} house keeps the ${pet[0]}.`,
    `House 2 is the ${colour[1]} house.`,
    `The ${colour[1]} house is home to the ${nat[1]}.`,
    `The ${colour[1]} house drinks ${drink[1]}.`,
    `The ${colour[1]} house keeps the ${pet[1]}.`,
    `The ${colour[2]} house is immediately to the left of the ${colour[3]} house.`,
    `The ${colour[2]} house is home to the ${nat[2]}.`,
    `The ${colour[2]} house drinks ${drink[2]}.`,
    `The ${colour[3]} house keeps the ${pet[3]}.`,
  ];
  const extras = [
    `The ${nat[0]} does not keep the ${pet[1]}.`,
    `The ${colour[1]} house does not drink ${drink[2]}.`,
    `The ${nat[1]} does not live in the ${colour[0]} house.`,
    `The ${colour[3]} house is not next to the ${colour[0]} house.`,
    `The ${nat[3]} does not drink ${drink[0]}.`,
  ];
  const count = Math.max(12, Math.min(15, Math.round(spec.number) || 13));
  const shown = withExtras(base, extras, count);

  const puzzleRows: Row[] = [1, 2, 3, 4].map((house) => ({
    cells: [`House ${house}`, "", "", "", ""],
    blanks: [false, true, true, true, true],
  }));
  const answerRows: Row[] = [1, 2, 3, 4].map((house) => ({
    cells: [`House ${house}`, colour[house - 1], nat[house - 1], drink[house - 1], pet[house - 1]],
  }));
  const fishOwner = nat[pet.indexOf("Fish")];

  return {
    puzzle: sheet([
      text("Four houses stand in a row, numbered 1 to 4 from left to right. Each has a different colour, nationality, drink and pet. Use the clues to work out who owns the fish.", { size: "small" }),
      table(puzzleRows, { header: ["", "Colour", "Nationality", "Drink", "Pet"], widths: [0.2, 0.2, 0.22, 0.18, 0.2] }),
      text("Clues", { bold: true }),
      clueBlock(shown),
      text("Who owns the fish? ______________________", { bold: true }),
    ]),
    answer: sheet([
      table(answerRows, { header: ["House", "Colour", "Nationality", "Drink", "Pet"], widths: [0.2, 0.2, 0.22, 0.18, 0.2] }),
      text(`The ${fishOwner} owns the fish.`, { bold: true }),
    ]),
    stats: [
      { label: "Houses", value: 4 },
      { label: "Clues", value: shown.length },
    ],
    answerNote: "Answer key — the full arrangement",
  };
}

const neighbours = ["Nora", "Owen", "Pia", "Quinn"];
const neighbourColours = ["Cream", "Sage", "Terracotta", "Navy"];
const neighbourCars = ["Hatchback", "Saloon", "Van", "Convertible"];
const neighbourPets = ["Rabbit", "Parrot", "Tortoise", "Hamster"];
const neighbourPlants = ["Fern", "Cactus", "Orchid", "Basil"];

function whoOwnsWhat(spec: { seed: number; number: number; option: string }) {
  const random = makeRandom(spec.seed);
  const house = shuffle(neighbourColours, random);
  const car = shuffle(neighbourCars, random);
  const pet = shuffle(neighbourPets, random);
  const plant = shuffle(neighbourPlants, random);
  const order = shuffle([0, 1, 2, 3], random);
  const [a, b, c, d] = order;

  // Two neighbours are fully described. The remaining clues fix C's house,
  // car and plant, and D's pet; every other value then follows by elimination.
  const base = [
    `${neighbours[a]} lives in the ${house[a]} house.`,
    `${neighbours[a]} drives the ${car[a]}.`,
    `${neighbours[a]} keeps the ${pet[a]}.`,
    `${neighbours[a]} grows the ${plant[a]}.`,
    `${neighbours[b]} lives in the ${house[b]} house.`,
    `${neighbours[b]} drives the ${car[b]}.`,
    `${neighbours[b]} keeps the ${pet[b]}.`,
    `${neighbours[b]} grows the ${plant[b]}.`,
    `${neighbours[c]} lives in the ${house[c]} house.`,
    `The ${house[c]} house has the ${car[c]} on the drive.`,
    `The ${house[d]} house keeps the ${pet[d]}.`,
    `The ${house[c]} house grows the ${plant[c]}.`,
  ];
  const extras = [
    `${neighbours[a]} does not drive the ${car[c]}.`,
    `The ${house[a]} house does not keep the ${pet[c]}.`,
    `${neighbours[c]} does not grow the ${plant[d]}.`,
    `The ${house[b]} house grows the ${plant[b]}.`,
    `${neighbours[d]} does not drive the ${car[a]}.`,
  ];
  const count = Math.max(12, Math.min(16, Math.round(spec.number) || 13));
  const shown = withExtras(base, extras, count);

  const puzzleRows: Row[] = neighbours.map((name) => ({
    cells: [name, "", "", "", ""],
    blanks: [false, true, true, true, true],
  }));
  const answerRows: Row[] = neighbours.map((name, index) => ({
    cells: [name, house[index], car[index], pet[index], plant[index]],
  }));

  return {
    puzzle: sheet([
      text("Four neighbours each have a different house colour, car, pet and plant. Match every neighbour to their belongings.", { size: "small" }),
      table(puzzleRows, { header: ["Neighbour", "House", "Car", "Pet", "Plant"], widths: [0.22, 0.2, 0.22, 0.18, 0.18] }),
      text("Clues", { bold: true }),
      clueBlock(shown),
    ]),
    answer: sheet([
      table(answerRows, { header: ["Neighbour", "House", "Car", "Pet", "Plant"], widths: [0.22, 0.2, 0.22, 0.18, 0.18] }),
      text("The two undeclared neighbours are fixed by the remaining values.", { size: "small" }),
    ]),
    stats: [
      { label: "Neighbours", value: neighbours.length },
      { label: "Clues", value: shown.length },
    ],
    answerNote: "Answer key — who owns what",
  };
}

type TruthStatement = { name: string; text: string; truth: boolean; why: string };
type TruthCase = {
  label: string;
  story: string;
  facts: string[];
  extraFact: string;
  statements: TruthStatement[];
  extraStatement: TruthStatement;
  culprit: string;
  explanation: string;
};

const TRUTH_CASES: TruthCase[] = [
  {
    label: "The study window",
    story:
      "A window was broken in the study at 8:10. Several people were in the house, and each made one statement. Exactly one statement is false; the liar is the culprit.",
    facts: [
      "The study door lock recorded Ava entering at 8:05 and not leaving until 8:20.",
      "Ben was seen in the kitchen at 8:10; the oven timer was running.",
      "Cara was photographed in the garden at 8:10.",
      "Dev's phone was traced to the library at 8:10.",
    ],
    extraFact: "Ella was in the kitchen with Ben at 8:10.",
    statements: [
      { name: "Ava", text: "I was in the library at 8:10.", truth: false, why: "The study lock record places Ava in the study, not the library." },
      { name: "Ben", text: "I was in the kitchen at 8:10.", truth: true, why: "The kitchen sighting and oven timer confirm it." },
      { name: "Cara", text: "I was in the garden at 8:10.", truth: true, why: "The garden photograph confirms it." },
      { name: "Dev", text: "I was on a call in the library at 8:10.", truth: true, why: "The phone trace confirms it." },
    ],
    extraStatement: { name: "Ella", text: "I saw Ben in the kitchen at 8:10.", truth: true, why: "Ben and the kitchen timer confirm it." },
    culprit: "Ava",
    explanation:
      "Ava's claim is the only one contradicted by the evidence: the lock record puts her in the study. The other statements match the sightings and records, so Ava is the single liar and therefore the culprit.",
  },
  {
    label: "The office safe",
    story:
      "A trophy vanished from the office safe between 9:00 and 9:05. Several people were nearby, and each made one statement. Exactly one statement is false; the liar is the culprit.",
    facts: [
      "The office door camera shows Ben entering at 9:01 and leaving at 9:04.",
      "The safe keypad recorded its code entered once, at 9:02.",
      "Ava was in the garden at 9:02; two gardeners saw her.",
      "Cara signed the library register at 9:00 and was seen there at 9:02.",
      "Dev was in the kitchen at 9:02; the staff timer confirms it.",
    ],
    extraFact: "Ella was in the garden with Ava at 9:02.",
    statements: [
      { name: "Ava", text: "I was in the garden at 9:02.", truth: true, why: "Two gardeners saw her there." },
      { name: "Ben", text: "I was reading in the library at 9:02.", truth: false, why: "The office camera places Ben in the office at that time." },
      { name: "Cara", text: "I was in the library at 9:02.", truth: true, why: "The register and a witness confirm it." },
      { name: "Dev", text: "I was in the kitchen at 9:02.", truth: true, why: "The staff timer confirms it." },
    ],
    extraStatement: { name: "Ella", text: "I saw Ava in the garden at 9:02.", truth: true, why: "The gardeners saw Ella with Ava." },
    culprit: "Ben",
    explanation:
      "Only Ben's statement conflicts with the evidence: the office camera puts him in the office, and the keypad log shows the safe was opened while he was there. Everyone else's statement is confirmed, so Ben is the liar and the culprit.",
  },
  {
    label: "The garden party",
    story:
      "A trophy vanished from the terrace between 4:00 and 4:05 during a garden party. Several people were nearby, and each made one statement. Exactly one statement is false; the liar is the culprit.",
    facts: [
      "The terrace gate camera shows only Cara on the terrace at 4:02.",
      "The trophy was on the terrace at 4:00 and gone at 4:05.",
      "Ava was at the front gate at 4:02; the gate camera confirms it.",
      "Ben was carving in the kitchen at 4:02 in front of six guests.",
      "Dev was in the marquee at 4:02; the photographer's timestamps confirm it.",
    ],
    extraFact: "Ella was at the front gate with Ava at 4:02.",
    statements: [
      { name: "Ava", text: "I was at the front gate at 4:02.", truth: true, why: "The gate camera confirms it." },
      { name: "Ben", text: "I was in the kitchen at 4:02.", truth: true, why: "Six guests saw him carving there." },
      { name: "Cara", text: "I was in the marquee at 4:02.", truth: false, why: "The terrace gate camera shows Cara on the terrace." },
      { name: "Dev", text: "I was setting up lights in the marquee at 4:02.", truth: true, why: "The photographer's timestamps confirm it." },
    ],
    extraStatement: { name: "Ella", text: "I was standing with Ava at the front gate at 4:02.", truth: true, why: "The gate camera shows Ella with Ava." },
    culprit: "Cara",
    explanation:
      "Cara's statement is the single false one: the terrace gate camera puts her on the terrace, not in the marquee. The other statements are corroborated, so Cara is the liar and the culprit.",
  },
];

function truthLie(spec: { seed: number; number: number; option: string }) {
  const chosen = TRUTH_CASES[Math.abs(Math.trunc(spec.seed)) % TRUTH_CASES.length];
  const count = Math.max(4, Math.min(5, Math.round(spec.number) || 5));
  const shown = count === 5 ? [...chosen.statements, chosen.extraStatement] : chosen.statements;
  const facts = count === 5 ? [...chosen.facts, chosen.extraFact] : chosen.facts;

  return {
    puzzle: sheet([
      text(chosen.story, { size: "small" }),
      text("Evidence", { bold: true }),
      ...facts.map((fact, index) => text(`${index + 1}. ${fact}`, { size: "small" })),
      text("Statements", { bold: true }),
      table(
        shown.map((person) => ({ cells: [person.name, `“${person.text}”`] })),
        { header: ["Suspect", "Statement"], widths: [0.24, 0.76] }
      ),
      text("Exactly one statement is false. The liar is the culprit.", { bold: true, size: "small" }),
      text("Who is the liar? ______________________", { bold: true }),
      text("Who is the culprit? ______________________", { bold: true }),
    ]),
    answer: sheet([
      table(
        shown.map((person) => ({
          cells: [person.name, person.truth ? "True" : "False — liar", person.why],
        })),
        { header: ["Suspect", "Truth value", "Why"], widths: [0.16, 0.2, 0.64] }
      ),
      text(`${chosen.culprit} is the only liar, so ${chosen.culprit} is the culprit.`, { bold: true }),
      text(chosen.explanation, { size: "small" }),
    ]),
    stats: [
      { label: "Suspects", value: shown.length },
      { label: "False statements", value: 1 },
      { label: "Case", value: chosen.label },
    ],
    answerNote: "Answer key — the liar and the culprit",
  };
}

const diners = ["Mia", "Noah", "Omar", "Priya", "Rosa", "Sam"];

function seatFigure(names: string[], circular: boolean) {
  const shapes: LabShape[] = [];
  if (circular) {
    shapes.push({ kind: "circle", cx: 50, cy: 50, r: 34, stroke: "soft", width: 0.7 });
  }
  names.forEach((name, index) => {
    let x = 50;
    let y = 50;
    if (circular) {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / names.length;
      x = 50 + Math.cos(angle) * 34;
      y = 50 + Math.sin(angle) * 34;
    } else {
      x = 8 + (index * 84) / Math.max(1, names.length - 1);
    }
    const label = name ? name : `Seat ${index + 1}`;
    shapes.push({
      kind: "rect",
      x: x - 8,
      y: y - 6,
      w: 16,
      h: 12,
      fill: "white",
      stroke: "ink",
      width: 0.8,
      rx: 1.5,
    });
    shapes.push({
      kind: "text",
      x,
      y,
      text: label,
      size: name ? 4.5 : 3.6,
      align: "center",
      bold: Boolean(name),
      tone: "ink",
    });
  });
  return figure(shapes, circular ? 1.55 : 2.6);
}

function seating(spec: { seed: number; number: number; option: string }) {
  const random = makeRandom(spec.seed);
  const circular = spec.option !== "row";
  const order = shuffle(diners, random);
  const [a, b, c, d, e, f] = order;

  // Seat 1 (or the left end) is always anchored. The remaining four clues
  // force every other seat; the sixth clue is a true confirmation.
  const clues = circular
    ? [
        `${a} sits in seat 1.`,
        `${b} sits immediately clockwise from ${a}.`,
        `${d} sits directly opposite ${a}.`,
        `${e} sits immediately clockwise from ${d}.`,
        `${c} does not sit next to ${a}.`,
        `${f} sits immediately clockwise from ${e}.`,
      ]
    : [
        `${a} sits at the left end of the row.`,
        `${b} sits immediately to the right of ${a}.`,
        `${c} sits two places to the right of ${a}.`,
        `${f} sits at the right end of the row.`,
        `${d} sits somewhere to the left of ${e}.`,
        `${e} sits immediately to the right of ${d}.`,
      ];
  const count = Math.max(5, Math.min(6, Math.round(spec.number) || 6));
  const shown = clues.slice(0, count);

  const puzzleRows: Row[] = order.map((_, index) => ({ cells: [String(index + 1), ""], blanks: [false, true] }));
  const answerRows: Row[] = order.map((name, index) => ({ cells: [String(index + 1), name] }));

  return {
    puzzle: sheet([
      text(
        circular
          ? "Six friends sit around a circular table. Seats are numbered 1 to 6 clockwise from the top."
          : "Six friends sit in a row. Seats are numbered 1 to 6 from left to right.",
        { size: "small" }
      ),
      seatFigure(order.map(() => ""), circular),
      text("Clues", { bold: true }),
      clueBlock(shown),
      table(puzzleRows, { header: ["Seat", "Name"], widths: [0.25, 0.75] }),
    ]),
    answer: sheet([
      seatFigure(order, circular),
      table(answerRows, { header: ["Seat", "Name"], widths: [0.25, 0.75] }),
      text(circular ? `Clockwise from seat 1: ${order.join(", ")}.` : `Left to right: ${order.join(", ")}.`, { size: "small" }),
    ]),
    stats: [
      { label: "Seats", value: order.length },
      { label: "Clues", value: shown.length },
    ],
    answerNote: "Answer key — the complete seating plan",
  };
}

export const logicAFamily: LabToolConfig[] = [
  {
    slug: "logic-grid",
    tagline: "Four friends, four colours, four pets and four drinks — one logic grid.",
    instructions:
      "Read the clues and use the grid to match each person with a colour, a pet and a drink. Put a dot in a box when you are sure it matches, and a cross when it cannot.",
    fields: [
      { key: "number", label: "Clues to print", min: 9, max: 12, hint: "Every setting produces exactly one solution." },
    ],
    defaults: { number: 10 },
    examples: [
      { label: "Nine clues", spec: { number: 9 } },
      { label: "Twelve clues", spec: { number: 12 } },
    ],
    build: (spec) => logicGrid({ seed: spec.seed, number: spec.number, option: spec.option }),
  },
  {
    slug: "einstein-riddle",
    tagline: "Four houses in a row and one very particular fish owner.",
    instructions:
      "Use the clues to fill in each house. Every colour, nationality, drink and pet is used exactly once. Then answer the final question.",
    fields: [
      { key: "number", label: "Clues to print", min: 12, max: 15, hint: "Every setting produces exactly one arrangement." },
    ],
    defaults: { number: 13 },
    examples: [
      { label: "Twelve clues", spec: { number: 12 } },
      { label: "Fifteen clues", spec: { number: 15 } },
    ],
    build: (spec) => einstein({ seed: spec.seed, number: spec.number, option: spec.option }),
  },
  {
    slug: "who-owns-what",
    tagline: "Match four neighbours to their house, car, pet and plant.",
    instructions:
      "Each neighbour has exactly one house colour, car, pet and plant. Read the clues and complete the matching table.",
    fields: [
      { key: "number", label: "Clues to print", min: 12, max: 16, hint: "Every setting produces exactly one solution." },
    ],
    defaults: { number: 13 },
    examples: [
      { label: "Twelve clues", spec: { number: 12 } },
      { label: "Sixteen clues", spec: { number: 16 } },
    ],
    build: (spec) => whoOwnsWhat({ seed: spec.seed, number: spec.number, option: spec.option }),
  },
  {
    slug: "truth-lie",
    tagline: "One suspect is lying. Find the false statement and the culprit.",
    instructions:
      "Exactly one of the statements below is false. Match each statement to the evidence, then explain how you know.",
    fields: [
      { key: "number", label: "Number of suspects", min: 4, max: 5, hint: "The fifth suspect is always truthful." },
    ],
    defaults: { number: 5 },
    examples: [
      { label: "Five suspects", spec: { number: 5 } },
      { label: "Four suspects", spec: { number: 4 } },
    ],
    build: (spec) => truthLie({ seed: spec.seed, number: spec.number, option: spec.option }),
  },
  {
    slug: "seating-arrangement",
    tagline: "Seat six friends around a table using a handful of positional clues.",
    instructions:
      "Use the clues to work out where everyone sits. Seats are numbered clockwise from the top, or left to right for a row.",
    fields: [
      { key: "option", label: "Table shape", options: [{ value: "circle", label: "Circular table" }, { value: "row", label: "Straight row" }] },
      { key: "number", label: "Clues to print", min: 5, max: 6, hint: "Six clues add a final confirmation." },
    ],
    defaults: { option: "circle", number: 6 },
    examples: [
      { label: "Circular table", spec: { option: "circle", number: 6 } },
      { label: "Straight row", spec: { option: "row", number: 5 } },
    ],
    build: (spec) => seating({ seed: spec.seed, number: spec.number, option: spec.option || "circle" }),
  },
];
