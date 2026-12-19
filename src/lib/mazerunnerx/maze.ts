/**
 * Maze Runner X 2030 — seeded maze generator and path helpers.
 * Every generator here makes a fully connected maze: every floor cell can
 * be reached from the start cell.
 */

import type { LayoutKind } from "./content";

export const T = {
  FLOOR: 0,
  WALL: 1,
  EXIT: 2,
  HIDDEN: 3,
  ICE: 4,
  FIRE: 5,
  CRUMBLE: 6,
  CONVEYOR: 7,
  PORTAL: 8,
  SWITCH: 9,
  PHASE: 10,
  SHIFT_A: 11,
  SHIFT_B: 12,
} as const;

export const DIRS: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export function hashText(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0 || 1;
}

export type Rng = {
  state: number;
  next(): number;
  int(maxExclusive: number): number;
  range(min: number, max: number): number;
  pick<T>(list: T[]): T;
  chance(probability: number): boolean;
  shuffle<T>(list: T[]): T[];
};

export function makeRng(seed: number): Rng {
  let s = seed >>> 0 || 1;
  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng: Rng = {
    get state() {
      return s;
    },
    set state(v: number) {
      s = v >>> 0 || 1;
    },
    next,
    int: (maxExclusive) => Math.floor(next() * Math.max(1, maxExclusive)),
    range: (min, max) => min + next() * (max - min),
    pick: (list) => list[Math.min(list.length - 1, Math.floor(next() * list.length))],
    chance: (probability) => next() < probability,
    shuffle: (list) => {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
      return list;
    },
  };
  return rng;
}

export type Maze = {
  cols: number;
  rows: number;
  cell: number;
  ox: number;
  oy: number;
  tiles: Uint8Array;
  layout: LayoutKind;
  start: number;
  exit: number;
  conveyorDir: Int8Array;
  portalTo: Int32Array;
};

export function cellIndex(cols: number, x: number, y: number): number {
  return y * cols + x;
}

export function cellCenterX(m: Maze, x: number): number {
  return m.ox + x * m.cell + m.cell / 2;
}

export function cellCenterY(m: Maze, y: number): number {
  return m.oy + y * m.cell + m.cell / 2;
}

export function cellAtX(m: Maze, px: number): number {
  return Math.max(0, Math.min(m.cols - 1, Math.floor((px - m.ox) / m.cell)));
}

export function cellAtY(m: Maze, py: number): number {
  return Math.max(0, Math.min(m.rows - 1, Math.floor((py - m.oy) / m.cell)));
}

/** Breadth-first distance from one cell to every cell. -1 means no path. */
export function bfsDistances(
  cols: number,
  rows: number,
  start: number,
  passable: (x: number, y: number) => boolean
): Int32Array {
  const dist = new Int32Array(cols * rows).fill(-1);
  if (start < 0 || start >= cols * rows) return dist;
  const queue = new Int32Array(cols * rows);
  let head = 0;
  let tail = 0;
  dist[start] = 0;
  queue[tail++] = start;
  while (head < tail) {
    const cur = queue[head++];
    const x = cur % cols;
    const y = (cur - x) / cols;
    const d = dist[cur] + 1;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (dist[ni] !== -1) continue;
      if (!passable(nx, ny)) continue;
      dist[ni] = d;
      queue[tail++] = ni;
    }
  }
  return dist;
}

function carveLattice(rng: Rng, cols: number, rows: number, tiles: Uint8Array): void {
  const visited = new Uint8Array(cols * rows);
  const stack: number[] = [];
  const start = 1 * cols + 1;
  visited[start] = 1;
  tiles[start] = T.FLOOR;
  stack.push(start);
  const order = [0, 1, 2, 3];
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const x = cur % cols;
    const y = (cur - x) / cols;
    rng.shuffle(order);
    let moved = false;
    for (const d of order) {
      const [dx, dy] = DIRS[d];
      const nx = x + dx * 2;
      const ny = y + dy * 2;
      if (nx < 1 || ny < 1 || nx > cols - 2 || ny > rows - 2) continue;
      const ni = ny * cols + nx;
      if (visited[ni]) continue;
      visited[ni] = 1;
      tiles[ni] = T.FLOOR;
      tiles[(y + dy) * cols + (x + dx)] = T.FLOOR;
      stack.push(ni);
      moved = true;
      break;
    }
    if (!moved) stack.pop();
  }
}

function braidMaze(rng: Rng, cols: number, rows: number, tiles: Uint8Array, amount: number): void {
  for (let y = 1; y < rows - 1; y += 2) {
    for (let x = 1; x < cols - 1; x += 2) {
      if (tiles[y * cols + x] !== T.FLOOR) continue;
      let open = 0;
      const walls: { wx: number; wy: number }[] = [];
      for (const [dx, dy] of DIRS) {
        const wx = x + dx;
        const wy = y + dy;
        const bx = x + dx * 2;
        const by = y + dy * 2;
        if (wx < 1 || wy < 1 || wx > cols - 2 || wy > rows - 2) continue;
        if (bx < 1 || by < 1 || bx > cols - 2 || by > rows - 2) continue;
        if (tiles[wy * cols + wx] === T.FLOOR) open += 1;
        else if (tiles[by * cols + bx] === T.FLOOR) walls.push({ wx, wy });
      }
      if (open <= 1 && walls.length > 0 && rng.chance(amount)) {
        const pick = rng.pick(walls);
        tiles[pick.wy * cols + pick.wx] = T.FLOOR;
      }
    }
  }
}

function carveRooms(rng: Rng, cols: number, rows: number, tiles: Uint8Array): void {
  const count = 3 + rng.int(2);
  for (let i = 0; i < count; i++) {
    const rw = 3 + rng.int(2) * 2;
    const rh = 3 + rng.int(2) * 2;
    const rx = 1 + 2 * rng.int(Math.max(1, Math.floor((cols - 2 - rw) / 2)));
    const ry = 1 + 2 * rng.int(Math.max(1, Math.floor((rows - 2 - rh) / 2)));
    const x2 = Math.min(cols - 2, rx + rw);
    const y2 = Math.min(rows - 2, ry + rh);
    for (let y = ry; y <= y2; y++) {
      for (let x = rx; x <= x2; x++) {
        const onBorder = x === 1 || y === 1 || x === cols - 2 || y === rows - 2;
        if (x === 1 && y === 1) continue; // keep the start corner closed from the room side
        if (onBorder) continue;
        tiles[y * cols + x] = T.FLOOR;
      }
    }
    // A pillar in the middle of big rooms keeps them maze-like.
    if (rw >= 5 && rh >= 5 && rng.chance(0.6)) {
      const px = rx + 2;
      const py = ry + 2;
      if (px > 1 && py > 1 && px < cols - 2 && py < rows - 2) tiles[py * cols + px] = T.WALL;
    }
  }
}

function buildRings(rng: Rng, cols: number, rows: number, tiles: Uint8Array): void {
  const rings: { x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let k = 0; ; k++) {
    const x0 = 1 + 2 * k;
    const y0 = 1 + 2 * k;
    const x1 = cols - 2 - 2 * k;
    const y1 = rows - 2 - 2 * k;
    if (x1 - x0 < 2 || y1 - y0 < 2) break;
    rings.push({ x0, y0, x1, y1 });
    for (let x = x0; x <= x1; x++) {
      tiles[y0 * cols + x] = T.FLOOR;
      tiles[y1 * cols + x] = T.FLOOR;
    }
    for (let y = y0; y <= y1; y++) {
      tiles[y * cols + x0] = T.FLOOR;
      tiles[y * cols + x1] = T.FLOOR;
    }
  }
  // Inner room.
  for (let k = 0; k < rings.length; k++) {
    const ring = rings[k];
    for (let y = ring.y0; y <= ring.y1; y++) {
      for (let x = ring.x0; x <= ring.x1; x++) {
        if (ring.x1 - ring.x0 <= 3 || ring.y1 - ring.y0 <= 3) tiles[y * cols + x] = T.FLOOR;
      }
    }
  }
  // Gaps that join each ring to the next one.
  for (let k = 0; k < rings.length - 1; k++) {
    const inner = rings[k + 1];
    const bx = inner.x0 - 1;
    const by = inner.y0 - 1;
    const side = rng.int(4);
    if (side === 0) {
      const x = inner.x0 + 1 + rng.int(Math.max(1, inner.x1 - inner.x0));
      tiles[by * cols + x] = T.FLOOR;
    } else if (side === 1) {
      const x = inner.x0 + 1 + rng.int(Math.max(1, inner.x1 - inner.x0));
      tiles[(inner.y1 + 1) * cols + x] = T.FLOOR;
    } else if (side === 2) {
      const y = inner.y0 + 1 + rng.int(Math.max(1, inner.y1 - inner.y0));
      tiles[y * cols + bx] = T.FLOOR;
    } else {
      const y = inner.y0 + 1 + rng.int(Math.max(1, inner.y1 - inner.y0));
      tiles[y * cols + inner.x1 + 1] = T.FLOOR;
    }
    // A second gap on larger rings gives a loop.
    if (inner.x1 - inner.x0 > 6 && rng.chance(0.7)) {
      const x = inner.x0 + 1 + rng.int(Math.max(1, inner.x1 - inner.x0));
      tiles[(inner.y1 + 1) * cols + x] = T.FLOOR;
    }
  }
}

function buildArena(rng: Rng, cols: number, rows: number, tiles: Uint8Array, boss: boolean): void {
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) tiles[y * cols + x] = T.FLOOR;
  }
  const cx = Math.floor(cols / 2);
  const cy = Math.floor(rows / 2);
  for (let y = 2; y < rows - 2; y += 2) {
    for (let x = 2; x < cols - 2; x += 2) {
      const mx = cols - 1 - x;
      const my = rows - 1 - y;
      // Keep the four corners near the start, the center room and a ring round the center open.
      if (boss && Math.abs(x - cx) <= 3 && Math.abs(y - cy) <= 3) continue;
      if (x <= 2 && y <= 2) continue;
      if (x <= 2 && y >= rows - 3) continue;
      if (x >= cols - 3 && y <= 2) continue;
      if (x >= cols - 3 && y >= rows - 3) continue;
      if (x === mx && y === my) continue;
      if (rng.chance(0.5)) {
        tiles[y * cols + x] = T.WALL;
        if (mx > 1 && my > 1 && mx < cols - 1 && my < rows - 1) tiles[my * cols + mx] = T.WALL;
      }
    }
  }
}

type LayoutResult = {
  cols: number;
  rows: number;
  tiles: Uint8Array;
  start: number;
  exit: number;
  conveyorDir: Int8Array;
  portalTo: Int32Array;
};

/**
 * Builds the maze walls and floor for the given layout. `boss` keeps a wide
 * room in the middle for the guardian.
 */
export function generateLayout(rng: Rng, layout: LayoutKind, cols: number, rows: number, boss: boolean): LayoutResult {
  const c = cols % 2 === 0 ? cols + 1 : Math.max(11, cols);
  const r = rows % 2 === 0 ? rows + 1 : Math.max(11, rows);
  const tiles = new Uint8Array(c * r).fill(T.WALL);
  if (layout === "rings") {
    buildRings(rng, c, r, tiles);
  } else if (layout === "arena") {
    buildArena(rng, c, r, tiles, boss);
  } else {
    carveLattice(rng, c, r, tiles);
    if (layout === "braid") braidMaze(rng, c, r, tiles, 0.9);
    else if (layout === "rooms") {
      carveRooms(rng, c, r, tiles);
      braidMaze(rng, c, r, tiles, 0.45);
    } else {
      braidMaze(rng, c, r, tiles, 0.18);
    }
  }
  if (boss) {
    const cx = Math.floor(c / 2);
    const cy = Math.floor(r / 2);
    for (let y = cy - 2; y <= cy + 2; y++) {
      for (let x = cx - 2; x <= cx + 2; x++) {
        if (x > 0 && y > 0 && x < c - 1 && y < r - 1) tiles[y * c + x] = T.FLOOR;
      }
    }
  }
  const start = c + 1; // cell (1, 1)
  tiles[start] = T.FLOOR;
  // Farthest reachable cell becomes the exit.
  const dist = bfsDistances(c, r, start, (x, y) => tiles[y * c + x] === T.FLOOR);
  let exit = start;
  let best = -1;
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] > best) {
      best = dist[i];
      exit = i;
    }
  }
  if (exit === start) exit = (r - 2) * c + (c - 2);
  const conveyorDir = new Int8Array(c * r).fill(-1);
  const portalTo = new Int32Array(c * r).fill(-1);
  return { cols: c, rows: r, tiles, start, exit, conveyorDir, portalTo };
}
