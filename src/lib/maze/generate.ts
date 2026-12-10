/**
 * Maze generation for the Maze Maker.
 * A perfect maze comes from a depth-first carve. Braiding then opens some
 * dead ends, which makes the maze easier and adds loops. Every maze keeps a
 * route from the start to the finish.
 */

import { MAZE_SHAPES, findShape, resampleMask, shapeMask, type ShapeSource } from "./shapes";

export type MazeKind = "square" | "round" | "hex" | "pipe" | "shape";

export type MazeDifficulty = "baby" | "easy" | "medium" | "hard" | "extreme";

export type MazeDifficultyInfo = {
  value: MazeDifficulty;
  label: string;
  detail: string;
  /** Grid side for a square or pipe maze. */
  size: number;
  /** Grid side for a hex maze. */
  hex: number;
  /** Grid side for a shape maze. */
  shape: number;
  /** Ring count for a round maze. */
  rings: number;
  /** Cells in each ring of a round maze. */
  sectors: number;
  /** Share of dead ends to open. */
  braid: number;
};

export const MAZE_DIFFICULTIES: MazeDifficultyInfo[] = [
  {
    value: "baby",
    label: "Baby",
    detail: "Wide paths and very few dead ends.",
    size: 7,
    hex: 7,
    shape: 14,
    rings: 4,
    sectors: 10,
    braid: 0.95,
  },
  {
    value: "easy",
    label: "Easy",
    detail: "Roomy paths for new solvers.",
    size: 10,
    hex: 9,
    shape: 17,
    rings: 5,
    sectors: 12,
    braid: 0.65,
  },
  {
    value: "medium",
    label: "Medium",
    detail: "A fair challenge with some wrong turns.",
    size: 14,
    hex: 12,
    shape: 21,
    rings: 7,
    sectors: 16,
    braid: 0.3,
  },
  {
    value: "hard",
    label: "Hard",
    detail: "Many dead ends and longer routes.",
    size: 19,
    hex: 16,
    shape: 25,
    rings: 9,
    sectors: 18,
    braid: 0.08,
  },
  {
    value: "extreme",
    label: "Extreme",
    detail: "Tight paths for maze fans.",
    size: 26,
    hex: 21,
    shape: 30,
    rings: 12,
    sectors: 22,
    braid: 0,
  },
];

export function mazeDifficulty(value: MazeDifficulty): MazeDifficultyInfo {
  return MAZE_DIFFICULTIES.find((item) => item.value === value) ?? MAZE_DIFFICULTIES[2]!;
}

/** Four walls: top, right, bottom, left. */
export type SquareCell = {
  open: [boolean, boolean, boolean, boolean];
};

export type SquareMaze = {
  /** A pipe maze uses the same grid, drawn as tubes. */
  kind: "square" | "pipe";
  rows: number;
  cols: number;
  cells: SquareCell[][];
  path: { row: number; col: number }[];
  deadEnds: number;
};

/** Walls between rings, and between neighbours in the same ring. */
export type PolarCell = {
  /** Open to the ring inside this one. */
  in: boolean;
  /** Open to the ring outside this one. */
  out: boolean;
  /** Open to the next cell clockwise. */
  cw: boolean;
  /** Open to the next cell anticlockwise. */
  ccw: boolean;
};

export type RoundMaze = {
  kind: "round";
  rings: number;
  sectors: number;
  /** cells[0] is the centre. Rings 1 to `rings` hold `sectors` cells each. */
  cells: PolarCell[][];
  /** True when the centre opens to that sector of ring 1. */
  hubOpen: boolean[];
  path: { ring: number; sector: number }[];
  deadEnds: number;
};

/** Six walls, in this order: east, north-east, north-west, west, south-west, south-east. */
export type HexCell = {
  open: boolean[];
};

export type HexMaze = {
  kind: "hex";
  rows: number;
  cols: number;
  cells: HexCell[][];
  path: { row: number; col: number }[];
  deadEnds: number;
};

/** A square grid cut to a shape. Cells outside the mask are not part of the maze. */
export type ShapeMaze = {
  kind: "shape";
  rows: number;
  cols: number;
  cells: SquareCell[][];
  mask: boolean[][];
  path: { row: number; col: number }[];
  deadEnds: number;
  shapeId: string;
  shapeLabel: string;
};

export type Maze = SquareMaze | RoundMaze | HexMaze | ShapeMaze;

/** A small seeded random number generator, so a seed always gives the same maze. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 900000) + 100000;
}

const STEP_ROW = [-1, 0, 1, 0];
const STEP_COL = [0, 1, 0, -1];
const OPPOSITE = [2, 3, 0, 1];

function openCount(cell: SquareCell): number {
  return cell.open.filter(Boolean).length;
}

function carve(cells: SquareCell[][], row: number, col: number, direction: number) {
  cells[row]![col]!.open[direction] = true;
  const nextRow = row + STEP_ROW[direction]!;
  const nextCol = col + STEP_COL[direction]!;
  cells[nextRow]![nextCol]!.open[OPPOSITE[direction]!] = true;
}

function solveSquare(cells: SquareCell[][], size: number): { row: number; col: number }[] {
  const key = (row: number, col: number) => row * size + col;
  const previous = new Map<number, number>();
  const queue: number[] = [0];
  const seen = new Set<number>([0]);
  const goal = key(size - 1, size - 1);
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === goal) break;
    const row = Math.floor(current / size);
    const col = current % size;
    for (let direction = 0; direction < 4; direction += 1) {
      if (!cells[row]![col]!.open[direction]) continue;
      const nextRow = row + STEP_ROW[direction]!;
      const nextCol = col + STEP_COL[direction]!;
      if (nextRow < 0 || nextRow >= size || nextCol < 0 || nextCol >= size) continue;
      const next = key(nextRow, nextCol);
      if (seen.has(next)) continue;
      seen.add(next);
      previous.set(next, current);
      queue.push(next);
    }
  }
  const path: { row: number; col: number }[] = [];
  let cursor = goal;
  if (!seen.has(goal)) return path;
  while (cursor !== 0) {
    path.push({ row: Math.floor(cursor / size), col: cursor % size });
    const before = previous.get(cursor);
    if (before === undefined) break;
    cursor = before;
  }
  path.push({ row: 0, col: 0 });
  return path.reverse();
}

function squareMaze(size: number, braid: number, random: () => number): SquareMaze {
  const cells: SquareCell[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({ open: [false, false, false, false] }))
  );
  const visited = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const stack: { row: number; col: number }[] = [{ row: 0, col: 0 }];
  visited[0]![0] = true;

  while (stack.length > 0) {
    const current = stack[stack.length - 1]!;
    const options: number[] = [];
    for (let direction = 0; direction < 4; direction += 1) {
      const row = current.row + STEP_ROW[direction]!;
      const col = current.col + STEP_COL[direction]!;
      if (row < 0 || row >= size || col < 0 || col >= size) continue;
      if (!visited[row]![col]) options.push(direction);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const direction = options[Math.floor(random() * options.length)]!;
    carve(cells, current.row, current.col, direction);
    const row = current.row + STEP_ROW[direction]!;
    const col = current.col + STEP_COL[direction]!;
    visited[row]![col] = true;
    stack.push({ row, col });
  }

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (openCount(cells[row]![col]!) !== 1) continue;
      if (random() >= braid) continue;
      const closed: number[] = [];
      for (let direction = 0; direction < 4; direction += 1) {
        if (cells[row]![col]!.open[direction]) continue;
        const nextRow = row + STEP_ROW[direction]!;
        const nextCol = col + STEP_COL[direction]!;
        if (nextRow < 0 || nextRow >= size || nextCol < 0 || nextCol >= size) continue;
        closed.push(direction);
      }
      if (closed.length === 0) continue;
      carve(cells, row, col, closed[Math.floor(random() * closed.length)]!);
    }
  }

  const deadEnds = cells.flat().filter((cell) => openCount(cell) === 1).length;
  return { kind: "square", rows: size, cols: size, cells, path: solveSquare(cells, size), deadEnds };
}

type PolarStep = { ring: number; sector: number };

function polarMaze(
  rings: number,
  sectors: number,
  braid: number,
  random: () => number
): RoundMaze {
  const cells: PolarCell[][] = Array.from({ length: rings + 1 }, (_, ring) =>
    Array.from({ length: ring === 0 ? 1 : sectors }, () => ({
      in: false,
      out: false,
      cw: false,
      ccw: false,
    }))
  );
  const hubOpen = Array<boolean>(sectors).fill(false);
  const visited: boolean[][] = cells.map((ring) => ring.map(() => false));

  /** Every cell that touches this one, and how to open the wall between them. */
  function neighbours(ring: number, sector: number): { cell: PolarStep; open: () => void }[] {
    if (ring === 0) {
      return Array.from({ length: sectors }, (_, index) => ({
        cell: { ring: 1, sector: index },
        open: () => {
          hubOpen[index] = true;
          cells[1]![index]!.in = true;
        },
      }));
    }
    const list: { cell: PolarStep; open: () => void }[] = [];
    const next = (sector + 1) % sectors;
    const before = (sector - 1 + sectors) % sectors;
    list.push({
      cell: { ring, sector: next },
      open: () => {
        cells[ring]![sector]!.cw = true;
        cells[ring]![next]!.ccw = true;
      },
    });
    list.push({
      cell: { ring, sector: before },
      open: () => {
        cells[ring]![sector]!.ccw = true;
        cells[ring]![before]!.cw = true;
      },
    });
    if (ring < rings) {
      list.push({
        cell: { ring: ring + 1, sector },
        open: () => {
          cells[ring]![sector]!.out = true;
          cells[ring + 1]![sector]!.in = true;
        },
      });
    }
    if (ring === 1) {
      list.push({
        cell: { ring: 0, sector: 0 },
        open: () => {
          cells[1]![sector]!.in = true;
          hubOpen[sector] = true;
        },
      });
    } else {
      list.push({
        cell: { ring: ring - 1, sector },
        open: () => {
          cells[ring]![sector]!.in = true;
          cells[ring - 1]![sector]!.out = true;
        },
      });
    }
    return list;
  }

  function connected(ring: number, sector: number, other: PolarStep): boolean {
    if (ring === 0) return hubOpen[other.sector] === true;
    if (other.ring === 0) return cells[1]![sector]!.in;
    if (other.ring === ring) {
      const next = (sector + 1) % sectors;
      return other.sector === next ? cells[ring]![sector]!.cw : cells[ring]![sector]!.ccw;
    }
    if (other.ring > ring) return cells[ring]![sector]!.out;
    return cells[ring]![sector]!.in;
  }

  /** Cells with one passage are dead ends. */
  function passages(ring: number, sector: number): number {
    if (ring === 0) return hubOpen.filter(Boolean).length;
    const cell = cells[ring]![sector]!;
    return (cell.in ? 1 : 0) + (cell.out ? 1 : 0) + (cell.cw ? 1 : 0) + (cell.ccw ? 1 : 0);
  }

  visited[0]![0] = true;
  const stack: PolarStep[] = [{ ring: 0, sector: 0 }];
  while (stack.length > 0) {
    const current = stack[stack.length - 1]!;
    const options = neighbours(current.ring, current.sector).filter(
      (step) => !visited[step.cell.ring]![step.cell.sector]
    );
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const step = options[Math.floor(random() * options.length)]!;
    step.open();
    visited[step.cell.ring]![step.cell.sector] = true;
    stack.push(step.cell);
  }

  for (let ring = 0; ring <= rings; ring += 1) {
    const count = ring === 0 ? 1 : sectors;
    for (let sector = 0; sector < count; sector += 1) {
      if (passages(ring, sector) !== 1) continue;
      if (random() >= braid) continue;
      const closed = neighbours(ring, sector).filter(
        (step) => !connected(ring, sector, step.cell)
      );
      if (closed.length === 0) continue;
      closed[Math.floor(random() * closed.length)]!.open();
    }
  }

  /* The route starts at the top of the outer ring and ends in the centre. */
  const start: PolarStep = { ring: rings, sector: 0 };
  const goal = "0:0";
  const queue: PolarStep[] = [start];
  const seen = new Set<string>([`${start.ring}:${start.sector}`]);
  const previous = new Map<string, string>();
  while (queue.length > 0) {
    const current = queue.shift()!;
    const id = `${current.ring}:${current.sector}`;
    if (id === goal) break;
    for (const step of neighbours(current.ring, current.sector)) {
      if (!connected(current.ring, current.sector, step.cell)) continue;
      const nextId = `${step.cell.ring}:${step.cell.sector}`;
      if (seen.has(nextId)) continue;
      seen.add(nextId);
      previous.set(nextId, id);
      queue.push(step.cell);
    }
  }

  const path: PolarStep[] = [];
  let cursor = goal;
  if (seen.has(goal)) {
    while (cursor !== `${start.ring}:${start.sector}`) {
      const [ring, sector] = cursor.split(":").map(Number);
      path.push({ ring: ring!, sector: sector! });
      const before = previous.get(cursor);
      if (before === undefined) break;
      cursor = before;
    }
    path.push(start);
    path.reverse();
  }

  let deadEnds = 0;
  for (let ring = 0; ring <= rings; ring += 1) {
    const count = ring === 0 ? 1 : sectors;
    for (let sector = 0; sector < count; sector += 1) {
      if (passages(ring, sector) === 1) deadEnds += 1;
    }
  }

  return { kind: "round", rings, sectors, cells, hubOpen, path, deadEnds };
}

const HEX_OPPOSITE = [3, 4, 5, 0, 1, 2];
/** Neighbour steps for even and odd rows: east, north-east, north-west, west, south-west, south-east. */
const HEX_STEPS_EVEN: [number, number][] = [
  [0, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
];
const HEX_STEPS_ODD: [number, number][] = [
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
  [1, 1],
];

/** A grid of pointy-top hexagons, in offset rows. */
function hexMaze(size: number, braid: number, random: () => number): HexMaze {
  const cells: HexCell[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({ open: [false, false, false, false, false, false] }))
  );
  const visited = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  function step(row: number, col: number, direction: number) {
    const table = row % 2 === 0 ? HEX_STEPS_EVEN : HEX_STEPS_ODD;
    const [dr, dc] = table[direction]!;
    return { row: row + dr, col: col + dc };
  }
  const inside = (row: number, col: number) =>
    row >= 0 && row < size && col >= 0 && col < size;

  function carve(row: number, col: number, direction: number) {
    const next = step(row, col, direction);
    cells[row]![col]!.open[direction] = true;
    cells[next.row]![next.col]!.open[HEX_OPPOSITE[direction]!] = true;
  }

  const stack: { row: number; col: number }[] = [{ row: 0, col: 0 }];
  visited[0]![0] = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1]!;
    const options: number[] = [];
    for (let direction = 0; direction < 6; direction += 1) {
      const next = step(current.row, current.col, direction);
      if (inside(next.row, next.col) && !visited[next.row]![next.col]) options.push(direction);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const direction = options[Math.floor(random() * options.length)]!;
    carve(current.row, current.col, direction);
    const next = step(current.row, current.col, direction);
    visited[next.row]![next.col] = true;
    stack.push(next);
  }

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (cells[row]![col]!.open.filter(Boolean).length !== 1) continue;
      if (random() >= braid) continue;
      const closed: number[] = [];
      for (let direction = 0; direction < 6; direction += 1) {
        if (cells[row]![col]!.open[direction]) continue;
        const next = step(row, col, direction);
        if (!inside(next.row, next.col)) continue;
        closed.push(direction);
      }
      if (closed.length === 0) continue;
      carve(row, col, closed[Math.floor(random() * closed.length)]!);
    }
  }

  const key = (row: number, col: number) => row * size + col;
  const previous = new Map<number, number>();
  const queue: number[] = [0];
  const seen = new Set<number>([0]);
  const goal = key(size - 1, size - 1);
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === goal) break;
    const row = Math.floor(current / size);
    const col = current % size;
    for (let direction = 0; direction < 6; direction += 1) {
      if (!cells[row]![col]!.open[direction]) continue;
      const next = step(row, col, direction);
      if (!inside(next.row, next.col)) continue;
      const nextKey = key(next.row, next.col);
      if (seen.has(nextKey)) continue;
      seen.add(nextKey);
      previous.set(nextKey, current);
      queue.push(nextKey);
    }
  }
  const path: { row: number; col: number }[] = [];
  if (seen.has(goal)) {
    let cursor = goal;
    while (cursor !== 0) {
      path.push({ row: Math.floor(cursor / size), col: cursor % size });
      const before = previous.get(cursor);
      if (before === undefined) break;
      cursor = before;
    }
    path.push({ row: 0, col: 0 });
    path.reverse();
  }

  const deadEnds = cells.flat().filter((cell) => cell.open.filter(Boolean).length === 1).length;
  return { kind: "hex", rows: size, cols: size, cells, path, deadEnds };
}

/** Keep only the largest run of joined cells, so every cell can be reached. */
function largestArea(mask: boolean[][], rows: number, cols: number): boolean[][] {
  const seen = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const keep = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  let best: { row: number; col: number }[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (!mask[row]![col] || seen[row]![col]) continue;
      const area: { row: number; col: number }[] = [{ row, col }];
      seen[row]![col] = true;
      let cursor = 0;
      while (cursor < area.length) {
        const cell = area[cursor]!;
        cursor += 1;
        for (let direction = 0; direction < 4; direction += 1) {
          const nextRow = cell.row + STEP_ROW[direction]!;
          const nextCol = cell.col + STEP_COL[direction]!;
          if (nextRow < 0 || nextRow >= rows || nextCol < 0 || nextCol >= cols) continue;
          if (!mask[nextRow]![nextCol] || seen[nextRow]![nextCol]) continue;
          seen[nextRow]![nextCol] = true;
          area.push({ row: nextRow, col: nextCol });
        }
      }
      if (area.length > best.length) best = area;
    }
  }
  for (const cell of best) keep[cell.row]![cell.col] = true;
  return keep;
}

function shapedMaze(
  source: ShapeSource,
  cols: number,
  rows: number,
  braid: number,
  random: () => number
): ShapeMaze {
  const raw = source.mask
    ? resampleMask(source.mask, cols, rows)
    : shapeMask(findShape(source.id) ?? MAZE_SHAPES[0]!, cols, rows);
  const mask = largestArea(raw, rows, cols);
  const total = mask.flat().filter(Boolean).length;
  if (total === 0) {
    if (source.id !== "star") {
      return shapedMaze({ id: "star", label: "Star" }, cols, rows, braid, random);
    }
    return {
      kind: "shape",
      rows,
      cols,
      cells: [],
      mask,
      path: [],
      deadEnds: 0,
      shapeId: source.id,
      shapeLabel: source.label,
    };
  }

  const cells: SquareCell[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ open: [false, false, false, false] }))
  );
  const inside = (row: number, col: number) =>
    row >= 0 && row < rows && col >= 0 && col < cols && mask[row]![col] === true;

  let start = { row: 0, col: 0 };
  let end = { row: 0, col: 0 };
  findStart: for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (!inside(row, col)) continue;
      start = { row, col };
      break findStart;
    }
  }
  findEnd: for (let row = rows - 1; row >= 0; row -= 1) {
    for (let col = cols - 1; col >= 0; col -= 1) {
      if (!inside(row, col)) continue;
      end = { row, col };
      break findEnd;
    }
  }

  const visited = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const stack: { row: number; col: number }[] = [start];
  visited[start.row]![start.col] = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1]!;
    const options: number[] = [];
    for (let direction = 0; direction < 4; direction += 1) {
      const row = current.row + STEP_ROW[direction]!;
      const col = current.col + STEP_COL[direction]!;
      if (!inside(row, col) || visited[row]![col]) continue;
      options.push(direction);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const direction = options[Math.floor(random() * options.length)]!;
    carve(cells, current.row, current.col, direction);
    const next = { row: current.row + STEP_ROW[direction]!, col: current.col + STEP_COL[direction]! };
    visited[next.row]![next.col] = true;
    stack.push(next);
  }

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (!inside(row, col) || openCount(cells[row]![col]!) !== 1) continue;
      if (random() >= braid) continue;
      const closed: number[] = [];
      for (let direction = 0; direction < 4; direction += 1) {
        if (cells[row]![col]!.open[direction]) continue;
        if (!inside(row + STEP_ROW[direction]!, col + STEP_COL[direction]!)) continue;
        closed.push(direction);
      }
      if (closed.length === 0) continue;
      carve(cells, row, col, closed[Math.floor(random() * closed.length)]!);
    }
  }

  const key = (row: number, col: number) => row * cols + col;
  const previous = new Map<number, number>();
  const goal = key(end.row, end.col);
  const queue: number[] = [key(start.row, start.col)];
  const seen = new Set<number>(queue);
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === goal) break;
    const row = Math.floor(current / cols);
    const col = current % cols;
    for (let direction = 0; direction < 4; direction += 1) {
      if (!cells[row]![col]!.open[direction]) continue;
      const nextRow = row + STEP_ROW[direction]!;
      const nextCol = col + STEP_COL[direction]!;
      if (!inside(nextRow, nextCol)) continue;
      const next = key(nextRow, nextCol);
      if (seen.has(next)) continue;
      seen.add(next);
      previous.set(next, current);
      queue.push(next);
    }
  }
  const path: { row: number; col: number }[] = [];
  if (seen.has(goal)) {
    let cursor = goal;
    while (cursor !== key(start.row, start.col)) {
      path.push({ row: Math.floor(cursor / cols), col: cursor % cols });
      const before = previous.get(cursor);
      if (before === undefined) break;
      cursor = before;
    }
    path.push(start);
    path.reverse();
  }

  const deadEnds = cells
    .flat()
    .filter((cell, index) => mask[Math.floor(index / cols)]![index % cols] && openCount(cell) === 1).length;
  return {
    kind: "shape",
    rows,
    cols,
    cells,
    mask,
    path,
    deadEnds,
    shapeId: source.id,
    shapeLabel: source.label,
  };
}

export function generateMaze(
  kind: MazeKind,
  difficulty: MazeDifficulty,
  seed: number,
  shape?: ShapeSource
): Maze {
  const info = mazeDifficulty(difficulty);
  const random = mulberry32(Math.abs(Math.floor(seed)) || 1);
  if (kind === "round") {
    return polarMaze(info.rings, info.sectors, info.braid, random);
  }
  if (kind === "hex") {
    return hexMaze(info.hex, info.braid, random);
  }
  if (kind === "shape") {
    return shapedMaze(shape ?? { id: "star", label: "Star" }, info.shape, info.shape, info.braid, random);
  }
  const square = squareMaze(info.size, info.braid, random);
  return kind === "pipe" ? { ...square, kind: "pipe" } : square;
}

/** A short label for the grid, such as "14 x 14" or "7 rings x 16". */
export function mazeSizeLabel(maze: Maze): string {
  if (maze.kind === "round") return `${maze.rings} rings x ${maze.sectors}`;
  return `${maze.cols} x ${maze.rows}`;
}

/** The number of cells on the route, including the start and the finish. */
export function mazeRouteLength(maze: Maze): number {
  return maze.path.length;
}
