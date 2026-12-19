/**
 * Maze Runner X 2030 — game engine.
 * Pure TypeScript, no DOM: the UI and tests both drive this module.
 */

import {
  CAMPAIGN_LEVELS,
  CHALLENGES_BY_ID,
  ENEMIES,
  MODES_BY_ID,
  PLAY_H,
  PLAY_W,
  PLAY_X,
  PLAY_Y,
  POWERS,
  POWERS_BY_ID,
  SCORE,
  UPGRADES,
  WORLDS,
  bossRushConfig,
  comboMultiplier,
  goalSentence,
  goalText,
  levelConfig,
  levelInWorld,
  modeConfig,
  worldForLevel,
  type Beam,
  type BossState,
  type EnemyKind,
  type EnemyState,
  type HudState,
  type ItemKind,
  type ItemState,
  type LevelConfig,
  type ModeId,
  type PowerId,
  type RunState,
  type Status,
  type UpgradeId,
} from "./content";
import {
  DIRS,
  T,
  bfsDistances,
  cellAtX,
  cellAtY,
  cellCenterX,
  cellCenterY,
  generateLayout,
  hashText,
  makeRng,
  type Maze,
  type Rng,
} from "./maze";

export type HudEffect = { id: string; name: string; remaining: number; color: string };

/* ------------------------------- date helpers ------------------------------ */

/** UTC date key YYYY-MM-DD, shared with the online leaderboard server. */
export function todayString(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function dailySeed(date: string): number {
  return hashText(`maze-runner-x-daily:${date}`) >>> 0 || 1;
}

/* ------------------------------- small helpers ----------------------------- */

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function sanitizeUpgrades(raw?: Partial<Record<UpgradeId, number>> | null): Record<UpgradeId, number> {
  const out = {} as Record<UpgradeId, number>;
  for (const def of UPGRADES) {
    const value = raw ? Number(raw[def.id]) : 0;
    out[def.id] = clamp(Number.isFinite(value) ? Math.round(value) : 0, 0, def.max);
  }
  return out;
}

function gRand(g: RunState): number {
  g.rngState = (Math.imul(g.rngState >>> 0, 1664525) + 1013904223) >>> 0;
  return g.rngState / 4294967296;
}

function gInt(g: RunState, n: number): number {
  return Math.floor(gRand(g) * Math.max(1, n));
}

function fireStateAt(time: number, idx: number): 0 | 1 | 2 {
  const phase = (time + ((idx * 37) % 16) * 0.21) % 3.2;
  if (phase > 2.25) return 2;
  if (phase > 1.75) return 1;
  return 0;
}

/** Exposed so the renderer can draw vents and warnings with the same timing. */
export function fireTrapState(time: number, idx: number): 0 | 1 | 2 {
  return fireStateAt(time, idx);
}

/* ------------------------------ passability -------------------------------- */

function playerCanEnter(g: RunState, x: number, y: number): boolean {
  const m = g.maze;
  if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) return false;
  const i = y * m.cols + x;
  const t = m.tiles[i];
  if (t === T.WALL) return false;
  if (t === T.EXIT) return g.exitOpen;
  if (t === T.PHASE) return g.effects.phase > 0;
  if (t === T.SHIFT_A) return g.shiftPhase === 0;
  if (t === T.SHIFT_B) return g.shiftPhase === 1;
  if (t === T.CRUMBLE) return !g.crumbleTimers.has(i);
  return true;
}

function enemyCanEnter(g: RunState, x: number, y: number): boolean {
  const m = g.maze;
  if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) return false;
  const i = y * m.cols + x;
  const t = m.tiles[i];
  if (t === T.WALL || t === T.HIDDEN || t === T.PHASE) return false;
  if (t === T.SHIFT_A) return g.shiftPhase === 0;
  if (t === T.SHIFT_B) return g.shiftPhase === 1;
  if (t === T.CRUMBLE) return !g.crumbleTimers.has(i);
  return true;
}

/** Conservative passability used for planning moves of walls and floors. */
function planCanEnter(g: RunState, x: number, y: number, shiftPhase: number): boolean {
  const m = g.maze;
  if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) return false;
  const t = m.tiles[y * m.cols + x];
  if (t === T.WALL || t === T.HIDDEN || t === T.PHASE) return false;
  if (t === T.SHIFT_A) return shiftPhase === 0;
  if (t === T.SHIFT_B) return shiftPhase === 1;
  return true;
}

function hasSight(g: RunState, x1: number, y1: number, x2: number, y2: number): boolean {
  const m = g.maze;
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.ceil(dist / (m.cell * 0.5));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = cellAtX(m, x1 + (x2 - x1) * t);
    const y = cellAtY(m, y1 + (y2 - y1) * t);
    const idx = y * m.cols + x;
    const tile = m.tiles[idx];
    if (tile === T.WALL || tile === T.HIDDEN || tile === T.PHASE) return false;
    if (tile === T.SHIFT_A && g.shiftPhase !== 0) return false;
    if (tile === T.SHIFT_B && g.shiftPhase !== 1) return false;
    if (tile === T.CRUMBLE && g.crumbleTimers.has(idx)) return false;
  }
  return true;
}

/* ------------------------------ level building ----------------------------- */

type BuildOptions = {
  up: Record<UpgradeId, number>;
  status: Status;
  score: number;
  lives: number;
  maxLives: number;
  defeatedBosses: number[];
  clearedMazes: number;
  mazeIndex: number;
  bossRushIndex: number;
  dailyDate: string | null;
};

function makePlayer(m: Maze, startCell: number): RunState["player"] {
  const sx = startCell % m.cols;
  const sy = (startCell - sx) / m.cols;
  return {
    x: cellCenterX(m, sx),
    y: cellCenterY(m, sy),
    r: m.cell * 0.32,
    cx: sx,
    cy: sy,
    nx: sx,
    ny: sy,
    t: 0,
    dir: 2,
    moving: false,
    bufferDir: -1,
    bufferTimer: 0,
    sliding: false,
    dashTimer: 0,
    invuln: 1.2,
    hitFlash: 0,
    portalCooldown: 0,
    trail: [],
  };
}

function itemPool(g: RunState, dist: Int32Array): number[] {
  const m = g.maze;
  const out: number[] = [];
  const keepClear = g.cfg.boss ? 4 : 0;
  const bcx = Math.floor(m.cols / 2);
  const bcy = Math.floor(m.rows / 2);
  for (let i = 0; i < m.tiles.length; i++) {
    if (m.tiles[i] !== T.FLOOR || i === m.start || i === m.exit || dist[i] < 0) continue;
    if (keepClear > 0) {
      const x = i % m.cols;
      const y = (i - x) / m.cols;
      if (Math.abs(x - bcx) + Math.abs(y - bcy) < keepClear) continue;
    }
    out.push(i);
  }
  return out;
}

function placeFeatureTiles(g: RunState, rng: Rng, cfg: LevelConfig, dist: Int32Array): void {
  const m = g.maze;
  const cols = m.cols;
  const rows = m.rows;
  const wl = cfg.worldLevel;
  const has = (id: LevelConfig["mechanics"][number]) => cfg.mechanics.includes(id);
  const used = new Set<number>();
  const bossCx = Math.floor(cols / 2);
  const bossCy = Math.floor(rows / 2);
  const nearBoss = (x: number, y: number) => cfg.boss && Math.abs(x - bossCx) <= 3 && Math.abs(y - bossCy) <= 3;
  const candidates = (): number[] => {
    const out: number[] = [];
    for (let i = 0; i < m.tiles.length; i++) {
      if (m.tiles[i] !== T.FLOOR) continue;
      if (i === m.start || i === m.exit || used.has(i)) continue;
      const x = i % cols;
      const y = (i - x) / cols;
      if (dist[i] < 3) continue;
      if (nearBoss(x, y)) continue;
      if (x < 1 || y < 1 || x > cols - 2 || y > rows - 2) continue;
      out.push(i);
    }
    return out;
  };
  const mark = (i: number, tile: number): void => {
    m.tiles[i] = tile;
    used.add(i);
  };

  // Conveyor belts first: straight runs along a row or column.
  if (has("conveyor")) {
    const runs = 2 + Math.floor(wl / 9);
    for (let r = 0; r < runs; r++) {
      const pool = candidates();
      rng.shuffle(pool);
      for (const startIdx of pool) {
        const sx = startIdx % cols;
        const sy = (startIdx - sx) / cols;
        const dir = rng.int(4);
        const [dx, dy] = DIRS[dir];
        const run: number[] = [startIdx];
        let cx = sx + dx;
        let cy = sy + dy;
        while (run.length < 5) {
          if (cx < 1 || cy < 1 || cx > cols - 2 || cy > rows - 2) break;
          const ni = cy * cols + cx;
          if (m.tiles[ni] !== T.FLOOR || ni === m.start || ni === m.exit || used.has(ni) || nearBoss(cx, cy)) break;
          if (dist[ni] < 3) break;
          run.push(ni);
          cx += dx;
          cy += dy;
        }
        if (run.length >= 2) {
          for (const ni of run) {
            mark(ni, T.CONVEYOR);
            m.conveyorDir[ni] = dir;
          }
          break;
        }
      }
    }
  }

  // Ice patches.
  if (has("ice")) {
    const patches = 2 + (wl >= 14 ? 1 : 0);
    for (let p = 0; p < patches; p++) {
      const pool = candidates();
      rng.shuffle(pool);
      const first = pool[0];
      if (first === undefined) break;
      const cells = [first];
      const target = 4 + rng.int(4);
      for (let guard = 0; guard < 30 && cells.length < target; guard++) {
        const base = rng.pick(cells);
        const bx = base % cols;
        const by = (base - bx) / cols;
        const d = rng.int(4);
        const nx = bx + DIRS[d][0];
        const ny = by + DIRS[d][1];
        if (nx < 1 || ny < 1 || nx > cols - 2 || ny > rows - 2) continue;
        const ni = ny * cols + nx;
        if (m.tiles[ni] !== T.FLOOR || ni === m.start || ni === m.exit || used.has(ni) || nearBoss(nx, ny)) continue;
        if (dist[ni] < 3) continue;
        cells.push(ni);
      }
      for (const ni of cells) mark(ni, T.ICE);
    }
  }

  // Ground traps.
  if (has("fire")) {
    const count = 3 + Math.floor(wl / 5) + (cfg.boss ? 2 : 0);
    const pool = candidates();
    rng.shuffle(pool);
    for (let i = 0; i < count && i < pool.length; i++) mark(pool[i], T.FIRE);
  }

  // Collapsing floor.
  if (has("crumble")) {
    const count = 4 + Math.floor(wl / 6);
    const pool = candidates();
    rng.shuffle(pool);
    for (let i = 0; i < count && i < pool.length; i++) mark(pool[i], T.CRUMBLE);
  }

  // Teleporter pairs.
  if (has("portal")) {
    const pairs = 1 + (wl >= 15 || cfg.boss ? 1 : 0);
    for (let p = 0; p < pairs; p++) {
      const pool = candidates();
      if (pool.length < 2) break;
      rng.shuffle(pool);
      const a = pool[0];
      let b = pool[1];
      const ax = a % cols;
      const ay = (a - ax) / cols;
      let bestD = -1;
      for (const cand of pool.slice(1, Math.min(pool.length, 30))) {
        const bx = cand % cols;
        const by = (cand - bx) / cols;
        const d = Math.abs(ax - bx) + Math.abs(ay - by);
        if (d > bestD) {
          bestD = d;
          b = cand;
        }
      }
      if (b === undefined || bestD < 4) continue;
      mark(a, T.PORTAL);
      mark(b, T.PORTAL);
      m.portalTo[a] = b;
      m.portalTo[b] = a;
    }
  }

  // Pressure plates.
  if (has("switch") && cfg.switchCount > 0) {
    const pool = candidates();
    rng.shuffle(pool);
    for (let i = 0; i < cfg.switchCount && i < pool.length; i++) mark(pool[i], T.SWITCH);
  }
}

/** Optional shortcut cells cut out of walls. Returns the cell indices. */
function placeSecretWalls(g: RunState, rng: Rng, tile: number, count: number): number[] {
  const m = g.maze;
  const cols = m.cols;
  const rows = m.rows;
  const out: number[] = [];
  const taken = new Set<number>();
  for (let i = 0; i < m.tiles.length; i++) {
    const t = m.tiles[i];
    if (t === T.HIDDEN || t === T.SHIFT_A || t === T.SHIFT_B || t === T.PHASE) taken.add(i);
  }
  const candidates: { idx: number; axis: "h" | "v" }[] = [];
  for (let y = 2; y < rows - 2; y++) {
    for (let x = 2; x < cols - 2; x++) {
      const i = y * cols + x;
      if (m.tiles[i] !== T.WALL || taken.has(i)) continue;
      const hOk = m.tiles[i - 1] !== T.WALL && m.tiles[i + 1] !== T.WALL;
      const vOk = m.tiles[i - cols] !== T.WALL && m.tiles[i + cols] !== T.WALL;
      // Never open a wall next to the start cell.
      if (Math.abs(x - 1) + Math.abs(y - 1) <= 2) continue;
      if (hOk) candidates.push({ idx: i, axis: "h" });
      else if (vOk) candidates.push({ idx: i, axis: "v" });
    }
  }
  rng.shuffle(candidates);
  for (const c of candidates) {
    if (out.length >= count) break;
    if (taken.has(c.idx)) continue;
    // Avoid two secret cells side by side.
    const x = c.idx % cols;
    const y = (c.idx - x) / cols;
    if (out.some((o) => Math.abs((o % cols) - x) + Math.abs(Math.floor(o / cols) - y) <= 1)) continue;
    m.tiles[c.idx] = tile;
    taken.add(c.idx);
    out.push(c.idx);
  }
  return out;
}

function placeShiftWalls(g: RunState, rng: Rng, count: number): void {
  placeSecretWalls(g, rng, T.SHIFT_A, count);
  placeSecretWalls(g, rng, T.SHIFT_B, count);
}

function addBeam(g: RunState, cx1: number, cy1: number, cx2: number, cy2: number, rng: Rng): Beam {
  const m = g.maze;
  return {
    x1: cellCenterX(m, cx1),
    y1: cellCenterY(m, cy1),
    x2: cellCenterX(m, cx2),
    y2: cellCenterY(m, cy2),
    cx1,
    cy1,
    cx2,
    cy2,
    stage: "idle",
    timer: 0.6 + rng.next() * 2.0,
    period: 2.0 + rng.next() * 0.9,
    warn: 0.7,
    active: 0.8,
  };
}

function placeHazardBeams(g: RunState, rng: Rng, cfg: LevelConfig): void {
  const m = g.maze;
  const want = 2 + Math.floor(cfg.worldLevel / 10);
  const sx = m.start % m.cols;
  const sy = Math.floor(m.start / m.cols);
  let added = 0;
  for (let tries = 0; tries < 60 && added < want; tries++) {
    const horizontal = rng.chance(0.5);
    if (horizontal) {
      const y = 1 + rng.int(m.rows - 2);
      const x = 1 + rng.int(m.cols - 2);
      if (!enemyCanEnter(g, x, y)) continue;
      let xa = x;
      let xb = x;
      while (xa > 1 && enemyCanEnter(g, xa - 1, y)) xa--;
      while (xb < m.cols - 2 && enemyCanEnter(g, xb + 1, y)) xb++;
      if (xb - xa < 4) continue;
      // Keep beams off the start cell row or column so new players are not hit at spawn.
      if (y === sy) continue;
      g.beams.push(addBeam(g, xa, y, xb, y, rng));
      added += 1;
    } else {
      const x = 1 + rng.int(m.cols - 2);
      const y = 1 + rng.int(m.rows - 2);
      if (!enemyCanEnter(g, x, y)) continue;
      let ya = y;
      let yb = y;
      while (ya > 1 && enemyCanEnter(g, x, ya - 1)) ya--;
      while (yb < m.rows - 2 && enemyCanEnter(g, x, yb + 1)) yb++;
      if (yb - ya < 4) continue;
      if (x === sx) continue;
      g.beams.push(addBeam(g, x, ya, x, yb, rng));
      added += 1;
    }
  }
}

function makeItem(g: RunState, kind: ItemKind, cell: number, seed: number, power: PowerId | null): ItemState {
  const m = g.maze;
  const cx = cell % m.cols;
  const cy = (cell - cx) / m.cols;
  return {
    id: g.nextId++,
    kind,
    x: cellCenterX(m, cx),
    y: cellCenterY(m, cy),
    cx,
    cy,
    r: m.cell * (kind === "relic" || kind === "power" || kind === "mystery" ? 0.36 : 0.3),
    power,
    taken: false,
    hidden: kind === "relic",
    bob: seed,
  };
}

type PlaceOpts = { far?: boolean; deadEnd?: boolean; minDist?: number };

function placeKinds(g: RunState, kind: ItemKind, count: number, rng: Rng, dist: Int32Array, opts: PlaceOpts = {}): void {
  if (count <= 0) return;
  const m = g.maze;
  const pool = itemPool(g, dist);
  const occupied = new Set<number>();
  for (const it of g.items) occupied.add(it.cy * m.cols + it.cx);
  const adjacentTaken = (cell: number): boolean => {
    const x = cell % m.cols;
    const y = (cell - x) / m.cols;
    for (const it of g.items) {
      if (Math.abs(it.cx - x) + Math.abs(it.cy - y) <= 1) return true;
    }
    return false;
  };
  let maxDist = 0;
  for (const c of pool) if (dist[c] > maxDist) maxDist = dist[c];
  let candidates = pool.filter((c) => !occupied.has(c) && dist[c] >= (opts.minDist ?? 2));
  if (opts.far) candidates = candidates.filter((c) => dist[c] >= maxDist * 0.6 || maxDist < 6);
  if (opts.deadEnd) {
    const dead = candidates.filter((cell) => {
      const x = cell % m.cols;
      const y = (cell - x) / m.cols;
      let open = 0;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= m.cols || ny >= m.rows) continue;
        if (m.tiles[ny * m.cols + nx] !== T.WALL) open += 1;
      }
      return open === 1 && dist[cell] >= 5;
    });
    if (dead.length > 0) candidates = dead;
  }
  rng.shuffle(candidates);
  if (opts.far) candidates.sort((a, b) => dist[b] - dist[a]);
  const chosen: number[] = [];
  const spaced = candidates.filter((c) => !adjacentTaken(c));
  const list = spaced.length >= count ? spaced : candidates;
  const usedPicked = new Set<number>();
  for (const c of list) {
    if (chosen.length >= count) break;
    if (usedPicked.has(c)) continue;
    if (!opts.far && !opts.deadEnd && chosen.length > 0) {
      const x = c % m.cols;
      const y = (c - x) / m.cols;
      const tooClose = chosen.some((o) => {
        const ox = o % m.cols;
        const oy = (o - ox) / m.cols;
        return Math.abs(ox - x) + Math.abs(oy - y) < 2;
      });
      if (tooClose) continue;
    }
    chosen.push(c);
    usedPicked.add(c);
  }
  // Top up if spacing rules left us short.
  if (chosen.length < count) {
    for (const c of candidates) {
      if (chosen.length >= count) break;
      if (!chosen.includes(c)) chosen.push(c);
    }
  }
  for (let i = 0; i < chosen.length; i++) {
    const cell = chosen[i];
    let power: PowerId | null = null;
    if (kind === "power") power = g.cfg.noPowerups ? null : POWERS[rng.int(POWERS.length)].id;
    g.items.push(makeItem(g, kind, cell, rng.next() * Math.PI * 2, power));
  }
}

function createEnemyState(g: RunState, kind: EnemyKind, cx: number, cy: number, rng: Rng): EnemyState {
  const m = g.maze;
  const def = ENEMIES[kind];
  const e: EnemyState = {
    id: g.nextId++,
    kind,
    x: cellCenterX(m, cx),
    y: cellCenterY(m, cy),
    cx,
    cy,
    nx: cx,
    ny: cy,
    t: 0,
    dir: rng.int(4),
    speed: def.speed,
    state: "patrol",
    stateTimer: 0,
    stun: 0,
    alert: 0,
    seed: rng.next() * Math.PI * 2,
    lastKnown: cy * m.cols + cx,
    alpha: 1,
    phase: 3 + rng.next() * 3,
    spawnIn: 0,
    laserDir: 1,
    laserTimer: 1.5 + rng.next() * 1.5,
    laserLen: 0,
    laserStage: 0,
  };
  if (kind === "laserguard") aimLaserGuard(g, e);
  return e;
}

function aimLaserGuard(g: RunState, e: EnemyState): void {
  let bestDir = -1;
  let bestLen = 0;
  for (let d = 0; d < 4; d++) {
    const [dx, dy] = DIRS[d];
    let len = 0;
    let x = e.cx + dx;
    let y = e.cy + dy;
    while (len < 12 && enemyCanEnter(g, x, y)) {
      len += 1;
      x += dx;
      y += dy;
    }
    if (len > bestLen) {
      bestLen = len;
      bestDir = d;
    }
  }
  if (bestDir >= 0) {
    e.laserDir = bestDir;
    e.laserLen = bestLen;
  } else {
    e.laserLen = 0;
  }
}

function placeEnemies(g: RunState, rng: Rng, dist: Int32Array): void {
  const cfg = g.cfg;
  if (cfg.mode === "survival") return;
  const m = g.maze;
  const kinds = cfg.enemyKinds.length > 0 ? cfg.enemyKinds : (["patrol"] as EnemyKind[]);
  const pool: number[] = [];
  for (let i = 0; i < m.tiles.length; i++) {
    const x = i % m.cols;
    const y = (i - x) / m.cols;
    if (cfg.boss && Math.abs(x - Math.floor(m.cols / 2)) <= 3 && Math.abs(y - Math.floor(m.rows / 2)) <= 3) continue;
    if (dist[i] < (cfg.world === 0 ? 8 : 6)) continue;
    if (i === m.exit || i === m.start) continue;
    if (!enemyCanEnter(g, x, y)) continue;
    if (m.tiles[i] === T.PHASE || m.tiles[i] === T.HIDDEN || m.tiles[i] === T.SHIFT_A || m.tiles[i] === T.SHIFT_B) continue;
    pool.push(i);
  }
  rng.shuffle(pool);
  const usedCells: number[] = [];
  let placed = 0;
  let tries = 0;
  while (placed < cfg.enemyCount && tries < 200) {
    tries += 1;
    const pick = rng.pick(pool);
    const x = pick % m.cols;
    const y = (pick - x) / m.cols;
    if (usedCells.some((u) => Math.abs((u % m.cols) - x) + Math.abs(Math.floor(u / m.cols) - y) < 2)) continue;
    let kind = kinds[placed % kinds.length];
    if (kind === "laserguard") {
      const probe = createEnemyState(g, "laserguard", x, y, rng);
      if (probe.laserLen < 2) kind = "patrol";
    }
    const e = createEnemyState(g, kind, x, y, rng);
    g.enemies.push(e);
    usedCells.push(pick);
    placed += 1;
  }
}

function placeBoss(g: RunState, rng: Rng): void {
  const m = g.maze;
  if (!g.cfg.boss) return;
  const cx = Math.floor(m.cols / 2);
  const cy = Math.floor(m.rows / 2);
  const wd = WORLDS[g.world];
  g.boss = {
    world: g.world,
    name: wd.boss.name,
    x: cellCenterX(m, cx),
    y: cellCenterY(m, cy),
    cx,
    cy,
    radius: m.cell * 1.15,
    hp: 3,
    maxHp: 3,
    phase: 3,
    shieldUp: true,
    shieldTimer: 0,
    pylonsNeed: g.cfg.pylonsNeed || 3,
    attackTimer: 3.2,
    spawnTimer: 6,
    hurtFlash: 0,
    floatSeed: rng.next() * Math.PI * 2,
    dying: 0,
  };
  // Clear the center room of traps so the arena is fair.
  for (let y = cy - 2; y <= cy + 2; y++) {
    for (let x = cx - 2; x <= cx + 2; x++) {
      if (x > 0 && y > 0 && x < m.cols - 1 && y < m.rows - 1) {
        const i = y * m.cols + x;
        const t = m.tiles[i];
        if (t === T.WALL || t === T.FIRE || t === T.ICE || t === T.CRUMBLE || t === T.CONVEYOR || t === T.SHIFT_A || t === T.SHIFT_B) {
          m.tiles[i] = T.FLOOR;
          m.conveyorDir[i] = -1;
        }
      }
    }
  }
  g.items = g.items.filter((it) => !(Math.abs(it.cx - cx) <= 2 && Math.abs(it.cy - cy) <= 2));
  spawnPylons(g, rng);
}

function spawnPylons(g: RunState, rng: Rng): void {
  const m = g.maze;
  if (!g.boss) return;
  const pool: number[] = [];
  for (let i = 0; i < m.tiles.length; i++) {
    if (m.tiles[i] !== T.FLOOR || i === m.start) continue;
    const x = i % m.cols;
    const y = (i - x) / m.cols;
    if (Math.abs(x - g.boss.cx) + Math.abs(y - g.boss.cy) < 5) continue;
    if (g.items.some((it) => !it.taken && it.cx === x && it.cy === y)) continue;
    pool.push(i);
  }
  rng.shuffle(pool);
  pool.sort((a, b) => {
    const ax = a % m.cols;
    const ay = Math.floor(a / m.cols);
    const bx = b % m.cols;
    const by = Math.floor(b / m.cols);
    return bx + by - (ax + ay);
  });
  const chosen: number[] = [];
  for (let tries = 0; tries < 20 && chosen.length < g.boss.pylonsNeed; tries++) {
    for (const c of pool) {
      if (chosen.length >= g.boss.pylonsNeed) break;
      if (chosen.includes(c)) continue;
      if (g.items.some((it) => !it.taken && it.kind === "pylon" && it.cx === c % m.cols && it.cy === Math.floor(c / m.cols))) continue;
      const x = c % m.cols;
      const y = (c - x) / m.cols;
      const farEnough = chosen.every((o) => {
        const ox = o % m.cols;
        const oy = Math.floor(o / m.cols);
        return Math.abs(ox - x) + Math.abs(oy - y) >= Math.max(4, Math.floor(m.cols / 3) - tries);
      });
      if (tries < 10 && !farEnough) continue;
      chosen.push(c);
    }
  }
  for (const c of chosen) g.items.push(makeItem(g, "pylon", c, rng.next() * Math.PI * 2, null));
}

function buildLevel(cfg: LevelConfig, opts: BuildOptions): RunState {
  const rng = makeRng(cfg.seed);
  const layout = generateLayout(rng, cfg.layout, cfg.cols, cfg.rows, cfg.boss);
  const cols = layout.cols;
  const rows = layout.rows;
  const cell = Math.max(12, Math.min(32, Math.floor(Math.min(PLAY_W / cols, PLAY_H / rows))));
  const ox = PLAY_X + Math.floor((PLAY_W - cols * cell) / 2);
  const oy = PLAY_Y + Math.floor((PLAY_H - rows * cell) / 2);
  const maze: Maze = {
    cols,
    rows,
    cell,
    ox,
    oy,
    tiles: layout.tiles,
    layout: cfg.layout,
    start: layout.start,
    exit: layout.exit,
    conveyorDir: layout.conveyorDir,
    portalTo: layout.portalTo,
  };
  const dist = bfsDistances(cols, rows, maze.start, (x, y) => maze.tiles[y * cols + x] !== T.WALL);
  const g: RunState = {
    mode: cfg.mode,
    status: opts.status,
    time: 0,
    timeLeft: cfg.timerUp ? 0 : cfg.timeLimit,
    timerUp: cfg.timerUp,
    elapsed: 0,
    score: opts.score,
    lives: opts.lives,
    maxLives: opts.maxLives,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    seed: cfg.seed,
    level: cfg.level,
    world: clamp(cfg.world, 0, WORLDS.length - 1),
    worldLevel: cfg.worldLevel,
    mazeIndex: opts.mazeIndex,
    challengeId: cfg.challengeId,
    dailyDate: opts.dailyDate,
    cfg,
    up: opts.up,
    maze,
    player: makePlayer(maze, maze.start),
    items: [],
    enemies: [],
    boss: null,
    beams: [],
    effects: { speed: 0, freeze: 0, scanner: 0, magnet: 0, phase: 0, invuln: 0 },
    cooldowns: { dash: 0, pulse: 0, phase: 0 },
    cooldownMax: { dash: 2.4, pulse: 7, phase: 14 },
    shieldCharges: 0,
    shieldCap: 1 + opts.up.shield,
    orbs: 0,
    orbsNeed: 0,
    coinsTaken: 0,
    coinsTotal: 0,
    keys: 0,
    keysNeed: 0,
    switchesOn: 0,
    switchesNeed: 0,
    relicFound: false,
    relicTotal: 0,
    pylonsOn: 0,
    exitOpen: false,
    damageTaken: 0,
    crumbleTimers: new Map(),
    revealed: new Set(),
    switchCells: [],
    switchDone: [],
    shiftPhase: 0,
    shiftTimer: 8,
    particles: [],
    texts: [],
    announce: null,
    sfx: [],
    shake: 0,
    hint: "",
    hintTimer: 0,
    creditsEarned: 0,
    defeatedBosses: opts.defeatedBosses.slice(),
    nextId: 1,
    lastClear: null,
    rngState: (cfg.seed ^ 0x9e3779b9) >>> 0 || 1,
    survivalWave: 1,
    survivalSpawn: 1.4,
    survivalPowerTimer: 6,
    clearedMazes: opts.clearedMazes,
    bossRushIndex: opts.bossRushIndex,
    failReason: "",
    tickAcc: 0,
  };

  const has = (id: LevelConfig["mechanics"][number]) => cfg.mechanics.includes(id);

  // 1. Floor features.
  placeFeatureTiles(g, rng, cfg, dist);

  // 2. Secret, phase and shifting walls (optional shortcuts cut out of walls).
  const hiddenCount = has("dark") && !cfg.boss ? 2 : 1;
  if (cfg.world >= 4) placeSecretWalls(g, rng, T.HIDDEN, hiddenCount);
  if (cfg.world >= 7) placeSecretWalls(g, rng, T.PHASE, 1);
  if (has("shift")) placeShiftWalls(g, rng, 4 + Math.floor(cfg.worldLevel / 8));

  // 3. Exit tile and pressure plates.
  for (let i = 0; i < maze.tiles.length; i++) {
    if (maze.tiles[i] === T.SWITCH) {
      g.switchCells.push(i);
      g.switchDone.push(false);
    }
  }
  g.switchesNeed = g.switchCells.length;
  if (!cfg.boss) maze.tiles[maze.exit] = T.EXIT;

  // 4. Collectibles and power-ups.
  placeKinds(g, "orb", cfg.orbCount, rng, dist, { minDist: 3 });
  placeKinds(g, "coin", cfg.coinCount, rng, dist, { minDist: 2 });
  placeKinds(g, "key", cfg.keyCount, rng, dist, { far: true });
  placeKinds(g, "chip", cfg.chipCount, rng, dist, { far: true });
  if (cfg.relic) placeKinds(g, "relic", 1, rng, dist, { deadEnd: true, far: true });
  placeKinds(g, "power", cfg.powerCount, rng, dist, { minDist: 3 });
  if (cfg.mysteryBox) placeKinds(g, "mystery", 1, rng, dist, { far: true });

  g.orbsNeed = g.items.filter((it) => it.kind === "orb").length;
  g.coinsTotal = g.items.filter((it) => it.kind === "coin").length;
  g.keysNeed = g.items.filter((it) => it.kind === "key").length;
  g.relicTotal = g.items.filter((it) => it.kind === "relic").length;

  // 5. Enemies and hazard beams.
  placeEnemies(g, rng, dist);
  if (has("laser")) placeHazardBeams(g, rng, cfg);

  // 6. Guardian.
  placeBoss(g, rng);

  // 7. Exit gate state. With zero requirements the exit is open at once.
  g.exitOpen = !g.boss && g.orbs >= g.orbsNeed && g.keys >= g.keysNeed && g.switchesOn >= g.switchesNeed;
  return g;
}

/* --------------------------------- run API -------------------------------- */

export type CreateRunOptions = {
  mode: ModeId;
  level?: number;
  challengeId?: string | null;
  dailyDate?: string | null;
  seed?: number;
  upgrades?: Partial<Record<UpgradeId, number>>;
};

export function createRun(opts: CreateRunOptions): RunState {
  const up = sanitizeUpgrades(opts.upgrades);
  let cfg: LevelConfig;
  let dailyDate: string | null = null;
  let bossRushIndex = 0;
  const randomSeed = (): number => Math.floor(Math.random() * 0xffffffff) || 1;
  if (opts.mode === "campaign") cfg = levelConfig(opts.level ?? 1);
  else if (opts.mode === "challenge") cfg = modeConfig({ mode: "challenge", challengeId: opts.challengeId ?? null });
  else if (opts.mode === "daily") {
    dailyDate = opts.dailyDate ?? todayString();
    cfg = modeConfig({ mode: "daily", seed: dailySeed(dailyDate), dailyDate });
  } else if (opts.mode === "bossrush") {
    bossRushIndex = 0;
    cfg = bossRushConfig(0);
  } else if (opts.mode === "survival") cfg = modeConfig({ mode: "survival", seed: opts.seed ?? randomSeed() });
  else if (opts.mode === "time") cfg = modeConfig({ mode: "time", seed: opts.seed ?? randomSeed() });
  else cfg = modeConfig({ mode: opts.mode, index: 1, seed: opts.seed ?? randomSeed() });

  return buildLevel(cfg, {
    up,
    status: "ready",
    score: 0,
    lives: cfg.lives,
    maxLives: 5,
    defeatedBosses: [],
    clearedMazes: 0,
    mazeIndex: 1,
    bossRushIndex,
    dailyDate,
  });
}

function levelTitle(g: RunState): string {
  const wd = WORLDS[g.world];
  if (g.mode === "campaign") return `${wd.name} · Maze ${levelInWorld(g.level)}`;
  if (g.mode === "bossrush") return `${wd.boss.name}`;
  if (g.mode === "daily") return `Daily Maze · ${wd.name}`;
  if (g.mode === "survival") return "Survival Arena";
  if (g.mode === "time") return "Time Attack";
  if (g.mode === "challenge") return CHALLENGES_BY_ID[g.challengeId ?? ""]?.name ?? "Challenge";
  return `${MODES_BY_ID[g.mode].name} · Maze ${g.mazeIndex}`;
}

function mechanicLine(cfg: LevelConfig): string {
  const names = cfg.mechanics.map((m) => ({ fire: "Traps", crumble: "Falling floor", ice: "Ice", dark: "Dark zone", portal: "Portals", conveyor: "Belts", laser: "Lasers", switch: "Plates", shift: "Shifting walls" })[m]);
  const uniq = Array.from(new Set(names));
  if (uniq.length === 0) return "Find the orbs and escape.";
  return uniq.join(" · ");
}

function announce(g: RunState, title: string, sub: string, seconds: number): void {
  g.announce = { title, sub, until: g.time + seconds };
  if (g.sfx.length < 6) g.sfx.push("event");
}

export function beginRun(g: RunState): void {
  if (g.status !== "ready") return;
  g.status = "playing";
  g.time = 0;
  g.elapsed = 0;
  g.timeLeft = g.cfg.timerUp ? 0 : g.cfg.timeLimit;
  const sub =
    g.mode === "campaign"
      ? `${mechanicLine(g.cfg)}${g.boss ? " Break the pylons, then hit the guardian." : ""}`
      : g.mode === "daily"
        ? "Same maze for every pilot today."
        : MODES_BY_ID[g.mode].short;
    const tip = g.mode === "campaign" && g.level === 1 ? " Dash into enemies to knock them out." : "";
  announce(g, levelTitle(g), `${sub}${tip}`, 2.4);
  g.sfx.push("start");

}

export function pauseRun(g: RunState): void {
  if (g.status === "playing") g.status = "paused";
}

export function resumeRun(g: RunState): void {
  if (g.status === "paused") g.status = "playing";
}

const NO_OP_INPUT = { mx: 0, my: 0 };

/** Moves on to the next maze in Classic Arcade and Endless Maze. */
export function advanceAfterClear(g: RunState): boolean {
  if (g.status !== "level-clear") return false;
  if (g.mode !== "classic" && g.mode !== "endless") return false;
  const prev = g;
  const nextIndex = prev.mazeIndex + 1;
  const seed = Math.floor(Math.random() * 0xffffffff) || 1;
  const cfg = modeConfig({ mode: prev.mode, index: nextIndex, seed });
  let lives = prev.lives;
  if (prev.mode === "endless" && nextIndex % 3 === 0) lives = Math.min(prev.maxLives, lives + 1);
  // Small breather reward keeps the streak going.
  lives = Math.min(prev.maxLives, lives);
  const next = buildLevel(cfg, {
    up: prev.up,
    status: "playing",
    score: prev.score,
    lives,
    maxLives: prev.maxLives,
    defeatedBosses: prev.defeatedBosses,
    clearedMazes: prev.clearedMazes + 1,
    mazeIndex: nextIndex,
    bossRushIndex: prev.bossRushIndex,
    dailyDate: prev.dailyDate,
  });
  Object.assign(prev, next);
  prev.mazeIndex = nextIndex;
  prev.creditsEarned = 0;
  announce(prev, levelTitle(prev), mechanicLine(prev.cfg), 2.2);
  prev.sfx.push("start");
  return true;
}

/* --------------------------------- scoring -------------------------------- */

function pushText(g: RunState, x: number, y: number, text: string, color: string, life = 0.9): void {
  g.texts.push({ x, y, text, color, life, max: life });
  if (g.texts.length > 28) g.texts.shift();
}

function burst(g: RunState, x: number, y: number, count: number, color: string, speed = 1): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (20 + Math.random() * 70) * speed;
    g.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.3 + Math.random() * 0.35,
      max: 0.65,
      size: 1.5 + Math.random() * 2.4,
      color,
    });
  }
  if (g.particles.length > 180) g.particles.splice(0, g.particles.length - 180);
}

function hint(g: RunState, text: string): void {
  if (g.hint === text && g.hintTimer > 0.6) return;
  g.hint = text;
  g.hintTimer = 1.8;
}

function exitLockedReason(g: RunState): string {
  const parts: string[] = [];
  if (g.orbs < g.orbsNeed) parts.push(`${g.orbsNeed - g.orbs} orb${g.orbsNeed - g.orbs > 1 ? "s" : ""}`);
  if (g.keys < g.keysNeed) parts.push(`${g.keysNeed - g.keys} key${g.keysNeed - g.keys > 1 ? "s" : ""}`);
  if (g.switchesOn < g.switchesNeed) parts.push(`${g.switchesNeed - g.switchesOn} plate${g.switchesNeed - g.switchesOn > 1 ? "s" : ""}`);
  return `Exit locked: find ${parts.join(", ")}`;
}

function refreshExit(g: RunState): void {
  const open = !g.boss && g.orbs >= g.orbsNeed && g.keys >= g.keysNeed && g.switchesOn >= g.switchesNeed;
  if (open && !g.exitOpen) {
    announce(g, "Exit open!", g.cfg.targetTime > 0 && g.elapsed <= g.cfg.targetTime ? "Beat the target time!" : "Find the glowing gate.", 1.8);
    if (g.sfx.length < 6) g.sfx.push("unlock");
  }
  g.exitOpen = open;
}

function addCombo(g: RunState): number {
  g.combo += 1;
  g.comboTimer = 6;
  g.multiplier = comboMultiplier(g.combo);
  return g.multiplier;
}

/** Adds points to the score (no combo change). */
function award(g: RunState, base: number, x: number, y: number, color: string, useCombo = true): number {
  const mult = useCombo ? g.multiplier : 1;
  const points = Math.round(base * mult);
  g.score += points;
  pushText(g, x, y, mult > 1 ? `+${points} x${mult}` : `+${points}`, color);
  return points;
}

/* ------------------------------ item actions ------------------------------ */

function applyPower(g: RunState, id: PowerId, atX: number, atY: number): void {
  const def = POWERS_BY_ID[id];
  const p = g.player;
  if (def.duration > 0) {
    if (id === "speed" || id === "freeze" || id === "scanner" || id === "magnet") {
      const key = id as "speed" | "freeze" | "scanner" | "magnet";
      g.effects[key] = Math.max(g.effects[key], def.duration);
    }
  }
  switch (id) {
    case "shield": {
      const amount = 1 + g.up.shield;
      g.shieldCharges = Math.min(g.shieldCap, g.shieldCharges + amount);
      pushText(g, atX, atY, "+Shield", def.color);
      g.sfx.push("shield");
      break;
    }
    case "speed": {
      pushText(g, atX, atY, "Speed up!", def.color);
      g.sfx.push("power");
      break;
    }
    case "freeze": {
      const radius = g.maze.cell * 9;
      for (const e of g.enemies) {
        if (e.spawnIn > 0) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= radius) {
          e.stun = Math.max(e.stun, def.duration);
          e.state = "recover";
          e.stateTimer = def.duration;
          if (e.kind === "laserguard") {
            e.laserStage = 0;
            e.laserTimer = 1.5;
          }
        }
      }
      if (g.boss) g.boss.attackTimer += 2.5;
      pushText(g, atX, atY, "Freeze!", def.color);
      g.sfx.push("freeze");
      break;
    }
    case "scanner": {
      revealNearby(g, g.maze.cell * 30);
      pushText(g, atX, atY, "Scan!", def.color);
      g.sfx.push("scan");
      break;
    }
    case "magnet": {
      pushText(g, atX, atY, "Magnet!", def.color);
      g.sfx.push("power");
      break;
    }
    case "teleport": {
      const target = safeWarpCell(g);
      if (target >= 0) {
        const m = g.maze;
        const tx = target % m.cols;
        const ty = (target - tx) / m.cols;
        burst(g, p.x, p.y, 12, def.color);
        p.cx = tx;
        p.cy = ty;
        p.nx = tx;
        p.ny = ty;
        p.t = 0;
        p.moving = false;
        p.sliding = false;
        p.portalCooldown = 1.2;
        syncPlayerPixel(g);
        burst(g, p.x, p.y, 12, def.color);
        pushText(g, p.x, p.y - 12, "Warp!", def.color);
      }
      g.sfx.push("teleport");
      break;
    }
    case "star": {
      g.score += 1000;
      pushText(g, atX, atY, "+1000", def.color);
      g.sfx.push("rare");
      break;
    }
    case "life": {
      g.lives = Math.min(g.maxLives, g.lives + 1);
      pushText(g, atX, atY, "+1 Life", def.color);
      g.sfx.push("life");
      break;
    }
  }
}

function safeWarpCell(g: RunState): number {
  const m = g.maze;
  const best: number[] = [];
  let bestScore = -1;
  for (let i = 0; i < m.tiles.length; i++) {
    const t = m.tiles[i];
    if (t !== T.FLOOR && t !== T.ICE) continue;
    if (i === m.start || i === m.exit) continue;
    if (g.items.some((it) => !it.taken && it.cx === i % m.cols && it.cy === Math.floor(i / m.cols) && it.kind !== "coin")) continue;
    if (g.boss) {
      const bx = i % m.cols;
      const by = Math.floor(i / m.cols);
      if (Math.abs(bx - g.boss.cx) + Math.abs(by - g.boss.cy) < 4) continue;
    }
    const x = cellCenterX(m, i % m.cols);
    const y = cellCenterY(m, Math.floor(i / m.cols));
    let nearest = Infinity;
    for (const e of g.enemies) nearest = Math.min(nearest, Math.hypot(e.x - x, e.y - y));
    if (g.boss) nearest = Math.min(nearest, Math.hypot(g.boss.x - x, g.boss.y - y));
    if (nearest > bestScore) {
      bestScore = nearest;
      best.length = 0;
      best.push(i);
    } else if (nearest === bestScore) best.push(i);
  }
  if (best.length === 0) return -1;
  return best[gInt(g, best.length)];
}

function revealNearby(g: RunState, radiusPx: number): void {
  const m = g.maze;
  const p = g.player;
  for (let i = 0; i < m.tiles.length; i++) {
    if (m.tiles[i] !== T.HIDDEN || g.revealed.has(i)) continue;
    const x = m.ox + (i % m.cols) * m.cell + m.cell / 2;
    const y = m.oy + Math.floor(i / m.cols) * m.cell + m.cell / 2;
    if (Math.hypot(x - p.x, y - p.y) <= radiusPx) {
      g.revealed.add(i);
      g.score += SCORE.secret;
      pushText(g, x, y - m.cell * 0.4, "Secret passage +500", "#fde047", 1.3);
      g.sfx.push("secret");
      burst(g, x, y, 8, "#fde047");
    }
  }
  for (const it of g.items) {
    if (it.taken || !it.hidden) continue;
    if (Math.hypot(it.x - p.x, it.y - p.y) <= radiusPx) {
      it.hidden = false;
      burst(g, it.x, it.y, 8, "#fde047");
    }
  }
}

function dropBossShield(g: RunState): void {
  const b = g.boss;
  if (!b || !b.shieldUp) return;
  b.shieldUp = false;
  b.shieldTimer = 7.5;
  announce(g, "Shield down!", `Touch ${b.name} now!`, 1.8);
  g.sfx.push("unlock");
}

function resetBossShield(g: RunState): void {
  const b = g.boss;
  if (!b) return;
  for (const it of g.items) if (it.kind === "pylon") it.taken = true;
  g.pylonsOn = 0;
  b.shieldUp = true;
  b.shieldTimer = 0;
  const rng = makeRng(g.rngState);
  spawnPylons(g, rng);
  g.rngState = rng.state;
}

function collectItem(g: RunState, item: ItemState): void {
  if (item.taken) return;
  item.taken = true;
  const p = g.player;
  switch (item.kind) {
    case "orb": {
      g.orbs += 1;
      addCombo(g);
      award(g, SCORE.orb, item.x, item.y, "#67e8f9");
      g.sfx.push("pickup");
      burst(g, item.x, item.y, 5, "#67e8f9");
      refreshExit(g);
      break;
    }
    case "coin": {
      g.coinsTaken += 1;
      addCombo(g);
      award(g, SCORE.coin, item.x, item.y, "#fde047");
      g.sfx.push("coin");
      burst(g, item.x, item.y, 4, "#fde047");
      break;
    }
    case "key": {
      g.keys += 1;
      addCombo(g);
      award(g, SCORE.key, item.x, item.y, "#fbbf24");
      g.sfx.push("key");
      burst(g, item.x, item.y, 8, "#fbbf24");
      refreshExit(g);
      break;
    }
    case "chip": {
      addCombo(g);
      award(g, SCORE.chip, item.x, item.y, "#22d3ee");
      g.sfx.push("pickup");
      burst(g, item.x, item.y, 6, "#22d3ee");
      break;
    }
    case "relic": {
      g.relicFound = true;
      addCombo(g);
      award(g, SCORE.relic, item.x, item.y, "#fde047");
      g.sfx.push("relic");
      burst(g, item.x, item.y, 16, "#fde047");
      g.shake = Math.max(g.shake, 4);
      break;
    }
    case "pylon": {
      g.pylonsOn += 1;
      addCombo(g);
      award(g, SCORE.pylon, item.x, item.y, "#f0abfc");
      g.sfx.push("key");
      burst(g, item.x, item.y, 12, "#f0abfc");
      if (g.boss && g.boss.shieldUp && g.pylonsOn >= g.boss.pylonsNeed) dropBossShield(g);
      break;
    }
    case "mystery": {
      award(g, SCORE.mystery, item.x, item.y, "#f0abfc", false);
      const roll = gInt(g, 4);
      if (roll === 0) {
        g.score += 500;
        pushText(g, item.x, item.y - 10, "+500 bonus", "#fde047");
      } else if (roll === 1) {
        g.shieldCharges = Math.min(g.shieldCap, g.shieldCharges + 1);
        pushText(g, item.x, item.y - 10, "+Shield", "#38bdf8");
      } else if (roll === 2) {
        for (const e of g.enemies) {
          if (e.spawnIn > 0) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= g.maze.cell * 6) {
            e.stun = Math.max(e.stun, 2.5);
            if (e.kind === "laserguard") {
              e.laserStage = 0;
              e.laserTimer = 1.5;
            }
          }
        }
        pushText(g, item.x, item.y - 10, "Flash freeze", "#7dd3fc");
      } else {
        g.coinsTaken += 5;
        g.coinsTotal += 5;
        pushText(g, item.x, item.y - 10, "+5 coins", "#fde047");
      }
      g.sfx.push("box");
      burst(g, item.x, item.y, 10, "#f0abfc");
      break;
    }
    case "power": {
      applyPower(g, item.power ?? "star", item.x, item.y);
      break;
    }
  }
}

/* ------------------------------ damage / end ------------------------------- */

function failRun(g: RunState, reason: string): void {
  if (g.status !== "playing" && g.status !== "paused") return;
  g.status = "game-over";
  g.failReason = reason;
  g.lastClear = null;
  g.combo = 0;
  g.comboTimer = 0;
  if (g.sfx.length < 6) g.sfx.push("gameover");
}

/** Knocks an enemy out for good: score, combo, particles and sound. */
function defeatEnemy(g: RunState, index: number): void {
  const e = g.enemies[index];
  const m = g.maze;
  g.enemies.splice(index, 1);
  addCombo(g);
  pushText(g, e.x, e.y - m.cell * 0.9, "Enemy down", "#fde047", 1.0);
  award(g, SCORE.enemy, e.x, e.y - m.cell * 0.4, "#fde047");
  burst(g, e.x, e.y, 22, ENEMIES[e.kind].color, 1.3);
  burst(g, e.x, e.y, 8, "#f8fafc", 0.9);
  g.shake = Math.max(g.shake, 6);
  if (g.sfx.length < 6) g.sfx.push("enemyDown");
}

function hurtPlayer(g: RunState): void {
  if (g.status !== "playing") return;
  const p = g.player;
  if (p.invuln > 0 || p.dashTimer > 0 || g.effects.invuln > 0) return;
  if (g.shieldCharges > 0) {
    g.shieldCharges -= 1;
    p.invuln = 1.1;
    burst(g, p.x, p.y, 12, "#38bdf8");
    pushText(g, p.x, p.y - 14, "Shield block", "#38bdf8");
    g.shake = Math.max(g.shake, 5);
    if (g.sfx.length < 6) g.sfx.push("shield");
    return;
  }
  if (g.cfg.noDamage) {
    p.hitFlash = 0.3;
    burst(g, p.x, p.y, 14, "#fb7185");
    g.sfx.push("hit");
    failRun(g, "One hit ends this challenge.");
    return;
  }
  g.lives -= 1;
  g.damageTaken += 1;
  g.combo = 0;
  g.comboTimer = 0;
  g.multiplier = 1;
  p.invuln = 1.6;
  p.hitFlash = 0.35;
  g.shake = 10;
  burst(g, p.x, p.y, 14, "#fb7185");
  if (g.sfx.length < 6) g.sfx.push("hit");
  if (g.lives <= 0) {
    g.lives = 0;
    failRun(g, g.cfg.mode === "survival" ? "The swarm caught you." : "You ran out of lives.");
  }
}

function clearLevel(g: RunState): void {
  if (g.status !== "playing") return;
  const cfg = g.cfg;
  const b = g.boss;
  const collectedAll = g.coinsTaken >= g.coinsTotal && (g.relicTotal === 0 || g.relicFound);
  const fast = g.elapsed <= cfg.targetTime && cfg.targetTime > 0;
  let stars: number;
  if (b) {
    stars = 1 + (fast ? 1 : 0) + (g.damageTaken === 0 ? 1 : 0);
  } else {
    stars = 1 + (collectedAll ? 1 : 0) + (collectedAll && fast ? 1 : 0);
  }
  const perfect = !b && g.orbs >= g.orbsNeed && collectedAll;
  const base = SCORE.clear;
  const perfectBonus = perfect ? SCORE.perfect : 0;
  const speedBonus = fast ? SCORE.speed : 0;
  const bossBonus = b ? SCORE.boss : 0;
  const total = base + perfectBonus + speedBonus + bossBonus;
  g.score += total;
  const nextLevel = g.mode === "campaign" ? (g.level < CAMPAIGN_LEVELS ? g.level + 1 : null) : null;
  const nextMaze = g.mode === "classic" || g.mode === "endless" ? g.mazeIndex + 1 : null;
  g.lastClear = {
    level: g.mode === "campaign" ? g.level : g.mazeIndex,
    cleared: true,
    time: g.elapsed,
    targetTime: cfg.targetTime,
    stars,
    base,
    collectBonus: 0,
    perfect: perfectBonus,
    speedBonus,
    bossBonus,
    total,
    coins: g.coinsTaken,
    nextLevel,
    nextMaze,
    bossName: b ? b.name : null,
    reason: "",
  };
  g.creditsEarned = g.coinsTaken;
  g.combo = 0;
  const finishedCampaign = g.mode === "campaign" && g.level >= CAMPAIGN_LEVELS;
  g.status = finishedCampaign ? "victory" : "level-clear";
  if (g.sfx.length < 6) g.sfx.push("clear");
}

function finishBoss(g: RunState): void {
  const b = g.boss;
  if (!b || g.status !== "playing") return;
  if (!g.defeatedBosses.includes(b.world)) g.defeatedBosses.push(b.world);
  if (g.mode === "bossrush") {
    if (g.bossRushIndex >= WORLDS.length - 1) {
      g.score += SCORE.boss * WORLDS.length;
      g.lastClear = {
        level: WORLDS.length,
        cleared: true,
        time: g.elapsed,
        targetTime: 0,
        stars: 3,
        base: 0,
        collectBonus: 0,
        perfect: 0,
        speedBonus: 0,
        bossBonus: SCORE.boss * WORLDS.length,
        total: SCORE.boss * WORLDS.length,
        coins: g.coinsTaken,
        nextLevel: null,
        nextMaze: null,
        bossName: b.name,
        reason: "",
      };
      g.status = "victory";
      if (g.sfx.length < 6) g.sfx.push("clear");
      return;
    }
    const prev = g;
    const nextIdx = prev.bossRushIndex + 1;
    const cfg = bossRushConfig(nextIdx);
    const next = buildLevel(cfg, {
      up: prev.up,
      status: "playing",
      score: prev.score + SCORE.boss,
      lives: prev.lives,
      maxLives: prev.maxLives,
      defeatedBosses: prev.defeatedBosses,
      clearedMazes: prev.clearedMazes + 1,
      mazeIndex: 1,
      bossRushIndex: nextIdx,
      dailyDate: null,
    });
    Object.assign(prev, next);
    prev.bossRushIndex = nextIdx;
    prev.sfx.length = 0;
    prev.sfx.push("bossWarn");
    return;
  }
  clearLevel(g);
  g.boss = null;
}

/* ------------------------------ player movement ---------------------------- */

function syncPlayerPixel(g: RunState): void {
  const m = g.maze;
  const p = g.player;
  if (p.moving) {
    const x0 = cellCenterX(m, p.cx);
    const y0 = cellCenterY(m, p.cy);
    const x1 = cellCenterX(m, p.nx);
    const y1 = cellCenterY(m, p.ny);
    p.x = x0 + (x1 - x0) * p.t;
    p.y = y0 + (y1 - y0) * p.t;
  } else {
    p.x = cellCenterX(m, p.cx);
    p.y = cellCenterY(m, p.cy);
  }
}

function planPathExists(g: RunState, fromCell: number, toCell: number, shiftPhase: number, extraBlocked?: number): boolean {
  const m = g.maze;
  const passable = (x: number, y: number): boolean => {
    if (shiftPhase !== g.shiftPhase) {
      if (!planCanEnter(g, x, y, shiftPhase)) return false;
    } else if (!planCanEnter(g, x, y, shiftPhase)) return false;
    if (extraBlocked !== undefined && y * m.cols + x === extraBlocked) return false;
    return true;
  };
  const dist = bfsDistances(m.cols, m.rows, fromCell, passable);
  return toCell >= 0 && dist[toCell] >= 0;
}

function scheduleCrumble(g: RunState, prevCell: number, newCell: number): void {
  const m = g.maze;
  if (prevCell === newCell) return;
  if (m.tiles[prevCell] !== T.CRUMBLE) return;
  if (g.crumbleTimers.has(prevCell)) return;
  const px = prevCell % m.cols;
  const py = (prevCell - px) / m.cols;
  // Never let another actor get trapped by a closing tile.
  for (const e of g.enemies) {
    if ((e.cx === px && e.cy === py) || (e.nx === px && e.ny === py)) return;
  }
  let target = m.exit;
  if (g.boss) target = g.boss.cy * m.cols + g.boss.cx;
  if (!planPathExists(g, newCell, target, g.shiftPhase, prevCell)) return;
  if (g.boss) {
    for (const it of g.items) {
      if (!it.taken && it.kind === "pylon") {
        const pcell = it.cy * m.cols + it.cx;
        if (!planPathExists(g, newCell, pcell, g.shiftPhase, prevCell)) return;
      }
    }
  }
  g.crumbleTimers.set(prevCell, 4.0);
  if (g.sfx.length < 6) g.sfx.push("crumble");
}

function onEnterCell(g: RunState, prevCell: number): void {
  const m = g.maze;
  const p = g.player;
  scheduleCrumble(g, prevCell, p.cy * m.cols + p.cx);
  let cell = p.cy * m.cols + p.cx;
  let tile = m.tiles[cell];
  p.sliding = tile === T.ICE;

  if (tile === T.PORTAL && p.portalCooldown <= 0) {
    const partner = m.portalTo[cell];
    if (partner >= 0) {
      p.portalCooldown = 0.9;
      burst(g, p.x, p.y, 10, "#22d3ee");
      const tx = partner % m.cols;
      const ty = (partner - tx) / m.cols;
      p.cx = tx;
      p.cy = ty;
      p.nx = tx;
      p.ny = ty;
      p.t = 0;
      p.moving = false;
      p.sliding = false;
      cell = partner;
      tile = m.tiles[cell];
      syncPlayerPixel(g);
      burst(g, p.x, p.y, 10, "#22d3ee");
      if (g.sfx.length < 6) g.sfx.push("teleport");
    }
  }
  if (tile === T.SWITCH) {
    const idx = g.switchCells.indexOf(cell);
    if (idx >= 0 && !g.switchDone[idx]) {
      g.switchDone[idx] = true;
      g.switchesOn += 1;
      const x = cellCenterX(m, p.cx);
      const y = cellCenterY(m, p.cy);
      pushText(g, x, y - m.cell * 0.5, "Plate pressed", "#fbbf24");
      burst(g, x, y, 8, "#fbbf24");
      if (g.sfx.length < 6) g.sfx.push("door");
      refreshExit(g);
    }
  }
  if (tile === T.HIDDEN) revealNearby(g, m.cell * 0.9);
  if (tile === T.EXIT && g.exitOpen && !g.boss) {
    clearLevel(g);
    return;
  }
  if (tile === T.EXIT && !g.exitOpen) hint(g, exitLockedReason(g));
}

function choosePlayerDir(g: RunState, want: number): number {
  const m = g.maze;
  const p = g.player;
  const col = p.cx;
  const row = p.cy;
  const cell = row * m.cols + col;
  const tile = m.tiles[cell];
  const can = (d: number): boolean => {
    if (d < 0) return false;
    const nx = col + DIRS[d][0];
    const ny = row + DIRS[d][1];
    if (!playerCanEnter(g, nx, ny)) return false;
    return true;
  };
  const blockedReason = (d: number): void => {
    if (d < 0) return;
    const nx = col + DIRS[d][0];
    const ny = row + DIRS[d][1];
    if (nx < 0 || ny < 0 || nx >= m.cols || ny >= m.rows) return;
    if (m.tiles[ny * m.cols + nx] === T.EXIT && !g.exitOpen) hint(g, exitLockedReason(g));
  };

  // Ice: keep sliding in the same direction unless the player reverses.
  if (tile === T.ICE && p.sliding) {
    if (want >= 0 && want === (p.dir + 2) % 4) {
      p.sliding = false;
    } else if (can(p.dir)) {
      return p.dir;
    } else {
      p.sliding = false;
    }
  }
  if (want >= 0 && can(want)) return want;
  if (p.bufferTimer > 0 && p.bufferDir >= 0 && can(p.bufferDir)) return p.bufferDir;
  if (want < 0 && tile === T.CONVEYOR) {
    const conv = m.conveyorDir[cell];
    if (conv >= 0 && can(conv)) return conv;
  }
  if (want >= 0) blockedReason(want);
  if (p.bufferTimer > 0 && p.bufferDir >= 0) blockedReason(p.bufferDir);
  return -1;
}

function updatePlayer(g: RunState, dt: number, mx: number, my: number): void {
  const m = g.maze;
  const p = g.player;
  if (p.bufferTimer > 0) {
    p.bufferTimer -= dt;
    if (p.bufferTimer <= 0) p.bufferDir = -1;
  }
  let want = -1;
  if (Math.hypot(mx, my) > 0.3) {
    if (Math.abs(mx) > Math.abs(my)) want = mx > 0 ? 1 : 3;
    else want = my > 0 ? 2 : 0;
    // Only buffer turns while already moving. A standing robot never drifts.
    if (p.moving) {
      p.bufferDir = want;
      p.bufferTimer = 0.2;
    } else {
      p.bufferDir = -1;
      p.bufferTimer = 0;
    }
  }
  const speedCells =
    6.2 * (1 + 0.08 * g.up.movement) * (g.effects.speed > 0 ? 1.4 : 1) * (p.dashTimer > 0 ? 2.6 : 1);

  // Reversing mid-corridor is instant and smooth.
  if (p.moving && want === (p.dir + 2) % 4) {
    const tx = p.cx;
    const ty = p.cy;
    p.cx = p.nx;
    p.cy = p.ny;
    p.nx = tx;
    p.ny = ty;
    p.t = 1 - p.t;
    p.dir = want;
    p.sliding = m.tiles[p.cy * m.cols + p.cx] === T.ICE;
    syncPlayerPixel(g);
    return;
  }

  let remaining = dt;
  let guard = 0;
  // A small loop carries leftover time across cell boundaries, ice and belts.
  while (remaining > 0 && guard < 5 && g.status === "playing") {
    guard += 1;
    if (p.moving) {
      const need = 1 - p.t;
      const canMove = speedCells * remaining;
      if (canMove < need) {
        p.t += canMove;
        remaining = 0;
        break;
      }
      remaining -= need / speedCells;
      const prevCell = p.cy * m.cols + p.cx;
      p.cx = p.nx;
      p.cy = p.ny;
      p.t = 0;
      p.moving = false;
      syncPlayerPixel(g);
      onEnterCell(g, prevCell);
      if (g.status !== "playing") return;
      continue;
    }
    const dir = choosePlayerDir(g, want);
    if (dir < 0) break;
    p.dir = dir;
    p.nx = p.cx + DIRS[dir][0];
    p.ny = p.cy + DIRS[dir][1];
    p.t = 0;
    p.moving = true;
  }
  syncPlayerPixel(g);
}

/* ------------------------------ enemy updates ------------------------------ */

function enemyPixelSync(g: RunState, e: EnemyState): void {
  const m = g.maze;
  const x0 = cellCenterX(m, e.cx);
  const y0 = cellCenterY(m, e.cy);
  if (e.nx === e.cx && e.ny === e.cy) {
    e.x = x0;
    e.y = y0;
    e.t = 0;
  } else {
    e.x = x0 + (cellCenterX(m, e.nx) - x0) * e.t;
    e.y = y0 + (cellCenterY(m, e.ny) - y0) * e.t;
  }
}

function enemyAtCenter(e: EnemyState): boolean {
  return e.nx === e.cx && e.ny === e.cy;
}

function pickPatrolDir(g: RunState, e: EnemyState): number {
  const rev = (e.dir + 2) % 4;
  const opts: number[] = [];
  for (let d = 0; d < 4; d++) {
    if (d === rev) continue;
    if (enemyCanEnter(g, e.cx + DIRS[d][0], e.cy + DIRS[d][1])) opts.push(d);
  }
  if (opts.length === 0) {
    return enemyCanEnter(g, e.cx + DIRS[rev][0], e.cy + DIRS[rev][1]) ? rev : -1;
  }
  return opts[gInt(g, opts.length)];
}

function dirToward(g: RunState, e: EnemyState, targetCell: number): number {
  const m = g.maze;
  const dist = bfsDistances(m.cols, m.rows, targetCell, (x, y) => enemyCanEnter(g, x, y));
  const cur = e.cy * m.cols + e.cx;
  if (dist[cur] < 0) return pickPatrolDir(g, e);
  let best = -1;
  let bestD = dist[cur];
  for (let d = 0; d < 4; d++) {
    const nx = e.cx + DIRS[d][0];
    const ny = e.cy + DIRS[d][1];
    if (!enemyCanEnter(g, nx, ny)) continue;
    const di = dist[ny * m.cols + nx];
    if (di >= 0 && di < bestD) {
      bestD = di;
      best = d;
    }
  }
  return best >= 0 ? best : pickPatrolDir(g, e);
}

function stepEnemy(g: RunState, e: EnemyState, dt: number, speed: number, choose: (e: EnemyState) => number): void {
  if (enemyAtCenter(e)) {
    const d = choose(e);
    if (d >= 0) {
      e.dir = d;
      e.nx = e.cx + DIRS[d][0];
      e.ny = e.cy + DIRS[d][1];
      e.t = 0;
    }
  }
  if (!enemyAtCenter(e)) {
    e.t += speed * dt;
    if (e.t >= 1) {
      e.cx = e.nx;
      e.cy = e.ny;
      e.t = 0;
      e.nx = e.cx;
      e.ny = e.cy;
    }
  }
  enemyPixelSync(g, e);
}

function shadowWarp(g: RunState, e: EnemyState): void {
  const m = g.maze;
  const p = g.player;
  for (let tries = 0; tries < 40; tries++) {
    const x = 1 + gInt(g, m.cols - 2);
    const y = 1 + gInt(g, m.rows - 2);
    if (!enemyCanEnter(g, x, y)) continue;
    const px = cellCenterX(m, x);
    const py = cellCenterY(m, y);
    const d = Math.hypot(px - p.x, py - p.y);
    if (d < m.cell * 4 || d > m.cell * 9) continue;
    if (g.boss && Math.abs(x - g.boss.cx) + Math.abs(y - g.boss.cy) < 2) continue;
    e.cx = x;
    e.cy = y;
    e.nx = x;
    e.ny = y;
    e.t = 0;
    e.lastKnown = cellAtY(m, p.y) * m.cols + cellAtX(m, p.x);
    enemyPixelSync(g, e);
    burst(g, e.x, e.y, 8, "#8b5cf6");
    return;
  }
}

function playerCellIndex(g: RunState): number {
  const m = g.maze;
  return cellAtY(m, g.player.y) * m.cols + cellAtX(m, g.player.x);
}

function updateEnemy(g: RunState, e: EnemyState, dt: number): void {
  const m = g.maze;
  const def = ENEMIES[e.kind];
  const p = g.player;
  if (e.spawnIn > 0) {
    e.spawnIn -= dt;
    e.alpha = Math.min(1, e.alpha + dt * 2.2);
    enemyPixelSync(g, e);
    return;
  }
  if (e.stun > 0) {
    e.stun -= dt;
    if (e.stun <= 0) {
      e.state = "recover";
      e.stateTimer = 0.6;
    }
    e.alert = Math.max(0, e.alert - dt * 2);
    enemyPixelSync(g, e);
    return;
  }
  if (e.kind === "laserguard") {
    e.laserTimer -= dt;
    if (e.laserTimer <= 0) {
      e.laserStage = (e.laserStage + 1) % 3;
      e.laserTimer = e.laserStage === 0 ? 2.0 : e.laserStage === 1 ? 0.8 : 0.9;
      if (e.laserStage === 1) {
        aimLaserGuard(g, e);
        if (g.sfx.length < 6) g.sfx.push("laserWarn");
      }
    }
    e.x = cellCenterX(m, e.cx);
    e.y = cellCenterY(m, e.cy);
    return;
  }
  if (e.alert > 0) e.alert = Math.max(0, e.alert - dt * 1.6);
  const pixelDist = Math.hypot(p.x - e.x, p.y - e.y);
  const sensePx = m.cell * def.sense;
  const sees = pixelDist < sensePx && hasSight(g, e.x, e.y, p.x, p.y);
  const pCell = playerCellIndex(g);

  const startAlert = (time: number): void => {
    e.state = "alert";
    e.stateTimer = time;
    e.alert = 1;
    e.lastKnown = pCell;
    if (g.sfx.length < 5) g.sfx.push("alert");
  };

  if (e.kind === "shadow") {
    if (e.state === "fade") {
      e.alpha = Math.max(0.1, e.alpha - dt * 2.2);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        shadowWarp(g, e);
        e.state = "warp";
        e.stateTimer = 0.4;
      }
      enemyPixelSync(g, e);
      return;
    }
    if (e.state === "warp") {
      e.alpha = Math.min(1, e.alpha + dt * 2.5);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0 && enemyAtCenter(e)) {
        e.state = "chase";
        e.stateTimer = 3.2;
        e.phase = 6 + gInt(g, 3);
      }
      enemyPixelSync(g, e);
      return;
    }
    if (e.state === "chase") {
      if (sees || pixelDist < m.cell * 2.4) e.lastKnown = pCell;
      e.stateTimer -= dt;
      stepEnemy(g, e, dt, def.speed * 1.45, (en) => dirToward(g, en, e.lastKnown));
      if (e.stateTimer <= 0 && enemyAtCenter(e)) {
        e.state = "patrol";
        e.phase = 5 + gInt(g, 3);
      }
      return;
    }
    if (e.state === "alert") {
      if (!enemyAtCenter(e)) {
        stepEnemy(g, e, dt, def.speed, () => -1);
        return;
      }
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = "chase";
        e.stateTimer = 3.2;
      }
      return;
    }
    if (e.state === "recover") {
      e.stateTimer -= dt;
      if (enemyAtCenter(e)) {
        if (e.stateTimer <= 0) e.state = "patrol";
        return;
      }
      stepEnemy(g, e, dt, def.speed, () => -1);
      return;
    }
    // patrol
    e.phase -= dt;
    if (sees || pixelDist < m.cell * 2.2) {
      startAlert(0.3);
      return;
    }
    if (e.phase <= 0 && enemyAtCenter(e)) {
      e.state = "fade";
      e.stateTimer = 0.5;
      return;
    }
    stepEnemy(g, e, dt, def.speed, (en) => pickPatrolDir(g, en));
    return;
  }

  // Stalker states.
  if (e.kind === "stalker" && (e.state === "dash" || e.state === "rest")) {
    if (e.state === "rest") {
      e.stateTimer -= dt;
      if (enemyAtCenter(e)) {
        if (e.stateTimer <= 0) e.state = "patrol";
        return;
      }
      stepEnemy(g, e, dt, def.speed, () => -1);
      return;
    }
    // dash: straight line along e.dir at high speed
    e.stateTimer -= dt;
    const keepGoing = (en: EnemyState): number => {
      const nx = en.cx + DIRS[en.dir][0];
      const ny = en.cy + DIRS[en.dir][1];
      return enemyCanEnter(g, nx, ny) ? en.dir : -1;
    };
    stepEnemy(g, e, dt, 8.6, keepGoing);
    if (e.stateTimer <= 0 || (enemyAtCenter(e) && !enemyCanEnter(g, e.cx + DIRS[e.dir][0], e.cy + DIRS[e.dir][1]))) {
      e.state = "rest";
      e.stateTimer = 1.0;
    }
    return;
  }

  switch (e.state) {
    case "alert": {
      if (!enemyAtCenter(e)) {
        stepEnemy(g, e, dt, def.speed, () => -1);
        return;
      }
      e.stateTimer -= dt;
      if (e.kind === "stalker") {
        const pcx = pCell % m.cols;
        const pcy = Math.floor(pCell / m.cols);
        if (e.cx === pcx) e.dir = pcy < e.cy ? 0 : 2;
        else if (e.cy === pcy) e.dir = pcx < e.cx ? 3 : 1;
      } else {
        e.lastKnown = pCell;
      }
      if (e.stateTimer <= 0) {
        if (e.kind === "stalker") {
          e.state = "dash";
          e.stateTimer = 1.25;
        } else {
          e.state = "chase";
          e.stateTimer = e.kind === "patrol" ? 4.5 : 8;
        }
      }
      enemyPixelSync(g, e);
      return;
    }
    case "chase": {
      if (sees || pixelDist < m.cell * 2.5) e.lastKnown = pCell;
      e.stateTimer -= dt;
      stepEnemy(g, e, dt, def.speed, (en) => dirToward(g, en, e.lastKnown));
      if (e.stateTimer <= 0 || (!sees && pixelDist > sensePx * 1.8)) {
        e.state = "search";
        e.stateTimer = 2.6;
      }
      return;
    }
    case "search": {
      e.stateTimer -= dt;
      if (sees) {
        startAlert(0.25);
        return;
      }
      stepEnemy(g, e, dt, def.speed * 0.9, (en) => dirToward(g, en, e.lastKnown));
      if (e.stateTimer <= 0 && enemyAtCenter(e)) {
        e.state = "recover";
        e.stateTimer = 0.9;
      }
      return;
    }
    case "recover": {
      e.stateTimer -= dt;
      if (sees) {
        startAlert(0.3);
        return;
      }
      if (enemyAtCenter(e)) {
        if (e.stateTimer <= 0) e.state = "patrol";
        return;
      }
      stepEnemy(g, e, dt, def.speed, () => -1);
      return;
    }
    default: {
      // patrol
      if (sees) {
        // Stalker only reacts when lined up on a wall-free corridor or very close.
        if (e.kind === "stalker") {
          const pcx = pCell % m.cols;
          const pcy = Math.floor(pCell / m.cols);
          const aligned = (e.cx === pcx || e.cy === pcy) && hasSight(g, e.x, e.y, p.x, p.y);
          if (aligned || pixelDist < m.cell * 2.2) {
            startAlert(0.3);
            return;
          }
        } else {
          startAlert(e.kind === "hunter" ? 0.28 : 0.4);
          return;
        }
      }
      stepEnemy(g, e, dt, def.speed, (en) => pickPatrolDir(g, en));
      return;
    }
  }
}

/* -------------------------------- boss logic ------------------------------- */

function bossBeam(g: RunState, b: BossState): void {
  const m = g.maze;
  for (let tries = 0; tries < 16; tries++) {
    if (gInt(g, 2) === 0) {
      const y = 1 + gInt(g, m.rows - 2);
      const x = 1 + gInt(g, m.cols - 2);
      if (!enemyCanEnter(g, x, y)) continue;
      let xa = x;
      let xb = x;
      while (xa > 1 && enemyCanEnter(g, xa - 1, y)) xa--;
      while (xb < m.cols - 2 && enemyCanEnter(g, xb + 1, y)) xb++;
      if (xb - xa < 3) continue;
      g.beams.push({
        x1: cellCenterX(m, xa),
        y1: cellCenterY(m, y),
        x2: cellCenterX(m, xb),
        y2: cellCenterY(m, y),
        cx1: xa,
        cy1: y,
        cx2: xb,
        cy2: y,
        stage: "warn",
        timer: 0.85,
        period: Math.max(1.4, 2.8 - (4 - b.hp) * 0.35),
        warn: 0.85,
        active: 0.8,
      });
      if (g.sfx.length < 6) g.sfx.push("laserWarn");
      return;
    }
    const x = 1 + gInt(g, m.cols - 2);
    const y = 1 + gInt(g, m.rows - 2);
    if (!enemyCanEnter(g, x, y)) continue;
    let ya = y;
    let yb = y;
    while (ya > 1 && enemyCanEnter(g, x, ya - 1)) ya--;
    while (yb < m.rows - 2 && enemyCanEnter(g, x, yb + 1)) yb++;
    if (yb - ya < 3) continue;
    g.beams.push({
      x1: cellCenterX(m, x),
      y1: cellCenterY(m, ya),
      x2: cellCenterX(m, x),
      y2: cellCenterY(m, yb),
      cx1: x,
      cy1: ya,
      cx2: x,
      cy2: yb,
      stage: "warn",
      timer: 0.85,
      period: Math.max(1.4, 2.8 - (4 - b.hp) * 0.35),
      warn: 0.85,
      active: 0.8,
    });
    if (g.sfx.length < 6) g.sfx.push("laserWarn");
    return;
  }
}

function spawnBossMinion(g: RunState, b: BossState): void {
  const m = g.maze;
  if (g.enemies.length >= 5) return;
  const kinds: EnemyKind[] = g.world >= 5 ? ["hunter", "stalker", "patrol"] : ["patrol", "hunter"];
  const kind = kinds[gInt(g, kinds.length)];
  for (let tries = 0; tries < 30; tries++) {
    const x = 1 + gInt(g, m.cols - 2);
    const y = 1 + gInt(g, m.rows - 2);
    if (!enemyCanEnter(g, x, y)) continue;
    const d = Math.abs(x - b.cx) + Math.abs(y - b.cy);
    if (d < 3 || d > 6) continue;
    if (g.enemies.some((e) => e.cx === x && e.cy === y)) continue;
    const px = cellCenterX(m, x);
    const py = cellCenterY(m, y);
    if (Math.hypot(px - g.player.x, py - g.player.y) < m.cell * 2.5) continue;
    const rng = makeRng(g.rngState);
    const e = createEnemyState(g, kind, x, y, rng);
    g.rngState = rng.state;
    e.spawnIn = 0.8;
    e.alpha = 0;
    e.state = "chase";
    e.stateTimer = 6;
    g.enemies.push(e);
    burst(g, px, py, 8, "#fb7185");
    return;
  }
}

function updateBoss(g: RunState, dt: number): void {
  const b = g.boss;
  if (!b) return;
  const m = g.maze;
  const p = g.player;
  b.x = cellCenterX(m, b.cx) + Math.sin(g.time * 1.7 + b.floatSeed) * m.cell * 0.1;
  b.y = cellCenterY(m, b.cy) + Math.cos(g.time * 1.3 + b.floatSeed) * m.cell * 0.1;
  if (b.hurtFlash > 0) b.hurtFlash -= dt;
  if (b.dying > 0) {
    b.dying -= dt;
    if (b.dying <= 0) finishBoss(g);
    return;
  }
  if (b.shieldUp) {
    if (g.pylonsOn >= b.pylonsNeed) dropBossShield(g);
  } else {
    b.shieldTimer -= dt;
    if (b.shieldTimer <= 0) {
      resetBossShield(g);
      announce(g, "Shield up", `Break ${b.pylonsNeed} pylons again.`, 1.5);
    }
  }
  b.attackTimer -= dt;
  if (b.attackTimer <= 0) {
    b.attackTimer = Math.max(1.5, 3.4 - (3 - b.hp) * 0.55);
    bossBeam(g, b);
  }
  if (b.hp <= 2) {
    b.spawnTimer -= dt;
    if (b.spawnTimer <= 0) {
      b.spawnTimer = b.hp === 1 ? 5.5 : 8.5;
      spawnBossMinion(g, b);
    }
  }
  const d = Math.hypot(p.x - b.x, p.y - b.y);
  if (d < b.radius + p.r * 0.7) {
    if (b.shieldUp) {
      hurtPlayer(g);
    } else if (p.invuln <= 0 || b.hurtFlash > 0) {
      b.hp -= 1;
      b.hurtFlash = 0.7;
      p.invuln = 1.5;
      g.score += 1000;
      pushText(g, b.x, b.y - m.cell, "Hit! +1000", "#fde047", 1.1);
      burst(g, b.x, b.y, 20, "#fde047");
      g.shake = 12;
      g.sfx.push("bossHit");
      if (b.hp <= 0) {
        b.hp = 0;
        b.dying = 0.9;
        b.shieldUp = true;
        for (const it of g.items) if (it.kind === "pylon") it.taken = true;
        announce(g, "Guardian down!", `${b.name} is defeated.`, 2.0);
        g.sfx.push("bossDown");
        burst(g, b.x, b.y, 34, WORLDS[b.world].boss.accent, 1.6);
      } else {
        b.phase = 4 - b.hp;
        resetBossShield(g);
        announce(g, "Direct hit!", `Shield back up. Phase ${b.phase}.`, 1.6);
      }
    }
  }
}

/* ------------------------------ world simulation --------------------------- */

function updateBeams(g: RunState, dt: number): void {
  for (const b of g.beams) {
    b.timer -= dt;
    if (b.timer <= 0) {
      if (b.stage === "idle") {
        b.stage = "warn";
        b.timer = b.warn;
      } else if (b.stage === "warn") {
        b.stage = "active";
        b.timer = b.active;
        if (g.sfx.length < 6) g.sfx.push("laser");
      } else {
        b.stage = "idle";
        b.timer = b.period;
      }
    }
  }
}

function beamHitsCell(b: Beam, cx: number, cy: number): boolean {
  if (b.cy1 === b.cy2) {
    return cy === b.cy1 && cx >= Math.min(b.cx1, b.cx2) && cx <= Math.max(b.cx1, b.cx2);
  }
  return cx === b.cx1 && cy >= Math.min(b.cy1, b.cy2) && cy <= Math.max(b.cy1, b.cy2);
}

function tryShift(g: RunState): void {
  const m = g.maze;
  let hasShift = false;
  for (let i = 0; i < m.tiles.length; i++) {
    if (m.tiles[i] === T.SHIFT_A || m.tiles[i] === T.SHIFT_B) {
      hasShift = true;
      break;
    }
  }
  if (!hasShift) return;
  const next = 1 - g.shiftPhase;
  const closing = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) return false;
    const t = m.tiles[y * m.cols + x];
    if (next === 1 && t === T.SHIFT_A) return true;
    if (next === 0 && t === T.SHIFT_B) return true;
    return false;
  };
  const p = g.player;
  if (closing(p.cx, p.cy) || closing(p.nx, p.ny)) return;
  for (const e of g.enemies) {
    if (closing(e.cx, e.cy) || closing(e.nx, e.ny)) return;
  }
  const fromCell = cellAtY(m, p.y) * m.cols + cellAtX(m, p.x);
  let target = m.exit;
  if (g.boss) target = g.boss.cy * m.cols + g.boss.cx;
  if (!planPathExists(g, fromCell, target, next)) return;
  if (g.boss) {
    for (const it of g.items) {
      if (!it.taken && it.kind === "pylon") {
        if (!planPathExists(g, fromCell, it.cy * m.cols + it.cx, next)) return;
      }
    }
  }
  g.shiftPhase = next;
  if (g.sfx.length < 6) g.sfx.push("shift");
  g.shake = Math.max(g.shake, 3);
}

function updateSurvival(g: RunState, dt: number): void {
  const m = g.maze;
  const p = g.player;
  g.survivalWave = 1 + Math.floor(g.elapsed / 14);
  // Score ticks up as you stay alive.
  g.tickAcc += dt;
  while (g.tickAcc >= 1) {
    g.tickAcc -= 1;
    g.score += SCORE.survivePerSecond;
  }
  g.survivalSpawn -= dt;
  if (g.survivalSpawn <= 0) {
    g.survivalSpawn = Math.max(0.85, 3.2 - g.elapsed * 0.03);
    if (g.enemies.length < 14) {
      const kinds: EnemyKind[] = g.elapsed < 20 ? ["patrol"] : g.elapsed < 45 ? ["patrol", "hunter"] : ["patrol", "hunter", "stalker"];
      const kind = kinds[gInt(g, kinds.length)];
      for (let tries = 0; tries < 30; tries++) {
        const x = 1 + gInt(g, m.cols - 2);
        const y = 1 + gInt(g, m.rows - 2);
        if (!enemyCanEnter(g, x, y)) continue;
        const px = cellCenterX(m, x);
        const py = cellCenterY(m, y);
        if (Math.hypot(px - p.x, py - p.y) < m.cell * 5.5) continue;
        if (g.enemies.some((e) => Math.abs(e.cx - x) + Math.abs(e.cy - y) < 2)) continue;
        const rng = makeRng(g.rngState);
        const e = createEnemyState(g, kind, x, y, rng);
        g.rngState = rng.state;
        e.spawnIn = 0.9;
        e.alpha = 0;
        e.state = "chase";
        e.stateTimer = 5;
        g.enemies.push(e);
        break;
      }
    }
  }
  // A fresh power-up appears every so often.
  g.survivalPowerTimer -= dt;
  if (g.survivalPowerTimer <= 0) {
    g.survivalPowerTimer = 9;
    for (let tries = 0; tries < 30; tries++) {
      const x = 1 + gInt(g, m.cols - 2);
      const y = 1 + gInt(g, m.rows - 2);
      if (m.tiles[y * m.cols + x] !== T.FLOOR) continue;
      const i = y * m.cols + x;
      if (g.items.some((it) => !it.taken && it.cx === x && it.cy === y)) continue;
      const px = cellCenterX(m, x);
      const py = cellCenterY(m, y);
      if (Math.hypot(px - p.x, py - p.y) < m.cell * 2.5) continue;
      const rng = makeRng(g.rngState);
      const power = POWERS[gInt(g, POWERS.length)].id;
      g.rngState = rng.state;
      g.items.push(makeItem(g, "power", i, rng.next() * 6.28, power));
      burst(g, px, py, 6, "#f0abfc");
      break;
    }
  }
}

/** One game step. `dt` is seconds; clamped to 50 ms. */
export function updateRun(g: RunState, dt: number, input: { mx: number; my: number } = NO_OP_INPUT): void {
  if (g.status !== "playing") return;
  const step = Math.min(0.05, Math.max(0, dt));
  if (step <= 0) return;
  g.time += step;
  g.elapsed += step;
  if (!g.cfg.timerUp) {
    g.timeLeft -= step;
    if (g.timeLeft <= 0) {
      g.timeLeft = 0;
      failRun(g, "Time is up!");
      return;
    }
  } else {
    g.timeLeft = g.elapsed;
  }

  // Timers.
  const fx = g.effects;
  fx.speed = Math.max(0, fx.speed - step);
  fx.freeze = Math.max(0, fx.freeze - step);
  fx.scanner = Math.max(0, fx.scanner - step);
  fx.magnet = Math.max(0, fx.magnet - step);
  fx.invuln = Math.max(0, fx.invuln - step);
  if (fx.phase > 0) fx.phase = Math.max(0, fx.phase - step);
  g.cooldownMax.dash = 2.4 - 0.4 * g.up.dash;
  g.cooldownMax.pulse = 7 * (1 - 0.08 * g.up.energy);
  g.cooldownMax.phase = 14 * (1 - 0.08 * g.up.energy);
  g.cooldowns.dash = Math.max(0, g.cooldowns.dash - step);
  g.cooldowns.pulse = Math.max(0, g.cooldowns.pulse - step);
  g.cooldowns.phase = Math.max(0, g.cooldowns.phase - step);
  const p = g.player;
  p.invuln = Math.max(0, p.invuln - step);
  p.hitFlash = Math.max(0, p.hitFlash - step);
  p.dashTimer = Math.max(0, p.dashTimer - step);
  p.portalCooldown = Math.max(0, p.portalCooldown - step);
  for (let i = p.trail.length - 1; i >= 0; i--) {
    p.trail[i].life -= step;
    if (p.trail[i].life <= 0) p.trail.splice(i, 1);
  }
  if (g.comboTimer > 0) {
    g.comboTimer -= step;
    if (g.comboTimer <= 0) {
      g.combo = 0;
      g.comboTimer = 0;
      g.multiplier = 1;
    }
  }
  if (g.hintTimer > 0) g.hintTimer -= step;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - step * 26);

  // Crumble timers.
  for (const [cell, left] of Array.from(g.crumbleTimers.entries())) {
    const nextLeft = left - step;
    if (nextLeft <= 0) {
      g.crumbleTimers.delete(cell);
      const x = cell % g.maze.cols;
      const y = Math.floor(cell / g.maze.cols);
      burst(g, cellCenterX(g.maze, x), cellCenterY(g.maze, y), 4, "#fb923c");
    } else {
      g.crumbleTimers.set(cell, nextLeft);
    }
  }

  // Player.
  updatePlayer(g, step, input.mx, input.my);
  if (g.status !== "playing") return;
  if (p.moving || p.dashTimer > 0) {
    if (p.trail.length === 0 || Math.hypot(p.x - p.trail[0].x, p.y - p.trail[0].y) > 3) {
      p.trail.unshift({ x: p.x, y: p.y, life: p.dashTimer > 0 ? 0.4 : 0.22 });
      if (p.trail.length > 14) p.trail.pop();
    }
  }

  // Shifting walls.
  const cfg = g.cfg;
  if (cfg.mechanics.includes("shift")) {
    g.shiftTimer -= step;
    if (g.shiftTimer <= 0) {
      g.shiftTimer = 8;
      tryShift(g);
    }
  }

  // Reveal hidden things near the player.
  const scanRange = g.maze.cell * (2.1 + 0.7 * g.up.scanner) * (fx.scanner > 0 ? 2.5 : 1);
  revealNearby(g, scanRange);

  // Items: magnet pull then touch pickup.
  const m = g.maze;
  const pullRange = m.cell * (1.7 + 0.8 * g.up.magnet) + (fx.magnet > 0 ? m.cell * 4.5 : 0);
  for (const it of g.items) {
    if (it.taken) continue;
    if (it.hidden) {
      if (Math.hypot(it.x - p.x, it.y - p.y) <= scanRange) it.hidden = false;
      else continue;
    }
    const d = Math.hypot(it.x - p.x, it.y - p.y);
    if (d <= pullRange && fx.magnet > 0 && d > m.cell * 0.2 && (it.kind === "orb" || it.kind === "coin" || it.kind === "chip")) {
      if (hasSight(g, it.x, it.y, p.x, p.y)) {
        const sp = m.cell * 7 * step;
        it.x += ((p.x - it.x) / d) * Math.min(sp, d);
        it.y += ((p.y - it.y) / d) * Math.min(sp, d);
      }
    }
    if (Math.hypot(it.x - p.x, it.y - p.y) <= p.r + it.r * 0.85) collectItem(g, it);
  }
  if (g.status !== "playing") return;

  // Tile hazards under the player.
  const pcx = cellAtX(m, p.x);
  const pcy = cellAtY(m, p.y);
  const pTile = m.tiles[pcy * m.cols + pcx];
  const pCell = pcy * m.cols + pcx;
  if (pTile === T.FIRE && fireStateAt(g.time, pCell) === 2) hurtPlayer(g);
  if (g.status !== "playing") return;

  // Beams.
  updateBeams(g, step);
  for (const b of g.beams) {
    if (b.stage === "active" && fx.phase <= 0 && beamHitsCell(b, pcx, pcy)) hurtPlayer(g);
  }
  if (g.status !== "playing") return;

  // Laser guards.
  for (const e of g.enemies) {
    if (e.kind !== "laserguard" || e.laserStage !== 2 || e.stun > 0 || e.spawnIn > 0) continue;
    if (fx.phase > 0) continue;
    const [dx, dy] = DIRS[e.laserDir];
    let hit = false;
    for (let i = 0; i <= e.laserLen; i++) {
      if (e.cx + dx * i === pcx && e.cy + dy * i === pcy) {
        hit = true;
        break;
      }
    }
    if (hit) hurtPlayer(g);
  }
  if (g.status !== "playing") return;

  // Enemies. A dash knocks out any enemy it touches; a stunned enemy cannot hurt you.
  if (g.cfg.mode === "survival") updateSurvival(g, step);
  for (const e of g.enemies) updateEnemy(g, e, step);
  const contactR = m.cell * 0.34;
  for (let i = g.enemies.length - 1; i >= 0; i--) {
    const e = g.enemies[i];
    if (e.spawnIn > 0 || e.alpha < 0.6) continue;
    if (e.kind === "shadow" && (e.state === "fade" || e.state === "warp")) continue;
    const reach = contactR + p.r * 0.8 + (p.dashTimer > 0 ? m.cell * 0.12 : 0);
    if (Math.hypot(e.x - p.x, e.y - p.y) >= reach) continue;
    if (p.dashTimer > 0) {
      defeatEnemy(g, i);
      continue;
    }
    if (e.stun > 0) continue;
    hurtPlayer(g);
    if (g.status !== "playing") return;
    if (e.kind !== "laserguard") {
      e.stun = Math.max(e.stun, 0.9);
      e.state = "recover";
      e.stateTimer = 1.2;
    }
  }

  // Guardian.
  updateBoss(g, step);
  if (g.status !== "playing") return;

  // Particles and floating text.
  for (let i = g.particles.length - 1; i >= 0; i--) {
    const pt = g.particles[i];
    pt.life -= step;
    if (pt.life <= 0) {
      g.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * step;
    pt.y += pt.vy * step;
    pt.vx *= 0.94;
    pt.vy *= 0.94;
  }
  for (let i = g.texts.length - 1; i >= 0; i--) {
    const t = g.texts[i];
    t.life -= step;
    t.y -= 18 * step;
    if (t.life <= 0) g.texts.splice(i, 1);
  }
  if (g.announce && g.time > g.announce.until) g.announce = null;
  if (g.hintTimer <= 0) g.hint = "";
}

/* ------------------------------ player abilities --------------------------- */

export function tryDash(g: RunState): boolean {
  if (g.status !== "playing" || g.cooldowns.dash > 0) return false;
  g.cooldownMax.dash = 2.4 - 0.4 * g.up.dash;
  g.cooldowns.dash = g.cooldownMax.dash;
  g.player.dashTimer = 0.22;
  g.player.invuln = Math.max(g.player.invuln, 0.3);
  burst(g, g.player.x, g.player.y, 8, "#38bdf8");
  if (g.sfx.length < 6) g.sfx.push("dash");
  return true;
}

export function usePulse(g: RunState): boolean {
  if (g.status !== "playing" || g.cooldowns.pulse > 0) return false;
  g.cooldownMax.pulse = 7 * (1 - 0.08 * g.up.energy);
  g.cooldowns.pulse = g.cooldownMax.pulse;
  const p = g.player;
  const m = g.maze;
  const radius = m.cell * (2.6 + 0.5 * g.up.pulse);
  const stun = 1.8 + 0.4 * g.up.pulse;
  for (const e of g.enemies) {
    if (e.spawnIn > 0) continue;
    if (e.kind === "shadow" && (e.state === "fade" || e.state === "warp")) continue;
    if (Math.hypot(e.x - p.x, e.y - p.y) <= radius) {
      e.stun = Math.max(e.stun, stun);
      e.state = "recover";
      e.stateTimer = stun + 0.6;
      if (e.kind !== "laserguard") {
        e.nx = e.cx;
        e.ny = e.cy;
        e.t = 0;
        enemyPixelSync(g, e);
      } else {
        e.laserStage = 0;
        e.laserTimer = 2.0;
      }
    }
  }
  if (g.boss) g.boss.attackTimer += 1.4;
  g.effects.invuln = Math.max(g.effects.invuln, 0.45);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    burst(g, p.x + Math.cos(a) * radius * 0.5, p.y + Math.sin(a) * radius * 0.5, 1, "#a78bfa", 0.8);
  }
  if (g.sfx.length < 6) g.sfx.push("pulse");
  return true;
}

export function usePhase(g: RunState): boolean {
  if (g.status !== "playing" || g.cooldowns.phase > 0) return false;
  g.cooldownMax.phase = 14 * (1 - 0.08 * g.up.energy);
  g.cooldowns.phase = g.cooldownMax.phase;
  g.effects.phase = 2.5;
  burst(g, g.player.x, g.player.y, 10, "#22d3ee");
  if (g.sfx.length < 6) g.sfx.push("phase");
  return true;
}

/* --------------------------------- HUD data -------------------------------- */

function pushEffect(list: HudEffect[], id: string, name: string, remaining: number, color: string): void {
  if (remaining > 0) list.push({ id, name, remaining, color });
}

export function snapshotHud(g: RunState): HudState {
  const wd = WORLDS[g.world];
  const effects: HudEffect[] = [];
  pushEffect(effects, "speed", "Speed Boost", g.effects.speed, POWERS_BY_ID.speed.color);
  pushEffect(effects, "freeze", "Enemies Frozen", g.effects.freeze, POWERS_BY_ID.freeze.color);
  pushEffect(effects, "scanner", "Scanner", g.effects.scanner, POWERS_BY_ID.scanner.color);
  pushEffect(effects, "magnet", "Magnet", g.effects.magnet, POWERS_BY_ID.magnet.color);
  pushEffect(effects, "phase", "Phase", g.effects.phase, "#22d3ee");
  const ch = g.challengeId ? CHALLENGES_BY_ID[g.challengeId] : null;
  const bossInfo = g.boss
    ? {
        name: g.boss.name,
        hp: g.boss.hp,
        maxHp: g.boss.maxHp,
        phase: g.boss.phase,
        shieldUp: g.boss.shieldUp,
        shieldTimer: g.boss.shieldTimer,
        pylons: g.pylonsOn,
        pylonsNeed: g.boss.pylonsNeed,
        dying: g.boss.dying > 0,
      }
    : null;
  const lastClear = g.lastClear ? { ...g.lastClear } : null;
  return {
    status: g.status,
    mode: g.mode,
    level: g.level,
    worldIndex: g.world,
    worldName: wd.name,
    worldLevel: g.worldLevel,
    layout: g.maze.layout,
    mazeIndex: g.mazeIndex,
    bossRushIndex: g.bossRushIndex,
    score: g.score,
    lives: g.lives,
    maxLives: g.maxLives,
    multiplier: comboMultiplier(g.combo),
    combo: g.combo,
    comboTimer: g.comboTimer,
    timeLeft: g.timeLeft,
    elapsed: g.elapsed,
    timerUp: g.timerUp,
    timeLimit: g.cfg.timeLimit,
    targetTime: g.cfg.targetTime,
    goal: goalText(g),
    goalLong: goalSentence(g),
    orbs: g.orbs,
    orbsNeed: g.orbsNeed,
    coinsTaken: g.coinsTaken,
    coinsTotal: g.coinsTotal,
    keys: g.keys,
    keysNeed: g.keysNeed,
    switchesOn: g.switchesOn,
    switchesNeed: g.switchesNeed,
    relicTotal: g.relicTotal,
    relicFound: g.relicFound,
    pylonsOn: g.pylonsOn,
    exitOpen: g.exitOpen,
    boss: bossInfo,
    cooldowns: { ...g.cooldowns },
    cooldownMax: { ...g.cooldownMax },
    shieldCharges: g.shieldCharges,
    shieldCap: g.shieldCap,
    effects,
    mechanics: g.cfg.mechanics.slice(),
    challengeId: g.challengeId,
    challengeName: ch ? ch.name : "",
    dailyDate: g.dailyDate,
    dark: g.cfg.dark,
    noPowerups: g.cfg.noPowerups,
    noDamage: g.cfg.noDamage,
    damageTaken: g.damageTaken,
    defeatedBosses: g.defeatedBosses.length,
    survivalWave: g.survivalWave,
    clearedMazes: g.clearedMazes,
    failReason: g.failReason,
    lastClear,
    upgrades: { ...g.up },
  };
}

/** Title shown on the game-over overlay. */
export function gameOverTitle(g: RunState): string {
  if (g.cfg.mode === "survival") return "Survival over";
  if (g.cfg.noDamage && g.failReason) return "One hit — run over";
  if (g.failReason === "Time is up!") return "Time is up!";
  return "Run over";
}

/** Target time text for the HUD. */
export function timerText(g: RunState): string {
  const t = g.timerUp ? g.elapsed : g.timeLeft;
  const clamped = Math.max(0, t);
  const minutes = Math.floor(clamped / 60);
  const seconds = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped * 10) % 10);
  return g.timerUp ? `${minutes}:${String(seconds).padStart(2, "0")}.${tenths}` : `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Level name for the mode picker and results. */
export function levelLabel(level: number): string {
  const world = worldForLevel(level);
  const wl = levelInWorld(level);
  return `${WORLDS[world].name} · Maze ${wl}`;
}

export function modeById(mode: ModeId): (typeof MODES_BY_ID)[ModeId] {
  return MODES_BY_ID[mode];
}
