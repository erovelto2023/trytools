/**
 * Crystal Crush 2030 — core rules.
 * Grid, match detection, special crystals, obstacles, gravity, boosters,
 * objectives and boss fights. No browser code lives here.
 */

import {
  COLS,
  ROWS,
  OBSTACLE_INFO,
  crystalDef,
  type BlockerKind,
  type BoosterId,
  type OverlayKind,
  type SpecialDir,
  type SpecialKind,
} from "./content";
import { clamp, hashString, mulberry32, shuffleWithRng, type Rng } from "./rng";
import type {
  Cell,
  Cluster,
  CreateGameOptions,
  FxEvent,
  GameState,
  GameStats,
  LevelDef,
  ObjectiveState,
  Run,
  SwapResult,
} from "./types";

const CELL_COUNT = COLS * ROWS;

function rowOf(idx: number): number {
  return Math.floor(idx / COLS);
}

function colOf(idx: number): number {
  return idx % COLS;
}

export function cellIndex(row: number, col: number): number {
  return row * COLS + col;
}

function inBounds(idx: number): boolean {
  return Number.isInteger(idx) && idx >= 0 && idx < CELL_COUNT;
}

export function adjacent(a: number, b: number): boolean {
  if (!inBounds(a) || !inBounds(b)) return false;
  return Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b)) === 1;
}

function isLockedOverlay(kind: OverlayKind | null): kind is "ice" | "chain" | "cage" {
  return kind === "ice" || kind === "chain" || kind === "cage";
}

export function isSwappable(cell: Cell): boolean {
  return cell.color >= 0 && cell.blocker === null && !isLockedOverlay(cell.overlay);
}

function isFixedCell(cell: Cell): boolean {
  return cell.blocker !== null || (cell.color >= 0 && isLockedOverlay(cell.overlay));
}

function neighbors4(idx: number): number[] {
  const out: number[] = [];
  const r = rowOf(idx);
  const c = colOf(idx);
  if (r > 0) out.push(idx - COLS);
  if (r < ROWS - 1) out.push(idx + COLS);
  if (c > 0) out.push(idx - 1);
  if (c < COLS - 1) out.push(idx + 1);
  return out;
}

export function neighbors8(idx: number): number[] {
  const out: number[] = [];
  const r = rowOf(idx);
  const c = colOf(idx);
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) out.push(cellIndex(nr, nc));
    }
  }
  return out;
}

export function rowCells(row: number): number[] {
  const out: number[] = [];
  for (let c = 0; c < COLS; c += 1) out.push(cellIndex(row, c));
  return out;
}

export function columnCells(col: number): number[] {
  const out: number[] = [];
  for (let r = 0; r < ROWS; r += 1) out.push(cellIndex(r, col));
  return out;
}

export function neighborhood(idx: number, radius: number): number[] {
  const out: number[] = [];
  const r = rowOf(idx);
  const c = colOf(idx);
  for (let dr = -radius; dr <= radius; dr += 1) {
    for (let dc = -radius; dc <= radius; dc += 1) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) out.push(cellIndex(nr, nc));
    }
  }
  return out;
}

function emptyCell(): Cell {
  return {
    color: -1,
    special: null,
    dir: null,
    overlay: null,
    overlayHp: 0,
    blocker: null,
    blockerHp: 0,
    treasure: false,
    portal: -1,
    uid: 0,
  };
}

export function emptyStats(): GameStats {
  return {
    collected: {},
    specialsMade: { lightning: 0, bomb: 0, nova: 0, chaos: 0 },
    specialsUsed: { lightning: 0, bomb: 0, nova: 0, chaos: 0 },
    obstaclesCleared: 0,
    rescued: 0,
    treasures: 0,
    bossDamage: 0,
    moves: 0,
    boostersUsed: 0,
  };
}

function swapCrystals(a: Cell, b: Cell): void {
  const color = a.color;
  a.color = b.color;
  b.color = color;
  const special = a.special;
  a.special = b.special;
  b.special = special;
  const dir = a.dir;
  a.dir = b.dir;
  b.dir = dir;
  const uid = a.uid;
  a.uid = b.uid;
  b.uid = uid;
}

/* ------------------------------------------------------------------ */
/* Match detection                                                     */
/* ------------------------------------------------------------------ */

function findRuns(board: Cell[]): Run[] {
  const runs: Run[] = [];
  for (let r = 0; r < ROWS; r += 1) {
    let c = 0;
    while (c < COLS) {
      const cell = board[cellIndex(r, c)];
      if (cell.color < 0 || cell.blocker) {
        c += 1;
        continue;
      }
      let end = c + 1;
      while (end < COLS) {
        const next = board[cellIndex(r, end)];
        if (next.color !== cell.color || next.blocker) break;
        end += 1;
      }
      if (end - c >= 3) {
        const cells: number[] = [];
        for (let x = c; x < end; x += 1) cells.push(cellIndex(r, x));
        runs.push({ cells, horiz: true, len: end - c });
      }
      c = end;
    }
  }
  for (let c = 0; c < COLS; c += 1) {
    let r = 0;
    while (r < ROWS) {
      const cell = board[cellIndex(r, c)];
      if (cell.color < 0 || cell.blocker) {
        r += 1;
        continue;
      }
      let end = r + 1;
      while (end < ROWS) {
        const next = board[cellIndex(end, c)];
        if (next.color !== cell.color || next.blocker) break;
        end += 1;
      }
      if (end - r >= 3) {
        const cells: number[] = [];
        for (let y = r; y < end; y += 1) cells.push(cellIndex(y, c));
        runs.push({ cells, horiz: false, len: end - r });
      }
      r = end;
    }
  }
  return runs;
}

export function classifyCluster(
  maxH: number,
  maxV: number,
  size: number
): { kind: SpecialKind | null; dir: SpecialDir | null; points: number } {
  if (size >= 6 || (maxH >= 5 && maxV >= 5)) return { kind: "chaos", dir: null, points: 2500 };
  if (maxH >= 5 || maxV >= 5) return { kind: "nova", dir: null, points: 1500 };
  if (maxH >= 4) return { kind: "lightning", dir: "row", points: 600 };
  if (maxV >= 4) return { kind: "lightning", dir: "col", points: 600 };
  if (maxH >= 3 && maxV >= 3) return { kind: "bomb", dir: null, points: 1200 };
  return { kind: null, dir: null, points: 300 };
}

export function findClusters(board: Cell[]): Cluster[] {
  const runs = findRuns(board);
  if (runs.length === 0) return [];
  const parent = runs.map((_, i) => i);
  const find = (x: number): number => {
    let cur = x;
    while (parent[cur] !== cur) {
      parent[cur] = parent[parent[cur]];
      cur = parent[cur];
    }
    return cur;
  };
  const union = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  const owner = new Map<number, number>();
  runs.forEach((run, i) => {
    for (const cell of run.cells) {
      const prev = owner.get(cell);
      if (prev === undefined) owner.set(cell, i);
      else union(prev, i);
    }
  });
  const groups = new Map<number, Run[]>();
  runs.forEach((run, i) => {
    const root = find(i);
    const list = groups.get(root);
    if (list) list.push(run);
    else groups.set(root, [run]);
  });
  const clusters: Cluster[] = [];
  for (const groupRuns of groups.values()) {
    const cellSet = new Set<number>();
    let maxH = 0;
    let maxV = 0;
    for (const run of groupRuns) {
      for (const cell of run.cells) cellSet.add(cell);
      if (run.horiz) maxH = Math.max(maxH, run.len);
      else maxV = Math.max(maxV, run.len);
    }
    const cells = Array.from(cellSet).sort((a, b) => a - b);
    const info = classifyCluster(maxH, maxV, cells.length);
    clusters.push({
      cells,
      runs: groupRuns,
      maxH,
      maxV,
      kind: info.kind,
      dir: info.dir,
      points: info.points,
    });
  }
  return clusters;
}

function hasMatchAt(board: Cell[], idx: number): boolean {
  if (!inBounds(idx)) return false;
  const cell = board[idx];
  if (cell.color < 0 || cell.blocker) return false;
  const r = rowOf(idx);
  const c = colOf(idx);
  let count = 1;
  for (let x = c - 1; x >= 0; x -= 1) {
    const n = board[cellIndex(r, x)];
    if (n.color !== cell.color || n.blocker) break;
    count += 1;
  }
  for (let x = c + 1; x < COLS; x += 1) {
    const n = board[cellIndex(r, x)];
    if (n.color !== cell.color || n.blocker) break;
    count += 1;
  }
  if (count >= 3) return true;
  count = 1;
  for (let y = r - 1; y >= 0; y -= 1) {
    const n = board[cellIndex(y, c)];
    if (n.color !== cell.color || n.blocker) break;
    count += 1;
  }
  for (let y = r + 1; y < ROWS; y += 1) {
    const n = board[cellIndex(y, c)];
    if (n.color !== cell.color || n.blocker) break;
    count += 1;
  }
  return count >= 3;
}

function wouldSwapMatch(board: Cell[], a: number, b: number): boolean {
  swapCrystals(board[a], board[b]);
  const ok = hasMatchAt(board, a) || hasMatchAt(board, b);
  swapCrystals(board[a], board[b]);
  return ok;
}

type ComboKind =
  | "lightning+lightning"
  | "bomb+bomb"
  | "lightning+bomb"
  | "nova+nova"
  | "nova+lightning"
  | "nova+bomb"
  | "chaos+special"
  | "nova+normal"
  | "chaos+normal";

/** A swap of two specials, or a Nova/Chaos with a normal crystal, works without a match. */
function specialComboKind(a: Cell, b: Cell): ComboKind | null {
  const sa = a.special;
  const sb = b.special;
  if (sa && sb) {
    if (sa === "chaos" || sb === "chaos") return "chaos+special";
    const pair = [sa, sb].sort().join("+");
    if (pair === "lightning+lightning") return "lightning+lightning";
    if (pair === "bomb+bomb") return "bomb+bomb";
    if (pair === "bomb+lightning") return "lightning+bomb";
    if (pair === "nova+nova") return "nova+nova";
    if (pair === "lightning+nova") return "nova+lightning";
    if (pair === "bomb+nova") return "nova+bomb";
    return null;
  }
  if (sa === "nova" || sb === "nova") return "nova+normal";
  if (sa === "chaos" || sb === "chaos") return "chaos+normal";
  return null;
}

/** Every adjacent pair that makes a valid move. */
export function findValidMoves(g: GameState): [number, number][] {
  const moves: [number, number][] = [];
  const board = g.board;
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const a = cellIndex(r, c);
      if (!isSwappable(board[a])) continue;
      const targets: number[] = [];
      if (c + 1 < COLS) targets.push(a + 1);
      if (r + 1 < ROWS) targets.push(a + COLS);
      for (const b of targets) {
        if (!isSwappable(board[b])) continue;
        if (specialComboKind(board[a], board[b]) || wouldSwapMatch(board, a, b)) moves.push([a, b]);
      }
    }
  }
  return moves;
}

export function hasValidMove(g: GameState): boolean {
  return findValidMoves(g).length > 0;
}

export function hintMove(g: GameState): [number, number] | null {
  return findValidMoves(g)[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Objectives and game setup                                           */
/* ------------------------------------------------------------------ */

export function initialObjective(def: LevelDef): ObjectiveState {
  const objective = def.objective;
  const state: ObjectiveState = {
    type: objective.type,
    scoreTarget: 0,
    collect: [],
    obstaclesNeed: 0,
    obstaclesHave: 0,
    treasureNeed: 0,
    treasureHave: 0,
    rescueNeed: 0,
    rescueHave: 0,
    bossNeed: 0,
    bossHave: 0,
  };
  if (objective.type === "score") state.scoreTarget = objective.target;
  else if (objective.type === "collect") {
    state.collect = objective.items.map((item) => ({ color: item.color, need: item.count, have: 0 }));
  } else if (objective.type === "obstacles") state.obstaclesNeed = objective.count;
  else if (objective.type === "treasure") state.treasureNeed = objective.count;
  else if (objective.type === "rescue") state.rescueNeed = objective.count;
  else if (objective.type === "boss") state.bossNeed = objective.hp;
  return state;
}

export function objectiveMet(g: GameState): boolean {
  const o = g.objective;
  if (o.type === "score") return g.score >= o.scoreTarget;
  if (o.type === "collect") return o.collect.every((item) => item.have >= item.need);
  if (o.type === "obstacles") return o.obstaclesHave >= o.obstaclesNeed;
  if (o.type === "treasure") return o.treasureHave >= o.treasureNeed;
  if (o.type === "rescue") return o.rescueHave >= o.rescueNeed;
  if (o.type === "boss") return g.boss !== null && g.boss.hp <= 0;
  return false;
}

function starsForScore(def: LevelDef, score: number): number {
  if (score >= def.stars[2]) return 3;
  if (score >= def.stars[1]) return 2;
  if (score >= def.stars[0]) return 1;
  return 0;
}

type ObjectiveSummary = {
  title: string;
  detail: string;
  items: { label: string; have: number; need: number; color: number | null }[];
};

export function objectiveSummary(g: GameState): ObjectiveSummary {
  const o = g.objective;
  if (o.type === "score") {
    return {
      title: "Score Attack",
      detail: `Reach ${o.scoreTarget.toLocaleString("en-US")} points.`,
      items: [{ label: "Score", have: Math.min(g.score, o.scoreTarget), need: o.scoreTarget, color: null }],
    };
  }
  if (o.type === "collect") {
    return {
      title: "Crystal Collection",
      detail: "Clear the crystals shown in the goal.",
      items: o.collect.map((item) => ({
        label: crystalDef(item.color).name,
        have: Math.min(item.have, item.need),
        need: item.need,
        color: item.color,
      })),
    };
  }
  if (o.type === "obstacles") {
    return {
      title: "Obstacle Breaker",
      detail: "Destroy all obstacles on the board.",
      items: [{ label: "Obstacles", have: Math.min(o.obstaclesHave, o.obstaclesNeed), need: o.obstaclesNeed, color: null }],
    };
  }
  if (o.type === "treasure") {
    return {
      title: "Treasure Hunt",
      detail: "Clear crystals over every buried chest.",
      items: [{ label: "Treasure", have: Math.min(o.treasureHave, o.treasureNeed), need: o.treasureNeed, color: null }],
    };
  }
  if (o.type === "rescue") {
    return {
      title: "Crystal Rescue",
      detail: "Free every chained or caged crystal.",
      items: [{ label: "Freed", have: Math.min(o.rescueHave, o.rescueNeed), need: o.rescueNeed, color: null }],
    };
  }
  const boss = g.boss;
  return {
    title: boss ? boss.name : "Boss",
    detail: boss ? boss.mechanic : "Defeat the boss before the moves run out.",
    items: [{ label: "Boss HP", have: Math.max(0, o.bossNeed - o.bossHave), need: o.bossNeed, color: null }],
  };
}

type PickOptions = {
  noOverlay?: boolean;
  noPortal?: boolean;
  noTreasure?: boolean;
  noSpecial?: boolean;
};

function pickCells(g: GameState, count: number, rng: () => number, opts: PickOptions = {}): number[] {
  const pool: number[] = [];
  for (let i = 0; i < CELL_COUNT; i += 1) {
    const cell = g.board[i];
    if (cell.color < 0 || cell.blocker) continue;
    if (opts.noOverlay && cell.overlay) continue;
    if (opts.noPortal && cell.portal >= 0) continue;
    if (opts.noTreasure && cell.treasure) continue;
    if (opts.noSpecial && cell.special) continue;
    pool.push(i);
  }
  return shuffleWithRng(pool, rng).slice(0, Math.max(0, count));
}

function fillFreshBoard(g: GameState): void {
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const idx = cellIndex(r, c);
      let color = Math.floor(g.rng() * g.colors);
      let guard = 0;
      while (guard < 40) {
        guard += 1;
        const left1 = c >= 1 ? g.board[idx - 1].color : -1;
        const left2 = c >= 2 ? g.board[idx - 2].color : -1;
        const up1 = r >= 1 ? g.board[idx - COLS].color : -1;
        const up2 = r >= 2 ? g.board[idx - 2 * COLS].color : -1;
        const badRow = left1 === color && left2 === color;
        const badCol = up1 === color && up2 === color;
        if (!badRow && !badCol) break;
        color = Math.floor(g.rng() * g.colors);
      }
      const cell = g.board[idx];
      cell.color = color;
      cell.special = null;
      cell.dir = null;
      cell.overlay = null;
      cell.overlayHp = 0;
      cell.blocker = null;
      cell.blockerHp = 0;
      cell.treasure = false;
      cell.portal = -1;
      cell.uid = g.nextUid;
      g.nextUid += 1;
    }
  }
}

function setSpecial(g: GameState, idx: number, kind: SpecialKind, dir: SpecialDir | null): void {
  const cell = g.board[idx];
  cell.special = kind;
  if (kind === "lightning") {
    cell.dir = dir ?? (g.rng() < 0.5 ? "row" : "col");
  } else {
    cell.dir = null;
  }
}

function buildState(def: LevelDef, rng: Rng, options: CreateGameOptions): GameState {
  const board: Cell[] = Array.from({ length: CELL_COUNT }, () => emptyCell());
  const g: GameState = {
    def,
    rng,
    nextUid: 1,
    colors: clamp(def.colors, 3, 6),
    board,
    portals: [],
    score: Math.max(0, Math.floor(options.score ?? 0)),
    movesLeft: def.seconds > 0 ? -1 : Math.max(1, def.moves),
    timeLeft: def.seconds > 0 ? def.seconds : -1,
    timeFrozen: 0,
    objective: initialObjective(def),
    boss: def.boss ? { ...def.boss, maxHp: def.boss.hp } : null,
    bossPhases: 0,
    status: "playing",
    stars: 0,
    combo: 0,
    turn: 0,
    slimeTimer: 0,
    darkTimer: 0,
    fx: [],
    stats: emptyStats(),
    evolved: (options.evolved ?? []).filter((color) => Number.isInteger(color) && color >= 0 && color < 6),
    lastSwap: null,
  };
  const carried = options.collected ?? {};
  for (const key of Object.keys(carried)) {
    const color = Number(key);
    const value = Math.max(0, Math.floor(carried[color] ?? 0));
    if (color >= 0 && color < 6 && value > 0) g.stats.collected[color] = value;
  }

  fillFreshBoard(g);

  const portalCells = pickCells(g, def.portals * 2, rng, { noPortal: true });
  for (let p = 0; p < def.portals; p += 1) {
    const a = portalCells[p * 2];
    const b = portalCells[p * 2 + 1];
    if (a === undefined || b === undefined) break;
    const pairIndex = g.portals.length;
    g.portals.push([a, b]);
    board[a].portal = pairIndex;
    board[b].portal = pairIndex;
  }

  const treasureCells = pickCells(g, def.treasures, rng, { noPortal: true });
  for (const idx of treasureCells) board[idx].treasure = true;

  for (const item of def.obstacles) {
    const info = OBSTACLE_INFO[item.kind];
    if (!info) continue;
    if (info.layer === "blocker") {
      const cells = pickCells(g, item.count, rng, { noPortal: true, noTreasure: true, noOverlay: true });
      for (const idx of cells) {
        const cell = board[idx];
        cell.color = -1;
        cell.special = null;
        cell.dir = null;
        cell.uid = 0;
        cell.overlay = null;
        cell.overlayHp = 0;
        cell.treasure = false;
        cell.blocker = item.kind as BlockerKind;
        cell.blockerHp = Math.max(1, item.hp);
      }
    } else {
      const cells = pickCells(g, item.count, rng, { noPortal: true, noTreasure: true, noOverlay: true });
      for (const idx of cells) {
        board[idx].overlay = item.kind as OverlayKind;
        board[idx].overlayHp = Math.max(1, item.hp);
      }
    }
  }

  if (def.event === "magicStorm") {
    const cells = pickCells(g, 1, rng, { noTreasure: true, noOverlay: true, noSpecial: true });
    if (cells[0] !== undefined) {
      setSpecial(g, cells[0], rng() < 0.5 ? "lightning" : "bomb", rng() < 0.5 ? "row" : "col");
    }
  } else if (def.event === "prismExplosion") {
    const cells = pickCells(g, 1, rng, { noTreasure: true, noOverlay: true, noSpecial: true });
    if (cells[0] !== undefined) setSpecial(g, cells[0], "nova", null);
  }

  return g;
}

/** Creates a fresh game for a level. The board is always free of matches and has a move. */
export function createGame(def: LevelDef, options: CreateGameOptions = {}): GameState {
  const baseSeed = (def.seed ^ 2654435761) >>> 0;
  let attempt = 0;
  while (attempt < 40) {
    const rng = mulberry32(hashString(`${baseSeed}:${attempt}`));
    const game = buildState(def, rng, options);
    if (findClusters(game.board).length === 0 && hasValidMove(game)) return game;
    attempt += 1;
  }
  const fallbackDef: LevelDef = { ...def, obstacles: [], portals: 0, treasures: 0 };
  const game = buildState(fallbackDef, mulberry32(hashString(`${baseSeed}:fallback`)), options);
  let guard = 0;
  while (!hasValidMove(game) && guard < 80) {
    guard += 1;
    shuffleBoard(game);
  }
  return game;
}

/* ------------------------------------------------------------------ */
/* Gravity, shuffling, hazards                                         */
/* ------------------------------------------------------------------ */

function portalPartner(g: GameState, idx: number): number {
  const pair = g.board[idx]?.portal ?? -1;
  if (pair < 0 || pair >= g.portals.length) return -1;
  const [a, b] = g.portals[pair];
  return a === idx ? b : a;
}

function compactSegment(g: GameState, col: number, top: number, bottom: number): void {
  if (top > bottom) return;
  const board = g.board;
  let write = bottom;
  for (let r = bottom; r >= top; r -= 1) {
    const idx = cellIndex(r, col);
    const cell = board[idx];
    if (cell.color < 0 || cell.blocker) continue;
    if (r !== write) {
      const dest = board[cellIndex(write, col)];
      dest.color = cell.color;
      dest.special = cell.special;
      dest.dir = cell.dir;
      dest.uid = cell.uid;
      cell.color = -1;
      cell.special = null;
      cell.dir = null;
      cell.uid = 0;
    }
    write -= 1;
  }
  for (let r = write; r >= top; r -= 1) {
    const cell = board[cellIndex(r, col)];
    if (cell.color >= 0 || cell.blocker) continue;
    cell.color = Math.floor(g.rng() * g.colors);
    cell.special = null;
    cell.dir = null;
    cell.uid = g.nextUid;
    g.nextUid += 1;
  }
}

/** Drops crystals into gaps and refills from the top. Locked cells and blockers hold their place. */
function applyGravity(g: GameState): void {
  for (let c = 0; c < COLS; c += 1) {
    let bottom = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r -= 1) {
      if (isFixedCell(g.board[cellIndex(r, c)])) {
        compactSegment(g, c, r + 1, bottom);
        bottom = r - 1;
      }
    }
    compactSegment(g, c, 0, bottom);
  }
}

/** Rearranges all free crystals until there are no matches and a valid move exists. */
function shuffleBoard(g: GameState): boolean {
  const board = g.board;
  const movable: number[] = [];
  for (let i = 0; i < CELL_COUNT; i += 1) {
    const cell = board[i];
    if (cell.color >= 0 && !cell.blocker && !isLockedOverlay(cell.overlay)) movable.push(i);
  }
  if (movable.length < 8) return false;
  const original = movable.map((idx) => ({
    color: board[idx].color,
    special: board[idx].special,
    dir: board[idx].dir,
    uid: board[idx].uid,
  }));
  const payloads = original.map(({ color, special, dir }) => ({ color, special, dir }));
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const shuffled = shuffleWithRng(payloads, g.rng);
    movable.forEach((idx, k) => {
      const cell = board[idx];
      cell.color = shuffled[k].color;
      cell.special = shuffled[k].special;
      cell.dir = shuffled[k].dir;
      cell.uid = g.nextUid;
      g.nextUid += 1;
    });
    if (findClusters(board).length === 0 && hasValidMove(g)) return true;
  }
  movable.forEach((idx, k) => {
    const cell = board[idx];
    cell.color = original[k].color;
    cell.special = original[k].special;
    cell.dir = original[k].dir;
    cell.uid = original[k].uid;
  });
  return false;
}

function addBlockerAt(g: GameState, idx: number, kind: BlockerKind, hp: number): void {
  const cell = g.board[idx];
  cell.color = -1;
  cell.special = null;
  cell.dir = null;
  cell.uid = 0;
  cell.overlay = null;
  cell.overlayHp = 0;
  cell.treasure = false;
  cell.blocker = kind;
  cell.blockerHp = Math.max(1, hp);
}

function applyBossDamage(g: GameState, damage: number): void {
  if (!g.boss || g.boss.hp <= 0 || damage <= 0) return;
  const dealt = Math.min(g.boss.hp, damage);
  g.boss.hp -= dealt;
  g.objective.bossHave = Math.min(g.objective.bossNeed, g.objective.bossHave + dealt);
  g.stats.bossDamage += dealt;
  g.fx.push({ type: "boss", damage: dealt, hp: g.boss.hp, maxHp: g.boss.maxHp });
}

function bossHazard(g: GameState): void {
  if (!g.boss) return;
  const id = g.boss.id;
  const rng = g.rng;
  const addBlock = (kind: BlockerKind, hp: number, count: number): void => {
    const cells = pickCells(g, count, rng, { noOverlay: true, noPortal: true, noTreasure: true, noSpecial: true });
    for (const idx of cells) {
      addBlockerAt(g, idx, kind, hp);
      g.fx.push({ type: "obstacle", idx, kind, broken: false });
    }
  };
  const addOverlay = (kind: OverlayKind, hp: number, count: number): void => {
    const cells = pickCells(g, count, rng, { noOverlay: true, noPortal: true, noTreasure: true, noSpecial: true });
    for (const idx of cells) {
      g.board[idx].overlay = kind;
      g.board[idx].overlayHp = hp;
      g.fx.push({ type: "obstacle", idx, kind, broken: false });
    }
  };
  if (id === "stone-titan") addBlock("stone", 2, 2);
  else if (id === "ice-king") addOverlay("ice", 1, 2);
  else if (id === "fire-dragon") {
    addBlock("stone", 2, 1);
    addBlock("metal", 1, 1);
  } else if (id === "abyss") {
    shuffleBoard(g);
    addOverlay("chain", 1, 1);
  } else if (id === "mystic-golem") addOverlay("chain", 1, 2);
  else if (id === "shadow-queen") {
    addBlock("darkMatter", 2, 1);
    addOverlay("cage", 2, 1);
  } else if (id === "sand-guardian") {
    addBlock("stone", 2, 1);
    addBlock("frozenCore", 3, 1);
  } else if (id === "storm-hawk") {
    addOverlay("chain", 1, 1);
    addOverlay("ice", 1, 1);
  } else if (id === "quantum-core") {
    addBlock("darkMatter", 2, 1);
    addBlock("metal", 1, 1);
  } else {
    const kinds: (BlockerKind | OverlayKind)[] = ["ice", "chain", "cage", "stone", "darkMatter", "metal"];
    for (let i = 0; i < 2; i += 1) {
      const kind = kinds[Math.floor(rng() * kinds.length)];
      const info = OBSTACLE_INFO[kind];
      if (info.layer === "blocker") addBlock(kind as BlockerKind, info.hp, 1);
      else addOverlay(kind as OverlayKind, info.hp, 1);
    }
  }
}

function processBossPhases(g: GameState): void {
  if (!g.boss || g.boss.hp <= 0) return;
  const pct = g.boss.hp / g.boss.maxHp;
  let due = 0;
  if (pct <= 0.25) due = 3;
  else if (pct <= 0.5) due = 2;
  else if (pct <= 0.75) due = 1;
  let safety = 0;
  while (g.bossPhases < due && safety < 4) {
    safety += 1;
    g.bossPhases += 1;
    bossHazard(g);
    g.fx.push({ type: "message", text: `${g.boss.name} phase ${g.bossPhases}!` });
  }
}

function hasObstacleKind(g: GameState, kind: BlockerKind | OverlayKind): boolean {
  return g.def.obstacles.some((item) => item.kind === kind);
}

function spreadHazards(g: GameState): void {
  const slimeCells: number[] = [];
  const darkCells: number[] = [];
  for (let i = 0; i < CELL_COUNT; i += 1) {
    const cell = g.board[i];
    if (cell.overlay === "slime" && cell.color >= 0) slimeCells.push(i);
    if (cell.blocker === "darkMatter") darkCells.push(i);
  }

  if (hasObstacleKind(g, "slime") || g.def.event === "voidInvasion") {
    g.slimeTimer += 1;
    if (g.slimeTimer >= 6) {
      g.slimeTimer = 0;
      if (slimeCells.length > 0 && slimeCells.length < 8) {
        const order = shuffleWithRng(slimeCells, g.rng);
        for (const source of order) {
          const candidates = neighbors4(source).filter((n) => {
            const c = g.board[n];
            return c.color >= 0 && !c.blocker && !c.overlay && !c.treasure;
          });
          if (candidates.length > 0) {
            const target = candidates[Math.floor(g.rng() * candidates.length)];
            g.board[target].overlay = "slime";
            g.board[target].overlayHp = 1;
            g.fx.push({ type: "obstacle", idx: target, kind: "slime", broken: false });
            g.fx.push({ type: "message", text: "Slime spreads!" });
            break;
          }
        }
      }
    }
  }

  if (hasObstacleKind(g, "darkMatter") || g.def.event === "voidInvasion") {
    g.darkTimer += 1;
    if (g.darkTimer >= 5) {
      g.darkTimer = 0;
      if (darkCells.length > 0 && darkCells.length < 6) {
        const order = shuffleWithRng(darkCells, g.rng);
        for (const source of order) {
          const candidates = neighbors4(source).filter((n) => {
            const c = g.board[n];
            return c.color >= 0 && !c.blocker && !c.overlay && !c.treasure && c.portal < 0 && !c.special;
          });
          if (candidates.length > 0) {
            const target = candidates[Math.floor(g.rng() * candidates.length)];
            addBlockerAt(g, target, "darkMatter", 2);
            g.fx.push({ type: "obstacle", idx: target, kind: "darkMatter", broken: false });
            g.fx.push({ type: "message", text: "Dark matter corrupts a crystal!" });
            break;
          }
        }
      }
    }
  }
}

function afterTurn(g: GameState, advance: boolean): void {
  if (g.status !== "playing") return;
  processBossPhases(g);
  if (objectiveMet(g)) {
    finishWin(g);
    return;
  }
  if (g.def.seconds > 0) {
    if (g.timeLeft <= 0) {
      finishLose(g);
      return;
    }
  } else if (g.movesLeft <= 0) {
    finishLose(g);
    return;
  }
  if (advance) spreadHazards(g);
  if (g.status === "playing" && !hasValidMove(g)) {
    const ok = shuffleBoard(g);
    g.fx.push({ type: "message", text: ok ? "No moves left — the board shuffles!" : "No moves left!" });
  }
}

/** Returns and clears the pending visual events. */
export function drainFx(g: GameState): FxEvent[] {
  const out = g.fx;
  g.fx = [];
  return out;
}

/* ------------------------------------------------------------------ */
/* Special blasts and cascades                                         */
/* ------------------------------------------------------------------ */

const SPECIAL_LABEL: Record<SpecialKind, string> = {
  lightning: "LIGHTNING",
  bomb: "BOMB",
  nova: "NOVA",
  chaos: "CHAOS",
};

type BlastOutcome = {
  cells: Set<number>;
  detonated: Record<SpecialKind, number>;
  bonus: number;
};

type SpawnInfo = { idx: number; kind: SpecialKind; dir: SpecialDir | null; color: number };

type FirstBlast = {
  cells: number[];
  via: "booster" | "combo";
  bonus?: number;
  damage?: number;
  combo?: boolean;
};

function randomLineCells(g: GameState): number[] {
  if (g.rng() < 0.5) return rowCells(Math.floor(g.rng() * ROWS));
  return columnCells(Math.floor(g.rng() * COLS));
}

/**
 * Expands a set of blast cells through special crystals, portals and void blocks.
 * Specials on the way are consumed (counted and scored once).
 */
function expandBlast(g: GameState, seeds: Iterable<number>, damage: number): BlastOutcome {
  const cells = new Set<number>();
  const queue: number[] = Array.from(seeds);
  const processed = new Set<number>();
  const detonated: Record<SpecialKind, number> = { lightning: 0, bomb: 0, nova: 0, chaos: 0 };
  let bonus = 0;
  let head = 0;
  while (head < queue.length) {
    const idx = queue[head];
    head += 1;
    if (!inBounds(idx)) continue;
    cells.add(idx);
    if (processed.has(idx)) continue;
    processed.add(idx);
    const cell = g.board[idx];
    if (!cell) continue;

    if (cell.blocker === "voidBlock" && cell.blockerHp - damage <= 0) {
      for (const n of neighbors8(idx)) queue.push(n);
    }

    const crystalWillClear =
      cell.color >= 0 && (!isLockedOverlay(cell.overlay) || cell.overlayHp - damage <= 0);
    if (cell.portal >= 0 && crystalWillClear) {
      const partner = portalPartner(g, idx);
      if (partner >= 0 && !processed.has(partner)) queue.push(partner);
    }

    if (cell.special && crystalWillClear) {
      const kind = cell.special;
      const dir = cell.dir;
      const color = cell.color;
      cell.special = null;
      cell.dir = null;
      detonated[kind] += 1;
      g.stats.specialsUsed[kind] += 1;
      if (kind === "lightning") bonus += 2000;
      else if (kind === "bomb") bonus += 2000;
      else if (kind === "nova") bonus += 3000;
      else bonus += 4000;
      g.fx.push({ type: "detonate", idx, kind, label: SPECIAL_LABEL[kind] });
      if (kind === "lightning") {
        const line = dir === "col" ? columnCells(colOf(idx)) : rowCells(rowOf(idx));
        for (const n of line) queue.push(n);
      } else if (kind === "bomb") {
        for (const n of neighborhood(idx, 1)) queue.push(n);
      } else if (kind === "nova") {
        for (let i = 0; i < CELL_COUNT; i += 1) {
          if (g.board[i].color === color) queue.push(i);
        }
      } else {
        for (let k = 0; k < 3; k += 1) {
          for (const n of randomLineCells(g)) queue.push(n);
        }
      }
    }
  }
  return { cells, detonated, bonus };
}

function pickSpawnCell(g: GameState, cluster: Cluster, busy: Set<number>): number {
  const candidates = cluster.cells.filter((idx) => {
    const cell = g.board[idx];
    return (
      cell.color >= 0 &&
      !cell.blocker &&
      !isLockedOverlay(cell.overlay) &&
      !cell.special &&
      !busy.has(idx)
    );
  });
  if (candidates.length === 0) return -1;
  if (g.lastSwap) {
    for (const idx of g.lastSwap) {
      if (candidates.includes(idx)) return idx;
    }
  }
  if (cluster.maxH >= 3 && cluster.maxV >= 3) {
    const hCells = new Set<number>();
    const vCells = new Set<number>();
    for (const run of cluster.runs) {
      for (const cell of run.cells) {
        if (run.horiz) hCells.add(cell);
        else vCells.add(cell);
      }
    }
    for (const idx of candidates) if (hCells.has(idx) && vCells.has(idx)) return idx;
  }
  let longest: Run | null = null;
  for (const run of cluster.runs) {
    if (!longest || run.len > longest.len) longest = run;
  }
  if (longest) {
    const mid = longest.cells[Math.floor(longest.cells.length / 2)];
    if (candidates.includes(mid)) return mid;
  }
  return candidates[0];
}

function resolveCascades(g: GameState, first: FirstBlast | null): void {
  let cascade = 0;
  let pending = first;
  let guard = 0;
  const evolved = new Set(g.evolved);
  const objective = g.objective;

  while (guard < 80) {
    guard += 1;
    let blastCells: Set<number>;
    const softCells = new Set<number>();
    const matchClear = new Set<number>();
    const spawns: SpawnInfo[] = [];
    let clusterScore = 0;
    let detonationBonus = 0;
    let detonated: Record<SpecialKind, number> = { lightning: 0, bomb: 0, nova: 0, chaos: 0 };
    let extraBonus = 0;
    let blastDamage = 2;
    let wasCombo = false;
    const via: "match" | "blast" | "booster" = pending ? (pending.via === "booster" ? "booster" : "blast") : "match";
    let adjacentHits: Map<number, number> | null = null;

    if (pending) {
      cascade += 1;
      extraBonus = pending.bonus ?? 0;
      blastDamage = pending.damage ?? 2;
      wasCombo = Boolean(pending.combo);
      const outcome = expandBlast(g, pending.cells, blastDamage);
      blastCells = outcome.cells;
      detonationBonus = outcome.bonus;
      detonated = outcome.detonated;
      pending = null;
    } else {
      const clusters = findClusters(g.board);
      if (clusters.length === 0) break;
      cascade += 1;
      const spawnSet = new Set<number>();
      for (const cluster of clusters) {
        let pts = cluster.points;
        if (evolved.size > 0 && cluster.cells.some((i) => evolved.has(g.board[i].color))) {
          pts = Math.round(pts * 1.25);
        }
        clusterScore += pts;
        for (const idx of cluster.cells) {
          if (isLockedOverlay(g.board[idx].overlay)) softCells.add(idx);
        }
        if (cluster.kind) {
          const idx = pickSpawnCell(g, cluster, spawnSet);
          if (idx >= 0) {
            spawnSet.add(idx);
            spawns.push({ idx, kind: cluster.kind, dir: cluster.dir, color: g.board[idx].color });
          }
        }
      }
      adjacentHits = new Map<number, number>();
      for (const cluster of clusters) {
        for (const idx of cluster.cells) {
          if (!softCells.has(idx) && !spawnSet.has(idx)) matchClear.add(idx);
          for (const n of neighbors4(idx)) {
            const nc = g.board[n];
            if (!nc.blocker || nc.blocker === "metal") continue;
            adjacentHits.set(n, (adjacentHits.get(n) ?? 0) + 1);
          }
        }
      }
      const extraSeeds: number[] = [];
      for (const [idx, hits] of adjacentHits) {
        const cell = g.board[idx];
        if (cell.blocker === "voidBlock" && cell.blockerHp - hits <= 0) {
          for (const n of neighbors8(idx)) extraSeeds.push(n);
        }
      }
      const outcome = expandBlast(g, [...Array.from(matchClear), ...extraSeeds], 2);
      blastCells = outcome.cells;
      detonationBonus = outcome.bonus;
      detonated = outcome.detonated;
      for (const spawn of spawns) blastCells.delete(spawn.idx);
    }

    const clearedForFx: { idx: number; color: number; special: SpecialKind | null }[] = [];
    let clearedCount = 0;
    let blastCrystals = 0;
    let diamondCleared = 0;

    if (adjacentHits) {
      for (const [idx, hits] of adjacentHits) {
        const cell = g.board[idx];
        if (!cell.blocker) continue;
        cell.blockerHp -= hits;
        if (cell.blockerHp <= 0) {
          const kind = cell.blocker;
          cell.blocker = null;
          cell.blockerHp = 0;
          g.stats.obstaclesCleared += 1;
          objective.obstaclesHave += 1;
          g.fx.push({ type: "obstacle", idx, kind, broken: true });
        } else {
          g.fx.push({ type: "obstacle", idx, kind: cell.blocker, broken: false });
        }
      }
    }

    const orderedBlast = Array.from(blastCells).sort((a, b) => a - b);
    for (const idx of orderedBlast) {
      const cell = g.board[idx];
      if (!cell) continue;
      if (cell.blocker) {
        cell.blockerHp -= blastDamage;
        if (cell.blockerHp <= 0) {
          const kind = cell.blocker;
          cell.blocker = null;
          cell.blockerHp = 0;
          g.stats.obstaclesCleared += 1;
          objective.obstaclesHave += 1;
          g.fx.push({ type: "obstacle", idx, kind, broken: true });
        } else {
          g.fx.push({ type: "obstacle", idx, kind: cell.blocker, broken: false });
        }
        continue;
      }
      if (cell.color < 0) continue;
      const overlayNow = cell.overlay;
      if (overlayNow && isLockedOverlay(overlayNow)) {
        cell.overlayHp -= blastDamage;
        if (cell.overlayHp > 0) {
          g.fx.push({ type: "obstacle", idx, kind: overlayNow, broken: false });
          continue;
        }
        const lockKind = overlayNow;
        cell.overlay = null;
        cell.overlayHp = 0;
        g.stats.obstaclesCleared += 1;
        objective.obstaclesHave += 1;
        if (lockKind === "chain" || lockKind === "cage") {
          g.stats.rescued += 1;
          objective.rescueHave += 1;
        }
        g.fx.push({ type: "obstacle", idx, kind: lockKind, broken: true });
      }
      const color = cell.color;
      if (cell.overlay === "slime") {
        cell.overlay = null;
        cell.overlayHp = 0;
        g.stats.obstaclesCleared += 1;
        objective.obstaclesHave += 1;
        g.fx.push({ type: "obstacle", idx, kind: "slime", broken: true });
      }
      const special = cell.special;
      cell.color = -1;
      cell.special = null;
      cell.dir = null;
      cell.uid = 0;
      clearedCount += 1;
      if (!matchClear.has(idx)) blastCrystals += 1;
      if (color === 5) diamondCleared += 1;
      clearedForFx.push({ idx, color, special });
      g.stats.collected[color] = (g.stats.collected[color] ?? 0) + 1;
      for (const item of objective.collect) {
        if (item.color === color && item.have < item.need) {
          item.have += 1;
          break;
        }
      }
      if (cell.treasure) {
        cell.treasure = false;
        g.stats.treasures += 1;
        objective.treasureHave += 1;
        g.score += 1000;
        g.fx.push({ type: "treasure", idx });
      }
    }

    for (const idx of softCells) {
      if (blastCells.has(idx)) continue;
      const cell = g.board[idx];
      const overlayNow = cell.overlay;
      if (!overlayNow || !isLockedOverlay(overlayNow) || cell.color < 0) continue;
      cell.overlayHp -= 1;
      if (cell.overlayHp > 0) {
        g.fx.push({ type: "obstacle", idx, kind: overlayNow, broken: false });
      } else {
        const kind = overlayNow;
        cell.overlay = null;
        cell.overlayHp = 0;
        g.stats.obstaclesCleared += 1;
        objective.obstaclesHave += 1;
        if (kind === "chain" || kind === "cage") {
          g.stats.rescued += 1;
          objective.rescueHave += 1;
        }
        g.fx.push({ type: "obstacle", idx, kind, broken: true });
      }
    }

    for (const spawn of spawns) {
      const cell = g.board[spawn.idx];
      if (cell.color < 0 || cell.blocker) continue;
      setSpecial(g, spawn.idx, spawn.kind, spawn.dir);
      g.stats.specialsMade[spawn.kind] += 1;
      g.fx.push({ type: "spawn", idx: spawn.idx, kind: spawn.kind, dir: cell.dir, color: cell.color });
    }

    if (clearedForFx.length > 0) {
      g.fx.push({ type: "clear", cells: clearedForFx, via });
    }

    const overload = g.def.event === "crystalOverload" ? 1.5 : 1;
    const base = clusterScore + blastCrystals * 100 + Math.round(detonationBonus * overload) + extraBonus;
    const comboStep = Math.min(5, cascade + (g.def.event === "megaCombo" ? 1 : 0));
    const cascadeBonus = cascade >= 2 ? Math.min(4000, 500 * (cascade - 1)) : 0;
    const goldenBonus = g.def.event === "golden" ? diamondCleared * 100 : 0;
    let stepScore = Math.round(base * comboStep) + cascadeBonus + goldenBonus;
    if (g.def.event === "rush") stepScore *= 2;
    g.score += stepScore;
    g.combo = cascade;
    if (cascade >= 2) {
      g.fx.push({ type: "combo", value: cascade });
    }
    if (stepScore > 0) {
      g.fx.push({
        type: "score",
        value: stepScore,
        cascade,
        idx: g.lastSwap ? g.lastSwap[0] : cellIndex(4, 4),
      });
    }

    if (g.boss && g.boss.hp > 0 && clearedCount > 0) {
      let dmg = clearedCount * 10;
      dmg += detonated.lightning * 40 + detonated.bomb * 40 + detonated.nova * 70 + detonated.chaos * 100;
      if (wasCombo) dmg += 150;
      applyBossDamage(g, dmg);
    }

    applyGravity(g);
  }
}

/* ------------------------------------------------------------------ */
/* Player actions                                                      */
/* ------------------------------------------------------------------ */

function finishWin(g: GameState): void {
  if (g.status !== "playing") return;
  const bonus = 5000 + (g.boss ? 25000 : 0);
  g.score += bonus;
  g.stars = Math.max(1, starsForScore(g.def, g.score));
  g.status = "won";
  g.fx.push({ type: "message", text: g.boss ? `Boss defeated! Clear bonus +5,000, boss bonus +25,000.` : "Level clear! Bonus +5,000." });
}

function finishLose(g: GameState): void {
  if (g.status !== "playing") return;
  g.status = "lost";
  g.stars = starsForScore(g.def, g.score);
  g.fx.push({ type: "message", text: g.def.seconds > 0 ? "Time is up!" : "Out of moves!" });
}

function applyCombo(
  g: GameState,
  a: number,
  b: number,
  kindA: SpecialKind | null,
  colorA: number,
  colorB: number,
  combo: ComboKind
): FirstBlast {
  // The two crystals are already swapped, so the crystal from a now sits at b.
  const seeds: number[] = [a, b];
  const center = a;
  const addRow = (row: number): void => {
    if (row >= 0 && row < ROWS) for (const i of rowCells(row)) seeds.push(i);
  };
  const addCol = (col: number): void => {
    if (col >= 0 && col < COLS) for (const i of columnCells(col)) seeds.push(i);
  };
  const addBox = (idx: number, radius: number): void => {
    for (const i of neighborhood(idx, radius)) seeds.push(i);
  };
  const addColor = (color: number): void => {
    for (let i = 0; i < CELL_COUNT; i += 1) if (g.board[i].color === color) seeds.push(i);
  };
  const addRandomLines = (count: number): void => {
    for (let k = 0; k < count; k += 1) for (const i of randomLineCells(g)) seeds.push(i);
  };

  let bonus = 5000;
  let label = "COMBO";
  if (combo === "lightning+lightning") {
    addRow(rowOf(center));
    addCol(colOf(center));
    label = "DOUBLE LIGHTNING";
  } else if (combo === "bomb+bomb") {
    addBox(center, 2);
    label = "DOUBLE BOMB";
  } else if (combo === "lightning+bomb") {
    addRow(rowOf(center) - 1);
    addRow(rowOf(center));
    addRow(rowOf(center) + 1);
    addCol(colOf(center) - 1);
    addCol(colOf(center));
    addCol(colOf(center) + 1);
    label = "THUNDER BOMB";
  } else if (combo === "nova+nova") {
    for (let i = 0; i < CELL_COUNT; i += 1) seeds.push(i);
    label = "SUPER NOVA";
  } else if (combo === "nova+lightning") {
    addColor(kindA === "lightning" ? colorA : colorB);
    addRow(rowOf(center));
    addCol(colOf(center));
    label = "PRISM STORM";
  } else if (combo === "nova+bomb") {
    addColor(kindA === "bomb" ? colorA : colorB);
    addBox(center, 1);
    label = "METEOR NOVA";
  } else if (combo === "chaos+special") {
    addColor(kindA === "chaos" ? colorB : colorA);
    addBox(center, 2);
    addRandomLines(3);
    label = "CHAOS SURGE";
  } else if (combo === "nova+normal") {
    addColor(kindA === "nova" ? colorB : colorA);
    label = "COLOR NOVA";
    bonus = 1500;
  } else {
    addBox(center, 2);
    addRandomLines(3);
    label = "CHAOS SURGE";
    bonus = 1500;
  }

  for (const idx of [a, b]) {
    const cell = g.board[idx];
    if (cell.special) {
      g.stats.specialsUsed[cell.special] += 1;
      cell.special = null;
      cell.dir = null;
    }
  }
  g.fx.push({ type: "detonate", idx: center, kind: "combo", label });
  return { cells: seeds, via: "combo", bonus, damage: 2, combo: true };
}

/** Tries to swap two adjacent crystals. Invalid swaps leave the board and moves alone. */
export function trySwap(g: GameState, a: number, b: number): SwapResult {
  if (g.status !== "playing") return { ok: false, reason: "over" };
  if (!inBounds(a) || !inBounds(b)) return { ok: false, reason: "bounds" };
  if (!adjacent(a, b)) return { ok: false, reason: "far" };
  const board = g.board;
  const ca = board[a];
  const cb = board[b];
  if (!isSwappable(ca) || !isSwappable(cb)) return { ok: false, reason: "locked" };

  const kindA = ca.special;
  const colorA = ca.color;
  const colorB = cb.color;
  const combo = specialComboKind(ca, cb);

  swapCrystals(ca, cb);
  if (!combo && !hasMatchAt(board, a) && !hasMatchAt(board, b)) {
    swapCrystals(ca, cb);
    return { ok: false, reason: "nomatch" };
  }

  if (g.movesLeft >= 0) g.movesLeft -= 1;
  g.stats.moves += 1;
  g.turn += 1;
  g.lastSwap = [a, b];
  g.fx = [];
  if (combo) {
    const blast = applyCombo(g, a, b, kindA, colorA, colorB, combo);
    resolveCascades(g, blast);
  } else {
    resolveCascades(g, null);
  }
  g.lastSwap = null;
  afterTurn(g, true);
  return { ok: true };
}

/** Uses a booster. The caller owns the booster count and lowers it after a true result. */
export function useBooster(g: GameState, booster: BoosterId, target?: number): boolean {
  if (g.status !== "playing") return false;
  const board = g.board;
  const t = target ?? -1;
  g.fx = [];

  if (booster === "shuffle") {
    if (!shuffleBoard(g)) return false;
    g.stats.boostersUsed += 1;
    g.fx.push({ type: "message", text: "Board shuffled!" });
    afterTurn(g, false);
    return true;
  }
  if (booster === "moves") {
    if (g.def.seconds > 0) g.timeLeft += 15;
    else g.movesLeft += 5;
    g.stats.boostersUsed += 1;
    g.fx.push({ type: "message", text: g.def.seconds > 0 ? "+15 seconds!" : "+5 moves!" });
    return true;
  }
  if (booster === "time") {
    if (g.timeLeft < 0) return false;
    g.timeFrozen += 8;
    g.stats.boostersUsed += 1;
    g.fx.push({ type: "message", text: "Time frozen for 8 seconds!" });
    return true;
  }
  if (!inBounds(t)) return false;
  const cell = board[t];

  if (booster === "rainbow") {
    if (cell.color < 0 || cell.blocker || cell.special || isLockedOverlay(cell.overlay)) return false;
    setSpecial(g, t, "nova", null);
    g.stats.specialsMade.nova += 1;
    g.stats.boostersUsed += 1;
    g.fx.push({ type: "spawn", idx: t, kind: "nova", dir: null, color: cell.color });
    g.fx.push({ type: "message", text: "Crystal turned into a Nova!" });
    return true;
  }

  if (cell.color < 0 && !cell.blocker) return false;

  if (booster === "hammer") {
    g.stats.boostersUsed += 1;
    g.fx.push({ type: "detonate", idx: t, kind: "combo", label: "HAMMER" });
    resolveCascades(g, { cells: [t], via: "booster", damage: 3 });
    afterTurn(g, false);
    return true;
  }

  let cells: number[];
  let label: string;
  if (booster === "row") {
    cells = rowCells(rowOf(t));
    label = "ROW BLASTER";
  } else if (booster === "column") {
    cells = columnCells(colOf(t));
    label = "COLUMN BLASTER";
  } else if (booster === "bomb") {
    cells = neighborhood(t, 1);
    label = "CRYSTAL BOMB";
  } else if (booster === "collector") {
    if (cell.color < 0) return false;
    const color = cell.color;
    cells = [];
    for (let i = 0; i < CELL_COUNT; i += 1) if (board[i].color === color) cells.push(i);
    label = "COLOR COLLECTOR";
  } else {
    return false;
  }

  g.stats.boostersUsed += 1;
  g.fx.push({ type: "detonate", idx: t, kind: "combo", label });
  resolveCascades(g, { cells, via: "booster", damage: 2 });
  afterTurn(g, false);
  return true;
}

/** Counts down a timed level. Time Freeze pauses the timer. */
export function tickTime(g: GameState, dt: number): void {
  if (g.status !== "playing" || g.timeLeft < 0 || !Number.isFinite(dt) || dt <= 0) return;
  if (g.timeFrozen > 0) {
    g.timeFrozen = Math.max(0, g.timeFrozen - dt);
    return;
  }
  g.timeLeft = Math.max(0, g.timeLeft - dt);
  if (g.timeLeft <= 0) {
    if (objectiveMet(g)) finishWin(g);
    else finishLose(g);
  }
}

