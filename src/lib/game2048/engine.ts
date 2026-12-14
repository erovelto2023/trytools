/**
 * 2048 rules.
 *
 * A move slides every tile to the far side, joins equal neighbours once and
 * adds the joined value to the score. A new tile appears after every move that
 * changes the board. The board is sixteen numbers in a row, so a save stays
 * small and a test needs no browser.
 */

export const SIZE = 4;
export const CELLS = SIZE * SIZE;
export const WIN_TILE = 2048;

export type Direction = "left" | "right" | "up" | "down";

export type GameState = {
  /** Sixteen values in a row, top row first. Zero is an empty cell. */
  grid: number[];
  score: number;
  moves: number;
  startedAt: number;
  /** True once a 2048 tile appears. The game goes on after that. */
  won: boolean;
  /** True once the player has closed the 2048 notice. */
  wonSeen: boolean;
  /** True when no cell is empty and no two neighbours are equal. */
  over: boolean;
};

export function emptyGrid(): number[] {
  return Array.from({ length: CELLS }, () => 0);
}

/** The highest tile on the board. */
export function maxTile(grid: number[]): number {
  let top = 0;
  for (const value of grid) {
    if (value > top) top = value;
  }
  return top;
}

/** Puts one new tile in an empty cell. Two comes nine times in ten. */
export function spawn(grid: number[], random: () => number = Math.random): number[] {
  const empty: number[] = [];
  grid.forEach((value, index) => {
    if (value === 0) empty.push(index);
  });
  if (empty.length === 0) return grid.slice();

  const pick = Math.min(empty.length - 1, Math.floor(random() * empty.length));
  const next = grid.slice();
  next[empty[pick]] = random() < 0.9 ? 2 : 4;
  return next;
}

export function newGame(random: () => number = Math.random, now = Date.now()): GameState {
  const first = spawn(spawn(emptyGrid(), random), random);
  return {
    grid: first,
    score: 0,
    moves: 0,
    startedAt: now,
    won: false,
    wonSeen: false,
    over: false,
  };
}

function collapse(line: number[]): { line: number[]; gained: number; moved: boolean } {
  const tiles = line.filter((value) => value !== 0);
  const out: number[] = [];
  let gained = 0;

  for (let index = 0; index < tiles.length; index += 1) {
    if (index + 1 < tiles.length && tiles[index] === tiles[index + 1]) {
      const joined = tiles[index] * 2;
      out.push(joined);
      gained += joined;
      index += 1;
    } else {
      out.push(tiles[index]);
    }
  }

  while (out.length < SIZE) out.push(0);

  return { line: out, gained, moved: out.some((value, index) => value !== line[index]) };
}

function lineAt(grid: number[], line: number, vertical: boolean): number[] {
  return Array.from({ length: SIZE }, (_, index) =>
    vertical ? grid[index * SIZE + line] : grid[line * SIZE + index]
  );
}

function writeLine(grid: number[], line: number, values: number[], vertical: boolean): void {
  values.forEach((value, index) => {
    if (vertical) grid[index * SIZE + line] = value;
    else grid[line * SIZE + index] = value;
  });
}

/** Slides the board one way. The tiles do not spawn from here. */
export function slide(grid: number[], direction: Direction): { grid: number[]; gained: number; moved: boolean } {
  const next = grid.slice();
  const vertical = direction === "up" || direction === "down";
  const backwards = direction === "right" || direction === "down";
  let gained = 0;
  let moved = false;

  for (let line = 0; line < SIZE; line += 1) {
    const values = lineAt(grid, line, vertical);
    const ordered = backwards ? values.slice().reverse() : values;
    const result = collapse(ordered);
    if (result.moved) moved = true;
    gained += result.gained;
    writeLine(next, line, backwards ? result.line.slice().reverse() : result.line, vertical);
  }

  return { grid: next, gained, moved };
}

/** True while at least one move is open. */
export function canMove(grid: number[]): boolean {
  if (grid.some((value) => value === 0)) return true;

  for (let row = 0; row < SIZE; row += 1) {
    for (let column = 0; column < SIZE; column += 1) {
      const value = grid[row * SIZE + column];
      if (column + 1 < SIZE && grid[row * SIZE + column + 1] === value) return true;
      if (row + 1 < SIZE && grid[(row + 1) * SIZE + column] === value) return true;
    }
  }

  return false;
}

/** Applies a move and spawns a tile. A move that changes nothing returns null. */
export function move(
  state: GameState,
  direction: Direction,
  random: () => number = Math.random
): GameState | null {
  const slid = slide(state.grid, direction);
  if (!slid.moved) return null;

  const grid = spawn(slid.grid, random);
  return {
    ...state,
    grid,
    score: state.score + slid.gained,
    moves: state.moves + 1,
    won: state.won || maxTile(grid) >= WIN_TILE,
    over: !canMove(grid),
  };
}

function isTile(value: unknown): value is number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) return false;
  if (value === 0) return true;
  if (value < 2 || value > 1 << 21) return false;
  return (value & (value - 1)) === 0;
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** Reads a saved game. A damaged or old save gives null, never a broken board. */
export function parseGame(raw: string | null): GameState | null {
  if (!raw) return null;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;

  if (!Array.isArray(record.grid) || record.grid.length !== CELLS) return null;
  if (!record.grid.every(isTile)) return null;
  if (!isCount(record.score) || !isCount(record.moves)) return null;
  if (typeof record.startedAt !== "number" || !Number.isFinite(record.startedAt)) return null;
  if (typeof record.won !== "boolean" || typeof record.over !== "boolean") return null;
  if (typeof record.wonSeen !== "boolean") return null;

  return {
    grid: record.grid.slice() as number[],
    score: record.score,
    moves: record.moves,
    startedAt: record.startedAt,
    won: record.won,
    wonSeen: record.wonSeen,
    over: record.over,
  };
}
