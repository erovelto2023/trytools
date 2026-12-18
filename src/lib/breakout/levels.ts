export type BrickKind =
  | "glass"
  | "crystal"
  | "ember"
  | "mystery"
  | "obsidian"
  | "float"
  | "splitter"
  | "frost"
  | "spring"
  | "solar"
  | "steel"
  | "mover"
  | "boss";

export type LevelCell = { kind: BrickKind; col: number; row: number };

export const LEVEL_COUNT = 5;
export const COLS = 11;

const TAU = Math.PI * 2;

type Rng = () => number;

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

/** Small seeded random generator, so a seed always gives the same board. */
function makeRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rng: Rng, low: number, high: number): number {
  return low + Math.floor(rng() * (high - low + 1));
}

function pickOne<T>(rng: Rng, list: T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function shuffle<T>(rng: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const KIND_POOLS: Record<number, { kind: BrickKind; weight: number }[]> = {
  1: [
    { kind: "glass", weight: 72 },
    { kind: "crystal", weight: 18 },
    { kind: "mystery", weight: 6 },
  ],
  2: [
    { kind: "glass", weight: 46 },
    { kind: "crystal", weight: 18 },
    { kind: "frost", weight: 12 },
    { kind: "ember", weight: 12 },
    { kind: "mystery", weight: 6 },
  ],
  3: [
    { kind: "glass", weight: 38 },
    { kind: "crystal", weight: 16 },
    { kind: "ember", weight: 10 },
    { kind: "frost", weight: 9 },
    { kind: "splitter", weight: 12 },
    { kind: "spring", weight: 10 },
    { kind: "mystery", weight: 5 },
  ],
  4: [
    { kind: "glass", weight: 31 },
    { kind: "crystal", weight: 15 },
    { kind: "ember", weight: 9 },
    { kind: "frost", weight: 8 },
    { kind: "splitter", weight: 10 },
    { kind: "spring", weight: 9 },
    { kind: "obsidian", weight: 8 },
    { kind: "solar", weight: 7 },
    { kind: "mystery", weight: 4 },
  ],
  5: [
    { kind: "glass", weight: 25 },
    { kind: "crystal", weight: 14 },
    { kind: "ember", weight: 10 },
    { kind: "frost", weight: 8 },
    { kind: "splitter", weight: 11 },
    { kind: "spring", weight: 9 },
    { kind: "obsidian", weight: 9 },
    { kind: "solar", weight: 8 },
    { kind: "mystery", weight: 5 },
  ],
};

/** 0 to 4: five ways to grow a brick shape. */
function makeMask(style: number, rows: number, rng: Rng): boolean[][] {
  const grid = Array.from({ length: rows }, () => Array<boolean>(COLS).fill(false));

  switch (style) {
    case 0: {
      const rowChance = 0.72 + rng() * 0.28;
      const gapChance = 0.14 + rng() * 0.14;
      for (let row = 0; row < rows; row++) {
        if (rng() > rowChance) continue;
        for (let col = 0; col < COLS; col++) {
          if (rng() > gapChance) grid[row][col] = true;
        }
      }
      break;
    }
    case 1: {
      const phase = rng() * TAU;
      const freq = 0.5 + rng() * 0.5;
      const base = rows - 2 - Math.floor(rng() * 2);
      const amp = 1.2 + rng() * 1.2;
      for (let col = 0; col < COLS; col++) {
        const height = clamp(
          Math.round(base + Math.sin(col * freq + phase) * amp + (rng() - 0.5) * 0.8),
          1,
          rows
        );
        for (let row = 0; row < height; row++) {
          if (row === 0 || row === height - 1 || rng() > 0.12) grid[row][col] = true;
        }
      }
      break;
    }
    case 2: {
      const cy = (rows - 1) / 2 + (rng() - 0.5) * 0.8;
      const rx = 3.4 + rng() * 2.2;
      const ry = rows / 2 + 0.4;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < COLS; col++) {
          const dx = (col - (COLS - 1) / 2) / rx;
          const dy = (row - cy) / ry;
          if (dx * dx + dy * dy <= 1 && rng() > 0.1) grid[row][col] = true;
        }
      }
      break;
    }
    case 3: {
      const step = pickOne(rng, [2, 3]);
      const offset = randomInt(rng, 0, step - 1);
      const top = randomInt(rng, 0, 1);
      const trim = randomInt(rng, 0, 2);
      for (let col = 0; col < COLS; col++) {
        if (col % step !== offset) continue;
        for (let row = top; row < rows - trim; row++) grid[row][col] = true;
      }
      const bridges = randomInt(rng, 2, 3);
      for (let i = 0; i < bridges; i++) {
        const row = randomInt(rng, 1, rows - 2);
        const col = randomInt(rng, 1, COLS - 2);
        grid[row][col] = true;
        if (rng() < 0.6) grid[row][col - 1] = true;
        if (rng() < 0.6) grid[row][col + 1] = true;
      }
      break;
    }
    default: {
      const target = Math.round(rows * COLS * (0.38 + rng() * 0.14));
      let filled = 0;
      let attempts = 0;
      while (filled < target && attempts < 300) {
        attempts++;
        let row = randomInt(rng, 0, rows - 1);
        let col = randomInt(rng, 0, COLS - 1);
        if (grid[row][col]) continue;
        const size = randomInt(rng, 1, 3);
        for (let k = 0; k < size && filled < target; k++) {
          if (!grid[row][col]) {
            grid[row][col] = true;
            filled++;
          }
          row = clamp(row + randomInt(rng, -1, 1), 0, rows - 1);
          col = clamp(col + randomInt(rng, -1, 1), 0, COLS - 1);
        }
      }
      break;
    }
  }

  return grid;
}

function pickWeighted(rng: Rng, pool: { kind: BrickKind; weight: number }[]): BrickKind {
  const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = rng() * total;
  for (const entry of pool) {
    roll -= entry.weight;
    if (roll <= 0) return entry.kind;
  }
  return pool[0].kind;
}

function requiredKinds(level: number, rng: Rng): BrickKind[] {
  const prog = Math.min(level, LEVEL_COUNT);
  const extra = Math.max(0, level - LEVEL_COUNT);
  const out: BrickKind[] = [];
  const add = (kind: BrickKind, count: number) => {
    for (let i = 0; i < count; i++) out.push(kind);
  };
  add("mystery", 2);
  add("crystal", 2);
  if (prog >= 2) {
    add("ember", 2 + Math.floor(rng() * 2));
    add("frost", 1 + Math.floor(rng() * 2));
  }
  if (prog >= 3) {
    add("splitter", 1 + Math.floor(rng() * 2));
    add("spring", 1 + Math.floor(rng() * 2));
    add("steel", 2 + Math.min(2, Math.floor(extra / 4)));
  }
  if (prog >= 4) {
    add("obsidian", 2);
    add("solar", 2);
  }
  if (prog >= 5) {
    add("boss", 1 + (extra >= 4 ? 1 : 0));
  }
  return out;
}

/** Picks cells that hold bricks, then gives each one a kind. */
function fillKinds(
  level: number,
  rows: number,
  mask: boolean[][],
  rng: Rng
): (BrickKind | null)[][] | null {
  const grid: (BrickKind | null)[][] = mask.map((row) =>
    row.map((filled) => (filled ? "glass" : null))
  );

  const cellList: [number, number][] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < COLS; col++) {
      if (grid[row][col]) cellList.push([row, col]);
    }
  }
  shuffle(rng, cellList);

  // Floating and sliding bricks move sideways, so keep their side cells clear.
  const placeMoving = (kind: "float" | "mover", target: number): number => {
    let placed = 0;
    for (const [row, col] of cellList) {
      if (placed >= target) break;
      if (grid[row][col] !== "glass") continue;
      const left = col > 0 ? grid[row][col - 1] : null;
      const right = col < COLS - 1 ? grid[row][col + 1] : null;
      if (left === "float" || left === "mover" || right === "float" || right === "mover") {
        continue;
      }
      if (col > 0) grid[row][col - 1] = null;
      if (col < COLS - 1) grid[row][col + 1] = null;
      grid[row][col] = kind;
      placed++;
    }
    return placed;
  };

  const floatTarget = 2 + Math.floor(rng() * 3);
  const extra = Math.max(0, level - LEVEL_COUNT);
  const moverTarget =
    level >= 4 ? Math.min(4, 1 + Math.floor(rng() * 2) + Math.min(2, Math.floor(extra / 2))) : 0;
  const floats = placeMoving("float", floatTarget);
  const movers = placeMoving("mover", moverTarget);
  if (floats < 2 || (level >= 4 && movers < 1)) return null;

  const normalCells: [number, number][] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < COLS; col++) {
      if (grid[row][col] && grid[row][col] !== "float" && grid[row][col] !== "mover") {
        normalCells.push([row, col]);
      }
    }
  }

  const specials = shuffle(rng, requiredKinds(level, rng));
  if (normalCells.length < specials.length + 6) return null;
  const pool = KIND_POOLS[Math.min(level, LEVEL_COUNT)];
  shuffle(rng, normalCells);

  for (const kind of specials) {
    const [row, col] = normalCells.pop()!;
    grid[row][col] = kind;
  }
  for (const [row, col] of normalCells) {
    grid[row][col] = pickWeighted(rng, pool);
  }
  return grid;
}

function countBricks(grid: (BrickKind | null)[][]): number {
  let count = 0;
  for (const row of grid) for (const cell of row) if (cell) count++;
  return count;
}

/** Builds a fresh random brick puzzle for one level. The same seed gives the same board. */
export function generateLevelCells(level: number, seed: number): LevelCell[] {
  const safeLevel = Math.max(1, Math.floor(level));
  const rows = safeLevel <= 2 ? 5 : 6;
  const rng = makeRng(seed ^ Math.imul(safeLevel, 0x9e3779b1));

  let best: (BrickKind | null)[][] | null = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const style = attempt < 5 ? attempt : randomInt(rng, 0, 4);
    const grid = fillKinds(safeLevel, rows, makeMask(style, rows, rng), rng);
    if (!grid) continue;
    const count = countBricks(grid);
    if (count >= 26) return toCells(grid);
    if (!best || count > countBricks(best)) best = grid;
  }

  if (best) return toCells(best);
  const full = Array.from({ length: rows }, () => Array<boolean>(COLS).fill(true));
  const grid = fillKinds(safeLevel, rows, full, rng);
  return grid ? toCells(grid) : [];
}

function toCells(grid: (BrickKind | null)[][]): LevelCell[] {
  const cells: LevelCell[] = [];
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row].length; col++) {
      const kind = grid[row][col];
      if (kind) cells.push({ kind, col, row });
    }
  }
  return cells;
}
