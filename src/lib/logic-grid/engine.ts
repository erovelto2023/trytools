import { hashSeed, randomFor, shuffled } from "../deduction/random";
import type { PrintPageBorder, PrintPreset } from "../print/layout";

export type LogicWeaponKind = "fork" | "pipe" | "candle" | "knife" | "rope" | "statue" | "vial" | "clock";

export type LogicWeapon = {
  name: string;
  weight: string;
  description: string;
  kind: LogicWeaponKind;
};

export type LogicClueKind = "evidence" | "positive" | "negative" | "relation";

export type LogicAssignment = { weapon: number; location: number }[];

export type LogicClue = {
  id: string;
  text: string;
  kind: LogicClueKind;
  test: (assignment: LogicAssignment) => boolean;
};

export type LogicGridCase = {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  story: string;
  suspects: string[];
  weapons: LogicWeapon[];
  locations: string[];
  clues: LogicClue[];
  solution: {
    suspect: number;
    weapon: number;
    location: number;
  };
  seed: number;
  quality: {
    valid: boolean;
    solutions: number;
  };
};

export type LogicGridSettings = {
  title: string;
  subtitle: string;
  author: string;
  caseCount: number;
  clueCount: number;
  seed: number;
  printPreset?: PrintPreset;
  kdpBleed?: boolean;
  printFriendlyPages?: boolean;
  pageBorder?: PrintPageBorder;
};

export type LogicGridBook = {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  cases: LogicGridCase[];
  settings: LogicGridSettings;
  createdAt: string;
  quality: {
    valid: boolean;
    solutions: number;
    totalClues: number;
  };
};

const SUSPECTS = [
  "The Amazing Aureolin",
  "Midnight III",
  "Dame Obsidian",
  "Logico",
  "The Pale Countess",
  "Doctor Vex",
  "Mademoiselle Rue",
  "The Grey Twin",
  "Inspector Quill",
  "Lady Marrow",
  "The Velvet Stranger",
  "Captain Sable",
];

const WEAPONS: LogicWeapon[] = [
  {
    name: "A Fork",
    weight: "LIGHTWEIGHT",
    description: "Actually a lot more gruesome than a knife, if you think about it.",
    kind: "fork",
  },
  {
    name: "An Aluminum Pipe",
    weight: "MEDIUM-WEIGHT",
    description: "Safer than lead, unless it hits you in the head.",
    kind: "pipe",
  },
  {
    name: "A Heavy Candle",
    weight: "MEDIUM-WEIGHT",
    description: "Heavy enough to kill, and yet it lights the room.",
    kind: "candle",
  },
  {
    name: "A Carving Knife",
    weight: "LIGHTWEIGHT",
    description: "The blade was sharpened before the guests arrived.",
    kind: "knife",
  },
  {
    name: "A Silk Rope",
    weight: "LIGHTWEIGHT",
    description: "The knot was tied by someone who knew their work.",
    kind: "rope",
  },
  {
    name: "A Marble Statue",
    weight: "HEAVYWEIGHT",
    description: "The missing hand explains the dust on the pedestal.",
    kind: "statue",
  },
  {
    name: "A Vial of Tincture",
    weight: "LIGHTWEIGHT",
    description: "The label was removed, but the stopper was still wet.",
    kind: "vial",
  },
  {
    name: "A Brass Clock",
    weight: "HEAVYWEIGHT",
    description: "It stopped at midnight, which is either a clue or a coincidence.",
    kind: "clock",
  },
];

const LOCATIONS = [
  "The Library",
  "The Ballroom",
  "The Conservatory",
  "The Bedroom",
  "The Study",
  "The Cellar",
  "The Kitchen",
  "The Gallery",
];

const TITLES = [
  "A Night in Venice",
  "The Vanishing at Vesper House",
  "The Last Guest",
  "A Study in Crimson",
  "The Midnight Reunion",
  "The Locked Gallery",
  "The Glass Conservatory",
  "The House on Marrow Lane",
  "The Uninvited Guest",
  "The Clockmaker's Dinner",
  "The Sable Masquerade",
  "The Quiet Ballroom",
];

const SUBTITLES = [
  "Five suspects. Five weapons. One room that still smells of smoke.",
  "The doors were locked. The alibi was perfect. The clock was not.",
  "Everyone had a secret. Only one of them had a weapon.",
  "A dinner party, a missing key and a body in the wrong room.",
  "The guests remember the music. Nobody remembers the scream.",
  "One lie would have been enough. There were five.",
];

function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length) % items.length];
}

function permutations(count: number): number[][] {
  const result: number[][] = [];
  const current: number[] = [];
  const used = new Set<number>();
  const visit = () => {
    if (current.length === count) {
      result.push([...current]);
      return;
    }
    for (let value = 0; value < count; value += 1) {
      if (used.has(value)) continue;
      used.add(value);
      current.push(value);
      visit();
      current.pop();
      used.delete(value);
    }
  };
  visit();
  return result;
}

const WEAPON_ORDERS = permutations(5);
const LOCATION_ORDERS = permutations(5);

function countSolutions(
  suspects: string[],
  weapons: LogicWeapon[],
  locations: string[],
  clues: LogicClue[],
  murderWeapon: number,
  murderLocation: number
): number {
  let count = 0;
  for (const weaponOrder of WEAPON_ORDERS) {
    for (const locationOrder of LOCATION_ORDERS) {
      const weaponRow = weaponOrder.indexOf(murderWeapon);
      const locationRow = locationOrder.indexOf(murderLocation);
      if (weaponRow !== locationRow) continue;
      const assignment: LogicAssignment = weaponOrder.map((weapon, suspect) => ({
        weapon,
        location: locationOrder[suspect],
      }));
      if (clues.every((clue) => clue.test(assignment))) count += 1;
    }
  }
  return count;
}

type CandidateClue = Omit<LogicClue, "id"> & { key: string };

function buildClues(
  suspects: string[],
  weapons: LogicWeapon[],
  locations: string[],
  assignment: LogicAssignment,
  killer: number,
  random: () => number,
  minimumClues: number
): { clues: LogicClue[]; murderWeapon: number; murderLocation: number } | null {
  const murderWeapon = assignment[killer].weapon;
  const murderLocation = assignment[killer].location;
  const candidates: CandidateClue[] = [];
  const add = (key: string, kind: LogicClueKind, text: string, test: (value: LogicAssignment) => boolean) => {
    if (candidates.some((candidate) => candidate.text === text)) return;
    candidates.push({ key, kind, text, test });
  };

  add("direct-weapon", "evidence", `The murder weapon was ${weapons[murderWeapon].name.toLowerCase()}.`, () => true);
  add("direct-location", "evidence", `The body was found in ${locations[murderLocation].toLowerCase()}.`, () => true);

  suspects.forEach((suspect, suspectIndex) => {
    const weapon = assignment[suspectIndex].weapon;
    const location = assignment[suspectIndex].location;
    add(
      `positive-suspect-weapon-${suspectIndex}`,
      "positive",
      `${suspect} was seen with ${weapons[weapon].name.toLowerCase()}.`,
      (value) => value[suspectIndex].weapon === weapon
    );
    add(
      `positive-suspect-location-${suspectIndex}`,
      "positive",
      `${suspect} was in ${locations[location].toLowerCase()}.`,
      (value) => value[suspectIndex].location === location
    );
  });

  suspects.forEach((suspect, suspectIndex) => {
    const weapon = assignment[suspectIndex].weapon;
    const location = assignment[suspectIndex].location;
    weapons.forEach((_, weaponIndex) => {
      if (weaponIndex === weapon) return;
      add(
        `negative-suspect-weapon-${suspectIndex}-${weaponIndex}`,
        "negative",
        `${suspect} never touched ${weapons[weaponIndex].name.toLowerCase()}.`,
        (value) => value[suspectIndex].weapon !== weaponIndex
      );
    });
    locations.forEach((_, locationIndex) => {
      if (locationIndex === location) return;
      add(
        `negative-suspect-location-${suspectIndex}-${locationIndex}`,
        "negative",
        `${suspect} was not in ${locations[locationIndex].toLowerCase()}.`,
        (value) => value[suspectIndex].location !== locationIndex
      );
    });
  });

  suspects.forEach((_, suspectIndex) => {
    const weapon = assignment[suspectIndex].weapon;
    const location = assignment[suspectIndex].location;
    add(
      `weapon-location-${suspectIndex}`,
      "relation",
      `${weapons[weapon].name} was found in ${locations[location].toLowerCase()}.`,
      (value) => value.some((row) => row.weapon === weapon && row.location === location)
    );
    locations.forEach((_, locationIndex) => {
      if (locationIndex === location) return;
      add(
        `negative-weapon-location-${suspectIndex}-${locationIndex}`,
        "relation",
        `${weapons[weapon].name} was not found in ${locations[locationIndex].toLowerCase()}.`,
        (value) => !value.some((row) => row.weapon === weapon && row.location === locationIndex)
      );
    });
  });

  const selected: LogicClue[] = [];
  const direct = candidates.filter((candidate) => candidate.kind === "evidence");
  direct.forEach((candidate) => selected.push({ ...candidate, id: candidate.key }));
  let count = countSolutions(suspects, weapons, locations, selected, murderWeapon, murderLocation);
  const pool = candidates.filter((candidate) => candidate.kind !== "evidence");
  const used = new Set<string>();
  while (count > 1 && selected.length < 12) {
    let best: CandidateClue | null = null;
    let bestCount = count;
    for (const candidate of shuffled(pool, random)) {
      if (used.has(candidate.key)) continue;
      const trial = [...selected, { ...candidate, id: candidate.key }];
      const next = countSolutions(suspects, weapons, locations, trial, murderWeapon, murderLocation);
      if (next < bestCount) {
        best = candidate;
        bestCount = next;
      }
    }
    if (!best) return null;
    selected.push({ ...best, id: best.key });
    used.add(best.key);
    count = bestCount;
  }
  while (selected.length < Math.max(5, minimumClues)) {
    const candidate = shuffled(pool, random).find((item) => !used.has(item.key));
    if (!candidate) break;
    selected.push({ ...candidate, id: candidate.key });
    used.add(candidate.key);
  }
  if (count !== 1) return null;

  return {
    clues: selected.map((clue, index) => ({ ...clue, id: `clue-${index + 1}` })),
    murderWeapon,
    murderLocation,
  };
}

function generateCase(seed: number, caseIndex: number, minimumClues: number): LogicGridCase {
  const random = randomFor(seed);
  const suspectPool = shuffled(SUSPECTS, random).slice(0, 5);
  const weaponPool = shuffled(WEAPONS, random).slice(0, 5);
  const locationPool = shuffled(LOCATIONS, random).slice(0, 5);
  const weaponOrder = shuffled([0, 1, 2, 3, 4], random);
  const locationOrder = shuffled([0, 1, 2, 3, 4], random);
  const killer = Math.floor(random() * 5) % 5;
  const assignment: LogicAssignment = weaponOrder.map((weapon, suspect) => ({
    weapon,
    location: locationOrder[suspect],
  }));

  const selected = buildClues(suspectPool, weaponPool, locationPool, assignment, killer, random, minimumClues);
  if (!selected) throw new Error("Could not build a unique logic-grid case.");
  const finalClues = selected.clues;
  const solutions = countSolutions(
    suspectPool,
    weaponPool,
    locationPool,
    finalClues,
    selected.murderWeapon,
    selected.murderLocation
  );
  if (solutions !== 1) throw new Error("Logic-grid case is not unique.");

  return {
    id: `logic-case-${seed}-${caseIndex}`,
    number: caseIndex,
    title: TITLES[Math.floor(random() * TITLES.length) % TITLES.length],
    subtitle: pick(SUBTITLES, random),
    story:
      "A body was found behind a locked door. Five guests are still in the house, each carrying a different weapon and each with a different room to explain. Match the suspects to the weapons and rooms, then name the killer, the weapon and the scene.",
    suspects: suspectPool,
    weapons: weaponPool,
    locations: locationPool,
    clues: finalClues,
    solution: {
      suspect: killer,
      weapon: selected.murderWeapon,
      location: selected.murderLocation,
    },
    seed,
    quality: { valid: true, solutions },
  };
}

export function verifyLogicGridCase(item: LogicGridCase): number {
  return countSolutions(
    item.suspects,
    item.weapons,
    item.locations,
    item.clues,
    item.solution.weapon,
    item.solution.location
  );
}


export function generateLogicGridBook(settings: LogicGridSettings): LogicGridBook {
  const count = Math.max(1, Math.min(40, Math.round(settings.caseCount)));
  const clues = Math.max(5, Math.min(10, Math.round(settings.clueCount)));
  const cases: LogicGridCase[] = [];
  for (let index = 0; index < count; index += 1) {
    let item: LogicGridCase | null = null;
    for (let attempt = 0; attempt < 80 && !item; attempt += 1) {
      try {
        item = generateCase(hashSeed(`${settings.seed}-logic-${index}-${attempt}`), index + 1, clues);
      } catch {
        item = null;
      }
    }
    if (!item) throw new Error(`Could not generate case ${index + 1}. Try a different seed.`);
    cases.push(item);
  }

  return {
    id: `logic-book-${settings.seed}`,
    title: settings.title || "The Logic Grid Mystery Book",
    subtitle: settings.subtitle,
    author: settings.author,
    cases,
    settings: { ...settings, caseCount: count, clueCount: clues },
    createdAt: new Date().toISOString(),
    quality: {
      valid: cases.every((item) => item.quality.valid),
      solutions: cases.reduce((total, item) => total + item.quality.solutions, 0),
      totalClues: cases.reduce((total, item) => total + item.clues.length, 0),
    },
  };
}
