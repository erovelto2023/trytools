/**
 * Federation Quest — level maps. Each of the 12 levels follows its own plan
 * from the Space Defender design: an ordered list of segments (flat runs,
 * gaps, hills, spikes, ruins, ridges, islands, galleries, floating rocks,
 * tunnels and beam gates), one enemy pool, one beam type and one boss.
 *
 * Every level starts on flat ground and ends in a flat, empty boss arena
 * with the boss in front of the goal beacon. The beacon stays locked until
 * the boss falls. Pits are never wider than 4 tiles and every step up is one
 * tile high, so a full jump can cross every gap. Maps are built once and
 * cached.
 */

import {
  BOSSES,
  GROUND_ROW,
  LEVELS,
  LEVEL_COUNT,
  LEVELS_PER_WORLD,
  LEVEL_SPECS,
  RIFT_THEME,
  ROWS,
  T,
  TILE,
  WORLD_COUNT,
  WORLDS,
  levelMeta,
  themeForLevel,
  type BeamKind,
  type BossKind,
  type EnemyKind,
  type LayoutDef,
  type LevelMeta,
  type LevelSpec,
  type PatternKind,
  type PickupKind,
  type SegmentKind,
  type ThemeDef,
  type TileId,
  type WorldDef,
} from "./content";

export type EnemySpawn = {
  kind: EnemyKind;
  /** Centre x in pixels. */
  x: number;
  /** Feet y in pixels for ground enemies; centre y for flyers. */
  y: number;
  dir: number;
  tx: number;
  ty: number;
  range?: number;
  amp?: number;
};

export type ShardSpawn = { x: number; y: number };
export type CoreSpawn = { x: number; y: number };
export type { PickupKind };
export type PickupSpawn = { kind: PickupKind; x: number; y: number };
export type CheckpointSpawn = { x: number; y: number };
/** A timed vertical energy column. It hurts while it is lit. */
export type BeamSpawn = {
  kind: BeamKind;
  /** Centre x in pixels. */
  x: number;
  /** Top and bottom y in pixels. */
  top: number;
  bottom: number;
  /** Seconds lit in one period, and seconds in a full period. */
  on: number;
  period: number;
  /** Seconds added to the clock so columns do not all light together. */
  phase: number;
};
/** The level boss, placed in the arena before the goal beacon. */
export type BossSpawn = {
  kind: BossKind;
  name: string;
  hp: number;
  /** Centre x in pixels. */
  x: number;
  /** Floor y in pixels. */
  baseY: number;
};
/** A space warp. Touch it to enter its rift sub-level. groundY is where Nova returns. */
export type WarpSpawn = { x: number; y: number; groundY: number; subIndex: number };
export type SubInfo = { parentId: number; index: number; name: string };

export type LevelData = Omit<LevelMeta, "enemies" | "boss"> & {
  cols: number;
  rows: number;
  width: number;
  height: number;
  tiles: Uint8Array;
  startX: number;
  startY: number;
  goalX: number;
  goalBaseY: number;
  shards: ShardSpawn[];
  cores: CoreSpawn[];
  pickups: PickupSpawn[];
  enemies: EnemySpawn[];
  checkpoints: CheckpointSpawn[];
  /** Timed energy columns in the level (never in the boss arena). */
  beams: BeamSpawn[];
  /** The level boss. Null in rift sub-levels. */
  boss: BossSpawn | null;
  /** Falling asteroid rate: 1 is the standard rain, 0 is none. */
  asteroidRate: number;
  /** Space warps in the main level. Empty in rift sub-levels. */
  warps: WarpSpawn[];
  /** Set only on rift sub-levels. */
  sub?: SubInfo;
  shardTotal: number;
  coreTotal: number;
};

export function tileAtLevel(level: LevelData, tx: number, ty: number): number {
  if (tx < 0 || ty < 0 || tx >= level.cols || ty >= level.rows) return T.EMPTY;
  return level.tiles[ty * level.cols + tx];
}

/** True for tiles that stop a body from every side. The sides of the map are solid. */
export function solidAt(level: LevelData, tx: number, ty: number): boolean {
  if (tx < 0 || tx >= level.cols) return true;
  if (ty < 0 || ty >= level.rows) return false;
  const t = level.tiles[ty * level.cols + tx];
  return t === T.GROUND || t === T.BLOCK || t === T.ROCK;
}

/** True when a body can stand on the top of a tile. */
export function supportAt(level: LevelData, tx: number, ty: number): boolean {
  if (tx < 0 || tx >= level.cols) return true;
  if (ty < 0 || ty >= level.rows) return false;
  const t = level.tiles[ty * level.cols + tx];
  return t === T.GROUND || t === T.BLOCK || t === T.ROCK || t === T.PLATFORM;
}

/** The theme used to draw a level. Rift sub-levels use the level's light colours on a space rift sky. */
export function themeForLevelData(level: LevelData): ThemeDef {
  if (level.sub) {
    const base = themeForLevel(level.id);
    return {
      ...RIFT_THEME,
      accent: base.accent,
      accent2: base.accent2,
      glow: base.glow,
      sun: base.sun,
      sunGlow: base.sunGlow,
    };
  }
  return themeForLevel(level.id);
}

export class LevelBuilder {
  readonly cols: number;
  readonly rows = ROWS;
  readonly tiles: Uint8Array;
  readonly shards: ShardSpawn[] = [];
  readonly cores: CoreSpawn[] = [];
  readonly pickups: PickupSpawn[] = [];
  readonly enemies: EnemySpawn[] = [];
  readonly checkpoints: CheckpointSpawn[] = [];
  readonly beams: BeamSpawn[] = [];
  goalCol = 1;

  constructor(cols: number) {
    this.cols = cols;
    this.tiles = new Uint8Array(cols * ROWS);
  }

  set(x: number, y: number, t: TileId): this {
    if (x >= 0 && x < this.cols && y >= 0 && y < this.rows) this.tiles[y * this.cols + x] = t;
    return this;
  }

  get(x: number, y: number): number {
    if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) return T.EMPTY;
    return this.tiles[y * this.cols + x];
  }

  fill(x0: number, y0: number, x1: number, y1: number, t: TileId): this {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, t);
    return this;
  }

  /** Ground with a solid top row at `top` down to the bottom of the map. */
  ground(x0: number, x1: number, top = GROUND_ROW): this {
    return this.fill(x0, top, x1, this.rows - 1, T.GROUND);
  }

  platform(x0: number, x1: number, y: number): this {
    return this.fill(x0, y, x1, y, T.PLATFORM);
  }

  /** A solid floating rock island from row y0 down to row y1. */
  rock(x0: number, x1: number, y0: number, y1: number): this {
    return this.fill(x0, y0, x1, y1, T.ROCK);
  }

  block(x: number, y: number): this {
    return this.set(x, y, T.BLOCK);
  }

  spikes(x0: number, x1: number, y: number): this {
    for (let x = x0; x <= x1; x++) if (this.get(x, y) === T.EMPTY) this.set(x, y, T.SPIKE);
    return this;
  }

  shard(tx: number, ty: number): this {
    this.shards.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
    return this;
  }

  shardsRow(x0: number, x1: number, y: number): this {
    for (let x = x0; x <= x1; x++) this.shard(x, y);
    return this;
  }

  /** Shards in a shallow arc. The middle of the arc is `peak` rows above baseRow. */
  shardArc(x0: number, x1: number, baseRow: number, peak = 1): this {
    for (let x = x0; x <= x1; x++) {
      const t = x1 === x0 ? 0.5 : (x - x0) / (x1 - x0);
      this.shard(x, baseRow - Math.round(Math.sin(Math.PI * t) * peak));
    }
    return this;
  }

  core(tx: number, ty: number): this {
    this.cores.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
    return this;
  }

  pickup(kind: PickupKind, tx: number, ty: number): this {
    this.pickups.push({ kind, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
    return this;
  }

  shield(tx: number, ty: number): this {
    return this.pickup("shield", tx, ty);
  }

  beam(kind: BeamKind, tx: number, topRow: number, bottomRow: number, on: number, period: number, phase: number): this {
    this.beams.push({
      kind,
      x: tx * TILE + TILE / 2,
      top: topRow * TILE,
      bottom: bottomRow * TILE,
      on,
      period,
      phase,
    });
    return this;
  }

  /** A ground enemy stands with its feet on top of row `ty`. A flyer floats at the tile centre. */
  enemy(kind: EnemyKind, tx: number, ty: number, opts: { dir?: number; range?: number; amp?: number } = {}): this {
    const flyer = kind === "flyer";
    this.enemies.push({
      kind,
      tx,
      ty,
      x: tx * TILE + TILE / 2,
      y: flyer ? ty * TILE + TILE / 2 : ty * TILE,
      dir: opts.dir ?? -1,
      range: opts.range,
      amp: opts.amp,
    });
    return this;
  }

  checkpoint(tx: number, ty = GROUND_ROW): this {
    this.checkpoints.push({ x: tx * TILE + TILE / 2, y: ty * TILE });
    return this;
  }

  goal(tx: number): this {
    this.goalCol = tx;
    return this;
  }
}

/* --------------------------------- random --------------------------------- */

function seededRandom(seed: number): () => number {
  let a = (Math.floor(seed) * 2654435761 + 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ri(rng: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function chance(rng: () => number, p: number): boolean {
  return rng() < p;
}

/* ------------------------------ pattern helpers ---------------------------- */

type CoreSpot = { tx: number; ty: number };

type GenCtx = {
  b: LevelBuilder;
  rng: () => number;
  world: WorldDef;
  layout: LayoutDef;
  /** 1..3 in the galaxy. */
  stage: number;
  spec: LevelSpec;
  pool: EnemyKind[];
  enemyChance: number;
  coreSpots: CoreSpot[];
  safeCols: number[];
  allowEnemies: boolean;
};

/** A segment pattern is at most 25 columns wide. */
const MAX_PATTERN_LEN = 25;

/** The largest width each segment kind can take. */
const PLAN_MAX: Record<SegmentKind, number> = {
  flat: 14,
  gap: 13,
  hill: 22,
  spikes: 13,
  ruins: 14,
  ridge: 17,
  islands: 23,
  gallery: 16,
  floaters: 16,
  tunnel: 15,
  beamGate: 14,
};

function pickEnemy(ctx: GenCtx): EnemyKind {
  const { rng, pool } = ctx;
  // Flyers float above the path; they add life to the sky without blocking the ground route.
  if (pool.includes("flyer") && chance(rng, 0.22)) return "flyer";
  const ground = pool.filter((k) => k !== "flyer");
  if (ground.length === 0) return "crawler";
  return ground[Math.floor(rng() * ground.length)] ?? "crawler";
}

/** Places one enemy on a floor tile at `ty` (feet y = ty * TILE). */
function placeGroundEnemy(ctx: GenCtx, tx: number, ty: number): void {
  const kind = pickEnemy(ctx);
  if (kind === "flyer") {
    // Float high above the floor so a full jump and the ground path stay clear.
    ctx.b.enemy("flyer", tx, Math.max(3, ty - 7), { range: ri(ctx.rng, 40, 64), amp: ri(ctx.rng, 10, 18) });
  } else if (kind === "charger") {
    ctx.b.enemy(kind, tx, ty, { dir: -1 });
  } else {
    ctx.b.enemy(kind, tx, ty, { dir: kind === "turret" ? 1 : chance(ctx.rng, 0.5) ? -1 : 1 });
  }
}

/** Removes shards, enemies and beams from a tile: used for pickups and warps. */
function clearShardTile(b: LevelBuilder, tx: number, ty: number): void {
  for (let i = b.shards.length - 1; i >= 0; i--) {
    if (Math.floor(b.shards[i].x / TILE) === tx && Math.floor(b.shards[i].y / TILE) === ty) b.shards.splice(i, 1);
  }
}

/* ------------------------------- the patterns ------------------------------ */

/**
 * Flat run with a bonus platform. The platform is always at row 12 (3 tiles
 * above the floor), which is inside a full jump. Gives the level a core spot.
 */
function patternFlat(x: number, ctx: GenCtx): number {
  const { b, rng, layout } = ctx;
  const len = ri(rng, 10, 14);
  const end = x + len - 1;
  b.ground(x, end, 15);
  // Shards on the floor.
  b.shard(x + 1, 14);
  b.shard(x + 2, 14);
  if (len >= 12) b.shard(end - 3, 14);
  // Bonus platform at row 12.
  const px = x + Math.max(3, Math.floor(len / 2) - 1);
  const p1 = Math.min(px, end - 5);
  const p2 = p1 + 2;
  b.platform(p1, p2, 12);
  b.shard(p1, 11);
  b.shard(p2, 11);
  ctx.coreSpots.push({ tx: p1 + 1, ty: 11 });
  // Optional enemy.
  if (ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.9)) {
    const tx = Math.min(end - 4, x + Math.round(len * 0.6));
    placeGroundEnemy(ctx, tx, 15);
  }
  // A high flyer above the platform on busier worlds.
  if (ctx.pool.includes("flyer") && ctx.allowEnemies && chance(rng, layout.enemyChance * 0.4)) {
    b.enemy("flyer", p1 + 1, 7, { range: ri(rng, 36, 52), amp: ri(rng, 8, 14) });
  }
  ctx.safeCols.push(end);
  return end + 1;
}

/** A clean pit jump over 2 to 4 tiles. The landing side is at least 4 tiles wide. */
function patternGap(x: number, ctx: GenCtx): number {
  const { b, rng } = ctx;
  const pre = ri(rng, 3, 4);
  const gap = ri(rng, 2, ctx.layout.gapMax);
  const post = ri(rng, 4, 5);
  const end = x + pre + gap + post - 1;
  b.ground(x, x + pre - 1, 15);
  b.ground(x + pre + gap, end, 15);
  b.shard(x + 1, 14);
  b.shardArc(x + pre, x + pre + gap - 1, 11, 1);
  if (ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.7)) {
    // One enemy from the level pool at the far side of the landing strip, so
    // the player has room to land and react before it walks close.
    placeGroundEnemy(ctx, end, 15);
  }
  ctx.safeCols.push(end);
  return end + 1;
}

/** A stepped hill: one tile per step up and down, with shards on the steps. */
function patternHill(x: number, ctx: GenCtx): number {
  const { b, rng, layout } = ctx;
  const steps = layout.gapMax >= 4 && (ctx.stage >= 4 || chance(rng, 0.45)) && ctx.world.world >= 2 ? 3 : 2;
  const widths: number[] = [];
  if (steps === 3) {
    widths.push(3, 3, 3, 4, 3, 3, 3);
  } else {
    for (let i = 0; i < 2 * steps + 1; i++) widths.push(ri(rng, 3, 4));
  }
  const heights: number[] = [];
  for (let i = 0; i < widths.length; i++) {
    const up = i <= steps ? i : 2 * steps - i;
    heights.push(15 - up);
  }
  let col = x;
  const peakIndex = steps;
  const groups: { start: number; end: number; top: number }[] = [];
  for (let i = 0; i < widths.length; i++) {
    const start = col;
    b.ground(col, col + widths[i] - 1, heights[i]);
    const top = heights[i];
    // Shards on the steps, one tile above the surface.
    if (i > 0 && i < widths.length - 1) {
      b.shard(start + 1, top - 1);
      if (widths[i] >= 4) b.shard(start + 2, top - 1);
    }
    groups.push({ start, end: col + widths[i] - 1, top });
    col += widths[i];
  }
  const peak = groups[peakIndex];
  const peakTx = peak.start + Math.floor((peak.end - peak.start + 1) / 2);
  ctx.coreSpots.push({ tx: peakTx, ty: peak.top - 1 });
  if (ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.85)) {
    // Put a simple Crawler on a terrace, not on the core spot. Leaping or
    // spiked enemies on a narrow terrace feel unfair, so the hill keeps to
    // the basic walker.
    const spot = groups[Math.min(groups.length - 2, peakIndex + 2)];
    const tx = Math.max(spot.start + 1, Math.min(spot.end - 1, spot.start + 1));
    placeGroundEnemy(ctx, tx, spot.top);
  }
  const end = x + widths.reduce((a, n) => a + n, 0) - 1;
  ctx.safeCols.push(end);
  return end + 1;
}

/** A flat run with 2 or 3 spike tiles in the middle and clear landing space after. */
function patternSpikes(x: number, ctx: GenCtx): number {
  const { b, rng, layout } = ctx;
  const len = ri(rng, 11, 13);
  const end = x + len - 1;
  b.ground(x, end, 15);
  const count = layout.gapMax >= 4 && (ctx.world.world >= 3 || ctx.stage >= 4) && chance(rng, 0.55) ? 3 : 2;
  const sx = x + 4;
  b.spikes(sx, sx + count - 1, 14);
  b.shard(x + 1, 14);
  b.shard(x + 2, 14);
  b.shardArc(sx, sx + count - 1, 11, 1);
  if (ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.7)) {
    placeGroundEnemy(ctx, end - 1, 15);
  }
  ctx.safeCols.push(end);
  return end + 1;
}

/** A stair of metal blocks: one light step and one step two tiles high. */
function patternRuins(x: number, ctx: GenCtx): number {
  const { b, rng } = ctx;
  const len = ri(rng, 11, 14);
  const end = x + len - 1;
  b.ground(x, end, 15);
  b.shard(x + 1, 14);
  b.shard(x + 2, 14);
  b.block(x + 4, 14);
  b.block(x + 5, 14).block(x + 5, 13);
  // Shards on the block tops, one row above the surface.
  b.shard(x + 4, 13);
  b.shard(x + 5, 12);
  ctx.coreSpots.push({ tx: x + 5, ty: 12 });
  if (ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.8)) {
    // The enemy waits in front of the block steps. Nothing sits where the
    // player lands after hopping the blocks.
    placeGroundEnemy(ctx, x + 2, 15);
  }
  b.shard(end - 2, 14);
  ctx.safeCols.push(end);
  return end + 1;
}

/**
 * A covered passage: a flat run with a thick ceiling of rock or hull plates.
 * The ceiling sits at rows 5 and 6, so the floor path, a full jump and a
 * floating stepping rock at rows 12..13 all stay clear.
 */
function patternTunnel(x: number, ctx: GenCtx): number {
  const { b, rng } = ctx;
  const len = ri(rng, 12, 15);
  const end = x + len - 1;
  b.ground(x, end, 15);
  const roof0 = x + 2;
  const roof1 = end - 2;
  b.rock(roof0, roof1, 5, 6);
  // Short hanging teeth so the roof reads as a tunnel mouth.
  b.rock(roof0 + 1, roof0 + 1, 7, 7);
  b.rock(roof1 - 1, roof1 - 1, 7, 7);
  b.shard(x + 1, 14);
  b.shard(end - 1, 14);
  // A stepping rock inside the passage holds a core spot.
  const mid = x + Math.floor(len / 2);
  const rx0 = Math.max(roof0 + 3, mid - 1);
  const rx1 = Math.min(roof1 - 3, rx0 + 2);
  if (rx1 - rx0 >= 1) {
    b.rock(rx0, rx1, 12, 13);
    b.shard(rx0, 11);
    b.shard(rx1, 11);
    ctx.coreSpots.push({ tx: rx0 + 1, ty: 11 });
  }
  // Floor shards lead through the passage.
  for (let c = x + 2; c <= end - 2; c += 2) {
    if (b.get(c, 14) === T.EMPTY && b.get(c, 11) === T.EMPTY && c !== rx0 && c !== rx1) b.shard(c, 14);
  }
  if (ctx.pool.includes("flyer") && ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.6)) {
    b.enemy("flyer", roof0 + 2, 9, { range: ri(rng, 26, 40), amp: ri(rng, 6, 10) });
  }
  if (ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.85)) {
    placeGroundEnemy(ctx, end - 2, 15);
  }
  ctx.safeCols.push(end);
  return end + 1;
}

/**
 * A flat run crossed by one or two timed energy columns (lasers, fire
 * geysers, electric barriers, acid sprays or plasma arcs). The columns light
 * and dim on a fixed clock, so Nova can wait for the gap and run through.
 */
function patternBeamGate(x: number, ctx: GenCtx): number {
  const { b, rng, spec } = ctx;
  if (!spec.beam) return patternFlat(x, ctx);
  const len = ri(rng, 12, 14);
  const end = x + len - 1;
  b.ground(x, end, 15);
  b.shard(x + 1, 14);
  b.shard(x + 2, 14);
  const first = x + 5;
  const second = x + 9;
  b.beam(spec.beam, first, 5, 15, spec.beamOn, spec.beamPeriod, 0);
  if (len >= 13) b.beam(spec.beam, second, 5, 15, spec.beamOn, spec.beamPeriod, 0);
  b.shard(end - 1, 14);
  if (ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.7)) {
    placeGroundEnemy(ctx, end - 1, 15);
  }
  ctx.safeCols.push(end);
  return end + 1;
}

/** Two quick hops over short gaps with a small ridge in the middle. */
function patternRidge(x: number, ctx: GenCtx): number {
  const { b, rng } = ctx;
  const g1 = ri(rng, 2, Math.min(3, ctx.layout.gapMax));
  const g2 = ri(rng, 2, Math.min(3, ctx.layout.gapMax));
  const mid = ri(rng, 3, 4);
  const pre = 3;
  const post = 4;
  const a0 = x;
  const a1 = x + pre - 1;
  const b0 = a1 + g1 + 1;
  const b1 = b0 + mid - 1;
  const c0 = b1 + g2 + 1;
  const c1 = c0 + post - 1;
  b.ground(a0, a1, 15);
  b.ground(b0, b1, 15);
  b.ground(c0, c1, 15);
  b.shard(a1, 14);
  b.shardArc(a1 + 1, b0 - 1, 11, 1);
  b.shardArc(b1 + 1, c0 - 1, 11, 1);
  b.shard(b0, 14);
  b.shard(c0 + 1, 14);
  // A high flyer glides over the middle ridge on worlds that have them.
  if (ctx.pool.includes("flyer") && ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.55)) {
    b.enemy("flyer", b0 + 1, 7, { range: ri(rng, 34, 50), amp: ri(rng, 8, 14) });
  }
  ctx.safeCols.push(c1);
  return c1 + 1;
}

/** Two wider channels with a generous island between them. */
function patternIslands(x: number, ctx: GenCtx): number {
  const { b, rng } = ctx;
  const pre = ri(rng, 3, 4);
  const g1 = ri(rng, 3, ctx.layout.gapMax);
  const mid = ri(rng, 4, 6);
  const g2 = ri(rng, 3, ctx.layout.gapMax);
  const post = ri(rng, 4, 5);
  const a1 = x + pre - 1;
  const b0 = a1 + g1 + 1;
  const b1 = b0 + mid - 1;
  const c0 = b1 + g2 + 1;
  const c1 = c0 + post - 1;
  b.ground(x, a1, 15);
  b.ground(b0, b1, 15);
  b.ground(c0, c1, 15);
  b.shard(x + 1, 14);
  b.shardArc(a1 + 1, b0 - 1, 11, 1);
  b.shardArc(b1 + 1, c0 - 1, 11, 1);
  // A small floating step over the island holds a core spot in some layouts.
  const midTx = b0 + Math.floor(mid / 2);
  b.shard(midTx, 14);
  if (mid >= 5) {
    b.platform(midTx - 1, midTx + 1, 12);
    b.shard(midTx, 11);
    ctx.coreSpots.push({ tx: midTx, ty: 11 });
  }
  if (ctx.pool.includes("flyer") && ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.55)) {
    b.enemy("flyer", midTx, 7, { range: ri(rng, 34, 50), amp: ri(rng, 8, 14) });
  }
  ctx.safeCols.push(c1);
  return c1 + 1;
}

/** A flat run with two floating platforms, shards and a high flyer. */
function patternGallery(x: number, ctx: GenCtx): number {
  const { b, rng } = ctx;
  const len = ri(rng, 13, 16);
  const end = x + len - 1;
  b.ground(x, end, 15);
  b.shard(x + 1, 14);
  const p1 = x + 2;
  const p2 = p1 + 5;
  b.platform(p1, p1 + 2, 12);
  b.platform(p2, Math.min(p2 + 2, end - 2), 12);
  b.platform(p1 + 1, p1 + 1, 9);
  b.shard(p1, 11);
  b.shard(p1 + 2, 11);
  b.shard(p2, 11);
  ctx.coreSpots.push({ tx: p1 + 1, ty: 11 });
  // High spot above the upper step: reachable from the row 12 platform.
  ctx.coreSpots.push({ tx: p1 + 1, ty: 8 });
  if (ctx.pool.includes("flyer")) {
    b.enemy("flyer", p2 + 1, 7, { range: ri(rng, 40, 58), amp: ri(rng, 8, 16) });
  }
  if (ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.9)) {
    placeGroundEnemy(ctx, end - 3, 15);
  }
  ctx.safeCols.push(end);
  return end + 1;
}

/**
 * Alien floating rock islands above a flat run. Lower rocks sit four tiles up
 * (a full jump reaches them). Upper rocks sit above the lower ones and hold
 * the high core spots. All rocks stay clear of the ground path.
 */
function patternFloaters(x: number, ctx: GenCtx): number {
  const { b, rng } = ctx;
  const len = ri(rng, 13, 16);
  const end = x + len - 1;
  b.ground(x, end, 15);
  b.shard(x + 1, 14);
  b.shard(x + 2, 14);
  // Lower rock island: top at row 12, two rows thick (a full jump reaches it).
  const lw = ri(rng, 3, 4);
  const lx0 = x + 3;
  const lx1 = Math.min(end - 6, lx0 + lw - 1);
  b.rock(lx0, lx1, 12, 13);
  const ltx = lx0 + Math.floor((lx1 - lx0) / 2);
  b.shard(lx0, 11);
  b.shard(lx1, 11);
  ctx.coreSpots.push({ tx: ltx, ty: 11 });
  // Upper rock island: top at row 9, two rows thick. Reachable from the lower one.
  const ux0 = Math.min(end - 3, lx0 + lw + 1);
  const ux1 = Math.min(end - 2, ux0 + 2);
  if (ux1 - ux0 >= 1 && ux0 <= end - 2) {
    b.rock(ux0, ux1, 9, 10);
    // Shards float in the gap between the rocks, inside a jump arc.
    b.shard(lx1 + 1, 11);
    b.shard(ux0, 8);
    if (ux1 > ux0) b.shard(ux1, 8);
    ctx.coreSpots.push({ tx: ux0, ty: 8 });
  }
  if (ctx.pool.includes("flyer") && ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.5)) {
    b.enemy("flyer", Math.min(end - 2, lx1 + 2), 7, { range: ri(rng, 34, 50), amp: ri(rng, 8, 14) });
  }
  if (ctx.allowEnemies && chance(rng, ctx.enemyChance * 0.8)) {
    placeGroundEnemy(ctx, end - 2, 15);
  }
  ctx.safeCols.push(end);
  return end + 1;
}

function addPattern(kind: PatternKind, x: number, ctx: GenCtx): number {
  switch (kind) {
    case "gap":
      return patternGap(x, ctx);
    case "hill":
      return patternHill(x, ctx);
    case "spikes":
      return patternSpikes(x, ctx);
    case "ruins":
      return patternRuins(x, ctx);
    case "ridge":
      return patternRidge(x, ctx);
    case "islands":
      return patternIslands(x, ctx);
    case "gallery":
      return patternGallery(x, ctx);
    case "floaters":
      return patternFloaters(x, ctx);
    case "tunnel":
      return patternTunnel(x, ctx);
    case "beamGate":
      return patternBeamGate(x, ctx);
    default:
      return patternFlat(x, ctx);
  }
}

/* ------------------------------- level build ------------------------------- */

/** True when a column has open air from row `top` to row `bottom` (inclusive). */
function clearAir(b: LevelBuilder, tx: number, top: number, bottom: number): boolean {
  for (let ty = top; ty <= bottom; ty++) if (b.get(tx, ty) !== T.EMPTY) return false;
  return true;
}

/** Finds the ground column nearest `target` that can hold a warp with clear air from `top` to row 14. */
function warpColumn(
  b: LevelBuilder,
  from: number,
  to: number,
  target: number,
  used: number[],
  minGap: number,
  top: number
): number | null {
  let best: number | null = null;
  let bestDist = Infinity;
  for (let c = Math.max(1, from); c <= to; c++) {
    if (b.get(c, 15) !== T.GROUND) continue;
    if (used.some((u) => Math.abs(u - c) < minGap)) continue;
    if (!clearAir(b, c, top, 14)) continue;
    const d = Math.abs(c - target);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

function nearestCol(candidates: number[], target: number, used: number[], minGap: number): number | null {
  let best: number | null = null;
  let bestDist = Infinity;
  for (const c of candidates) {
    if (used.some((u) => Math.abs(u - c) < minGap)) continue;
    const d = Math.abs(c - target);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

function buildLevel(id: number): LevelData {
  const meta = LEVELS[id - 1];
  const spec = LEVEL_SPECS[id - 1];
  const world = WORLDS[meta.world] ?? WORLDS[0];
  const layout: LayoutDef = { ...world.layout, gapMax: spec.gapMax, enemyChance: spec.enemyChance };
  // Width = start strip + every segment of the plan at its full width + the boss arena.
  const planLen = spec.plan.reduce((sum, k) => sum + PLAN_MAX[k], 0);
  const cols = 13 + planLen + 27;
  const b = new LevelBuilder(cols);
  const rng = seededRandom(id * 104729 + meta.world * 7919 + 31337);
  const ctx: GenCtx = {
    b,
    rng,
    world,
    layout,
    stage: meta.index,
    spec,
    pool: spec.pool,
    enemyChance: Math.min(0.92, spec.enemyChance),
    coreSpots: [],
    safeCols: [],
    allowEnemies: false,
  };

  // The last 30 columns are one flat, open boss arena. The boss stands at
  // bossCol and the goal beacon sits behind it at goalCol.
  const arenaStart = cols - 30;
  const bossCol = cols - 15;
  const goalCol = cols - 7;

  // Safe start: 13 columns of flat ground, with a short shard trail.
  b.ground(0, 12, 15);
  b.shard(5, 14);
  b.shard(6, 14);
  b.shard(7, 14);

  let cursor = 13;
  // Every level opens with a flat run: a calm start, a bonus platform and a core spot.
  cursor = addPattern("flat", cursor, ctx);
  ctx.allowEnemies = true;

  // Follow the level plan in order. A segment that would reach into the boss
  // arena is skipped, and the rest of the level becomes a flat approach.
  for (const kind of spec.plan) {
    if (cursor + PLAN_MAX[kind] > arenaStart) break;
    const next = addPattern(kind, cursor, ctx);
    if (next <= cursor) break;
    cursor = next;
    if (ctx.safeCols.length === 0 || ctx.safeCols[ctx.safeCols.length - 1] < cursor - 1) ctx.safeCols.push(cursor - 1);
  }

  // Flat, hazard-free approach and boss arena to the right edge of the map.
  b.ground(cursor, cols - 1, 15);
  // A shard trail leads into the arena, then stops before the boss.
  const trailStart = cursor + 2;
  const trailEnd = bossCol - 6;
  if (trailEnd >= trailStart) b.shardsRow(trailStart, trailEnd, 14);
  b.goal(goalCol);

  // Checkpoints: at safe segment ends near one third and two thirds of the level.
  const usableSafe = ctx.safeCols.filter(
    (c) => c >= 24 && c <= arenaStart - 6 && b.get(c, 15) === T.GROUND && b.get(c, 14) === T.EMPTY && b.get(c, 13) === T.EMPTY
  );
  const checkCols: number[] = [];
  for (const frac of [0.32, 0.66]) {
    const c = nearestCol(usableSafe, Math.round(cols * frac), checkCols, 24);
    if (c !== null) checkCols.push(c);
  }
  checkCols.sort((a, c) => a - c);
  for (const c of checkCols) b.checkpoint(c);

  // Level pickups from the design, in order and spread across the level. The
  // first pickup of level 1 is the Spread Shot.
  const pickupCols: number[] = [];
  const pickupUsed: number[] = [...checkCols];
  const fractions = [0.16, 0.3, 0.45, 0.58, 0.72, 0.85];
  spec.pickups.forEach((kind, i) => {
    if (i >= fractions.length) return;
    let c = nearestCol(usableSafe, Math.round(cols * fractions[i]), pickupUsed, 13);
    if (c === null) c = nearestCol(usableSafe, Math.round(cols * fractions[i]), pickupUsed, 8);
    if (c === null) return;
    if (b.beams.some((bm) => Math.floor(bm.x / TILE) === c)) return;
    pickupUsed.push(c);
    pickupCols.push(c);
    clearShardTile(b, c, 14);
    b.pickup(kind, c, 14);
  });

  // Space warps: one ground warp on every level, plus a high warp on levels
  // from Planet Voltar on. Warps never land on checkpoints, pickups or beams.
  const warps: WarpSpawn[] = [];
  const warpBusy: number[] = [...checkCols, ...pickupCols];
  const groundCol = warpColumn(b, 24, arenaStart - 6, Math.round(cols * 0.4), warpBusy, 10, 13);
  if (groundCol !== null && clearAir(b, groundCol, 13, 14) && !b.beams.some((bm) => Math.floor(bm.x / TILE) === groundCol)) {
    clearShardTile(b, groundCol, 14);
    warps.push({ x: groundCol * TILE + TILE / 2, y: 14 * TILE, groundY: GROUND_ROW * TILE, subIndex: 0 });
    warpBusy.push(groundCol);
  }
  if (spec.warps >= 2) {
    const highCol = warpColumn(b, 24, arenaStart - 6, Math.round(cols * 0.66), warpBusy, 12, 6);
    if (highCol !== null && !b.beams.some((bm) => Math.floor(bm.x / TILE) === highCol)) {
      clearShardTile(b, highCol, 11);
      warps.push({ x: highCol * TILE + TILE / 2, y: 11 * TILE, groundY: GROUND_ROW * TILE, subIndex: 1 });
      warpBusy.push(highCol);
    }
  }

  // Hidden Stellar Core: pick one of the recorded high spots.
  if (ctx.coreSpots.length > 0) {
    const spot = ctx.coreSpots[ri(rng, 0, ctx.coreSpots.length - 1)];
    if (spot.tx > 8 && spot.tx < arenaStart - 2 && b.get(spot.tx, spot.ty) === T.EMPTY) {
      clearShardTile(b, spot.tx, spot.ty);
      b.core(spot.tx, spot.ty);
    }
  }

  // Beams stay in the main play area, never in the arena or the start strip.
  const beams = b.beams.filter((bm) => bm.x > 10 * TILE && bm.x < arenaStart * TILE - TILE);
  const clearBeamCol = (col: number) => !beams.some((bm) => Math.abs(Math.floor(bm.x / TILE) - col) <= 1);

  // Keep collectables and enemies out of the arena (except the shard trail).
  const arenaX = arenaStart * TILE;
  const goalX = goalCol * TILE + TILE / 2;
  const shards = b.shards.filter((s) => s.x < bossCol * TILE - 5 * TILE && s.x > TILE && s.y > TILE && s.y < ROWS * TILE - 8);
  const cores = b.cores.filter((c) => c.x < arenaX - TILE && clearBeamCol(Math.floor(c.x / TILE)));
  const pickups = b.pickups.filter((p) => p.x < arenaX - TILE && clearBeamCol(Math.floor(p.x / TILE)));
  const enemies = b.enemies.filter((e) => e.x < arenaX + TILE && e.x > 6 * TILE);
  // Every level has at least one enemy. If the plan rolled a level empty, add
  // one enemy from its pool at the middle safe spot.
  if (enemies.length === 0 && usableSafe.length > 0) {
    const c = usableSafe[Math.floor(usableSafe.length / 2)];
    if (c > 8 && c < arenaStart - 3 && clearBeamCol(c)) {
      const kind = pickEnemy(ctx);
      if (kind === "flyer") enemies.push({ kind, x: c * TILE + TILE / 2, y: 6 * TILE + TILE / 2, dir: -1, tx: c, ty: 6, range: 44, amp: 12 });
      else enemies.push({ kind, x: c * TILE + TILE / 2, y: GROUND_ROW * TILE, dir: -1, tx: c, ty: GROUND_ROW });
    }
  }

  const bossSpawn: BossSpawn = {
    kind: spec.boss.kind,
    name: spec.boss.name,
    hp: spec.boss.hp,
    x: bossCol * TILE + TILE / 2,
    baseY: GROUND_ROW * TILE,
  };
  // Safety: the boss profile size must fit under the top of the screen.
  const profile = BOSSES[bossSpawn.kind];
  if (profile.h > (GROUND_ROW - 2) * TILE) bossSpawn.baseY = Math.max(bossSpawn.baseY, (GROUND_ROW - 1) * TILE);

  return {
    ...meta,
    cols,
    rows: ROWS,
    width: cols * TILE,
    height: ROWS * TILE,
    tiles: b.tiles,
    startX: 3 * TILE + TILE / 2,
    startY: GROUND_ROW * TILE,
    goalX,
    goalBaseY: GROUND_ROW * TILE,
    shards,
    cores,
    pickups,
    enemies,
    checkpoints: b.checkpoints,
    beams,
    boss: bossSpawn,
    asteroidRate: spec.asteroidRate,
    warps: warps.filter((w) => w.x < arenaX - TILE && w.x > 8 * TILE),
    shardTotal: shards.length,
    coreTotal: cores.length,
  };
}

/* ------------------------------ rift sub-levels ----------------------------- */

/**
 * Builds a short rift sub-level that sits behind a space warp. Each rift is a
 * chain of small ground islands with floating rock islands above, bonus
 * shards, one shield pickup, enemies and a space warp exit at the far end.
 */
function buildSubLevel(parentId: number, subIndex: number): LevelData {
  const meta = LEVELS[parentId - 1];
  const world = WORLDS[Math.min(WORLD_COUNT - 1, Math.max(0, meta.world))];
  const rng = seededRandom(parentId * 65537 + subIndex * 7919 + 424243);
  const cols = 32 + meta.world + subIndex * 5;
  const b = new LevelBuilder(cols);
  const subName = `Rift ${subIndex + 1}`;
  const goalCol = cols - 5;

  // One continuous alien floor: rifts are a flight and dodge challenge, not a pit run.
  b.ground(0, cols - 1, 15);
  for (let x = 3; x <= goalCol - 4; x += 4) b.shard(x, 14);
  b.shard(3, 12);

  // Floating rock islands at two heights, with shard trails above them.
  const rockCount = 3 + (meta.world >= 2 ? 1 : 0) + subIndex;
  const step = Math.floor((goalCol - 14) / rockCount);
  for (let i = 0; i < rockCount; i++) {
    const rw = ri(rng, 3, 4);
    const rx0 = 8 + i * step + ri(rng, 0, 2);
    const rx1 = Math.min(goalCol - 8, rx0 + rw - 1);
    if (rx1 - rx0 < 2) continue;
    const high = i > 0 && chance(rng, 0.4);
    const top = high ? 9 : 12;
    b.rock(rx0, rx1, top, top + 1);
    b.shard(rx0, top - 1);
    b.shard(rx0 + Math.floor((rx1 - rx0) / 2), top - 1);
    b.shard(rx1, top - 1);
    // A small stepping rock between the tiers on some islands.
    if (!high && i % 2 === 1 && rx1 + 2 < goalCol - 8) {
      b.rock(rx1 + 2, rx1 + 2, 9, 9);
      b.shard(rx1 + 2, 8);
    }
  }

  // Enemies grow with the galaxy number. Every rift has at least one walker.
  const enemyCount = 1 + (meta.world >= 2 ? 1 : 0) + (chance(rng, 0.5) ? 1 : 0);
  const usedEnemy: number[] = [];
  const spots: number[] = [];
  for (let c = 10; c <= goalCol - 8; c++) spots.push(c);
  for (let i = 0; i < enemyCount; i++) {
    const target = Math.round(cols * (0.28 + i * 0.22));
    const c = nearestCol(spots, target, usedEnemy, 10);
    if (c === null) continue;
    usedEnemy.push(c);
    const roll = rng();
    const kind: EnemyKind = meta.world >= 2 && roll < 0.28 ? "hopper" : meta.world >= 1 && roll > 0.72 ? "flyer" : "crawler";
    if (kind === "flyer") {
      b.enemy("flyer", c, 6, { range: ri(rng, 28, 46), amp: ri(rng, 8, 14) });
    } else {
      b.enemy(kind, c, 15, { dir: chance(rng, 0.5) ? -1 : 1 });
    }
  }
  if (b.enemies.filter((e) => e.kind !== "flyer").length === 0) {
    const c = Math.max(10, Math.min(goalCol - 10, Math.round(cols * 0.5)));
    b.enemy("crawler", c, 15, { dir: 1 });
    usedEnemy.push(c);
  }

  // One shield pickup around the middle.
  const shieldCol = Math.max(10, Math.min(goalCol - 9, Math.round(cols * 0.55)));
  if (b.get(shieldCol, 14) === T.EMPTY) {
    clearShardTile(b, shieldCol, 14);
    b.shield(shieldCol, 14);
  }

  // A short spike strip or two, clear of enemies, the shield and the exit.
  const spikeSpots = [Math.round(cols * 0.3), Math.round(cols * 0.66)];
  for (const sx of spikeSpots) {
    if (!chance(rng, 0.75)) continue;
    if (sx <= 10 || sx + 1 >= goalCol - 8) continue;
    if (sx <= shieldCol + 3 && sx + 1 >= shieldCol - 3) continue;
    if (usedEnemy.some((c) => Math.abs(c - sx) <= 3)) continue;
    // Leave clear air above the spikes for a full jump: a low floating rock
    // over a spike strip would block the jump and make the strip a dead end.
    let clear = true;
    for (let col = sx - 2; col <= sx + 4 && clear; col++) {
      for (let row = 9; row <= 14; row++) {
        if (b.get(col, row) === T.ROCK) {
          clear = false;
          break;
        }
      }
    }
    if (!clear) continue;
    clearShardTile(b, sx, 14);
    clearShardTile(b, sx + 1, 14);
    b.spikes(sx, sx + 1, 14);
    b.shardArc(sx, sx + 1, 11, 1);
  }

  b.goal(goalCol);
  const goalX = goalCol * TILE + TILE / 2;
  const shards = b.shards.filter((s) => s.x < goalX - TILE && s.x > TILE && s.y > TILE && s.y < ROWS * TILE - 8);
  const pickups = b.pickups.filter((p) => p.x < goalX - TILE);
  const enemies = b.enemies.filter((e) => e.x < goalX - 2 * TILE && e.x > 6 * TILE);

  return {
    ...meta,
    id: meta.id,
    name: subName,
    leader: false,
    finale: false,
    about: `${world.name} space rift. Fly through the floating rocks and reach the exit warp.`,
    sub: { parentId: meta.id, index: subIndex, name: subName },
    cols,
    rows: ROWS,
    width: cols * TILE,
    height: ROWS * TILE,
    tiles: b.tiles,
    startX: 2 * TILE + TILE / 2,
    startY: GROUND_ROW * TILE,
    goalX,
    goalBaseY: GROUND_ROW * TILE,
    shards,
    cores: [],
    pickups,
    enemies,
    checkpoints: [],
    beams: [],
    boss: null,
    asteroidRate: 0.75,
    warps: [],
    shardTotal: shards.length,
    coreTotal: 0,
  };
}

const cache: (LevelData | null)[] = new Array(LEVEL_COUNT).fill(null);
const subCache = new Map<string, LevelData>();

/** Returns the built map for a level id (1..12). Maps are cached after the first call. */
export function getLevel(id: number): LevelData {
  const n = Math.max(1, Math.min(LEVEL_COUNT, Math.round(id) || 1));
  const hit = cache[n - 1];
  if (hit) return hit;
  const built = buildLevel(n);
  cache[n - 1] = built;
  return built;
}

/** Returns the rift sub-level behind warp `subIndex` of main level `parentId`. */
export function getSubLevel(parentId: number, subIndex: number): LevelData {
  const n = Math.max(1, Math.min(LEVEL_COUNT, Math.round(parentId) || 1));
  const s = Math.max(0, Math.round(subIndex) || 0);
  const key = `${n}:${s}`;
  const hit = subCache.get(key);
  if (hit) return hit;
  const built = buildSubLevel(n, s);
  subCache.set(key, built);
  return built;
}

/** Level metadata helpers re-exported for convenience. */
export { LEVELS, LEVELS_PER_WORLD, levelMeta, TILE };
