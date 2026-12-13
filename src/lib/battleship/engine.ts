/**
 * Rules for two-player battleship. Ten fleets share one set of rules, each
 * with a small change: a scan, a broadside, or an extra shot after a sink.
 *
 * The server keeps the full state. battleView() builds what one player may
 * see, and it never shows an enemy ship that is still afloat.
 */

export type VariantId =
  | "classic"
  | "starship"
  | "pirate"
  | "blitz"
  | "arcane"
  | "coldwar"
  | "viking"
  | "ghost"
  | "alien"
  | "kraken";

export type Variant = {
  id: VariantId;
  name: string;
  tagline: string;
  description: string;
  size: number;
  fleet: { id: string; name: string; length: number }[];
  /** True when sinking a ship gives the same player another shot. */
  sinkBonus: boolean;
  special: "scan" | "broadside" | null;
  /** The board colour for this sea, as a hex value. */
  accent: string;
  /** What the special action is called here, such as "Scry" or "Salvo". */
  specialName: string;
  /** The one extra rule of this sea, or null for none. */
  rule: BattleRule;
  /** The name of that rule, such as "Shield". */
  ruleName: string;
  /** One plain line on what the rule does. */
  ruleNote: string;
};

/** The extra rules a sea can have on top of the special action. */
export type BattleRule = "shield" | "fireball" | "repair" | "revive" | null;

export type BattleColour = "w" | "b";

export type BattleShip = { id: string; name: string; length: number; cells: number[] };

export type BattleSide = {
  ships: BattleShip[];
  /** Shots the enemy fired at this fleet. */
  shots: Record<number, "hit" | "miss">;
  ready: boolean;
  specialUsed: boolean;
  /** Scan reports the player made: centre square and ship cells found. */
  scans: { centre: number; count: number }[];
  /** True while the shield still blocks the first hit. */
  shield: boolean;
  /** True once a fireball or a repair is spent. */
  ruleUsed: boolean;
  /** True once the ghost has raised the first lost ship. */
  revived: boolean;
};

export type BattleState = {
  variant: VariantId;
  size: number;
  turn: BattleColour;
  w: BattleSide;
  b: BattleSide;
};

export type BattleView = {
  variant: Variant;
  phase: "placing" | "battle" | "finished";
  yourTurn: boolean;
  ready: boolean;
  opponentReady: boolean;
  yourFleet: { id: string; name: string; length: number; cells: number[]; sunk: boolean }[];
  /** Shots on your fleet. */
  incoming: Record<number, "hit" | "miss">;
  /** Your shots at the enemy grid. */
  shots: Record<number, "hit" | "miss">;
  enemySunk: { id: string; name: string; cells: number[] }[];
  /** Enemy ships that are still afloat. */
  enemyRemaining: number;
  special: { kind: "scan" | "broadside" | null; used: boolean };
  scans: { centre: number; count: number }[];
  /** The extra rule of this sea, if any. */
  rule: BattleRule;
  ruleName: string;
  ruleNote: string;
  /** True when your fireball or repair is spent. */
  ruleUsed: boolean;
  /** True while your shield still blocks the first hit. */
  shield: boolean;
  /** True while the other side still has a shield. */
  opponentShield: boolean;
  line: string;
};

const CLASSIC_FLEET = [
  { id: "carrier", name: "Carrier", length: 5 },
  { id: "battleship", name: "Battleship", length: 4 },
  { id: "cruiser", name: "Cruiser", length: 3 },
  { id: "submarine", name: "Submarine", length: 3 },
  { id: "destroyer", name: "Destroyer", length: 2 },
];

const STAR_FLEET = [
  { id: "dreadnought", name: "Star Dreadnought", length: 5 },
  { id: "battlecruiser", name: "Battlecruiser", length: 4 },
  { id: "corvette", name: "Corvette", length: 3 },
  { id: "frigate", name: "Frigate", length: 3 },
  { id: "interceptor", name: "Interceptor", length: 2 },
];

const PIRATE_FLEET = [
  { id: "galleon", name: "Galleon", length: 5 },
  { id: "frigate", name: "Frigate", length: 4 },
  { id: "brigantine", name: "Brigantine", length: 3 },
  { id: "sloop", name: "Sloop", length: 3 },
  { id: "dinghy", name: "Dinghy", length: 2 },
];

const BLITZ_FLEET = [
  { id: "cruiser", name: "Cruiser", length: 4 },
  { id: "frigate", name: "Frigate", length: 3 },
  { id: "gunboat", name: "Gunboat", length: 3 },
  { id: "scout", name: "Scout", length: 2 },
];

const ARCANE_FLEET = [
  { id: "dragon", name: "Dragon", length: 5 },
  { id: "troll", name: "Troll", length: 4 },
  { id: "warlock", name: "Warlock", length: 3 },
  { id: "imps", name: "Imp swarm", length: 3 },
  { id: "golem", name: "Golem", length: 2 },
];

const COLD_WAR_FLEET = [
  { id: "supercarrier", name: "Supercarrier", length: 5 },
  { id: "missile-cruiser", name: "Missile cruiser", length: 4 },
  { id: "hunter-sub", name: "Hunter submarine", length: 3 },
  { id: "destroyer", name: "Destroyer", length: 3 },
  { id: "patrol-boat", name: "Patrol boat", length: 2 },
];

const VIKING_FLEET = [
  { id: "longship", name: "Longship", length: 5 },
  { id: "drakkar", name: "Drakkar", length: 4 },
  { id: "knarr", name: "Knarr", length: 3 },
  { id: "snekkja", name: "Snekkja", length: 3 },
  { id: "faering", name: "Faering", length: 2 },
];

const GHOST_FLEET = [
  { id: "ghost-galleon", name: "Ghost galleon", length: 5 },
  { id: "phantom-frigate", name: "Phantom frigate", length: 4 },
  { id: "wraith-sloop", name: "Wraith sloop", length: 3 },
  { id: "bone-cutter", name: "Bone cutter", length: 3 },
  { id: "spectre-skiff", name: "Spectre skiff", length: 2 },
];

const ALIEN_FLEET = [
  { id: "mothership", name: "Mothership", length: 4 },
  { id: "pod-cruiser", name: "Pod cruiser", length: 3 },
  { id: "drone", name: "Drone", length: 2 },
  { id: "spore", name: "Spore", length: 2 },
];

const KRAKEN_FLEET = [
  { id: "kraken", name: "Kraken", length: 4 },
  { id: "leviathan", name: "Leviathan", length: 3 },
  { id: "sea-serpent", name: "Sea serpent", length: 3 },
  { id: "shoal", name: "Shoal", length: 2 },
];

export const VARIANTS: Variant[] = [
  {
    id: "classic",
    name: "Classic fleet",
    tagline: "The game you know",
    description:
      "A 10 by 10 sea and the five ships from the box: carrier, battleship, cruiser, submarine and destroyer. One shot each turn, no extras.",
    size: 10,
    fleet: CLASSIC_FLEET,
    sinkBonus: false,
    special: null,
    accent: "#2563eb",
    specialName: "",
    rule: null,
    ruleName: "",
    ruleNote: "",
  },
  {
    id: "starship",
    name: "Star Battle",
    tagline: "Sensors and shields",
    description:
      "A 10 by 10 sector with five starships of our own design. Each captain has one scan: pick a centre and learn how many enemy ship squares sit in the 3 by 3 area around it. The scan does not use your shot. Each fleet also has a shield, which stops the first hit on it, once. The square stays open, so fire at it again.",
    size: 10,
    fleet: STAR_FLEET,
    sinkBonus: false,
    special: "scan",
    accent: "#7c3aed",
    specialName: "Scan",
    rule: "shield",
    ruleName: "Shield",
    ruleNote: "Your shield stops the first hit on your fleet, once. The square stays open, so fire there again.",
  },
  {
    id: "pirate",
    name: "Pirate fleet",
    tagline: "Fire the whole broadside",
    description:
      "A 9 by 9 sea with pirate ships. Each captain has one broadside: fire at a whole row or a whole column at once. It costs your turn and the extra shot is gone.",
    size: 9,
    fleet: PIRATE_FLEET,
    sinkBonus: false,
    special: "broadside",
    accent: "#0f766e",
    specialName: "Broadside",
    rule: null,
    ruleName: "",
    ruleNote: "",
  },
  {
    id: "blitz",
    name: "Fast battle",
    tagline: "Sink one, shoot again",
    description:
      "An 8 by 8 sea with four ships. When you sink a ship you fire again straight away, so a good run can end the game fast.",
    size: 8,
    fleet: BLITZ_FLEET,
    sinkBonus: true,
    special: null,
    accent: "#ea580c",
    specialName: "",
    rule: null,
    ruleName: "",
    ruleNote: "",
  },
  {
    id: "arcane",
    name: "Wizards and warlocks",
    tagline: "Scry, then strike",
    description:
      "A 10 by 10 field of mud and magic. Your host is a dragon, a troll, a warlock, a swarm of imps and a golem. Each side has one scry: pick a square and learn how many enemy squares sit in the 3 by 3 area around it. The scry does not use your shot. Each side also has one fireball: it hits a centre square and the four squares beside it, and it uses your turn.",
    size: 10,
    fleet: ARCANE_FLEET,
    sinkBonus: false,
    special: "scan",
    accent: "#a21caf",
    specialName: "Scry",
    rule: "fireball",
    ruleName: "Fireball",
    ruleNote: "One fireball hits a centre square and the four beside it, and it uses your turn.",
  },
  {
    id: "coldwar",
    name: "Cold War fleets",
    tagline: "Two powers, one sea",
    description:
      "A 10 by 10 sea in a cold war between two big powers, with no real country on the map. The fleets are a supercarrier, a missile cruiser, a hunter submarine, a destroyer and a patrol boat. Each side has one salvo: fire a whole row or a whole column at once, and it costs your turn. Each side also has one repair, which clears a hit on its own fleet and uses its turn.",
    size: 10,
    fleet: COLD_WAR_FLEET,
    sinkBonus: false,
    special: "broadside",
    accent: "#b91c1c",
    specialName: "Salvo",
    rule: "repair",
    ruleName: "Repair",
    ruleNote: "One repair clears a hit on your own fleet, and it uses your turn.",
  },
  {
    id: "viking",
    name: "Viking raid",
    tagline: "Scout the coast",
    description:
      "A 9 by 9 cold northern sea. Your fleet is a longship, a drakkar, a knarr, a snekkja and a faering. Each side has one scout: pick a square and learn how many enemy squares sit in the 3 by 3 area around it. The scout does not use your shot.",
    size: 9,
    fleet: VIKING_FLEET,
    sinkBonus: false,
    special: "scan",
    accent: "#0369a1",
    specialName: "Scout",
    rule: null,
    ruleName: "",
    ruleNote: "",
  },
  {
    id: "ghost",
    name: "Ghost fleet",
    tagline: "Sink one, sail again",
    description:
      "A 9 by 9 sea of fog and old wrecks. Your ships are a ghost galleon, a phantom frigate, a wraith sloop, a bone cutter and a spectre skiff. When you sink a ship you fire again straight away. The first ship a fleet loses also comes back once, with its hits cleared.",
    size: 9,
    fleet: GHOST_FLEET,
    sinkBonus: true,
    special: null,
    accent: "#475569",
    specialName: "",
    rule: "revive",
    ruleName: "Ghost raise",
    ruleNote: "The first ship you lose comes back once, with its hits cleared.",
  },
  {
    id: "alien",
    name: "Alien swarm",
    tagline: "Probe the swarm",
    description:
      "An 8 by 8 sea under a strange sky. Your side is a mothership, a pod cruiser, a drone and a spore. Each side has one probe: pick a square and learn how many enemy squares sit in the 3 by 3 area around it. The probe does not use your shot.",
    size: 8,
    fleet: ALIEN_FLEET,
    sinkBonus: false,
    special: "scan",
    accent: "#65a30d",
    specialName: "Probe",
    rule: null,
    ruleName: "",
    ruleNote: "",
  },
  {
    id: "kraken",
    name: "Kraken hunt",
    tagline: "Hunt the deep",
    description:
      "An 8 by 8 deep sea full of big animals. Your side is a kraken, a leviathan, a sea serpent and a shoal of small beasts. Each side has one depth charge: fire a whole row or a whole column at once, and it costs your turn.",
    size: 8,
    fleet: KRAKEN_FLEET,
    sinkBonus: false,
    special: "broadside",
    accent: "#0891b2",
    specialName: "Depth charge",
    rule: null,
    ruleName: "",
    ruleNote: "",
  },
];

/** The variant for an id, or null for an unknown one. */
export function getVariant(id: string): Variant | null {
  const key = String(id ?? "")
    .trim()
    .toLowerCase();
  /* "starfleet" was the old id, so an old room still opens as Star Battle. */
  const wanted = key === "starfleet" ? "starship" : key;
  return VARIANTS.find((variant) => variant.id === wanted) ?? null;
}

function emptySide(variant: Variant): BattleSide {
  return {
    ships: [],
    shots: {},
    ready: false,
    specialUsed: false,
    scans: [],
    shield: variant.rule === "shield",
    ruleUsed: false,
    revived: false,
  };
}

/** A fresh game. An unknown variant falls back to the classic fleet. */
export function newBattle(variant: string): BattleState {
  const found = getVariant(variant) ?? VARIANTS[0];
  return { variant: found.id, size: found.size, turn: "w", w: emptySide(found), b: emptySide(found) };
}

/** The variant a saved game was made with. */
export function battleshipVariantOf(state: BattleState): Variant {
  return getVariant(state.variant) ?? VARIANTS[0];
}

function other(colour: BattleColour): BattleColour {
  return colour === "w" ? "b" : "w";
}

function cloneState(state: BattleState): BattleState {
  const side = (from: BattleSide): BattleSide => ({
    ships: from.ships.map((ship) => ({ ...ship, cells: [...ship.cells] })),
    shots: { ...from.shots },
    ready: from.ready,
    specialUsed: from.specialUsed,
    scans: from.scans.map((scan) => ({ ...scan })),
    shield: from.shield,
    ruleUsed: from.ruleUsed,
    revived: from.revived,
  });
  return { variant: state.variant, size: state.size, turn: state.turn, w: side(state.w), b: side(state.b) };
}

function isSunk(ship: BattleShip, shots: Record<number, "hit" | "miss">): boolean {
  return ship.cells.every((cell) => shots[cell] === "hit");
}

function fleetSunk(side: BattleSide): boolean {
  return side.ships.length > 0 && side.ships.every((ship) => isSunk(ship, side.shots));
}

function bothReady(state: BattleState): boolean {
  return state.w.ready && state.b.ready;
}

/**
 * Marks one shot on a fleet and applies the shield and the ghost raise. It
 * returns what the shot did, so a sink bonus can follow.
 */
function takeShot(
  side: BattleSide,
  square: number,
  variant: Variant
): { hit: boolean; sunk: boolean } {
  const ship = side.ships.find((item) => item.cells.includes(square)) ?? null;

  /* The shield stops the first hit and is spent. The square stays open, so a
     ship can always be sunk later. */
  if (ship && side.shield) {
    side.shield = false;
    return { hit: false, sunk: false };
  }

  side.shots[square] = ship ? "hit" : "miss";
  if (!ship) return { hit: false, sunk: false };

  if (!isSunk(ship, side.shots)) return { hit: true, sunk: false };

  /* The first ship a ghost fleet loses comes back, and its squares open again. */
  if (variant.rule === "revive" && !side.revived) {
    for (const cell of ship.cells) delete side.shots[cell];
    side.revived = true;
    return { hit: true, sunk: false };
  }

  return { hit: true, sunk: true };
}

export function battleOutcome(state: BattleState): {
  finished: boolean;
  winner: BattleColour | null;
  result: string;
} {
  if (!bothReady(state)) return { finished: false, winner: null, result: "" };

  const whiteDown = fleetSunk(state.w);
  const blackDown = fleetSunk(state.b);

  if (whiteDown && blackDown) {
    return { finished: true, winner: null, result: "Both fleets are sunk." };
  }
  if (blackDown) return { finished: true, winner: "w", result: "All enemy ships are sunk." };
  if (whiteDown) return { finished: true, winner: "b", result: "All enemy ships are sunk." };
  return { finished: false, winner: null, result: "" };
}

function whole(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

/**
 * Checks one action from one player and returns the next state. The state is
 * never changed in place.
 */
export function battleAction(
  state: BattleState,
  colour: BattleColour,
  action: unknown
): { ok: true; state: BattleState } | { ok: false; error: string } {
  const fail = (error: string) => ({ ok: false as const, error });

  if (!action || typeof action !== "object") return fail("Send an action.");
  const data = action as { type?: unknown; [key: string]: unknown };
  const next = cloneState(state);
  const variant = battleshipVariantOf(next);
  const mine = next[colour];
  const theirs = next[colour === "w" ? "b" : "w"];
  const outcome = battleOutcome(next);

  if (data.type === "place") {
    if (mine.ready) return fail("Your fleet is already placed.");

    const list = Array.isArray(data.ships) ? data.ships : null;
    if (!list) return fail("Send your ships.");
    if (list.length !== variant.fleet.length) return fail("Place every ship in the fleet.");

    const laid: { id: string; cells: number[] }[] = [];
    for (const raw of list) {
      if (!raw || typeof raw !== "object") return fail("One ship has no shape.");
      const item = raw as { id?: unknown; cells?: unknown };
      const id = String(item.id ?? "");
      if (laid.some((ship) => ship.id === id)) return fail("One ship is listed twice.");
      if (!Array.isArray(item.cells) || !item.cells.every((cell) => Number.isInteger(cell))) {
        return fail("A ship needs whole squares.");
      }
      laid.push({ id, cells: item.cells as number[] });
    }

    const space = next.size * next.size;
    const used = new Set<number>();
    const ships: BattleShip[] = [];

    for (const spec of variant.fleet) {
      const found = laid.find((ship) => ship.id === spec.id);
      if (!found) return fail(`Place the ${spec.name}.`);
      if (found.cells.length !== spec.length) return fail(`${spec.name} takes ${spec.length} squares.`);
      if (found.cells.some((cell) => cell < 0 || cell >= space)) return fail(`${spec.name} is off the board.`);
      if (new Set(found.cells).size !== found.cells.length) return fail(`${spec.name} cannot fold over itself.`);

      const rows = found.cells.map((cell) => Math.floor(cell / next.size));
      const cols = found.cells.map((cell) => cell % next.size);
      const oneRow = rows.every((row) => row === rows[0]);
      const oneCol = cols.every((col) => col === cols[0]);
      if (!oneRow && !oneCol) return fail(`${spec.name} must be in one line.`);

      const sorted = [...found.cells].sort((a, b) => a - b);
      const step = oneRow ? 1 : next.size;
      for (let index = 1; index < sorted.length; index += 1) {
        if (sorted[index] !== sorted[index - 1] + step) return fail(`${spec.name} must be in one line.`);
      }
      if (sorted.some((cell) => used.has(cell))) return fail("Ships cannot share a square.");
      sorted.forEach((cell) => used.add(cell));

      ships.push({ id: spec.id, name: spec.name, length: spec.length, cells: sorted });
    }

    mine.ships = ships;
    mine.ready = true;
    return { ok: true, state: next };
  }

  if (!bothReady(next)) return fail("Place your ships first.");
  if (outcome.finished) return fail("The game has ended.");

  if (data.type === "fire") {
    if (next.turn !== colour) return fail("Wait for your turn.");

    const square = whole(data.square);
    if (square === null || square < 0 || square >= next.size * next.size) {
      return fail("That square is not on the grid.");
    }
    if (theirs.shots[square]) return fail("That square was already fired at.");

    const shot = takeShot(theirs, square, variant);

    const bonus = variant.sinkBonus && shot.sunk;
    if (!bonus) next.turn = other(colour);
    return { ok: true, state: next };
  }

  if (data.type === "scan") {
    if (variant.special !== "scan") return fail("This fleet has no scan.");
    if (next.turn !== colour) return fail("Wait for your turn.");
    if (mine.specialUsed) return fail("The scan is already used.");

    const centre = whole(data.square);
    if (centre === null || centre < 0 || centre >= next.size * next.size) {
      return fail("That square is not on the grid.");
    }

    const row = Math.floor(centre / next.size);
    const col = centre % next.size;
    let count = 0;
    for (const ship of theirs.ships) {
      for (const cell of ship.cells) {
        const cellRow = Math.floor(cell / next.size);
        const cellCol = cell % next.size;
        if (Math.abs(cellRow - row) <= 1 && Math.abs(cellCol - col) <= 1) count += 1;
      }
    }

    mine.scans.push({ centre, count });
    mine.specialUsed = true;
    /* The scan does not use the shot. */
    return { ok: true, state: next };
  }

  if (data.type === "broadside") {
    if (variant.special !== "broadside") return fail("This fleet has no broadside.");
    if (next.turn !== colour) return fail("Wait for your turn.");
    if (mine.specialUsed) return fail("The broadside is already used.");

    const index = whole(data.index);
    if (index === null || index < 0 || index >= next.size) return fail("That line is not on the grid.");
    const axis = data.axis === "col" ? "col" : data.axis === "row" ? "row" : "";
    if (!axis) return fail("Choose a row or a column.");

    const squares: number[] = [];
    for (let step = 0; step < next.size; step += 1) {
      squares.push(axis === "row" ? index * next.size + step : step * next.size + index);
    }

    const open = squares.filter((square) => !theirs.shots[square]);
    if (open.length === 0) return fail("Every square there was already fired at.");

    let sankOne = false;
    for (const square of open) {
      if (takeShot(theirs, square, variant).sunk) sankOne = true;
    }

    mine.specialUsed = true;
    if (!(variant.sinkBonus && sankOne)) next.turn = other(colour);
    return { ok: true, state: next };
  }

  if (data.type === "fireball") {
    if (variant.rule !== "fireball") return fail("This sea has no fireball.");
    if (next.turn !== colour) return fail("Wait for your turn.");
    if (mine.ruleUsed) return fail("The fireball is already used.");

    const centre = whole(data.square);
    if (centre === null || centre < 0 || centre >= next.size * next.size) {
      return fail("That square is not on the grid.");
    }

    const row = Math.floor(centre / next.size);
    const col = centre % next.size;
    const squares = [centre];
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      const nextRow = row + dr;
      const nextCol = col + dc;
      if (nextRow < 0 || nextRow >= next.size || nextCol < 0 || nextCol >= next.size) continue;
      squares.push(nextRow * next.size + nextCol);
    }

    const open = squares.filter((square) => !theirs.shots[square]);
    if (open.length === 0) return fail("Every square there was already fired at.");

    let sankOne = false;
    for (const square of open) {
      if (takeShot(theirs, square, variant).sunk) sankOne = true;
    }

    mine.ruleUsed = true;
    if (!(variant.sinkBonus && sankOne)) next.turn = other(colour);
    return { ok: true, state: next };
  }

  if (data.type === "repair") {
    if (variant.rule !== "repair") return fail("This sea has no repair.");
    if (next.turn !== colour) return fail("Wait for your turn.");
    if (mine.ruleUsed) return fail("The repair is already used.");

    const square = whole(data.square);
    if (square === null || square < 0 || square >= next.size * next.size) {
      return fail("That square is not on the grid.");
    }
    if (mine.shots[square] !== "hit") return fail("Repair works on a hit on your own fleet.");

    /* The square opens again, so the other side can hit it once more. */
    delete mine.shots[square];
    mine.ruleUsed = true;
    next.turn = other(colour);
    return { ok: true, state: next };
  }

  return fail("That action is not known.");
}

/** What one player may see. Enemy ships appear only once they are sunk. */
export function battleView(
  state: BattleState,
  viewer: BattleColour,
  names: { w: string; b: string }
): BattleView {
  const variant = battleshipVariantOf(state);
  const mine = state[viewer];
  const theirs = state[viewer === "w" ? "b" : "w"];
  const outcome = battleOutcome(state);

  const phase: BattleView["phase"] = outcome.finished
    ? "finished"
    : bothReady(state)
      ? "battle"
      : "placing";

  const yourFleet = mine.ships.map((ship) => ({
    id: ship.id,
    name: ship.name,
    length: ship.length,
    cells: [...ship.cells],
    sunk: isSunk(ship, mine.shots),
  }));

  const enemySunk = theirs.ships
    .filter((ship) => isSunk(ship, theirs.shots))
    .map((ship) => ({ id: ship.id, name: ship.name, cells: [...ship.cells] }));

  const enemyRemaining = theirs.ships.length
    ? theirs.ships.filter((ship) => !isSunk(ship, theirs.shots)).length
    : variant.fleet.length;

  let line: string;
  if (outcome.finished) {
    line =
      outcome.winner === null
        ? "Both fleets are sunk."
        : outcome.winner === viewer
          ? "All enemy ships are sunk."
          : "Your fleet is sunk.";
  } else if (phase === "placing") {
    line = mine.ready ? "Waiting for the other player to place ships." : "Place your fleet.";
  } else {
    line = state.turn === viewer ? "Your shot." : "Waiting for their shot.";
  }

  /* The names are kept for the room line, not for the grid. */
  void names;

  return {
    variant,
    phase,
    yourTurn: phase === "battle" && state.turn === viewer,
    ready: mine.ready,
    opponentReady: theirs.ready,
    yourFleet,
    incoming: { ...mine.shots },
    shots: { ...theirs.shots },
    enemySunk,
    enemyRemaining,
    special: { kind: variant.special, used: mine.specialUsed },
    scans: mine.scans.map((scan) => ({ ...scan })),
    rule: variant.rule,
    ruleName: variant.ruleName,
    ruleNote: variant.ruleNote,
    ruleUsed: mine.ruleUsed,
    shield: mine.shield,
    opponentShield: theirs.shield,
    line,
  };
}

/** Plain data for the database. */
export function battleToSave(state: BattleState): unknown {
  return JSON.parse(JSON.stringify(state)) as unknown;
}

function readSide(value: unknown, variant: Variant): BattleSide | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as {
    ships?: unknown;
    shots?: unknown;
    ready?: unknown;
    specialUsed?: unknown;
    scans?: unknown;
    shield?: unknown;
    ruleUsed?: unknown;
    revived?: unknown;
  };
  if (!Array.isArray(raw.ships)) return null;
  if (typeof raw.ready !== "boolean") return null;
  if (typeof raw.specialUsed !== "boolean") return null;
  if (!Array.isArray(raw.scans)) return null;
  /* A stored empty map may be missing: the database drops empty objects. */
  const storedShots = raw.shots ?? {};
  if (typeof storedShots !== "object" || storedShots === null) return null;

  const space = variant.size * variant.size;
  const ships: BattleShip[] = [];
  const seen = new Set<string>();

  for (const item of raw.ships) {
    if (!item || typeof item !== "object") return null;
    const ship = item as { id?: unknown; cells?: unknown };
    /* An old room may name a ship that the fleet no longer has, so the
       position in the list stands in when the length still matches. */
    const spec =
      variant.fleet.find((known) => known.id === ship.id) ?? variant.fleet[ships.length];
    if (!spec || seen.has(spec.id)) return null;
    if (!Array.isArray(ship.cells) || ship.cells.length !== spec.length) return null;
    const cells = ship.cells as unknown[];
    if (!cells.every((cell) => Number.isInteger(cell) && (cell as number) >= 0 && (cell as number) < space)) {
      return null;
    }
    const list = cells as number[];
    if (new Set(list).size !== list.length) return null;
    seen.add(spec.id);
    ships.push({ id: spec.id, name: spec.name, length: spec.length, cells: [...list] });
  }

  /* A placed fleet is full; a fleet that is not placed is empty. */
  if (raw.ready && ships.length !== variant.fleet.length) return null;
  if (!raw.ready && ships.length !== 0) return null;

  const shots: Record<number, "hit" | "miss"> = {};
  for (const [key, mark] of Object.entries(storedShots as Record<string, unknown>)) {
    const square = Number(key);
    if (!Number.isInteger(square) || square < 0 || square >= space) return null;
    if (mark !== "hit" && mark !== "miss") return null;
    shots[square] = mark;
  }

  const scans: { centre: number; count: number }[] = [];
  for (const item of raw.scans) {
    if (!item || typeof item !== "object") return null;
    const scan = item as { centre?: unknown; count?: unknown };
    const centre = Number(scan.centre);
    const count = Number(scan.count);
    if (!Number.isInteger(centre) || centre < 0 || centre >= space) return null;
    if (!Number.isInteger(count) || count < 0 || count > 9) return null;
    scans.push({ centre, count });
  }

  /* An old save has no rule fields, so the variant gives them their start. */
  const shield = typeof raw.shield === "boolean" ? raw.shield : variant.rule === "shield";
  const ruleUsed = typeof raw.ruleUsed === "boolean" ? raw.ruleUsed : false;
  const revived = typeof raw.revived === "boolean" ? raw.revived : false;

  return { ships, shots, ready: raw.ready, specialUsed: raw.specialUsed, scans, shield, ruleUsed, revived };
}

/** Reads a saved game, or null when the data is not a real game. */
export function battleFromSave(value: unknown): BattleState | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as { variant?: unknown; size?: unknown; turn?: unknown; w?: unknown; b?: unknown };
  const variant = getVariant(String(raw.variant ?? ""));
  if (!variant) return null;
  if (raw.size !== variant.size) return null;
  if (raw.turn !== "w" && raw.turn !== "b") return null;

  const w = readSide(raw.w, variant);
  const b = readSide(raw.b, variant);
  if (!w || !b) return null;

  return { variant: variant.id, size: variant.size, turn: raw.turn, w, b };
}
