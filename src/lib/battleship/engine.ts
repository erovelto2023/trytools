/**
 * Rules for two-player battleship. Four fleets share one set of rules, each
 * with a small change: a scan, a broadside, or an extra shot after a sink.
 *
 * The server keeps the full state. battleView() builds what one player may
 * see, and it never shows an enemy ship that is still afloat.
 */

export type VariantId = "classic" | "starfleet" | "pirate" | "blitz";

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
};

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
  { id: "enterprise", name: "U.S.S. Enterprise", length: 5 },
  { id: "bird-of-prey", name: "Klingon Bird of Prey", length: 4 },
  { id: "warbird", name: "Warbird", length: 3 },
  { id: "runabout", name: "Runabout", length: 3 },
  { id: "shuttle", name: "Shuttle", length: 2 },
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
  },
  {
    id: "starfleet",
    name: "Star fleet",
    tagline: "Sensors and shields",
    description:
      "A 10 by 10 sector with Star Trek ships. Each captain has one scan: pick a centre and learn how many enemy ship squares sit in the 3 by 3 area around it. The scan does not use your shot.",
    size: 10,
    fleet: STAR_FLEET,
    sinkBonus: false,
    special: "scan",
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
  },
];

/** The variant for an id, or null for an unknown one. */
export function getVariant(id: string): Variant | null {
  const key = String(id ?? "")
    .trim()
    .toLowerCase();
  return VARIANTS.find((variant) => variant.id === key) ?? null;
}

function emptySide(): BattleSide {
  return { ships: [], shots: {}, ready: false, specialUsed: false, scans: [] };
}

/** A fresh game. An unknown variant falls back to the classic fleet. */
export function newBattle(variant: string): BattleState {
  const found = getVariant(variant) ?? VARIANTS[0];
  return { variant: found.id, size: found.size, turn: "w", w: emptySide(), b: emptySide() };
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

    const ship = theirs.ships.find((item) => item.cells.includes(square)) ?? null;
    theirs.shots[square] = ship ? "hit" : "miss";

    const bonus = variant.sinkBonus && ship !== null && isSunk(ship, theirs.shots);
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
      const ship = theirs.ships.find((item) => item.cells.includes(square)) ?? null;
      theirs.shots[square] = ship ? "hit" : "miss";
      if (ship && isSunk(ship, theirs.shots)) sankOne = true;
    }

    mine.specialUsed = true;
    if (!(variant.sinkBonus && sankOne)) next.turn = other(colour);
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
    const spec = variant.fleet.find((known) => known.id === ship.id);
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

  return { ships, shots, ready: raw.ready, specialUsed: raw.specialUsed, scans };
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
