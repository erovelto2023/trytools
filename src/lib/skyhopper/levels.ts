/**
 * Skyhopper 2030 — level maps. Each level is built from a compact tile grid
 * (ROWS rows, cols columns) with helper calls for ground, blocks, coins,
 * pipes, stairs, enemies, warp pipes and the goal flag. Maps are built once
 * and cached.
 *
 * Layout guide:
 * - Ground top row 15 is the base floor. Raised ground uses top row 14, 13...
 * - Each terrace step is 1-2 tiles high, so Pip can jump up it.
 * - Coins one row above the floor you stand on are picked up by walking.
 * - Blocks above a floor go 4 rows above it (96px of head room).
 * - Gaps with no floor in a column are at most 4 columns wide.
 */

import {
  GROUND_ROW,
  LEVEL_COUNT,
  LEVELS as LEVELS_META,
  LEVELS_PER_WORLD,
  ROWS,
  T,
  TILE,
  type LevelMeta,
  type TileId,
} from "./content";

export type EnemySpawn = {
  kind: "walker" | "hopper" | "flyer" | "spiky" | "boss";
  /** Centre x in pixels. */
  x: number;
  /** Feet y in pixels (top of the tile the enemy stands on). */
  y: number;
  tx: number;
  ty: number;
  dir: number;
  range?: number;
  amp?: number;
  hp?: number;
  bossName?: string;
};

export type CoinSpawn = { x: number; y: number };
export type CheckpointSpawn = { x: number; y: number };
export type PopItem = { kind: "coin" | "berry"; tx: number; ty: number };
/** Collectable gems and extra life hearts. */
export type PickupKind = "diamond" | "ruby" | "emerald" | "life";
export type PickupSpawn = { kind: PickupKind; tx: number; ty: number; x: number; y: number };

/**
 * A warp pipe. from* is the top-left tile of the entry pipe (or of the return
 * pipe inside a sub-level). to* is the top-left tile of the pipe where Pip
 * comes out in the main level.
 * toLevel 42..49 = hidden bonus room to enter.
 * toLevel >= WARP_ZONE_BASE = warp zone sub-level to enter.
 * toLevel -1 = return pipe inside a bonus room or warp zone.
 * A stage builder that calls warp() with no toLevel gets a warp zone assigned
 * in finish().
 */
export type WarpSpawn = { fromTx: number; fromTy: number; toTx: number; toTy: number; toLevel?: number };
export type WarpExit = { tx: number; ty: number };

/** Warp-zone sub-level ids start here. Zone id = BASE + (stage - 1) * WARPS_PER_STAGE + k. */
export const WARP_ZONE_BASE = 100;
/** Most warp pipes in one stage (stage 38 has three). */
export const WARPS_PER_STAGE = 3;

/** True for a warp zone sub-level id. */
export function isWarpZone(id: number): boolean {
  return id >= WARP_ZONE_BASE;
}

/** The main stage that a warp zone belongs to. */
export function warpZoneStage(id: number): number {
  if (!isWarpZone(id)) return id;
  return Math.floor((id - WARP_ZONE_BASE) / WARPS_PER_STAGE) + 1;
}

export type LevelData = LevelMeta & {
  cols: number;
  rows: number;
  width: number;
  height: number;
  tiles: Uint8Array;
  startX: number;
  startY: number;
  goalX: number;
  goalBaseY: number;
  coins: CoinSpawn[];
  /** Hidden Star Coins. Each is worth extra score. */
  bigCoins: CoinSpawn[];
  /** Diamonds, rubies, emeralds and extra life hearts. */
  pickups: PickupSpawn[];
  enemies: EnemySpawn[];
  checkpoints: CheckpointSpawn[];
  /** Pipes that lead into a warp zone or bonus room, or back to the main level. */
  warps: WarpSpawn[];
  /** Pipes in this level that are only an exit (marked with up arrows). */
  warpExits: WarpExit[];
  coinTotal: number;
  arena: { left: number; right: number } | null;
  /** True for a warp zone treasure sub-level. */
  warpZone: boolean;
};

export function tileAtLevel(level: LevelData, tx: number, ty: number): number {
  if (tx < 0 || ty < 0 || tx >= level.cols || ty >= level.rows) return T.EMPTY;
  return level.tiles[ty * level.cols + tx];
}

/** True for tiles that stop a body from every side. */
export function solidAt(level: LevelData, tx: number, ty: number): boolean {
  if (tx < 0 || tx >= level.cols) return true;
  if (ty < 0) return false;
  if (ty >= level.rows) return false;
  const t = level.tiles[ty * level.cols + tx];
  return (
    t === T.GROUND ||
    t === T.BRICK ||
    t === T.QCOIN ||
    t === T.QPOWER ||
    t === T.USED ||
    t === T.STONE ||
    t === T.PIPE_TL ||
    t === T.PIPE_TR ||
    t === T.PIPE_BL ||
    t === T.PIPE_BR
  );
}

/** True when a body can stand on the top of a tile. */
export function supportAt(level: LevelData, tx: number, ty: number): boolean {
  if (tx < 0 || tx >= level.cols) return true;
  if (ty < 0 || ty >= level.rows) return false;
  const t = level.tiles[ty * level.cols + tx];
  return solidAt(level, tx, ty) || t === T.PLATFORM;
}

class LevelBuilder {
  readonly cols: number;
  readonly rows = ROWS;
  readonly tiles: Uint8Array;
  readonly coins: CoinSpawn[] = [];
  readonly bigCoins: CoinSpawn[] = [];
  readonly pickups: PickupSpawn[] = [];
  readonly enemies: EnemySpawn[] = [];
  readonly checkpoints: CheckpointSpawn[] = [];
  readonly warps: WarpSpawn[] = [];
  readonly warpExits: WarpExit[] = [];
  goalCol = 1;
  arena: { left: number; right: number } | null = null;

  constructor(cols: number) {
    this.cols = cols;
    this.tiles = new Uint8Array(cols * ROWS);
  }

  set(x: number, y: number, t: TileId): this {
    if (x >= 0 && x < this.cols && y >= 0 && y < this.rows) this.tiles[y * this.cols + x] = t;
    return this;
  }

  fill(x0: number, y0: number, x1: number, y1: number, t: TileId): this {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, t);
    return this;
  }

  /** Ground with a solid top row at `top` down to the bottom of the map. */
  ground(x0: number, x1: number, top = GROUND_ROW): this {
    return this.fill(x0, top, x1, this.rows - 1, T.GROUND);
  }

  row(x0: number, x1: number, y: number, t: TileId): this {
    return this.fill(x0, y, x1, y, t);
  }

  platform(x0: number, x1: number, y: number): this {
    return this.row(x0, x1, y, T.PLATFORM);
  }

  /** Brick row with a question block at each listed column. */
  bricks(x0: number, x1: number, y: number, qs: Record<number, "coin" | "power"> = {}): this {
    this.row(x0, x1, y, T.BRICK);
    for (const key of Object.keys(qs)) {
      this.set(Number(key), y, qs[Number(key)] === "power" ? T.QPOWER : T.QCOIN);
    }
    return this;
  }

  pipe(x: number, top: number, height: number): this {
    this.set(x, top, T.PIPE_TL).set(x + 1, top, T.PIPE_TR);
    for (let r = top + 1; r < top + height; r++) this.set(x, r, T.PIPE_BL).set(x + 1, r, T.PIPE_BR);
    return this;
  }

  /** 2-tile pipe standing on a floor at `groundTop`, with its lip at groundTop - 2. */
  standPipe(x: number, groundTop: number): this {
    return this.pipe(x, groundTop - 2, 2);
  }

  /**
   * A warp pipe. Pip enters a treasure-filled warp zone from the pipe at
   * (fromX, fromTop). The exit pipe in the zone brings him out of the pipe at
   * (toX, toTop) in this level. finish() gives the zone its sub-level id.
   */
  warp(fromX: number, fromTop: number, toX: number, toTop: number): this {
    this.warps.push({ fromTx: fromX, fromTy: fromTop, toTx: toX, toTy: toTop });
    this.warpExits.push({ tx: toX, ty: toTop });
    return this;
  }

  /**
   * A hidden pipe pair. Pip enters the bonus room `bonusId` from the pipe at
   * (fromX, fromTop). The exit pipe in the bonus room brings him back to the
   * pipe at (exitX, exitTop) in this level.
   */
  bonusDoor(fromX: number, fromTop: number, bonusId: number, exitX: number, exitTop: number): this {
    this.warps.push({ fromTx: fromX, fromTy: fromTop, toTx: -1, toTy: -1, toLevel: bonusId });
    this.warpExits.push({ tx: exitX, ty: exitTop });
    return this;
  }

  coin(x: number, y: number): this {
    this.coins.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 });
    return this;
  }

  coinsRow(x0: number, x1: number, y: number): this {
    for (let x = x0; x <= x1; x++) this.coin(x, y);
    return this;
  }

  /** Hidden Star Coin worth extra points. */
  starCoin(tx: number, ty: number): this {
    this.bigCoins.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
    return this;
  }

  /** A gem or extra life heart floating at a tile centre. */
  pickup(kind: PickupKind, tx: number, ty: number): this {
    this.pickups.push({ kind, tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
    return this;
  }

  diamond(tx: number, ty: number): this {
    return this.pickup("diamond", tx, ty);
  }

  ruby(tx: number, ty: number): this {
    return this.pickup("ruby", tx, ty);
  }

  emerald(tx: number, ty: number): this {
    return this.pickup("emerald", tx, ty);
  }

  /** Extra life heart: one more life. */
  life(tx: number, ty: number): this {
    return this.pickup("life", tx, ty);
  }

  /** Coins in a shallow arc over a gap or hazard. */
  coinArc(x0: number, x1: number, baseRow: number, peak = 1): this {
    for (let x = x0; x <= x1; x++) {
      const t = x1 === x0 ? 0.5 : (x - x0) / (x1 - x0);
      this.coin(x, baseRow - Math.round(Math.sin(Math.PI * t) * peak));
    }
    return this;
  }

  stairsUp(x: number, baseRow: number, steps: number, t: TileId = T.STONE): this {
    for (let i = 0; i < steps; i++) this.fill(x + i, baseRow - 1 - i, x + i, baseRow - 1, t);
    return this;
  }

  enemy(kind: "walker" | "hopper" | "spiky", tx: number, ty: number, dir = -1): this {
    this.enemies.push({ kind, tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE, dir });
    return this;
  }

  flyer(tx: number, ty: number, range = 80, amp = 20): this {
    this.enemies.push({ kind: "flyer", tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, dir: -1, range, amp });
    return this;
  }

  boss(tx: number, ty: number, name: string, hp: number): this {
    this.enemies.push({ kind: "boss", tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE, dir: -1, hp, bossName: name });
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

type BuildResult = { builder: LevelBuilder; arenaCols?: [number, number] };

/** Stages that hide an extra life heart (one per world, just before each boss). */
const LIFE_STAGES = new Set([4, 9, 14, 19, 24, 29, 34, 39]);

/** Small fixed pseudo-random generator so each stage always gets the same layout. */
function seededRandom(seed: number): () => number {
  let s = (Math.floor(seed) * 2654435761) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Spreads gems through a main stage. Each pickup floats two tiles above a
 * floor, platform, stair or pipe top, in open air, away from coins, Star Coins
 * and checkpoints. The spots differ from stage to stage.
 */
function placeStagePickups(id: number, b: LevelBuilder, goalCol: number): void {
  if (b.pickups.length > 0) return;
  const cols = b.cols;
  const tile = (tx: number, ty: number): number =>
    tx >= 0 && tx < cols && ty >= 0 && ty < b.rows ? b.tiles[ty * cols + tx] : 0;
  const solid = (t: number): boolean => t !== T.EMPTY && t !== T.PLATFORM && t !== T.SPIKES;
  const top = (t: number): boolean => solid(t) || t === T.PLATFORM;
  const key = (tx: number, ty: number): number => tx * 64 + ty;
  const blocked = new Set<number>();
  for (const c of b.coins) blocked.add(key(Math.floor(c.x / TILE), Math.floor(c.y / TILE)));
  for (const c of b.bigCoins) blocked.add(key(Math.floor(c.x / TILE), Math.floor(c.y / TILE)));
  for (const c of b.checkpoints) {
    const tx = Math.floor(c.x / TILE);
    for (let dy = 0; dy <= 3; dy++) blocked.add(key(tx, Math.floor(c.y / TILE) - dy));
  }
  const end = Math.min(cols - 6, goalCol - 4);
  type Spot = { tx: number; ty: number; high: boolean };
  const spots: Spot[] = [];
  for (let tx = 8; tx <= end; tx++) {
    for (let s = 12; s < b.rows; s++) {
      const t = tile(tx, s);
      if (!top(t) || t === T.SPIKES) continue;
      const ty = s - 2;
      if (tile(tx, ty) !== T.EMPTY || tile(tx, ty + 1) !== T.EMPTY) continue;
      if (tile(tx, ty - 1) !== T.EMPTY || tile(tx, ty - 2) !== T.EMPTY) continue;
      if (blocked.has(key(tx, ty)) || blocked.has(key(tx - 1, ty)) || blocked.has(key(tx + 1, ty))) continue;
      spots.push({ tx, ty, high: s <= 13 });
    }
  }
  const rnd = seededRandom(id * 7919 + 101);
  const chosen: Spot[] = [];
  const free = (s: Spot): boolean => chosen.every((c) => Math.abs(c.tx - s.tx) > 3);
  const pickFrom = (lo: number, hi: number, highOnly: boolean): Spot | null => {
    const pool = spots.filter((s) => s.tx >= lo && s.tx <= hi && free(s) && (!highOnly || s.high));
    if (pool.length === 0) return null;
    const pick = pool[Math.floor(rnd() * pool.length)];
    chosen.push(pick);
    return pick;
  };
  const kinds: ("diamond" | "ruby" | "emerald")[] = ["diamond", "ruby", "emerald", rnd() < 0.5 ? "ruby" : "emerald"];
  const span = end - 8;
  for (let i = 0; i < kinds.length; i++) {
    const lo = 8 + Math.floor((span * i) / kinds.length);
    const hi = 8 + Math.floor((span * (i + 1)) / kinds.length) - 1;
    const spot = pickFrom(lo, hi, false) ?? pickFrom(8, end, false);
    if (spot) b.pickup(kinds[i], spot.tx, spot.ty);
  }
  if (LIFE_STAGES.has(id)) {
    const spot = pickFrom(8, end, true) ?? pickFrom(8, end, false);
    if (spot) b.life(spot.tx, spot.ty);
  }
}

function finish(id: number, b: LevelBuilder, arenaCols?: [number, number]): LevelData {
  const m = LEVELS_META[id - 1];
  if (arenaCols) b.arena = { left: arenaCols[0] * TILE, right: arenaCols[1] * TILE };
  // Bonus rooms have no goal flag: they end at the exit pipe.
  const goalX = m.bonus ? -1000 : b.goalCol * TILE + TILE / 2;
  if (!m.bonus) placeStagePickups(id, b, b.goalCol);
  // Every warp pipe leads into a sub-level. Pipes without one get a warp zone.
  let zoneIndex = 0;
  for (const wp of b.warps) {
    if (wp.toLevel === undefined || wp.toLevel === 0) {
      wp.toLevel = WARP_ZONE_BASE + (id - 1) * WARPS_PER_STAGE + zoneIndex;
      zoneIndex += 1;
    }
  }
  // Nothing collectable may sit on or past the flag. Pip clears the stage as
  // soon as he touches the flag, so those coins could never be picked up.
  const beforeFlag = (c: CoinSpawn): boolean => m.bonus || c.x < goalX - TILE;
  const coins = b.coins.filter(beforeFlag);
  const bigCoins = b.bigCoins.filter(beforeFlag);
  const pickups = b.pickups.filter((p) => beforeFlag({ x: p.x, y: p.y }));
  return {
    ...m,
    cols: b.cols,
    rows: b.rows,
    width: b.cols * TILE,
    height: b.rows * TILE,
    tiles: b.tiles,
    startX: 3 * TILE + TILE / 2,
    startY: GROUND_ROW * TILE,
    goalX,
    goalBaseY: GROUND_ROW * TILE,
    coins,
    bigCoins,
    pickups,
    enemies: b.enemies,
    checkpoints: b.checkpoints,
    warps: b.warps,
    warpExits: b.warpExits,
    coinTotal: coins.length,
    arena: b.arena,
    warpZone: false,
  };
}

/* ------------------------- world 1: Meadow March --------------------------- */

/** Level 1 — First Hop: a gentle meadow with two small hills and one warp pipe. */
function level01(): BuildResult {
  const b = new LevelBuilder(162);
  b.ground(0, 29);
  b.ground(33, 48);
  b.ground(52, 53, 14).ground(54, 70, 13);
  b.ground(74, 111);
  b.ground(115, 116, 14).ground(117, 131, 13).ground(132, 161);
  // Start: coins on the grass, one brick and one ? block, then the first walker.
  b.coinsRow(4, 6, 14);
  b.set(10, 11, T.BRICK).set(11, 11, T.QCOIN);
  b.enemy("walker", 17, 15);
  b.coinsRow(24, 27, 14);
  // First gap.
  b.coinArc(30, 32, 12, 1);
  // Second stretch: power berry and a walker.
  b.coinsRow(35, 38, 14);
  b.set(41, 11, T.QPOWER);
  b.enemy("walker", 46, 15);
  b.coinArc(49, 51, 12, 1);
  // Hill: ramp up to a terrace, then hop between two treetop platforms for the Star Coin.
  b.coinsRow(56, 58, 12);
  b.platform(60, 61, 11);
  b.platform(64, 65, 11);
  b.coin(60, 10).coin(65, 10);
  b.starCoin(62, 10);
  b.enemy("walker", 68, 13);
  b.coinsRow(71, 73, 13);
  // Flatter stretch: checkpoint, a hopper, coins and the warp pipe.
  b.checkpoint(78);
  b.coinsRow(80, 83, 14);
  b.enemy("hopper", 88, 15);
  b.bricks(92, 94, 11, { 94: "coin" });
  b.coinsRow(96, 99, 14);
  b.standPipe(100, 15);
  // The warp pipe carries Pip to the terrace near the flag.
  b.standPipe(121, 13);
  b.warp(100, 13, 121, 11);
  b.coinsRow(102, 105, 14);
  b.checkpoint(108);
  b.coinsRow(109, 111, 14);
  b.coinArc(112, 114, 12, 1);
  b.coinsRow(124, 127, 12);
  // Last stretch: stairs and the flag.
  b.enemy("walker", 136, 15);
  b.bricks(137, 139, 11, { 139: "coin" });
  b.coinsRow(140, 143, 14);
  b.stairsUp(146, 15, 3);
  b.coin(149, 13).coin(150, 13).coin(151, 13);
  b.goal(153);
  return { builder: b };
}

/** Level 2 — Clover Run: rolling hills, a clover hill with the Star Coin and a long valley. */
function level02(): BuildResult {
  const b = new LevelBuilder(178);
  b.ground(0, 18);
  b.ground(22, 27).ground(28, 29, 14).ground(30, 34, 13).ground(35, 40);
  b.ground(44, 46).ground(47, 47, 14).ground(48, 55, 13).ground(56, 64);
  b.ground(68, 100);
  b.ground(104, 105).ground(106, 107, 14).ground(108, 118, 13).ground(119, 128);
  b.ground(132, 177);
  // Start: a low stone step with a berry block above it, then coins in the air.
  b.set(8, 14, T.STONE).set(9, 14, T.STONE);
  b.set(9, 11, T.QPOWER);
  b.coin(11, 12).coin(12, 12).coin(13, 12);
  b.enemy("walker", 15, 15);
  b.coinArc(19, 21, 12, 1);
  b.coinsRow(23, 25, 14);
  // First hill: two stone steps with the Star Coin on top.
  b.coin(30, 11);
  b.stairsUp(30, 13, 2);
  b.starCoin(31, 10);
  b.flyer(36, 8);
  b.coinsRow(37, 39, 14);
  b.coinsRow(41, 43, 13);
  // Second hill: a hopper lives on top.
  b.coinsRow(48, 51, 12);
  b.enemy("hopper", 52, 13);
  b.coinsRow(57, 59, 14);
  b.coinsRow(65, 67, 13);
  // Long valley: checkpoint, warp pipe, spike strip and bricks.
  b.checkpoint(70);
  b.standPipe(72, 15);
  b.enemy("walker", 75, 15);
  b.bricks(78, 79, 11, { 78: "coin" });
  b.enemy("hopper", 82, 15);
  b.fill(85, 14, 86, 14, T.SPIKES);
  b.coinsRow(84, 87, 11);
  b.set(90, 11, T.QCOIN).set(92, 11, T.QCOIN);
  b.enemy("spiky", 96, 15);
  b.coinsRow(97, 99, 14);
  b.coinsRow(101, 103, 13);
  // Plateau with the warp exit pipe.
  b.coinsRow(109, 112, 12);
  b.enemy("walker", 113, 13);
  b.fill(115, 12, 118, 12, T.STONE);
  b.standPipe(116, 12);
  b.warp(72, 13, 116, 10);
  b.coinArc(129, 131, 12, 1);
  b.checkpoint(122);
  b.coinsRow(123, 125, 14);
  b.enemy("hopper", 125, 15);
  // Final stretch.
  b.enemy("walker", 136, 15);
  b.set(140, 11, T.QCOIN).set(142, 11, T.QCOIN);
  b.coinsRow(144, 147, 14);
  b.enemy("spiky", 150, 15);
  b.platform(154, 157, 12);
  b.coinsRow(154, 157, 11);
  b.coinsRow(159, 161, 14);
  b.stairsUp(162, 15, 2);
  b.platform(165, 167, 13);
  b.coin(165, 12).coin(167, 12);
  b.goal(168);
  return { builder: b };
}

/** Level 3 — Pipe Meadow: a pipe forest with tall pipes, steps and two warp pairs. */
function level03(): BuildResult {
  const b = new LevelBuilder(182);
  b.ground(0, 34);
  b.ground(38, 55).ground(56, 57, 14).ground(58, 70, 13).ground(71, 78);
  b.ground(82, 122);
  b.ground(126, 181);
  // Start between pipes: coins on the first rim, a berry block, then a tall pipe.
  b.coin(7, 12).coin(8, 12);
  b.standPipe(7, 15);
  b.enemy("walker", 13, 15);
  b.set(16, 11, T.QPOWER);
  b.standPipe(19, 15);
  b.flyer(23, 8);
  b.set(25, 14, T.STONE);
  b.pipe(26, 12, 3);
  b.coin(24, 14).coin(30, 14);
  b.coinsRow(35, 37, 13);
  // Middle: a warp pipe and a raised terrace.
  b.checkpoint(40);
  b.pipe(43, 13, 2);
  b.enemy("hopper", 46, 15);
  b.set(51, 11, T.QPOWER);
  b.coinsRow(54, 55, 14);
  b.coinsRow(58, 59, 12);
  b.platform(58, 59, 11);
  b.platform(63, 64, 11);
  b.coin(58, 10).coin(64, 10);
  b.starCoin(61, 10);
  b.bricks(64, 66, 9, { 65: "coin" });
  b.pipe(67, 11, 2);
  b.warp(43, 13, 67, 11);
  b.enemy("hopper", 73, 15);
  b.coinsRow(74, 76, 14);
  b.coinArc(79, 81, 12, 1);
  // Pipe gauntlet.
  b.checkpoint(84);
  b.pipe(88, 13, 2);
  b.enemy("walker", 92, 15);
  b.set(95, 14, T.STONE);
  b.pipe(96, 12, 3);
  b.flyer(100, 9);
  b.bricks(103, 104, 11, { 103: "coin" });
  b.pipe(109, 13, 2);
  b.enemy("spiky", 113, 15);
  b.coinsRow(115, 117, 14);
  b.coinsRow(118, 120, 12);
  b.coinArc(123, 125, 12, 1);
  // Last stretch with a second warp pipe.
  b.checkpoint(128);
  b.pipe(132, 13, 2);
  b.enemy("walker", 136, 15);
  b.platform(139, 142, 12);
  b.coinsRow(139, 142, 11);
  b.coinsRow(144, 146, 14);
  b.set(149, 14, T.STONE);
  b.pipe(150, 12, 3);
  b.warp(150, 12, 170, 13);
  b.enemy("hopper", 155, 15);
  b.bricks(158, 159, 11, { 158: "coin" });
  b.enemy("spiky", 163, 15);
  b.coinsRow(165, 167, 14);
  b.pipe(170, 13, 2);
  b.coinsRow(173, 173, 14);
  b.stairsUp(174, 15, 5);
  b.goal(179);
  return { builder: b };
}

/** Level 4 — Bramble Brute: a terraced tree fort, then a flat boss plaza. */
function level04(): BuildResult {
  const b = new LevelBuilder(152);
  b.ground(0, 18);
  b.ground(19, 24, 14).ground(25, 32, 13).ground(33, 48, 12);
  b.ground(49, 52, 13).ground(53, 56, 14).ground(57, 151);
  // Start: two coins on the grass and a wide brick shelf with a berry block.
  b.coin(5, 14).coin(6, 14);
  b.bricks(8, 12, 11, { 10: "power" });
  b.enemy("walker", 14, 15);
  // Terraces up to the fort roof.
  b.coinsRow(21, 23, 13);
  b.enemy("walker", 22, 14);
  b.coinsRow(26, 28, 12);
  b.flyer(30, 8);
  b.enemy("walker", 36, 12);
  b.bricks(38, 40, 8, { 39: "coin" });
  b.coinsRow(42, 45, 11);
  b.coinsRow(50, 51, 12);
  b.coinsRow(54, 55, 13);
  // Flat ground before the arena: warp pipe skips the spike strip.
  b.checkpoint(60);
  b.set(63, 14, T.STONE);
  b.pipe(64, 12, 3);
  b.coinsRow(67, 70, 14);
  b.enemy("walker", 72, 15);
  b.set(75, 11, T.QCOIN).set(77, 11, T.QCOIN);
  b.enemy("spiky", 80, 15);
  b.enemy("hopper", 83, 15);
  b.pipe(86, 13, 2);
  b.warp(64, 12, 86, 13);
  b.coinsRow(90, 92, 14);
  // Boss arena: 96..116.
  b.boss(106, 15, "Bramble Brute", 3);
  // After the fight: coins, the Star Coin on its platform, then the flag.
  b.checkpoint(124);
  b.coinsRow(127, 129, 14);
  b.coinsRow(138, 140, 14);
  b.stairsUp(142, 15, 3);
  b.coin(142, 13).coin(143, 12);
  b.starCoin(144, 10);
  b.goal(148);
  return { builder: b, arenaCols: [96, 116] };
}

/* ------------------------- world 2: Sunset Dunes -------------------------- */

/** Level 5 — Warm Sands: pyramid dunes, a spike valley and a high sand hill. */
function level05(): BuildResult {
  const b = new LevelBuilder(172);
  b.ground(0, 14);
  // First pyramid: one-tile steps up to a flat top.
  b.ground(15, 16, 14).ground(17, 18, 13).ground(19, 24, 12).ground(25, 26, 13).ground(27, 28, 14).ground(29, 44);
  b.ground(48, 60);
  b.ground(61, 62, 14).ground(63, 70, 13).ground(71, 72, 14).ground(73, 92);
  b.ground(96, 105).ground(106, 107, 14).ground(108, 113, 13).ground(114, 116, 14).ground(117, 140);
  b.ground(144, 171);
  // Start: a coin trail and a brick canopy with a berry block at one end.
  b.coin(4, 14).coin(5, 14).coin(6, 14);
  b.bricks(7, 10, 11, { 7: "power", 10: "coin" });
  b.coinsRow(12, 13, 14);
  b.coinsRow(15, 16, 13);
  b.coinsRow(20, 23, 11);
  b.enemy("walker", 21, 12);
  b.coinsRow(25, 26, 12);
  b.coinsRow(27, 28, 13);
  b.enemy("walker", 34, 15);
  b.set(37, 11, T.QCOIN);
  b.coinsRow(31, 33, 14);
  b.enemy("hopper", 41, 15);
  b.coinArc(45, 47, 12, 1);
  // Second dune and the warp pipe.
  b.checkpoint(50);
  b.coinsRow(52, 54, 14);
  b.enemy("walker", 58, 15);
  b.pipe(56, 13, 2);
  b.coinsRow(61, 62, 13);
  b.coinsRow(63, 65, 12);
  b.enemy("walker", 65, 13);
  // Spike valley.
  b.coinsRow(74, 76, 14);
  b.fill(78, 14, 80, 14, T.SPIKES);
  b.set(78, 12, T.STONE);
  b.starCoin(78, 10);
  b.coin(79, 12).coin(80, 12);
  b.flyer(85, 7);
  b.flyer(89, 6);
  b.bricks(88, 89, 11, { 88: "coin" });
  b.coinArc(93, 95, 12, 1);
  // Hill with a raised shelf and the warp exit pipe.
  b.checkpoint(98);
  b.coinsRow(100, 102, 14);
  b.coinsRow(106, 107, 13);
  b.coinsRow(108, 110, 12);
  b.enemy("hopper", 111, 13);
  b.coinsRow(114, 115, 13);
  b.fill(121, 14, 124, 14, T.STONE);
  b.standPipe(122, 14);
  b.warp(56, 13, 122, 12);
  b.coinsRow(126, 129, 14);
  b.enemy("walker", 128, 15);
  b.enemy("spiky", 133, 15);
  b.set(137, 11, T.QCOIN);
  b.coinArc(141, 143, 12, 1);
  // Final stretch.
  b.checkpoint(146);
  b.enemy("hopper", 150, 15);
  b.coinsRow(152, 155, 14);
  b.bricks(157, 159, 11, { 159: "coin" });
  b.coinsRow(161, 163, 14);
  b.platform(164, 167, 13);
  b.coin(164, 12).coin(166, 12).coin(167, 12);
  b.goal(169);
  return { builder: b };
}

/** Level 6 — Mesa Hop: floating islands over a canyon, with one tall rock mesa. */
function level06(): BuildResult {
  const b = new LevelBuilder(174);
  b.ground(0, 20);
  b.platform(24, 27, 13);
  b.platform(30, 33, 12);
  b.platform(36, 39, 11);
  b.platform(42, 45, 12);
  b.ground(48, 51, 12);
  b.platform(55, 58, 11);
  b.platform(61, 64, 10);
  b.platform(67, 70, 11);
  b.platform(73, 76, 12);
  b.platform(80, 84, 12);
  b.platform(87, 90, 11);
  b.platform(93, 96, 13);
  b.platform(99, 102, 12);
  b.platform(105, 108, 11);
  b.platform(111, 114, 12);
  b.platform(118, 122, 13);
  b.ground(126, 173);
  // Start ledge: a stone step with a berry block, then the sky-rail warp pipe.
  b.set(6, 14, T.STONE).set(7, 14, T.STONE);
  b.coin(6, 12).coin(7, 12);
  b.set(10, 11, T.QPOWER);
  b.enemy("walker", 13, 15);
  b.set(15, 14, T.STONE);
  b.pipe(16, 12, 3);
  b.warp(16, 12, 130, 12);
  b.coinArc(21, 23, 12, 1);
  // First islands.
  b.coinsRow(24, 27, 12);
  b.coinsRow(30, 33, 11);
  b.coinsRow(36, 39, 10);
  b.enemy("walker", 38, 11);
  b.coinsRow(42, 45, 11);
  // Rock mesa.
  b.coinsRow(48, 51, 11);
  b.enemy("walker", 50, 12);
  b.coinsRow(55, 58, 10);
  b.coinsRow(61, 63, 9);
  b.platform(65, 66, 13);
  b.coin(64, 12).coin(66, 12);
  b.starCoin(65, 11);
  b.coinsRow(67, 70, 10);
  b.coinsRow(73, 76, 11);
  // Wide middle islands.
  b.coinsRow(80, 84, 11);
  b.flyer(82, 6);
  b.coinsRow(87, 90, 10);
  b.enemy("walker", 89, 11);
  b.coinsRow(93, 96, 12);
  b.flyer(95, 7);
  b.coinsRow(99, 102, 11);
  b.coinsRow(105, 108, 10);
  b.flyer(107, 5);
  b.coinsRow(111, 114, 11);
  b.coinsRow(118, 122, 12);
  // End ledge.
  b.fill(129, 14, 132, 14, T.STONE);
  b.standPipe(130, 14);
  b.checkpoint(136);
  b.enemy("walker", 140, 15);
  b.set(144, 11, T.BRICK).set(145, 11, T.QCOIN);
  b.enemy("spiky", 150, 15);
  b.coinsRow(153, 155, 14);
  b.standPipe(158, 15);
  b.coin(158, 12).coin(159, 12);
  b.coin(160, 14);
  b.goal(166);
  return { builder: b };
}

/** Level 7 — Cactus Canyon: a high rim with stairs and a lower canyon floor. */
function level07(): BuildResult {
  const b = new LevelBuilder(184);
  b.ground(0, 18);
  b.ground(19, 22);
  b.stairsUp(19, 15, 4);
  b.ground(23, 62, 11);
  b.ground(63, 120);
  b.ground(124, 183);
  b.ground(130, 131, 14).ground(132, 141, 13);
  // Start at the foot of the rim: coins on the sand and a two-wide ? block shelf.
  b.coinsRow(4, 6, 14);
  b.bricks(8, 9, 11, { 8: "power", 9: "coin" });
  b.enemy("walker", 12, 15);
  b.coin(14, 14).coin(15, 14).coin(16, 14);
  // Upper rim.
  b.coinsRow(24, 26, 10);
  b.enemy("walker", 30, 11);
  b.enemy("hopper", 37, 11);
  b.bricks(42, 44, 7, { 43: "coin" });
  b.flyer(48, 8);
  b.platform(52, 55, 9);
  b.coinsRow(52, 52, 8).coinsRow(54, 55, 8);
  b.pipe(58, 9, 2);
  b.starCoin(59, 7);
  // Canyon floor, with the warp exit pipe at the foot of the rim.
  b.pipe(66, 13, 2);
  b.warp(58, 9, 66, 13);
  b.coinsRow(64, 65, 14);
  b.fill(70, 14, 72, 14, T.SPIKES);
  b.coinArc(70, 72, 12, 1);
  b.enemy("walker", 76, 15);
  b.set(80, 11, T.QCOIN).set(82, 11, T.QCOIN);
  b.enemy("spiky", 86, 15);
  b.fill(90, 14, 91, 14, T.SPIKES);
  b.coinArc(90, 91, 12, 1);
  b.enemy("hopper", 95, 15);
  b.set(98, 14, T.STONE);
  b.pipe(99, 12, 3);
  b.coinsRow(103, 105, 14);
  b.bricks(107, 109, 11, { 109: "coin" });
  b.pipe(112, 13, 2);
  b.warp(99, 12, 112, 13);
  b.enemy("walker", 115, 15);
  b.coinsRow(117, 119, 14);
  b.coinArc(121, 123, 12, 1);
  // Lower canyon and the mesa.
  b.checkpoint(126);
  b.coinsRow(127, 129, 14);
  b.coinsRow(130, 131, 13);
  b.coinsRow(134, 136, 12);
  b.enemy("walker", 138, 13);
  b.enemy("spiky", 146, 15);
  b.set(150, 11, T.QCOIN).set(152, 11, T.QCOIN);
  b.coinsRow(155, 157, 14);
  b.platform(160, 163, 12);
  b.coinsRow(160, 163, 11);
  b.stairsUp(166, 15, 2);
  b.coinsRow(169, 171, 14);
  b.goal(174);
  return { builder: b };
}

/** Level 8 — Dune Crusher: open dunes with a step mound, then a ruin arena. */
function level08(): BuildResult {
  const b = new LevelBuilder(160);
  b.ground(0, 20);
  b.ground(24, 40);
  b.ground(28, 29, 14).ground(30, 34, 13).ground(35, 36, 14);
  b.ground(44, 159);
  // Start: a long line of coins on the sand, a berry block and a flyer on guard.
  b.coinsRow(4, 8, 14);
  b.bricks(10, 12, 11, { 11: "power" });
  b.enemy("walker", 15, 15);
  b.flyer(18, 8);
  b.coinArc(21, 23, 12, 1);
  // Step mound.
  b.checkpoint(25);
  b.coinsRow(26, 27, 14);
  b.coinsRow(28, 29, 13);
  b.coinsRow(30, 33, 12);
  b.enemy("walker", 32, 13);
  b.coinsRow(35, 36, 13);
  b.coinsRow(41, 43, 13);
  // Path to the arena.
  b.coinsRow(45, 47, 14);
  b.enemy("walker", 50, 15);
  b.enemy("hopper", 54, 15);
  b.bricks(58, 59, 11, { 58: "coin" });
  b.fill(62, 14, 63, 14, T.SPIKES);
  b.coinArc(62, 63, 12, 1);
  b.enemy("spiky", 66, 15);
  b.pipe(70, 13, 2);
  b.coinsRow(73, 75, 14);
  b.flyer(79, 8);
  b.set(82, 11, T.QCOIN);
  b.pipe(88, 13, 2);
  b.warp(70, 13, 88, 13);
  b.enemy("walker", 92, 15);
  // Boss arena: 96..116.
  b.boss(106, 15, "Dune Crusher", 3);
  // After the fight: coins, the Star Coin on its platform, then the flag.
  b.checkpoint(121);
  b.coinsRow(124, 126, 14);
  b.coinsRow(135, 137, 14);
  b.set(141, 14, T.STONE).set(143, 14, T.STONE);
  b.starCoin(142, 12);
  b.coin(141, 12).coin(143, 12);
  b.coinsRow(147, 149, 14);
  b.goal(150);
  return { builder: b, arenaCols: [96, 116] };
}

/* -------------------------- world 3: Frost Peaks --------------------------- */

/** Level 9 — Snowdrift: a long climb to a high summit, a warp pipe down, then a frozen valley. */
function level09(): BuildResult {
  const b = new LevelBuilder(182);
  b.ground(0, 16);
  b.ground(17, 19, 14).ground(20, 27, 13).ground(28, 29, 12).ground(30, 42, 11).ground(43, 46, 10).ground(47, 66, 9);
  b.ground(67, 70, 11).ground(71, 74, 13).ground(75, 96, 15);
  b.ground(97, 99, 14).ground(100, 107, 13).ground(108, 110, 14).ground(111, 138, 15);
  b.ground(142, 181);
  // Start: a low snow step, a berry block and coins on the first slope.
  b.coin(4, 14).coin(5, 14);
  b.set(6, 14, T.STONE).set(7, 14, T.STONE);
  b.bricks(9, 11, 11, { 10: "power" });
  b.enemy("walker", 13, 15);
  b.coinsRow(21, 23, 12);
  b.enemy("walker", 25, 13);
  b.flyer(40, 6);
  b.coinsRow(37, 39, 10);
  b.enemy("walker", 36, 11);
  // Summit: bricks, a platform with the Star Coin and the warp pipe down.
  b.coinsRow(49, 51, 8);
  b.enemy("walker", 52, 9);
  b.bricks(54, 56, 5, { 55: "power" });
  b.pipe(64, 7, 2);
  b.coin(64, 6).coin(65, 6);
  b.starCoin(65, 5);
  b.warp(64, 7, 78, 13);
  // Descent and the valley.
  b.coinsRow(68, 69, 10);
  b.coinsRow(72, 73, 12);
  b.pipe(78, 13, 2);
  b.fill(82, 14, 84, 14, T.SPIKES);
  b.coinArc(82, 84, 12, 1);
  b.flyer(88, 7);
  b.coinsRow(90, 92, 14);
  b.flyer(93, 6);
  // Second, smaller hill.
  b.coinsRow(101, 103, 12);
  b.enemy("walker", 104, 13);
  // Flat run with flying and hopping foes.
  b.coinsRow(113, 115, 14);
  b.bricks(118, 119, 11, { 118: "coin" });
  b.flyer(123, 8);
  b.enemy("hopper", 126, 15);
  b.coinsRow(129, 131, 14);
  b.enemy("spiky", 134, 15);
  b.coinArc(139, 141, 12, 1);
  // Final stretch.
  b.checkpoint(144);
  b.enemy("walker", 148, 15);
  b.bricks(152, 154, 11, { 154: "coin" });
  b.coinsRow(157, 159, 14);
  b.platform(162, 165, 12);
  b.coinsRow(162, 165, 11);
  b.stairsUp(168, 15, 3);
  b.coin(172, 13).coin(173, 13).coin(174, 13);
  b.goal(175);
  return { builder: b };
}

/** Level 10 — Frozen Steps: stair-step platforms over a frozen lake, up to a wide summit. */
function level10(): BuildResult {
  const b = new LevelBuilder(186);
  b.ground(0, 20);
  b.platform(21, 25, 14);
  b.platform(28, 32, 13);
  b.platform(35, 39, 12);
  b.platform(42, 46, 11);
  b.platform(49, 53, 10);
  b.platform(56, 60, 9);
  b.platform(63, 78, 8);
  b.platform(81, 85, 9);
  b.platform(88, 92, 10);
  b.platform(95, 99, 11);
  b.platform(102, 106, 12);
  b.platform(109, 113, 13);
  b.platform(116, 120, 14);
  b.platform(123, 128, 14);
  b.platform(131, 136, 14);
  b.platform(139, 144, 14);
  b.ground(147, 185);
  // Start bank: the warp pipe is right there, with a berry block past it.
  b.coin(4, 14).coin(5, 14);
  b.pipe(8, 13, 2);
  b.warp(8, 13, 152, 13);
  b.enemy("walker", 12, 15);
  b.bricks(15, 17, 11, { 16: "power" });
  // Steps up.
  b.coinsRow(21, 25, 13);
  b.coinsRow(28, 32, 12);
  b.coinsRow(35, 39, 11);
  b.coinsRow(42, 46, 10);
  b.coinsRow(49, 53, 9);
  b.coinsRow(56, 60, 8);
  b.flyer(57, 5);
  // Summit.
  b.coinsRow(67, 70, 7);
  b.enemy("walker", 68, 8);
  b.set(71, 7, T.STONE).set(72, 6, T.STONE);
  b.coin(71, 6);
  b.starCoin(72, 5);
  b.pipe(74, 6, 2);
  b.warp(74, 6, 152, 13);
  b.coinsRow(76, 78, 7);
  // Steps down.
  b.coinsRow(81, 85, 8);
  b.flyer(83, 5);
  b.coinsRow(88, 92, 9);
  b.enemy("hopper", 97, 11);
  b.coinsRow(95, 99, 10);
  b.coinsRow(102, 106, 11);
  b.coinsRow(109, 113, 12);
  b.flyer(111, 9);
  b.coinsRow(116, 120, 13);
  // Low floes.
  b.coinsRow(123, 125, 13);
  b.enemy("walker", 126, 14);
  b.coinsRow(131, 134, 13);
  b.coinsRow(139, 142, 13);
  b.flyer(142, 10);
  b.coinArc(145, 146, 12, 1);
  // Far bank.
  b.pipe(152, 13, 2);
  b.checkpoint(156);
  b.enemy("walker", 160, 15);
  b.set(164, 11, T.BRICK).set(165, 11, T.QCOIN);
  b.coinsRow(169, 171, 14);
  b.stairsUp(173, 15, 2);
  b.coin(176, 13).coin(177, 13).coin(178, 13).coin(179, 13);
  b.goal(180);
  return { builder: b };
}

/** Level 11 — Glacier Gap: brick bridges over deep chasms, an ice cave and two warp pipes. */
function level11(): BuildResult {
  const b = new LevelBuilder(182);
  b.ground(0, 22);
  b.bricks(23, 28, 13);
  b.ground(29, 48);
  b.platform(50, 54, 13);
  b.ground(56, 76);
  b.bricks(77, 82, 13);
  b.ground(83, 118);
  b.fill(88, 10, 102, 11, T.STONE);
  b.ground(122, 181);
  // Start: a four-wide brick shelf with two ? blocks, then the warp pipe.
  b.coinsRow(4, 5, 14);
  b.bricks(7, 10, 11, { 7: "power", 10: "coin" });
  b.enemy("walker", 12, 15);
  b.pipe(16, 13, 2);
  b.warp(16, 13, 68, 13);
  b.coinsRow(19, 21, 13);
  // First brick bridge.
  b.coinsRow(24, 27, 12);
  b.checkpoint(31);
  b.enemy("walker", 35, 15);
  b.coinsRow(37, 39, 14);
  b.enemy("hopper", 40, 15);
  b.bricks(43, 44, 11, { 43: "coin" });
  b.flyer(47, 8);
  // Platform bridge.
  b.coinsRow(50, 54, 12);
  b.flyer(52, 7);
  // Stretch with the warp exit pipe.
  b.enemy("spiky", 60, 15);
  b.bricks(63, 64, 11, { 63: "coin" });
  b.pipe(68, 13, 2);
  b.coinsRow(70, 72, 14);
  b.enemy("hopper", 73, 15);
  b.coinsRow(75, 76, 14);
  // Second brick bridge.
  b.coinsRow(78, 81, 12);
  // Ice cave and the second warp pipe.
  b.checkpoint(85);
  b.coinsRow(89, 92, 14);
  b.coinsRow(94, 97, 14);
  b.platform(99, 101, 14);
  b.coin(99, 13).coin(101, 13);
  b.starCoin(100, 12);
  b.enemy("hopper", 106, 15);
  b.set(109, 11, T.BRICK).set(110, 11, T.QCOIN);
  b.set(113, 14, T.STONE);
  b.pipe(114, 12, 3);
  b.warp(114, 12, 128, 13);
  b.coinsRow(116, 118, 14);
  b.coinsRow(119, 121, 13);
  // Final stretch.
  b.pipe(128, 13, 2);
  b.checkpoint(132);
  b.enemy("spiky", 136, 15);
  b.flyer(141, 8);
  b.set(144, 11, T.BRICK).set(145, 11, T.QCOIN);
  b.coinsRow(149, 151, 14);
  b.enemy("walker", 155, 15);
  b.platform(158, 161, 12);
  b.coinsRow(158, 161, 11);
  b.platform(164, 167, 13);
  b.coin(164, 12).coin(165, 12).coin(167, 12);
  b.goal(171);
  return { builder: b };
}

/** Level 12 — Frost Fang: an ice fort mound, then a flat arena between snow banks. */
function level12(): BuildResult {
  const b = new LevelBuilder(160);
  b.ground(0, 18);
  b.ground(22, 40);
  b.ground(26, 27, 14).ground(28, 34, 13).ground(35, 36, 14);
  b.ground(44, 159);
  // Start: a berry block, a walker and a stone cube to bounce over.
  b.bricks(6, 8, 11, { 7: "power" });
  b.enemy("walker", 11, 15);
  b.coinsRow(13, 15, 14);
  b.set(17, 14, T.STONE);
  b.coin(17, 12);
  b.coinArc(19, 21, 12, 1);
  // Ice fort mound.
  b.checkpoint(24);
  b.coinsRow(26, 27, 13);
  b.coinsRow(29, 32, 12);
  b.enemy("walker", 31, 13);
  b.coinsRow(35, 36, 13);
  b.flyer(38, 8);
  b.coinsRow(41, 43, 13);
  // Path to the arena.
  b.coinsRow(46, 48, 14);
  b.enemy("walker", 50, 15);
  b.fill(52, 14, 53, 14, T.SPIKES);
  b.coinArc(52, 53, 12, 1);
  b.enemy("hopper", 57, 15);
  b.set(60, 11, T.QCOIN).set(62, 11, T.QCOIN);
  b.enemy("spiky", 66, 15);
  b.pipe(70, 13, 2);
  b.coinsRow(73, 75, 14);
  b.flyer(79, 8);
  b.bricks(82, 84, 11, { 84: "coin" });
  b.pipe(88, 13, 2);
  b.warp(70, 13, 88, 13);
  b.enemy("walker", 92, 15);
  // Boss arena: 96..116.
  b.boss(106, 15, "Frost Fang", 3);
  // After the fight: coins, the Star Coin on its platform, then the flag.
  b.checkpoint(120);
  b.standPipe(124, 15);
  b.coinsRow(126, 128, 14);
  b.coinsRow(135, 137, 14);
  b.set(142, 13, T.STONE).set(142, 12, T.STONE);
  b.coin(142, 11);
  b.starCoin(142, 10);
  b.coinsRow(147, 149, 14);
  b.goal(150);
  return { builder: b, arenaCols: [96, 116] };
}

/* -------------------------- world 4: Neon Skyway --------------------------- */

/** Level 13 — Neon Start: a low neon underpass, a bridge of platforms over a spike pit and a warp web. */
function level13(): BuildResult {
  const b = new LevelBuilder(182);
  b.ground(0, 120);
  b.fill(30, 11, 44, 12, T.STONE);
  b.set(58, 14, T.STONE);
  b.platform(59, 63, 12);
  b.platform(65, 69, 10);
  b.platform(71, 75, 12);
  b.ground(124, 181);
  // Start: a zig-zag coin trail through a berry block to the first warp pipe.
  b.coin(4, 14).coin(5, 14).coin(6, 13).coin(7, 14);
  b.set(10, 11, T.QPOWER);
  b.enemy("walker", 12, 15);
  b.flyer(17, 8);
  b.set(20, 14, T.STONE);
  b.pipe(21, 12, 3);
  b.warp(21, 12, 52, 13);
  b.coinsRow(24, 26, 13);
  b.coinsRow(27, 29, 14);
  // Low neon underpass.
  b.coinsRow(33, 36, 14);
  b.coinsRow(38, 41, 14);
  b.enemy("hopper", 48, 15);
  b.pipe(52, 13, 2);
  b.starCoin(53, 11);
  // Spike pit covered by a rising bridge of platforms.
  b.fill(60, 14, 63, 14, T.SPIKES);
  b.coin(60, 11).coin(61, 11).coin(62, 11);
  b.coin(66, 9).coin(67, 9).coin(68, 9).coin(69, 9);
  b.coin(72, 11).coin(73, 11).coin(74, 11);
  // Alley with the second warp pipe.
  b.coinsRow(76, 77, 14);
  b.enemy("walker", 78, 15);
  b.bricks(82, 84, 11, { 84: "coin" });
  b.enemy("spiky", 88, 15);
  b.flyer(92, 8);
  b.fill(95, 14, 96, 14, T.SPIKES);
  b.coinArc(95, 96, 12, 1);
  b.set(98, 14, T.STONE);
  b.pipe(99, 12, 3);
  b.warp(99, 12, 116, 13);
  b.coinsRow(101, 102, 14);
  b.enemy("hopper", 104, 15);
  b.coinsRow(107, 109, 14);
  b.bricks(112, 114, 11, { 114: "coin" });
  b.pipe(116, 13, 2);
  b.enemy("walker", 119, 15);
  b.coinArc(121, 123, 12, 1);
  // Far side.
  b.checkpoint(126);
  b.enemy("spiky", 130, 15);
  b.platform(133, 136, 12);
  b.coinsRow(133, 136, 11);
  b.flyer(139, 8);
  b.enemy("hopper", 143, 15);
  b.set(147, 11, T.QCOIN);
  b.coinsRow(151, 154, 14);
  b.enemy("walker", 157, 15);
  b.stairsUp(160, 15, 5);
  b.goal(167);
  return { builder: b };
}

/** Level 14 — Sky Rails: a chain of high platforms that rises and falls over the city. */
function level14(): BuildResult {
  const b = new LevelBuilder(186);
  b.ground(0, 18);
  b.platform(20, 25, 13);
  b.platform(28, 33, 12);
  b.platform(36, 40, 11);
  b.platform(43, 47, 12);
  b.platform(51, 55, 11);
  b.platform(58, 62, 10);
  b.platform(65, 69, 11);
  b.platform(73, 77, 12);
  b.platform(80, 84, 11);
  b.platform(87, 91, 10);
  b.platform(94, 98, 9);
  b.platform(101, 105, 10);
  b.platform(108, 112, 11);
  b.platform(115, 119, 12);
  b.platform(123, 127, 13);
  b.platform(130, 134, 14);
  b.platform(138, 143, 14);
  b.platform(146, 150, 13);
  b.ground(151, 185);
  // Start tower: a launch platform, a berry block and the sky-rail warp pipe.
  b.platform(5, 8, 13);
  b.coin(5, 12).coin(7, 12).coin(8, 12);
  b.set(11, 11, T.QPOWER);
  b.enemy("walker", 12, 15);
  b.pipe(14, 13, 2);
  b.warp(14, 13, 160, 13);
  // Rails, with a line of coins on each.
  b.coinsRow(20, 25, 12);
  b.flyer(23, 3);
  b.coinsRow(28, 33, 11);
  b.coinsRow(36, 40, 10);
  b.coinsRow(43, 47, 11);
  b.coinsRow(51, 55, 10);
  b.coinsRow(58, 62, 9);
  b.coinsRow(65, 69, 10);
  b.coinsRow(73, 77, 11);
  b.flyer(75, 3);
  b.coinsRow(80, 84, 10);
  b.coinsRow(87, 91, 9);
  b.coin(94, 8).coin(95, 8).coin(96, 8).coin(97, 8).coin(98, 8);
  b.set(99, 12, T.STONE);
  b.coin(99, 11);
  b.starCoin(99, 10);
  b.coinsRow(101, 105, 9);
  b.coinsRow(108, 112, 10);
  b.coinsRow(115, 119, 11);
  b.coinsRow(123, 127, 12);
  b.flyer(125, 3);
  b.coinsRow(130, 134, 13);
  b.coinsRow(138, 143, 13);
  b.coinsRow(146, 150, 12);
  // End tower.
  b.coinsRow(153, 155, 14);
  b.pipe(160, 13, 2);
  b.checkpoint(164);
  b.bricks(168, 169, 11, { 168: "coin" });
  b.coinsRow(173, 175, 14);
  b.enemy("walker", 177, 15);
  b.coinArc(179, 181, 13, 1);
  b.goal(183);
  return { builder: b };
}

/** Level 15 — High Voltage: the hardest run, using every trick from earlier worlds. */
function level15(): BuildResult {
  const b = new LevelBuilder(190);
  b.ground(0, 30);
  b.ground(34, 70);
  b.ground(74, 120);
  b.ground(124, 189);
  b.set(54, 14, T.STONE);
  b.platform(55, 59, 12);
  b.platform(61, 64, 10);
  b.fill(84, 11, 96, 12, T.STONE);
  // Start: coins at knee height over a stone block, then a two-foe welcome.
  b.coinsRow(4, 6, 13);
  b.set(8, 14, T.STONE);
  b.bricks(10, 12, 11, { 10: "power", 12: "coin" });
  b.enemy("walker", 13, 15);
  b.enemy("hopper", 17, 15);
  b.fill(20, 14, 21, 14, T.SPIKES);
  b.coinArc(20, 21, 12, 1);
  b.set(23, 14, T.STONE);
  b.pipe(24, 12, 3);
  b.warp(24, 12, 42, 13);
  b.coinsRow(26, 29, 14);
  b.coinArc(31, 33, 12, 1);
  // Flyer, exit pipe, bricks and the spike bridge.
  b.coinsRow(35, 37, 14);
  b.flyer(38, 8);
  b.pipe(42, 13, 2);
  b.set(47, 11, T.QCOIN);
  b.enemy("spiky", 52, 15);
  b.fill(56, 14, 59, 14, T.SPIKES);
  b.coin(61, 9).coin(62, 9).coin(63, 9).coin(64, 9);
  b.coin(56, 11).coin(58, 11);
  b.starCoin(57, 10);
  b.enemy("hopper", 67, 15);
  b.coinsRow(68, 70, 14);
  b.coinsRow(71, 73, 13);
  // Cave with a checkpoint before it.
  b.checkpoint(76);
  b.enemy("walker", 80, 15);
  b.coinsRow(87, 90, 14);
  b.coinsRow(92, 95, 14);
  b.enemy("spiky", 100, 15);
  b.flyer(104, 8);
  b.bricks(108, 109, 11, { 108: "coin" });
  b.fill(114, 14, 115, 14, T.SPIKES);
  b.coinArc(114, 115, 12, 1);
  b.enemy("hopper", 118, 15);
  b.coinArc(121, 123, 12, 1);
  // Second stretch and warp pipe.
  b.checkpoint(126);
  b.pipe(130, 13, 2);
  b.warp(130, 13, 146, 13);
  b.enemy("walker", 134, 15);
  b.enemy("spiky", 138, 15);
  b.coinsRow(140, 142, 14);
  b.pipe(146, 13, 2);
  b.enemy("hopper", 150, 15);
  b.flyer(154, 8);
  b.platform(158, 161, 12);
  b.coinsRow(158, 161, 11);
  b.enemy("walker", 165, 15);
  b.bricks(168, 169, 11, { 168: "coin" });
  b.enemy("spiky", 175, 15);
  b.coinsRow(178, 180, 14);
  b.stairsUp(182, 15, 5);
  b.goal(188);
  return { builder: b };
}

/** Level 16 — Neon Overlord: a fort mound, a low tunnel and the final boss arena. */
function level16(): BuildResult {
  const b = new LevelBuilder(168);
  b.ground(0, 16);
  b.ground(20, 42);
  b.ground(26, 27, 14).ground(28, 34, 13).ground(35, 36, 14);
  b.ground(46, 167);
  b.fill(54, 12, 64, 12, T.STONE);
  // Start under two heavy blocks on stone cubes: a berry block and a coin block.
  b.set(5, 14, T.STONE).set(6, 14, T.STONE);
  b.set(5, 11, T.QPOWER).set(6, 11, T.QCOIN);
  b.enemy("walker", 11, 15);
  b.coin(12, 14).coin(13, 14).coin(14, 14);
  b.coinsRow(17, 19, 13);
  b.checkpoint(22);
  b.coinsRow(23, 25, 14);
  b.coinsRow(26, 27, 13);
  b.coinsRow(29, 32, 12);
  b.enemy("walker", 31, 13);
  b.coinsRow(35, 36, 13);
  b.flyer(39, 8);
  b.coinArc(43, 45, 12, 1);
  // Tunnel and the path to the arena.
  b.checkpoint(50);
  b.coinsRow(52, 53, 14);
  b.coinsRow(57, 60, 14);
  b.coinsRow(61, 63, 14);
  b.fill(68, 14, 69, 14, T.SPIKES);
  b.coinArc(68, 69, 12, 1);
  b.enemy("hopper", 74, 15);
  b.bricks(78, 79, 11, { 78: "coin" });
  b.enemy("spiky", 84, 15);
  b.flyer(88, 8);
  b.fill(91, 14, 93, 14, T.STONE);
  b.standPipe(92, 14);
  b.warp(92, 12, 102, 13);
  b.enemy("hopper", 96, 15);
  b.coinsRow(98, 100, 14);
  b.pipe(102, 13, 2);
  b.enemy("spiky", 106, 15);
  b.coinsRow(108, 110, 14);
  // Final boss arena: 112..138.
  b.boss(125, 15, "Neon Overlord", 4);
    // After the fight: coins, the Star Coin on its platform, then the flag.
  b.checkpoint(140);
  b.coinArc(143, 145, 13, 1);
  b.coinsRow(155, 156, 14);
  b.bricks(156, 160, 12, { 158: "coin" });
  b.coin(156, 11).coin(160, 11);
  b.starCoin(158, 10);
  b.goal(162);

  return { builder: b, arenaCols: [112, 138] };
}


/* ==================== expansion levels: worlds 1-4 ======================== */

/** Level 4 — Treetop Way: tree platforms, a hilltop Star Coin and a hidden bonus pipe. */
function stage04(): BuildResult {
  const b = new LevelBuilder(178);
  b.ground(0, 20);
  b.ground(24, 48);
  b.ground(52, 55).ground(56, 57, 14).ground(58, 64, 13).ground(65, 66, 14).ground(67, 80);
  b.ground(84, 120);
  b.ground(124, 177);
  // Start: coins on the grass, a low branch to hop on, then a berry block.
  b.coinsRow(4, 6, 14);
  b.platform(9, 11, 13);
  b.coin(9, 12).coin(11, 12);
  b.enemy("walker", 13, 15);
  b.set(16, 11, T.QPOWER);
  b.coin(15, 14).coin(17, 14);
  b.coinsRow(21, 23, 13);
  // Low tree platforms.
  b.platform(27, 30, 13);
  b.coinsRow(27, 30, 12);
  b.flyer(33, 8);
  b.enemy("walker", 36, 15);
  b.coinsRow(38, 40, 14);
  b.platform(43, 46, 13);
  b.coinsRow(43, 46, 12);
  b.coinArc(49, 51, 12, 1);
  // Hill: Star Coin on a treetop platform, bonus pipe higher up.
  b.checkpoint(53);
  b.coinsRow(56, 57, 13);
  b.coinsRow(58, 61, 12);
  b.enemy("walker", 60, 13);
  b.platform(60, 61, 11);
  b.platform(63, 64, 11);
  b.coin(60, 10).coin(64, 10);
  b.starCoin(62, 9);
  b.coinsRow(65, 66, 13);
  b.platform(67, 68, 13);
  b.platform(70, 77, 11);
  b.coinsRow(71, 72, 10);
  b.pipe(74, 9, 2);
  b.bonusDoor(74, 9, 42, 158, 13);
  b.coinsRow(76, 77, 10);
  b.coinArc(81, 83, 12, 1);
  // Middle flat.
  b.coinsRow(86, 88, 14);
  b.enemy("hopper", 92, 15);
  b.set(95, 11, T.QCOIN).set(97, 11, T.QCOIN);
  b.coinsRow(100, 102, 14);
  b.flyer(106, 8);
  b.platform(109, 112, 13);
  b.coinsRow(109, 112, 12);
  b.enemy("walker", 116, 15);
  b.coinArc(121, 123, 12, 1);
  // Last stretch with the bonus exit pipe.
  b.checkpoint(127);
  b.enemy("hopper", 131, 15);
  b.coinsRow(133, 135, 14);
  b.bricks(138, 139, 11, { 138: "coin" });
  b.enemy("spiky", 145, 15);
  b.coinsRow(147, 149, 14);
  b.enemy("walker", 153, 15);
  b.standPipe(158, 15);
  b.coinsRow(161, 163, 13);
  b.coinsRow(166, 168, 14);
  b.stairsUp(169, 15, 4);
  b.goal(174);
  return { builder: b };
}

/** Level 9 — Scarab Ridge: two ridges of step blocks, with a hidden pipe on the first. */
function stage09(): BuildResult {
  const b = new LevelBuilder(182);
  b.ground(0, 20);
  b.ground(24, 50);
  b.ground(28, 29, 14).ground(30, 38, 13).ground(39, 40, 14);
  b.ground(54, 92);
  b.ground(58, 59, 14).ground(60, 66, 13).ground(67, 68, 14);
  b.ground(96, 130);
  b.ground(134, 181);
  // Start: grass coins, a small platform step and a berry block before the ridge.
  b.coin(4, 14).coin(5, 14);
  b.platform(7, 10, 13);
  b.coin(7, 12).coin(10, 12);
  b.enemy("walker", 13, 15);
  b.bricks(15, 17, 11, { 16: "power" });
  b.coinsRow(21, 23, 13);
  // First ridge: hidden bonus pipe on top.
  b.coinsRow(25, 27, 14);
  b.coinsRow(28, 29, 13);
  b.coinsRow(30, 33, 12);
  b.enemy("walker", 32, 13);
  b.pipe(34, 11, 2);
  b.bonusDoor(34, 11, 43, 152, 13);
  b.coinsRow(36, 38, 12);
  b.coinsRow(39, 40, 13);
  b.enemy("walker", 44, 15);
  b.set(47, 11, T.QCOIN);
  b.coinArc(51, 53, 12, 1);
  // Second ridge and the Star Coin.
  b.checkpoint(56);
  b.coinsRow(58, 59, 13);
  b.coinsRow(60, 63, 12);
  b.enemy("hopper", 62, 13);
  b.stairsUp(63, 13, 3);
  b.coin(63, 11).coin(64, 10);
  b.starCoin(65, 9);
  b.coinsRow(67, 68, 13);
  b.flyer(72, 8);
  b.fill(75, 14, 76, 14, T.SPIKES);
  b.coinArc(75, 76, 12, 1);
  b.flyer(80, 8);
  b.enemy("spiky", 84, 15);
  b.coinsRow(86, 88, 14);
  b.set(89, 11, T.BRICK).set(90, 11, T.QCOIN);
  b.coinArc(93, 95, 12, 1);
  // Flat stretch with a warp pipe.
  b.checkpoint(98);
  b.enemy("hopper", 102, 15);
  b.coinsRow(104, 106, 14);
  b.set(109, 14, T.STONE);
  b.pipe(110, 12, 3);
  b.warp(110, 12, 124, 13);
  b.coinsRow(112, 114, 14);
  b.enemy("walker", 118, 15);
  b.standPipe(124, 15);
  b.coinsRow(127, 129, 14);
  b.coinsRow(131, 133, 13);
  // Last stretch with the bonus exit pipe.
  b.checkpoint(136);
  b.enemy("walker", 140, 15);
  b.bricks(143, 144, 11, { 143: "coin" });
  b.coinsRow(147, 149, 14);
  b.standPipe(152, 15);
  b.coinsRow(155, 157, 14);
  b.enemy("hopper", 160, 15);
  b.platform(163, 166, 13);
  b.coinsRow(163, 166, 12);
  b.enemy("spiky", 170, 15);
  b.stairsUp(171, 15, 4);
  b.goal(177);
  return { builder: b };
}

/** Level 14 — Icicle Run: a low ice roof, a mound with a bonus pipe and a long spike run. */
function stage14(): BuildResult {
  const b = new LevelBuilder(184);
  b.ground(0, 30);
  b.fill(10, 11, 22, 12, T.STONE);
  b.ground(34, 70);
  b.ground(38, 39, 14).ground(40, 46, 13).ground(47, 48, 14);
  b.ground(74, 118);
  b.ground(122, 183);
  // Start: a berry block, a guard walker and two rows of coins under the ice roof.
  b.coin(4, 14).coin(5, 14);
  b.set(7, 11, T.QPOWER);
  b.enemy("walker", 9, 15);
  b.coinsRow(12, 15, 14);
  b.coinsRow(17, 20, 14);
  b.enemy("walker", 26, 15);
  b.flyer(28, 8);
  b.coinsRow(31, 33, 13);
  // Mound: a platform with the Star Coin and the hidden bonus pipe.
  b.checkpoint(36);
  b.coinsRow(38, 39, 13);
  b.coinsRow(40, 40, 12);
  b.platform(41, 42, 12);
  b.platform(43, 44, 11);
  b.coin(41, 11).coin(43, 10);
  b.starCoin(42, 10);
  b.pipe(45, 11, 2);
  b.bonusDoor(45, 11, 44, 158, 13);
  b.coinsRow(47, 48, 13);
  b.enemy("walker", 53, 15);
  b.set(57, 11, T.QCOIN);
  b.enemy("hopper", 62, 15);
  b.coinsRow(64, 66, 14);
  b.coinsRow(71, 73, 13);
  // Long run with spikes and flyers.
  b.checkpoint(76);
  b.coinsRow(78, 80, 14);
  b.fill(83, 14, 84, 14, T.SPIKES);
  b.coinArc(83, 84, 12, 1);
  b.flyer(88, 7);
  b.set(95, 11, T.QCOIN).set(97, 11, T.QCOIN);
  b.coinsRow(99, 101, 14);
  b.enemy("walker", 105, 15);
  b.platform(108, 111, 13);
  b.coinsRow(108, 111, 12);
  b.enemy("hopper", 115, 15);
  b.coinsRow(119, 121, 13);
  // Last stretch with the bonus exit pipe.
  b.checkpoint(124);
  b.enemy("walker", 128, 15);
  b.coinsRow(130, 132, 14);
  b.set(135, 11, T.QCOIN).set(137, 11, T.QCOIN);
  b.enemy("spiky", 142, 15);
  b.coinsRow(144, 146, 14);
  b.enemy("hopper", 150, 15);
  b.standPipe(158, 15);
  b.coinsRow(155, 157, 14);
  b.coinsRow(161, 163, 13);
  b.enemy("walker", 167, 15);
  b.coinsRow(169, 171, 14);
  b.stairsUp(174, 15, 4);
  b.goal(180);
  return { builder: b };
}

/** Level 19 — Laser Loop: a roofed alley, a spike bridge and a raised hidden pipe. */
function stage19(): BuildResult {
  const b = new LevelBuilder(178);
  b.ground(0, 34);
  b.fill(12, 11, 24, 12, T.STONE);
  b.ground(38, 120);
  b.ground(84, 90, 14);
  b.ground(124, 177);
  // Start: a berry block, a walker at the tunnel mouth and coins inside the alley.
  b.coin(4, 14).coin(5, 14);
  b.set(7, 11, T.QPOWER);
  b.enemy("walker", 9, 15);
  b.coinsRow(14, 16, 14);
  b.enemy("hopper", 19, 15);
  b.coinsRow(21, 23, 14);
  b.flyer(31, 8);
  b.coin(35, 13).coin(36, 12).coin(37, 13);
  // Tunnel alley.
  b.checkpoint(40);
  b.coinsRow(42, 44, 14);
  b.enemy("hopper", 47, 15);
  // Spike bridge with the Star Coin.
  b.fill(52, 14, 55, 14, T.SPIKES);
  b.platform(51, 55, 12);
  b.platform(57, 60, 10);
  b.platform(62, 66, 12);
  b.coin(51, 11).coin(53, 11).coin(55, 11);
  b.coin(58, 8).coin(59, 9).coin(60, 9);
  b.coin(63, 11).coin(65, 11).coin(66, 11);
  b.enemy("walker", 71, 15);
  b.set(74, 11, T.BRICK).set(75, 11, T.QCOIN);
  b.coinsRow(78, 80, 14);
  b.fill(81, 14, 82, 14, T.SPIKES);
  b.coinArc(81, 82, 12, 1);
  // Raised alcove with the hidden bonus pipe.
  b.coinsRow(85, 87, 13);
  b.pipe(88, 12, 2);
  b.bonusDoor(88, 12, 45, 160, 13);
  b.starCoin(89, 10);
  b.coin(90, 13);
  b.coinsRow(92, 94, 14);
  b.checkpoint(96);
  b.flyer(99, 8);
  b.enemy("spiky", 103, 15);
  b.set(107, 11, T.QCOIN);
  b.enemy("hopper", 112, 15);
  b.coinsRow(114, 116, 14);
  b.coinArc(121, 123, 12, 1);
  // Last stretch with the bonus exit pipe.
  b.checkpoint(126);
  b.enemy("walker", 130, 15);
  b.coinsRow(132, 134, 14);
  b.fill(138, 14, 139, 14, T.SPIKES);
  b.coinArc(138, 139, 12, 1);
  b.flyer(143, 7);
  b.platform(147, 150, 13);
  b.coinsRow(147, 150, 12);
  b.enemy("spiky", 154, 15);
  b.standPipe(160, 15);
  b.coinsRow(156, 158, 14);
  b.coinArc(163, 165, 12, 1);
  b.enemy("walker", 169, 15);
  b.coinsRow(171, 173, 14);
  b.goal(175);
  return { builder: b };
}

/* -------------------------- world 5: Coral Cove --------------------------- */

/** Level 21 — Shallows: low mounds, a pier-like flat run and a warp pipe. */
function stage21(): BuildResult {
  const b = new LevelBuilder(170);
  b.ground(0, 24);
  b.ground(28, 70);
  b.ground(32, 33, 14).ground(34, 40, 13).ground(41, 42, 14);
  b.ground(74, 110);
  b.ground(114, 169);
  // Start: a line of coins on the sand, a small platform and a flyer.
  b.coinsRow(4, 7, 14);
  b.platform(9, 12, 13);
  b.coin(9, 12).coin(11, 12);
  b.set(14, 11, T.QPOWER);
  b.enemy("walker", 16, 15);
  b.flyer(20, 8);
  b.coinArc(25, 27, 12, 1);
  // Low mound with the Star Coin.
  b.checkpoint(30);
  b.coinsRow(32, 33, 13);
  b.standPipe(37, 13);
  b.coin(37, 10).coin(38, 10);
  b.starCoin(38, 9);
  b.coinsRow(41, 42, 13);
  b.enemy("hopper", 47, 15);
  b.set(51, 14, T.STONE);
  b.pipe(52, 12, 3);
  b.warp(52, 12, 126, 12);
  b.coinsRow(54, 56, 14);
  b.enemy("walker", 60, 15);
  b.bricks(63, 64, 11, { 63: "coin" });
  b.enemy("spiky", 68, 15);
  b.coinsRow(71, 73, 13);
  // Flat pool stretch.
  b.checkpoint(76);
  b.coinsRow(78, 80, 14);
  b.flyer(83, 7);
  b.fill(86, 14, 87, 14, T.SPIKES);
  b.coinArc(86, 87, 12, 1);
  b.flyer(91, 8);
  b.enemy("spiky", 96, 15);
  b.set(99, 11, T.BRICK).set(100, 11, T.QCOIN);
  b.enemy("walker", 105, 15);
  b.coinsRow(107, 109, 14);
  b.coinArc(111, 113, 12, 1);
  // Last stretch with the warp exit pipe.
  b.checkpoint(116);
  b.enemy("walker", 120, 15);
  b.coinsRow(122, 124, 14);
  b.fill(125, 14, 128, 14, T.STONE);
  b.standPipe(126, 14);
  b.enemy("hopper", 132, 15);
  b.coinsRow(134, 136, 14);
  b.set(139, 11, T.BRICK).set(140, 11, T.QCOIN);
  b.enemy("spiky", 146, 15);
  b.platform(150, 153, 13);
  b.coinsRow(150, 153, 12);
  b.enemy("walker", 158, 15);
  b.coinsRow(160, 162, 14);
  b.stairsUp(163, 15, 2);
  b.coin(165, 13).coin(166, 13);
  b.goal(167);
  return { builder: b };
}

/** Level 22 — Tide Pools: pool islands over water gaps, then a roofed tunnel. */
function stage22(): BuildResult {
  const b = new LevelBuilder(178);
  b.ground(0, 18);
  b.ground(22, 34);
  b.platform(38, 42, 14);
  b.platform(46, 50, 13);
  b.ground(54, 86);
  b.ground(60, 61, 14).ground(62, 68, 13).ground(69, 70, 14);
  b.ground(90, 125);
  b.fill(100, 11, 112, 12, T.STONE);
  b.ground(129, 177);
  // Start by the water: coins on the sand, a stone block and a berry block.
  b.coin(4, 14).coin(5, 14).coin(6, 14);
  b.set(8, 14, T.STONE);
  b.set(11, 11, T.QPOWER);
  b.enemy("walker", 14, 15);
  b.coinArc(19, 21, 12, 1);
  b.checkpoint(24);
  b.flyer(31, 8);
  b.coinsRow(35, 37, 13);
  b.coinsRow(38, 42, 13);
  b.coin(43, 11).coin(45, 11);
  b.starCoin(44, 10);
  b.coin(46, 12).coin(47, 12).coin(48, 11).coin(49, 12).coin(50, 12);
  b.coinArc(51, 53, 12, 1);
  // Mound and warp pipe.
  b.fill(55, 14, 58, 14, T.STONE);
  b.standPipe(56, 14);
  b.warp(56, 12, 140, 13);
  b.coinsRow(60, 61, 13);
  b.coinsRow(62, 65, 12);
  b.enemy("walker", 66, 13);
  b.coinsRow(69, 70, 13);
  b.enemy("hopper", 74, 15);
  b.coinsRow(76, 78, 14);
  b.fill(80, 14, 81, 14, T.SPIKES);
  b.coinArc(80, 81, 12, 1);
  b.flyer(85, 7);
  b.coinArc(87, 89, 12, 1);
  // Low roof tunnel.
  b.checkpoint(92);
  b.coinsRow(95, 97, 14);
  b.coinsRow(102, 104, 14);
  b.coinsRow(106, 109, 14);
  b.enemy("walker", 117, 15);
  b.set(119, 11, T.BRICK).set(120, 11, T.QCOIN);
  b.coinArc(126, 128, 12, 1);
  // Last stretch with the warp exit pipe.
  b.checkpoint(131);
  b.enemy("walker", 135, 15);
  b.coinsRow(137, 139, 14);
  b.standPipe(140, 15);
  b.enemy("hopper", 146, 15);
  b.coinsRow(148, 150, 14);
  b.bricks(153, 154, 11, { 153: "coin" });
  b.enemy("spiky", 160, 15);
  b.platform(163, 166, 13);
  b.coinsRow(163, 166, 12);
  b.enemy("walker", 170, 15);
  b.coinsRow(172, 174, 14);
  b.goal(175);
  return { builder: b };
}

/** Level 23 — Kelp Forest: tall pipes, a terrace with the Star Coin and two warp pairs. */
function stage23(): BuildResult {
  const b = new LevelBuilder(184);
  b.ground(0, 40);
  b.ground(44, 86);
  b.ground(64, 72, 13);
  b.ground(90, 128);
  b.ground(132, 183);
  // Start: coins on a short pipe rim, a berry block, then a tall kelp pipe.
  b.coin(7, 12).coin(8, 12);
  b.standPipe(7, 15);
  b.enemy("walker", 13, 15);
  b.set(16, 11, T.QPOWER);
  b.set(19, 14, T.STONE);
  b.pipe(20, 12, 3);
  b.coin(20, 11).coin(21, 11);
  b.enemy("walker", 27, 15);
  b.flyer(29, 8);
  b.set(32, 14, T.STONE);
  b.pipe(33, 12, 3);
  b.warp(33, 12, 100, 13);
  b.coinsRow(36, 38, 14);
  b.coinsRow(41, 43, 13);
  // Terrace with the Star Coin.
  b.checkpoint(46);
  b.coinsRow(48, 50, 14);
  b.enemy("hopper", 54, 15);
  b.coinsRow(65, 66, 12);
  b.standPipe(68, 13);
  b.coin(68, 10).coin(69, 10);
  b.starCoin(69, 9);
  b.enemy("walker", 70, 13);
  b.coinsRow(71, 72, 12);
  b.coinArc(87, 89, 12, 1);
  // Middle stretch with the warp exit pipe.
  b.checkpoint(92);
  b.coinsRow(94, 96, 14);
  b.standPipe(100, 15);
  b.enemy("walker", 104, 15);
  b.fill(107, 14, 108, 14, T.SPIKES);
  b.coinArc(107, 108, 12, 1);
  b.flyer(112, 8);
  b.set(115, 14, T.STONE);
  b.pipe(116, 12, 3);
  b.enemy("hopper", 121, 15);
  b.set(124, 11, T.BRICK).set(125, 11, T.QCOIN);
  b.coinArc(129, 131, 12, 1);
  // Last stretch.
  b.checkpoint(134);
  b.coinsRow(136, 138, 14);
  b.standPipe(141, 15);
  b.warp(141, 13, 166, 13);
  b.enemy("spiky", 146, 15);
  b.flyer(150, 8);
  b.set(153, 14, T.STONE);
  b.pipe(154, 12, 3);
  b.enemy("walker", 160, 15);
  b.standPipe(166, 15);
  b.coinsRow(169, 171, 14);
  b.standPipe(172, 15);
  b.coin(172, 12).coin(173, 12);
  b.coinsRow(176, 178, 14);
  b.goal(179);
  return { builder: b };
}

/** Level 24 — Sunken Arch: a stone arch roof, a mound with the hidden pipe and the Star Coin. */
function stage24(): BuildResult {
  const b = new LevelBuilder(176);
  b.ground(0, 26);
  b.ground(30, 62);
  b.fill(40, 11, 52, 12, T.STONE);
  b.ground(66, 100);
  b.ground(78, 80, 14).ground(81, 87, 13).ground(88, 89, 14);
  b.ground(104, 175);
  // Start: coins, a four-wide brick shelf with two ? blocks, a pair of foes and a platform step.
  b.coin(4, 14).coin(5, 14);
  b.bricks(6, 9, 11, { 6: "power", 9: "coin" });
  b.enemy("walker", 12, 15);
  b.enemy("hopper", 16, 15);
  b.coinsRow(18, 20, 14);
  b.platform(22, 24, 13);
  b.coin(22, 12).coin(24, 12);
  b.coinArc(27, 29, 12, 1);
  // Sunken arch with a coin run under the roof.
  b.checkpoint(32);
  b.coinsRow(34, 37, 14);
  b.coinsRow(42, 45, 14);
  b.coinsRow(47, 50, 14);
  b.flyer(46, 6);
  b.enemy("walker", 57, 15);
  b.coinArc(63, 65, 12, 1);
  // Shell mound with a small platform, the Star Coin and the hidden bonus pipe.
  b.coinsRow(67, 69, 14);
  b.coin(79, 13);
  b.set(80, 13, T.STONE);
  b.coin(79, 11);
  b.starCoin(80, 11);
  b.coinsRow(81, 84, 12);
  b.enemy("walker", 83, 13);
  b.pipe(86, 11, 2);
  b.bonusDoor(86, 11, 46, 150, 13);
  b.coinsRow(88, 89, 13);
  b.coinsRow(101, 103, 13);
  // Last stretch with the bonus exit pipe.
  b.checkpoint(106);
  b.enemy("hopper", 110, 15);
  b.coinsRow(112, 114, 14);
  b.bricks(117, 119, 11, { 119: "coin" });
  b.fill(123, 14, 124, 14, T.SPIKES);
  b.coinArc(123, 124, 12, 1);
  b.flyer(128, 8);
  b.enemy("walker", 133, 15);
  b.coinsRow(135, 137, 14);
  b.enemy("spiky", 139, 15);
  b.platform(145, 148, 13);
  b.coinsRow(145, 148, 12);
  b.standPipe(150, 15);
  b.enemy("hopper", 157, 15);
  b.coinsRow(159, 161, 14);
  b.enemy("walker", 165, 15);
  b.coinsRow(167, 170, 13);
  b.goal(172);
  return { builder: b };
}

/** Level 25 — Tide Terror: pier hops over water, then the boss arena. */
function stage25(): BuildResult {
  const b = new LevelBuilder(156);
  b.ground(0, 18);
  b.ground(22, 34);
  b.platform(38, 42, 14);
  b.platform(46, 50, 14);
  b.ground(54, 95);
  b.ground(62, 63, 14).ground(64, 70, 13).ground(71, 72, 14);
  b.ground(96, 155);
  // Start on a pier platform: high coins and a berry block before the water gap.
  b.platform(6, 9, 13);
  b.coin(6, 12).coin(8, 12).coin(9, 12);
  b.set(12, 11, T.QPOWER);
  b.enemy("walker", 14, 15);
  b.coinArc(19, 21, 12, 1);
  b.checkpoint(24);
  b.set(25, 14, T.STONE);
  b.pipe(26, 12, 3);
  b.warp(26, 12, 88, 13);
  b.coinsRow(29, 31, 14);
  b.coinsRow(35, 37, 13);
  b.coinsRow(38, 42, 13);
  b.coinArc(43, 45, 11, 1);
  b.coinsRow(46, 50, 13);
  b.flyer(48, 7);
  b.coinArc(51, 53, 12, 1);
  b.enemy("hopper", 58, 15);
  b.coinsRow(62, 63, 13);
  b.coinsRow(64, 67, 12);
  b.enemy("walker", 66, 13);
  b.coinsRow(71, 72, 13);
  b.enemy("walker", 76, 15);
  b.fill(80, 14, 81, 14, T.SPIKES);
  b.coinArc(80, 81, 12, 1);
  b.flyer(84, 8);
  b.standPipe(88, 15);
  b.set(92, 11, T.QCOIN);
  // Boss arena: 100..120 (a short walkway first, so the boss cannot catch Pip at the gate).
  b.boss(110, 15, "Tide Terror", 4);
  // After the fight.
  b.checkpoint(124);
  b.coinArc(127, 129, 13, 1);
  b.coinsRow(138, 140, 14);
  b.standPipe(143, 15);
  b.coin(143, 12).coin(144, 12);
  b.starCoin(144, 11);
  b.coinsRow(148, 150, 14);
  b.goal(151);
  return { builder: b, arenaCols: [100, 120] };
}

/* -------------------------- world 6: Candy Clouds ------------------------- */

/** Level 26 — Marshmallow Mile: two soft hills, a spike bed and a warp pipe. */
function stage26(): BuildResult {
  const b = new LevelBuilder(172);
  b.ground(0, 20);
  b.ground(24, 46);
  b.ground(30, 31, 14).ground(32, 38, 13).ground(39, 40, 14);
  b.ground(50, 80);
  b.ground(56, 57, 14).ground(58, 64, 13).ground(65, 66, 14);
  b.ground(84, 112);
  b.ground(116, 171);
  // Start: coins on the grass and a long brick shelf with a berry and a coin block.
  b.coinsRow(4, 6, 14);
  b.bricks(8, 11, 11, { 9: "power", 11: "coin" });
  b.enemy("walker", 14, 15);
  b.coinsRow(16, 18, 14);
  b.coinArc(21, 23, 12, 1);
  // First hill with the Star Coin.
  b.checkpoint(25);
  b.coinsRow(27, 29, 14);
  b.coinsRow(32, 33, 12);
  b.set(34, 12, T.STONE);
  b.pipe(35, 10, 3);
  b.coin(35, 9).coin(36, 9);
  b.starCoin(36, 8);
  b.enemy("walker", 38, 13);
  b.coinsRow(39, 40, 13);
  b.coinsRow(47, 49, 13);
  // Second soft hill.
  b.coinsRow(52, 54, 14);
  b.coinsRow(56, 57, 13);
  b.coinsRow(58, 61, 12);
  b.enemy("walker", 60, 13);
  b.flyer(63, 8);
  b.coinsRow(65, 66, 13);
  b.enemy("hopper", 72, 15);
  b.set(75, 14, T.STONE);
  b.pipe(76, 12, 3);
  b.warp(76, 12, 100, 13);
  b.coinsRow(78, 80, 14);
  b.coinArc(81, 83, 12, 1);
  // Flat stretch.
  b.checkpoint(86);
  b.coinsRow(88, 90, 14);
  b.fill(93, 14, 94, 14, T.SPIKES);
  b.coinArc(93, 94, 12, 1);
  b.flyer(98, 8);
  b.standPipe(100, 15);
  b.enemy("spiky", 105, 15);
  b.bricks(108, 109, 11, { 108: "coin" });
  b.coinsRow(113, 115, 13);
  // Last stretch.
  b.checkpoint(118);
  b.enemy("walker", 122, 15);
  b.coinsRow(124, 126, 14);
  b.enemy("hopper", 130, 15);
  b.bricks(133, 134, 11, { 133: "coin" });
  b.platform(138, 141, 13);
  b.coinsRow(138, 141, 12);
  b.enemy("spiky", 146, 15);
  b.coinsRow(148, 150, 14);
  b.enemy("walker", 155, 15);
  b.stairsUp(158, 15, 2);
  b.coin(161, 13).coin(162, 13).coin(163, 13);
  b.goal(165);
  return { builder: b };
}

/** Level 27 — Gumdrop Gaps: floating drops over wide gaps, with a warp pipe at the middle. */
function stage27(): BuildResult {
  const b = new LevelBuilder(182);
  b.ground(0, 16);
  b.platform(20, 24, 14);
  b.platform(28, 32, 13);
  b.platform(36, 40, 12);
  b.ground(44, 52);
  b.platform(56, 60, 13);
  b.platform(64, 68, 12);
  b.platform(72, 76, 13);
  b.ground(80, 96);
  b.ground(100, 134);
  b.ground(138, 181);
  // Start: a stone step and a berry block before the first drop.
  b.set(6, 14, T.STONE).set(7, 14, T.STONE);
  b.set(6, 11, T.QPOWER);
  b.enemy("walker", 11, 15);
  b.coinsRow(17, 19, 13);
  b.coinsRow(20, 24, 13);
  b.coinsRow(28, 32, 12);
  b.flyer(34, 7);
  b.coinsRow(36, 40, 11);
  b.enemy("walker", 38, 12);
  // Small rest island.
  b.checkpoint(46);
  b.enemy("hopper", 50, 15);
  b.coinsRow(56, 60, 12);
  b.flyer(62, 6);
  b.coinsRow(64, 68, 11);
  b.coin(72, 12).coin(73, 12).coin(74, 12).coin(75, 12).coin(76, 12);
  b.set(78, 12, T.STONE);
  b.coin(78, 11);
  b.starCoin(78, 9);
  // Rest island with a roof of bricks.
  b.coinsRow(82, 84, 14);
  b.enemy("walker", 88, 15);
  b.set(92, 11, T.QCOIN);
  // Long flat with the warp pipe.
  b.checkpoint(102);
  b.fill(103, 14, 105, 14, T.STONE);
  b.standPipe(104, 14);
  b.warp(104, 12, 152, 12);
  b.coinsRow(106, 108, 14);
  b.fill(112, 14, 113, 14, T.SPIKES);
  b.coinArc(112, 113, 12, 1);
  b.flyer(117, 7);
  b.set(120, 11, T.QCOIN).set(122, 11, T.QCOIN);
  b.enemy("spiky", 127, 15);
  b.coinsRow(129, 131, 14);
  b.coinArc(135, 137, 12, 1);
  // Last stretch with the warp exit pipe.
  b.checkpoint(140);
  b.enemy("walker", 144, 15);
  b.fill(151, 14, 154, 14, T.STONE);
  b.standPipe(152, 14);
  b.enemy("walker", 157, 15);
  b.coinsRow(159, 161, 14);
  b.enemy("hopper", 164, 15);
  b.set(167, 11, T.QCOIN);
  b.coinsRow(170, 172, 14);
  b.platform(175, 178, 13);
  b.coin(175, 12).coin(176, 12).coin(178, 12);
  b.goal(180);
  return { builder: b };
}

/** Level 28 — Waffle Ridge: twin step mounds, a warp pipe and a brick row. */
function stage28(): BuildResult {
  const b = new LevelBuilder(178);
  b.ground(0, 22);
  b.ground(26, 58);
  b.ground(32, 33, 14).ground(34, 40, 13).ground(41, 42, 14);
  b.ground(62, 96);
  b.ground(68, 69, 14).ground(70, 78, 13).ground(79, 80, 14);
  b.ground(100, 132);
  b.ground(136, 177);
  // Start: a three-block stone step with coins on top and a brick shelf.
  b.coin(4, 14).coin(5, 14);
  b.set(7, 14, T.STONE).set(8, 14, T.STONE).set(9, 14, T.STONE);
  b.coin(7, 12).coin(8, 12).coin(9, 12);
  b.bricks(12, 14, 11, { 13: "power" });
  b.enemy("walker", 15, 15);
  b.coinsRow(23, 25, 13);
  // First mound with the Star Coin.
  b.checkpoint(28);
  b.coinsRow(30, 31, 14);
  b.coinsRow(33, 36, 12);
  b.coinsRow(37, 39, 12);
  b.enemy("walker", 40, 13);
  b.coinsRow(41, 42, 13);
  b.enemy("hopper", 47, 15);
  b.fill(51, 14, 53, 14, T.STONE);
  b.standPipe(52, 14);
  b.warp(52, 12, 150, 13);
  b.coinsRow(54, 56, 14);
  b.coinsRow(59, 61, 13);
  // Second mound with a tall pipe.
  b.coinsRow(68, 69, 13);
  b.coinsRow(70, 73, 12);
  b.enemy("walker", 72, 13);
  b.pipe(76, 11, 2);
  b.coin(76, 10).coin(77, 10);
  b.starCoin(77, 9);
  b.coinsRow(79, 80, 13);
  b.flyer(84, 8);
  b.fill(87, 14, 88, 14, T.SPIKES);
  b.coinArc(87, 88, 12, 1);
  b.flyer(92, 7);
  b.coinArc(97, 99, 12, 1);
  // Flat stretch.
  b.checkpoint(102);
  b.enemy("walker", 106, 15);
  b.set(109, 11, T.BRICK).set(110, 11, T.QCOIN);
  b.enemy("hopper", 115, 15);
  b.enemy("spiky", 121, 15);
  b.platform(124, 127, 13);
  b.coinsRow(124, 127, 12);
  b.coinsRow(129, 131, 14);
  b.coinArc(133, 135, 12, 1);
  // Last stretch with the warp exit pipe.
  b.checkpoint(138);
  b.enemy("walker", 144, 15);
  b.standPipe(150, 15);
  b.enemy("hopper", 156, 15);
  b.set(160, 11, T.QCOIN).set(162, 11, T.QCOIN);
  b.enemy("spiky", 166, 15);
  b.coinsRow(168, 170, 14);
  b.stairsUp(171, 15, 2);
  b.goal(174);
  return { builder: b };
}

/** Level 29 — Sprinkle Spire: a stepped tower with the hidden bonus pipe on top. */
function stage29(): BuildResult {
  const b = new LevelBuilder(182);
  b.ground(0, 20);
  b.ground(24, 64);
  b.ground(30, 31, 14).ground(32, 33, 13).ground(34, 35, 12).ground(36, 45, 11);
  b.ground(46, 47, 12).ground(48, 49, 13).ground(50, 51, 14);
  b.ground(68, 100);
  b.ground(104, 144);
  b.ground(148, 181);
  // Start: a low platform with coins, a wide brick shelf, then the tower.
  b.platform(5, 8, 13);
  b.coin(5, 12).coin(6, 12).coin(8, 12);
  b.bricks(11, 14, 11, { 12: "power", 14: "coin" });
  b.enemy("walker", 16, 15);
  b.coinArc(21, 23, 12, 1);
  b.enemy("hopper", 27, 15);
  // Tower: Star Coin platform and the hidden bonus pipe on top.
  b.coinsRow(32, 33, 12);
  b.coinsRow(34, 35, 11);
  b.coinsRow(36, 37, 10);
  b.platform(37, 40, 9);
  b.coin(37, 8).coin(38, 8).coin(39, 8).coin(40, 8);
  b.pipe(42, 9, 2);
  b.bonusDoor(42, 9, 47, 156, 13);
  b.starCoin(43, 7);
  b.enemy("walker", 44, 11);
  b.coinsRow(46, 47, 11);
  b.coinsRow(48, 49, 12);
  b.coinsRow(50, 51, 13);
  b.flyer(56, 8);
  b.bricks(58, 59, 11, { 58: "coin" });
  b.enemy("walker", 62, 15);
  b.coinsRow(65, 67, 13);
  // Flat stretch.
  b.checkpoint(70);
  b.coinsRow(72, 74, 14);
  b.fill(77, 14, 78, 14, T.SPIKES);
  b.coinArc(77, 78, 12, 1);
  b.flyer(82, 7);
  b.enemy("spiky", 87, 15);
  b.platform(90, 93, 13);
  b.coinsRow(90, 93, 12);
  b.enemy("hopper", 97, 15);
  b.coinsRow(101, 103, 13);
  // Long flat with a warp pipe.
  b.checkpoint(106);
  b.enemy("walker", 110, 15);
  b.bricks(113, 114, 11, { 113: "coin" });
  b.set(117, 14, T.STONE);
  b.pipe(118, 12, 3);
  b.warp(118, 12, 134, 12);
  b.coinsRow(120, 122, 14);
  b.enemy("hopper", 126, 15);
  b.fill(133, 14, 136, 14, T.STONE);
  b.standPipe(134, 14);
  b.coinsRow(137, 139, 14);
  b.enemy("spiky", 141, 15);
  b.coinArc(145, 147, 12, 1);
  // Last stretch with the bonus exit pipe.
  b.checkpoint(150);
  b.enemy("walker", 152, 15);
  b.standPipe(156, 15);
  b.coinsRow(159, 161, 14);
  b.enemy("hopper", 164, 15);
  b.set(167, 11, T.QCOIN);
  b.coinsRow(170, 172, 14);
  b.standPipe(174, 15);
  b.coin(174, 12).coin(175, 12);
  b.coinsRow(177, 178, 14);
  b.goal(179);
  return { builder: b };
}

/** Level 30 — Sugar Smasher: floating drop islands, a rock mesa and the boss arena. */
function stage30(): BuildResult {
  const b = new LevelBuilder(156);
  b.ground(0, 20);
  b.platform(24, 28, 13);
  b.platform(32, 36, 12);
  b.platform(40, 44, 13);
  b.ground(48, 52, 12);
  b.ground(56, 95);
  b.ground(96, 155);
  // Start: coins on the ground, a stone step with a berry block, then two foes.
  b.coin(4, 14).coin(5, 14).coin(6, 14);
  b.set(8, 14, T.STONE);
  b.set(8, 11, T.QPOWER);
  b.enemy("walker", 12, 15);
  b.enemy("hopper", 16, 15);
  b.coin(18, 14).coin(19, 14);
  b.coinArc(21, 23, 12, 1);
  b.coinsRow(24, 28, 12);
  b.flyer(30, 7);
  b.coinsRow(32, 36, 11);
  b.coinsRow(40, 44, 12);
  b.enemy("walker", 42, 13);
  b.coinsRow(48, 52, 11);
  b.coin(45, 11).coin(47, 11);
  b.starCoin(46, 10);
  b.flyer(54, 8);
  // Approach to the arena.
  b.checkpoint(58);
  b.coinsRow(60, 62, 14);
  b.enemy("walker", 66, 15);
  b.fill(70, 14, 71, 14, T.SPIKES);
  b.coinArc(70, 71, 12, 1);
  b.flyer(75, 8);
  b.bricks(78, 79, 11, { 78: "coin" });
  b.enemy("hopper", 84, 15);
  b.set(87, 14, T.STONE);
  b.pipe(88, 12, 3);
  b.warp(88, 12, 128, 13);
  b.coinsRow(90, 92, 14);
  // Boss arena: 96..116.
  b.boss(106, 15, "Sugar Smasher", 4);
  // After the fight: a warp pipe back and a flat dash to the flag.
  b.checkpoint(120);
  b.coinsRow(122, 124, 14);
  b.standPipe(128, 15);
  b.coin(128, 12).coin(129, 12);
  b.goal(138);
  return { builder: b, arenaCols: [96, 116] };
}

/* --------------------------- world 7: Thorn Keep -------------------------- */

/** Level 31 — Drawbridge: brick bridges over fire gaps, a mound and two halls. */
function stage31(): BuildResult {
  const b = new LevelBuilder(174);
  b.ground(0, 20);
  b.bricks(21, 26, 13);
  b.ground(30, 52);
  b.ground(38, 39, 14).ground(40, 46, 13).ground(47, 48, 14);
  b.bricks(56, 62, 13);
  b.ground(66, 100);
  b.ground(104, 144);
  b.ground(148, 173);
  // Start: coins on the keep floor, a stone step, a berry block and two guards.
  b.coinsRow(4, 6, 14);
  b.set(8, 11, T.QPOWER);
  b.enemy("walker", 10, 15);
  b.set(12, 14, T.STONE).set(13, 14, T.STONE);
  b.coin(12, 12).coin(13, 12);
  b.enemy("hopper", 17, 15);
  b.coinsRow(22, 25, 12);
  b.coinArc(27, 29, 12, 1);
  // Mound with the Star Coin.
  b.checkpoint(32);
  b.coinsRow(34, 36, 14);
  b.coinsRow(38, 39, 13);
  b.coinsRow(40, 40, 12);
  b.coin(41, 10).coin(42, 10).coin(43, 10).coin(44, 10);
  b.coinsRow(47, 48, 13);
  b.enemy("walker", 50, 15);
  b.coinsRow(53, 55, 13);
  b.coinsRow(56, 62, 12);
  b.starCoin(59, 11);
  b.coinArc(63, 65, 12, 1);
  // Long hall with a warp pipe.
  b.checkpoint(68);
  b.coinsRow(70, 72, 14);
  b.enemy("hopper", 76, 15);
  b.set(79, 11, T.BRICK).set(80, 11, T.QCOIN);
  b.enemy("spiky", 86, 15);
  b.fill(89, 14, 90, 14, T.SPIKES);
  b.coinArc(89, 90, 12, 1);
  b.flyer(93, 8);
  b.set(95, 14, T.STONE);
  b.pipe(96, 12, 3);
  b.warp(96, 12, 120, 12);
  b.coinsRow(98, 100, 14);
  b.coinsRow(101, 103, 13);
  // Second hall with the warp exit pipe.
  b.checkpoint(106);
  b.enemy("walker", 110, 15);
  b.coinsRow(112, 114, 14);
  b.fill(119, 14, 122, 14, T.STONE);
  b.standPipe(120, 14);
  b.enemy("hopper", 126, 15);
  b.set(129, 11, T.BRICK).set(130, 11, T.QCOIN);
  b.enemy("spiky", 136, 15);
  b.platform(139, 142, 13);
  b.coinsRow(139, 142, 12);
  b.coinArc(145, 147, 12, 1);
  // Last stretch.
  b.checkpoint(150);
  b.enemy("walker", 154, 15);
  b.coinsRow(156, 159, 14);
  b.platform(162, 165, 13);
  b.coin(162, 12).coin(164, 12).coin(165, 12);
  b.goal(169);
  return { builder: b };
}

/** Level 32 — Bramble Halls: two brick roofs, a wide brick bridge and a warp pipe. */
function stage32(): BuildResult {
  const b = new LevelBuilder(182);
  b.ground(0, 30);
  b.fill(20, 11, 30, 12, T.BRICK);
  b.ground(34, 72);
  b.ground(48, 49, 14).ground(50, 58, 13).ground(59, 60, 14);
  b.bricks(73, 77, 13);
  b.ground(78, 110);
  b.ground(114, 145);
  b.fill(122, 11, 134, 12, T.BRICK);
  b.ground(149, 181);
  // Start: a berry block, a walker, coins on the hall floor and a flyer in the rafters.
  b.coin(4, 14).coin(5, 14);
  b.set(7, 11, T.QPOWER);
  b.enemy("walker", 9, 15);
  b.coinsRow(12, 15, 14);
  b.enemy("hopper", 18, 15);
  b.coinsRow(22, 24, 14);
  b.flyer(26, 7);
  b.coinArc(31, 33, 12, 1);
  // Mound with the Star Coin.
  b.checkpoint(36);
  b.coinsRow(38, 40, 14);
  b.enemy("hopper", 44, 15);
  b.coinsRow(46, 47, 14);
  b.coinsRow(48, 49, 13);
  b.coin(52, 10).coin(53, 10).coin(54, 10).coin(55, 10);
  b.enemy("walker", 57, 13);
  b.coinsRow(59, 60, 13);
  b.fill(65, 14, 68, 14, T.STONE);
  b.standPipe(66, 14);
  b.warp(66, 12, 160, 13);
  b.coinsRow(68, 71, 14);
  // Wide brick bridge.
  b.coinsRow(73, 77, 12);
  b.starCoin(75, 11);
  b.flyer(75, 6);
  // Middle hall.
  b.checkpoint(80);
  b.coinsRow(82, 84, 14);
  b.coinsRow(86, 88, 14);
  b.enemy("walker", 90, 15);
  b.coinsRow(92, 94, 14);
  b.enemy("spiky", 100, 15);
  b.bricks(103, 104, 11, { 103: "coin" });
  b.flyer(108, 8);
  b.coinArc(111, 113, 12, 1);
  // Roofed hall.
  b.checkpoint(116);
  b.coinsRow(118, 120, 14);
  b.coinsRow(124, 126, 14);
  b.coinsRow(128, 130, 14);
  b.coinsRow(132, 134, 14);
  b.enemy("walker", 139, 15);
  b.set(142, 11, T.QCOIN);
  b.coinsRow(146, 148, 13);
  // Last stretch with the warp exit pipe.
  b.checkpoint(151);
  b.enemy("walker", 155, 15);
  b.coinsRow(157, 159, 14);
  b.standPipe(160, 15);
  b.enemy("hopper", 166, 15);
  b.coinsRow(168, 170, 14);
  b.bricks(172, 174, 11, { 174: "coin" });
  b.stairsUp(176, 15, 2);
  b.goal(180);
  return { builder: b };
}

/** Level 33 — Torch Tower: a tall stack, a roofed cave and a warp pipe. */
function stage33(): BuildResult {
  const b = new LevelBuilder(182);
  b.ground(0, 22);
  b.ground(26, 70);
  b.ground(32, 33, 14).ground(34, 35, 13).ground(36, 45, 12).ground(46, 47, 13).ground(48, 49, 14);
  b.ground(74, 112);
  b.fill(84, 11, 96, 12, T.STONE);
  b.ground(116, 152);
  b.ground(156, 181);
  // Start: a long coin trail on the stone and a brick shelf with two ? blocks.
  b.coinsRow(4, 7, 14);
  b.bricks(9, 12, 11, { 10: "coin", 11: "power" });
  b.enemy("walker", 14, 15);
  b.flyer(19, 8);
  b.coinsRow(23, 25, 13);
  // Tower with the Star Coin.
  b.checkpoint(28);
  b.coinsRow(30, 31, 14);
  b.coinsRow(32, 33, 13);
  b.coinsRow(34, 35, 12);
  b.coinsRow(36, 37, 11);
  b.coin(38, 9).coin(39, 9).coin(40, 9).coin(41, 9);
  b.coinsRow(42, 45, 11);
  b.enemy("walker", 44, 12);
  b.coinsRow(46, 47, 12);
  b.coinsRow(48, 49, 13);
  b.flyer(54, 8);
  b.set(57, 14, T.STONE);
  b.pipe(58, 12, 3);
  b.warp(58, 12, 130, 13);
  b.coinsRow(60, 62, 14);
  b.enemy("walker", 66, 15);
  b.coinsRow(71, 73, 13);
  // Torch cave.
  b.checkpoint(76);
  b.coinsRow(78, 80, 14);
  b.coinsRow(86, 88, 14);
  b.coinsRow(90, 93, 14);
  b.starCoin(91, 13);
  b.flyer(91, 7);
  b.enemy("hopper", 100, 15);
  b.bricks(103, 104, 11, { 103: "coin" });
  b.enemy("spiky", 109, 15);
  b.coinsRow(113, 115, 13);
  // Flat with the warp exit pipe.
  b.checkpoint(118);
  b.coinsRow(120, 122, 14);
  b.enemy("walker", 126, 15);
  b.standPipe(130, 15);
  b.enemy("hopper", 136, 15);
  b.set(139, 11, T.BRICK).set(140, 11, T.QCOIN);
  b.enemy("spiky", 146, 15);
  b.coinsRow(148, 150, 14);
  b.coinArc(153, 155, 12, 1);
  // Last stretch.
  b.checkpoint(158);
  b.enemy("walker", 160, 15);
  b.coinsRow(162, 164, 14);
  b.platform(167, 170, 13);
  b.coinsRow(167, 170, 12);
  b.enemy("hopper", 173, 15);
  b.coinArc(175, 177, 13, 1);
  b.goal(179);
  return { builder: b };
}

/** Level 34 — Echo Dungeon: two cave roofs, a mound with the hidden pipe and the Star Coin. */
function stage34(): BuildResult {
  const b = new LevelBuilder(178);
  b.ground(0, 24);
  b.fill(12, 11, 22, 12, T.STONE);
  b.ground(28, 66);
  b.fill(38, 11, 50, 12, T.STONE);
  b.ground(70, 108);
  b.ground(80, 81, 14).ground(82, 88, 13).ground(89, 90, 14);
  b.ground(112, 177);
  // Start: a berry block, a walker and two rows of coins in the first cave.
  b.coin(4, 14).coin(5, 14);
  b.set(7, 11, T.QPOWER);
  b.enemy("walker", 9, 15);
  b.coinsRow(14, 16, 14);
  b.coinsRow(18, 20, 14);
  b.enemy("walker", 30, 15);
  b.coinArc(25, 27, 12, 1);
  // Second cave.
  b.checkpoint(32);
  b.coinsRow(34, 36, 14);
  b.coinsRow(40, 43, 14);
  b.set(44, 14, T.STONE);
  b.starCoin(44, 13);
  b.coinsRow(45, 48, 14);
  b.flyer(44, 7);
  b.enemy("hopper", 58, 15);
  b.set(62, 11, T.QCOIN);
  b.coinArc(67, 69, 12, 1);
  // Mound with the Star Coin and the hidden bonus pipe.
  b.coinsRow(72, 74, 14);
  b.coinsRow(80, 81, 13);
  b.coinsRow(82, 84, 12);
  b.pipe(85, 11, 2);
  b.bonusDoor(85, 11, 48, 148, 13);
  b.coinsRow(89, 90, 13);
  b.enemy("walker", 96, 15);
  b.fill(99, 14, 100, 14, T.SPIKES);
  b.coinArc(99, 100, 12, 1);
  b.flyer(104, 8);
  b.coinArc(109, 111, 12, 1);
  // Last hall with the bonus exit pipe.
  b.checkpoint(114);
  b.coinsRow(116, 118, 14);
  b.enemy("hopper", 122, 15);
  b.set(125, 11, T.QCOIN).set(127, 11, T.QCOIN);
  b.enemy("spiky", 132, 15);
  b.platform(135, 138, 13);
  b.coinsRow(135, 138, 12);
  b.enemy("walker", 144, 15);
  b.coinsRow(141, 143, 14);
  b.standPipe(148, 15);
  b.coinArc(151, 153, 12, 1);
  b.enemy("hopper", 158, 15);
  b.set(162, 11, T.QCOIN);
  b.enemy("walker", 168, 15);
  b.coinsRow(170, 172, 14);
  b.goal(174);
  return { builder: b };
}

/** Level 35 — Thorn King: a mound, a cave approach and the boss arena. */
function stage35(): BuildResult {
  const b = new LevelBuilder(156);
  b.ground(0, 20);
  b.ground(24, 48);
  b.ground(30, 31, 14).ground(32, 38, 13).ground(39, 40, 14);
  b.ground(52, 95);
  b.fill(62, 11, 74, 12, T.STONE);
  b.ground(96, 155);
  // Start: a stone step with coins, a brick shelf with a berry block, then two guards.
  b.set(5, 14, T.STONE).set(6, 14, T.STONE);
  b.coin(5, 12).coin(6, 12);
  b.bricks(9, 12, 11, { 10: "power" });
  b.enemy("hopper", 15, 15);
  b.enemy("walker", 18, 15);
  b.coinArc(21, 23, 12, 1);
  // Mound with the Star Coin.
  b.checkpoint(26);
  b.coinsRow(28, 29, 14);
  b.coinsRow(30, 31, 13);
  b.coin(32, 10).coin(33, 10).coin(34, 10).coin(35, 10);
  b.coinsRow(39, 40, 13);
  b.enemy("walker", 44, 15);
  b.coinArc(49, 51, 12, 1);
  // Cave approach with a warp pipe.
  b.checkpoint(54);
  b.set(55, 14, T.STONE);
  b.pipe(56, 12, 3);
  b.warp(56, 12, 88, 13);
  b.coinsRow(58, 60, 14);
  b.coinsRow(64, 66, 14);
  b.coinsRow(68, 71, 14);
  b.flyer(70, 7);
  b.enemy("walker", 80, 15);
  b.fill(82, 14, 83, 14, T.SPIKES);
  b.coin(81, 12).coin(83, 12);
  b.starCoin(82, 12);
  b.flyer(86, 8);
  b.standPipe(88, 15);
  b.set(92, 11, T.QCOIN);
  // Boss arena: 96..116.
  b.boss(106, 15, "Thorn King", 5);
  // After the fight.
  b.checkpoint(120);
  b.coinsRow(123, 126, 14);
  b.coinArc(127, 129, 13, 1);
  b.goal(130);
  return { builder: b, arenaCols: [96, 116] };
}

/* -------------------------- world 8: Galaxy Core -------------------------- */

/** Level 36 — Orbit Entry: a chain of small moon platforms before the first long run. */
function stage36(): BuildResult {
  const b = new LevelBuilder(176);
  b.ground(0, 16);
  b.platform(20, 24, 14);
  b.platform(27, 30, 13);
  b.platform(33, 36, 14);
  b.platform(39, 43, 13);
  b.ground(46, 56);
  b.ground(60, 98);
  b.ground(102, 134);
  b.ground(138, 175);
  // Start: star-like coins at two heights and a berry block before the moon chain.
  b.coin(4, 12).coin(5, 14).coin(6, 12).coin(7, 14);
  b.set(9, 11, T.QPOWER);
  b.enemy("walker", 11, 15);
  b.flyer(14, 8);
  b.coinsRow(17, 19, 13);
  b.coinsRow(20, 24, 13);
  b.flyer(25, 7);
  b.coinsRow(27, 30, 12);
  b.set(34, 13, T.STONE);
  b.coin(33, 13).coin(35, 13).coin(36, 13);
  b.starCoin(34, 11);
  b.flyer(37, 8);
  b.coinsRow(39, 43, 12);
  // Small moon.
  b.checkpoint(48);
  b.enemy("hopper", 52, 15);
  b.coinArc(57, 59, 12, 1);
  // Long run with a warp pipe.
  b.checkpoint(62);
  b.coinsRow(64, 66, 14);
  b.set(69, 14, T.STONE);
  b.pipe(70, 12, 3);
  b.warp(70, 12, 150, 12);
  b.coinsRow(72, 74, 14);
  b.enemy("walker", 78, 15);
  b.fill(82, 14, 83, 14, T.SPIKES);
  b.coinArc(82, 83, 12, 1);
  b.flyer(87, 7);
  b.set(90, 11, T.QCOIN).set(92, 11, T.QCOIN);
  b.enemy("spiky", 96, 15);
  b.coinArc(99, 101, 12, 1);
  // Middle run.
  b.checkpoint(104);
  b.coinsRow(106, 108, 14);
  b.enemy("walker", 112, 15);
  b.set(115, 11, T.QCOIN).set(117, 11, T.QCOIN);
  b.enemy("hopper", 122, 15);
  b.platform(125, 128, 13);
  b.coinsRow(125, 128, 12);
  b.coinArc(135, 137, 12, 1);
  // Last run with the warp exit pipe.
  b.checkpoint(140);
  b.enemy("walker", 144, 15);
  b.coinsRow(146, 148, 14);
  b.fill(149, 14, 152, 14, T.STONE);
  b.standPipe(150, 14);
  b.enemy("hopper", 156, 15);
  b.set(159, 11, T.BRICK).set(160, 11, T.QCOIN);
  b.enemy("spiky", 165, 15);
  b.coinsRow(167, 169, 14);
  b.standPipe(170, 15);
  b.coin(170, 12).coin(171, 12);
  b.goal(173);
  return { builder: b };
}

/** Level 37 — Meteor Field: a long chain of platforms over deep space. */
function stage37(): BuildResult {
  const b = new LevelBuilder(182);
  b.ground(0, 18);
  b.platform(22, 27, 14);
  b.platform(31, 36, 13);
  b.platform(39, 42, 14);
  b.platform(46, 51, 13);
  b.platform(55, 60, 12);
  b.platform(64, 68, 14);
  b.platform(72, 77, 13);
  b.ground(81, 110);
  b.ground(114, 146);
  b.ground(150, 181);
  // Start: a two-step meteor stone with coins and a berry block.
  b.set(6, 14, T.STONE).set(7, 13, T.STONE);
  b.coin(6, 13).coin(7, 12);
  b.set(10, 11, T.QPOWER);
  b.enemy("hopper", 13, 15);
  b.coinArc(19, 21, 12, 1);
  b.coinsRow(22, 27, 13);
  b.flyer(29, 8);
  b.coinsRow(31, 36, 12);
  b.coinsRow(39, 42, 13);
  b.coinArc(43, 45, 12, 1);
  b.coinsRow(46, 51, 12);
  b.enemy("walker", 48, 13);
  b.coin(55, 11).coin(56, 11).coin(57, 11).coin(58, 11).coin(59, 11).coin(60, 11);
  b.coinArc(61, 63, 11, 1);
  b.coinsRow(64, 68, 13);
  b.flyer(70, 8);
  b.coinsRow(72, 73, 12);
  b.set(74, 12, T.STONE);
  b.coin(75, 12).coin(76, 12).coin(77, 12);
  b.starCoin(74, 10);
  b.coinArc(78, 80, 12, 1);
  // First rock.
  b.checkpoint(83);
  b.coinsRow(85, 87, 14);
  b.fill(90, 14, 91, 14, T.SPIKES);
  b.coinArc(90, 91, 12, 1);
  b.flyer(95, 7);
  b.bricks(98, 99, 11, { 98: "coin" });
  b.enemy("spiky", 104, 15);
  b.coinsRow(106, 108, 14);
  b.coinArc(111, 113, 12, 1);
  // Second rock with a warp pipe.
  b.checkpoint(116);
  b.enemy("walker", 120, 15);
  b.coinsRow(122, 124, 14);
  b.set(127, 14, T.STONE);
  b.pipe(128, 12, 3);
  b.warp(128, 12, 162, 12);
  b.enemy("hopper", 133, 15);
  b.set(137, 11, T.QCOIN);
  b.enemy("spiky", 142, 15);
  b.coinsRow(144, 146, 14);
  b.coinArc(147, 149, 12, 1);
  // Last rock with the warp exit pipe.
  b.checkpoint(152);
  b.enemy("walker", 156, 15);
  b.coinsRow(158, 160, 14);
  b.fill(161, 14, 164, 14, T.STONE);
  b.standPipe(162, 14);
  b.enemy("hopper", 168, 15);
  b.set(172, 11, T.QCOIN);
  b.coinsRow(175, 177, 14);
  b.goal(179);
  return { builder: b };
}

/** Level 38 — Warp Lanes: three warp pairs across a long pipe-heavy course. */
function stage38(): BuildResult {
  const b = new LevelBuilder(184);
  b.ground(0, 46);
  b.ground(50, 96);
  b.ground(100, 146);
  b.ground(150, 183);
  // Start: coins on the lane, a stone block with a berry block, walker and flyer.
  b.coinsRow(4, 6, 14);
  b.set(8, 14, T.STONE);
  b.set(9, 11, T.QPOWER);
  b.enemy("walker", 12, 15);
  b.flyer(15, 8);
  b.set(19, 14, T.STONE);
  b.pipe(20, 12, 3);
  b.standPipe(24, 15);
  b.warp(24, 13, 60, 13);
  b.coinsRow(27, 29, 14);
  b.enemy("walker", 32, 15);
  b.flyer(36, 8);
  b.set(39, 11, T.BRICK).set(40, 11, T.QCOIN);
  b.coinsRow(43, 45, 14);
  b.coinsRow(47, 49, 13);
  // Second stretch: exit pipe, then a second entry pipe.
  b.checkpoint(52);
  b.coinsRow(54, 56, 14);
  b.standPipe(60, 15);
  b.enemy("hopper", 66, 15);
  b.coinsRow(68, 70, 14);
  b.bricks(72, 74, 11, { 74: "coin" });
  b.set(75, 14, T.STONE);
  b.pipe(76, 12, 3);
  b.warp(76, 12, 128, 13);
  b.starCoin(77, 10);
  b.flyer(80, 8);
  b.fill(84, 14, 85, 14, T.SPIKES);
  b.coinArc(84, 85, 12, 1);
  b.flyer(89, 6);
  b.set(92, 11, T.QCOIN);
  b.coinsRow(94, 96, 14);
  b.coinArc(97, 99, 12, 1);
  // Third stretch: Star Coin, exit pipe and the third entry pipe.
  b.checkpoint(102);
  b.coinsRow(104, 106, 14);
  b.coin(109, 12).coin(111, 12).coin(112, 12);
  b.enemy("walker", 118, 15);
  b.flyer(122, 8);
  b.set(124, 11, T.BRICK).set(125, 11, T.QCOIN);
  b.standPipe(128, 15);
  b.enemy("hopper", 134, 15);
  b.coinsRow(136, 138, 14);
  b.set(139, 14, T.STONE);
  b.pipe(140, 12, 3);
  b.warp(140, 12, 166, 13);
  b.coinArc(147, 149, 12, 1);
  // Last stretch with the third exit pipe.
  b.checkpoint(152);
  b.enemy("walker", 156, 15);
  b.coinsRow(158, 160, 14);
  b.standPipe(166, 15);
  b.goal(170);
  return { builder: b };
}

/** Level 39 — Star Forge: a tall forge with the hidden pipe, rails and a warp pipe. */
function stage39(): BuildResult {
  const b = new LevelBuilder(186);
  b.ground(0, 22);
  b.ground(26, 62);
  b.ground(32, 33, 14).ground(34, 35, 13).ground(36, 44, 12).ground(45, 46, 13).ground(47, 48, 14);
  b.ground(66, 100);
  b.ground(104, 144);
  b.ground(148, 185);
  // Start: a small platform with coins, a berry block and two forge guards.
  b.platform(5, 7, 13);
  b.coin(5, 12).coin(7, 12);
  b.set(10, 11, T.QPOWER);
  b.enemy("walker", 12, 15);
  b.enemy("hopper", 16, 15);
  b.coin(20, 14).coin(21, 14);
  b.coinsRow(23, 25, 13);
  // Forge: Star Coin platform and the hidden bonus pipe on top.
  b.checkpoint(28);
  b.coinsRow(30, 31, 14);
  b.coinsRow(32, 33, 13);
  b.coinsRow(34, 35, 12);
  b.coinsRow(36, 36, 11);
  b.coin(37, 9).coin(38, 9).coin(39, 9);
  b.pipe(40, 10, 2);
  b.bonusDoor(40, 10, 49, 156, 13);
  b.enemy("walker", 43, 12);
  b.coinsRow(42, 44, 11);
  b.coinsRow(45, 46, 12);
  b.coinsRow(47, 48, 13);
  b.enemy("walker", 53, 15);
  b.set(57, 11, T.QCOIN);
  b.flyer(60, 8);
  b.set(64, 13, T.STONE);
  b.coin(64, 12);
  b.starCoin(64, 11);
  b.coin(63, 12).coin(65, 12);
  // Middle stretch: spike bed and a warp pipe.
  b.checkpoint(68);
  b.coinsRow(70, 72, 14);
  b.fill(76, 14, 77, 14, T.SPIKES);
  b.coinArc(76, 77, 12, 1);
  b.flyer(81, 7);
  b.set(85, 14, T.STONE);
  b.pipe(86, 12, 3);
  b.warp(86, 12, 134, 13);
  b.coinsRow(88, 90, 14);
  b.enemy("spiky", 94, 15);
  b.bricks(97, 99, 11, { 99: "coin" });
  b.coinsRow(101, 103, 13);
  // Rail stretch with the warp exit pipe.
  b.checkpoint(106);
  b.coinsRow(108, 110, 14);
  b.enemy("walker", 112, 15);
  b.platform(115, 118, 13);
  b.coinsRow(115, 118, 12);
  b.enemy("hopper", 122, 15);
  b.platform(125, 128, 13);
  b.coinsRow(125, 128, 12);
  b.standPipe(134, 15);
  b.enemy("walker", 138, 15);
  b.coinsRow(140, 142, 14);
  b.coinArc(145, 147, 12, 1);
  // Last stretch with the bonus exit pipe.
  b.checkpoint(150);
  b.enemy("walker", 153, 15);
  b.standPipe(156, 15);
  b.coinsRow(159, 161, 14);
  b.enemy("hopper", 165, 15);
  b.bricks(168, 169, 11, { 168: "coin" });
  b.coinsRow(172, 174, 14);
  b.stairsUp(176, 15, 2);
  b.coin(179, 13).coin(180, 13);
  b.goal(181);
  return { builder: b };
}

/** Level 40 — Cosmic Emperor: a mound, a spike bed, warp pipes and the last boss arena. */
function stage40(): BuildResult {
  const b = new LevelBuilder(156);
  b.ground(0, 20);
  b.ground(24, 40);
  b.ground(44, 95);
  b.ground(50, 51, 14).ground(52, 58, 13).ground(59, 60, 14);
  b.ground(96, 155);
  // Start: coins on the core floor, a four-wide brick shelf and a flyer.
  b.coin(4, 14).coin(5, 14).coin(6, 14);
  b.bricks(8, 11, 11, { 8: "power", 11: "coin" });
  b.enemy("walker", 13, 15);
  b.flyer(17, 8);
  b.coinArc(21, 23, 12, 1);
  // Short ledge.
  b.checkpoint(26);
  b.coinsRow(28, 30, 14);
  b.enemy("hopper", 34, 15);
  b.set(37, 11, T.QCOIN);
  b.coinsRow(41, 43, 13);
  // Mound with the Star Coin.
  b.coinsRow(45, 47, 14);
  b.coinsRow(50, 51, 13);
  b.set(53, 12, T.BRICK).set(54, 12, T.BRICK);
  b.coin(53, 11).coin(54, 11);
  b.starCoin(54, 10);
  b.enemy("walker", 57, 13);
  b.coinsRow(59, 60, 13);
  b.flyer(64, 8);
  b.fill(68, 14, 69, 14, T.SPIKES);
  b.coinArc(68, 69, 12, 1);
  b.flyer(73, 7);
  b.set(77, 11, T.QCOIN);
  b.enemy("hopper", 82, 15);
  b.set(87, 14, T.STONE);
  b.pipe(88, 12, 3);
  b.warp(88, 12, 128, 13);
  b.coinsRow(90, 92, 14);
  // Last boss arena: 96..116.
  b.boss(106, 15, "Cosmic Emperor", 5);
  // After the fight: a short dais and coins before the flag.
  b.checkpoint(120);
  b.coinsRow(122, 124, 14);
  b.standPipe(128, 15);
  b.stairsUp(133, 15, 2);
  b.coin(136, 13).coin(137, 13);
  b.goal(138);
  return { builder: b, arenaCols: [96, 116] };
}

/* --------------------------- stage 41: Final Castle ------------------------ */

/** Level 41 — Final Castle: a roofed keep, a roofed gauntlet, a spike run and one long climb. */
function stage41(): BuildResult {
  const b = new LevelBuilder(196);
  b.ground(0, 26);
  b.fill(14, 11, 24, 12, T.STONE);
  b.ground(30, 58);
  b.ground(34, 35, 14).ground(36, 42, 13).ground(43, 44, 14);
  b.ground(62, 100);
  b.fill(70, 11, 82, 12, T.STONE);
  b.ground(104, 140);
  b.ground(144, 195);
  // Start: a berry block, a walker and a hopper guard the castle gate.
  b.coin(4, 14).coin(5, 14);
  b.set(7, 11, T.QPOWER);
  b.enemy("walker", 9, 15);
  b.enemy("hopper", 11, 15);
  b.coinsRow(15, 17, 14);
  b.coinsRow(19, 21, 14);
  b.coinArc(27, 29, 12, 1);
  // First keep: mound with the Star Coin.
  b.checkpoint(31);
  b.coinsRow(34, 35, 13);
  b.coinsRow(37, 40, 12);
  b.enemy("walker", 41, 13);
  b.coinsRow(43, 44, 13);
  b.coinsRow(46, 48, 14);
  b.enemy("hopper", 50, 15);
  b.bricks(53, 54, 11, { 53: "coin" });
  b.coinsRow(59, 61, 13);
  // Roofed gauntlet with a warp pipe.
  b.checkpoint(64);
  b.coinsRow(66, 68, 14);
  b.coinsRow(72, 74, 14);
  b.coin(76, 14);
  b.set(77, 14, T.STONE);
  b.starCoin(77, 13);
  b.coin(78, 14).coin(79, 14);
  b.flyer(75, 6);
  b.set(85, 14, T.STONE);
  b.pipe(86, 12, 3);
  b.warp(86, 12, 116, 13);
  b.coinsRow(88, 90, 14);
  b.enemy("walker", 94, 15);
  b.fill(96, 14, 97, 14, T.SPIKES);
  b.coinArc(96, 97, 12, 1);
  b.flyer(99, 7);
  b.coinsRow(101, 103, 13);
  // Second keep with the warp exit pipe.
  b.checkpoint(106);
  b.coinsRow(108, 110, 14);
  b.enemy("walker", 112, 15);
  b.standPipe(116, 15);
  b.platform(120, 123, 13);
  b.coinsRow(120, 123, 12);
  b.enemy("hopper", 127, 15);
  b.set(130, 11, T.QCOIN).set(132, 11, T.QCOIN);
  b.enemy("spiky", 136, 15);
  b.coinsRow(138, 140, 14);
  b.coinArc(141, 143, 12, 1);
  // Last climb.
  b.checkpoint(146);
  b.enemy("walker", 150, 15);
  b.coinsRow(152, 154, 14);
  b.bricks(157, 159, 11, { 159: "coin" });
  b.enemy("hopper", 163, 15);
  b.fill(166, 14, 167, 14, T.SPIKES);
  b.coinArc(166, 167, 12, 1);
  b.flyer(171, 7);
  b.platform(174, 177, 13);
  b.coinsRow(174, 177, 12);
  b.enemy("spiky", 181, 15);
  b.coinsRow(183, 185, 14);
  b.stairsUp(186, 15, 3);
  b.coin(190, 13).coin(191, 13);
  b.goal(192);
  return { builder: b };
}

/* ----------------------- stages 42-49: hidden bonus rooms ------------------ */

/** Small coin vault. A return warp pipe on the right takes Pip back to the main level. */
function bonusRoom(exitX: number, exitY: number, draw: (b: LevelBuilder) => void): BuildResult {
  const b = new LevelBuilder(34);
  b.ground(0, 33);
  b.standPipe(28, 15);
  b.warps.push({ fromTx: 28, fromTy: 13, toTx: exitX, toTy: exitY, toLevel: -1 });
  draw(b);
  return { builder: b };
}

/** Level 42 — Clover Vault. */
function stage42(): BuildResult {
  return bonusRoom(158, 13, (b) => {
    b.coinsRow(5, 26, 14);
    b.coinsRow(9, 22, 12);
    b.life(17, 13);
    b.diamond(6, 11);
    b.ruby(25, 11);
    b.emerald(8, 13);
  });
}

/** Level 43 — Sun Vault. */
function stage43(): BuildResult {
  return bonusRoom(152, 13, (b) => {
    b.coinsRow(5, 26, 14);
    b.coinArc(8, 24, 13, 2);
    b.life(17, 13);
    b.diamond(5, 13);
    b.ruby(26, 13);
    b.emerald(15, 13);
  });
}

/** Level 44 — Ice Vault. */
function stage44(): BuildResult {
  return bonusRoom(158, 13, (b) => {
    b.coinsRow(5, 26, 14);
    b.coinsRow(7, 12, 11);
    b.coinsRow(15, 20, 11);
    b.coinsRow(22, 26, 11);
    b.life(13, 13);
    b.diamond(13, 11);
    b.ruby(5, 13);
    b.emerald(27, 11);
  });
}

/** Level 45 — Neon Vault. */
function stage45(): BuildResult {
  return bonusRoom(160, 13, (b) => {
    b.coinsRow(5, 26, 14);
    b.coinsRow(6, 26, 12);
    b.life(17, 13);
    b.diamond(13, 11);
    b.ruby(5, 11);
    b.emerald(27, 13);
  });
}

/** Level 46 — Pearl Vault. */
function stage46(): BuildResult {
  return bonusRoom(150, 13, (b) => {
    b.coinsRow(5, 26, 14);
    b.coinArc(10, 22, 13, 2);
    b.life(17, 13);
    b.diamond(6, 13);
    b.ruby(24, 11);
    b.emerald(26, 13);
  });
}

/** Level 47 — Sweet Vault. */
function stage47(): BuildResult {
  return bonusRoom(156, 13, (b) => {
    b.coinsRow(5, 10, 14);
    b.coinsRow(12, 19, 14);
    b.coinsRow(21, 26, 14);
    b.coinsRow(8, 24, 11);
    b.life(11, 13);
    b.diamond(5, 12);
    b.ruby(27, 13);
    b.emerald(20, 13);
  });
}

/** Level 48 — Ember Vault. */
function stage48(): BuildResult {
  return bonusRoom(148, 13, (b) => {
    b.coinsRow(5, 26, 14);
    b.coinsRow(7, 12, 12);
    b.coinsRow(14, 20, 12);
    b.coinsRow(22, 26, 12);
    b.life(13, 13);
    b.diamond(5, 11);
    b.ruby(27, 11);
    b.emerald(10, 11);
  });
}

/** Level 49 — Nova Vault. */
function stage49(): BuildResult {
  return bonusRoom(156, 13, (b) => {
    b.coinsRow(5, 26, 14);
    b.coinArc(7, 25, 13, 3);
    b.life(17, 13);
    b.diamond(5, 13);
    b.ruby(27, 11);
    b.emerald(15, 11);
  });
}

const BUILDERS: (() => BuildResult)[] = [
  level01, // 1 First Hop
  level02, // 2 Clover Run
  level03, // 3 Pipe Meadow
  stage04, // 4 Treetop Way (bonus pipe to 42)
  level04, // 5 Bramble Brute (boss)
  level05, // 6 Warm Sands
  level06, // 7 Mesa Hop
  level07, // 8 Cactus Canyon
  stage09, // 9 Scarab Ridge (bonus pipe to 43)
  level08, // 10 Dune Crusher (boss)
  level09, // 11 Snowdrift
  level10, // 12 Frozen Steps
  level11, // 13 Glacier Gap
  stage14, // 14 Icicle Run (bonus pipe to 44)
  level12, // 15 Frost Fang (boss)
  level13, // 16 Neon Start
  level14, // 17 Sky Rails
  level15, // 18 High Voltage
  stage19, // 19 Laser Loop (bonus pipe to 45)
  level16, // 20 Neon Overlord (boss)
  stage21, // 21 Shallows
  stage22, // 22 Tide Pools
  stage23, // 23 Kelp Forest
  stage24, // 24 Sunken Arch (bonus pipe to 46)
  stage25, // 25 Tide Terror (boss)
  stage26, // 26 Marshmallow Mile
  stage27, // 27 Gumdrop Gaps
  stage28, // 28 Waffle Ridge
  stage29, // 29 Sprinkle Spire (bonus pipe to 47)
  stage30, // 30 Sugar Smasher (boss)
  stage31, // 31 Drawbridge
  stage32, // 32 Bramble Halls
  stage33, // 33 Torch Tower
  stage34, // 34 Echo Dungeon (bonus pipe to 48)
  stage35, // 35 Thorn King (boss)
  stage36, // 36 Orbit Entry
  stage37, // 37 Meteor Field
  stage38, // 38 Warp Lanes
  stage39, // 39 Star Forge (bonus pipe to 49)
  stage40, // 40 Cosmic Emperor (boss)
  stage41, // 41 Final Castle
  stage42, // 42 Clover Vault (bonus)
  stage43, // 43 Sun Vault (bonus)
  stage44, // 44 Ice Vault (bonus)
  stage45, // 45 Neon Vault (bonus)
  stage46, // 46 Pearl Vault (bonus)
   stage47, // 47 Sweet Vault (bonus)
  stage48, // 48 Ember Vault (bonus)
  stage49, // 49 Nova Vault (bonus)
];

/* -------------------------- warp zone sub-levels --------------------------- */

const ZONE_NAMES = ["Coin Cellar", "Gold Grotto", "Treasure Trove", "Coin Cavern"];
const zoneCache = new Map<number, LevelData>();

/**
 * A warp zone: a small, safe treasure cellar in the world of its main stage.
 * Pip drops in from a warp pipe, takes the coins, and leaves by the return
 * pipe. Each zone id has a fixed room and layout.
 */
function buildWarpZone(zoneId: number): LevelData {
  const stageId = warpZoneStage(zoneId);
  const parent = getLevel(stageId);
  const variant = zoneId % ZONE_NAMES.length;
  const cols = 34 + (zoneId % 3) * 2;
  const exitX = cols - 6;
  const last = exitX - 1;
  const b = new LevelBuilder(cols);
  // Rock ceiling, side walls and a flat floor: Pip cannot fall out of the room.
  b.fill(0, 0, cols - 1, 1, T.GROUND);
  b.fill(0, 0, 1, ROWS - 1, T.GROUND);
  b.fill(cols - 2, 0, cols - 1, ROWS - 1, T.GROUND);
  b.ground(0, cols - 1, GROUND_ROW);
  b.standPipe(exitX, GROUND_ROW);
  b.warps.push({ fromTx: exitX, fromTy: GROUND_ROW - 2, toTx: -1, toTy: -1, toLevel: -1 });
  // Treasure. Every coin sits in open air; no spikes, pits or enemies.
  b.coinsRow(4, last, 14);
  if (variant === 0) {
    b.platform(7, 12, 12);
    b.coinsRow(7, 12, 11);
    b.platform(16, 21, 12);
    b.coinsRow(16, 21, 11);
    b.coinArc(22, last, 13, 2);
  } else if (variant === 1) {
    b.coinArc(5, 14, 13, 2);
    b.platform(15, 19, 12);
    b.coinsRow(15, 19, 11);
    b.platform(20, 24, 10);
    b.coinsRow(20, 24, 9);
    b.coinArc(25, last, 13, 1);
  } else if (variant === 2) {
    b.platform(6, 10, 12);
    b.coinsRow(6, 10, 11);
    b.platform(13, 17, 12);
    b.coinsRow(13, 17, 11);
    b.platform(20, 24, 12);
    b.coinsRow(20, 24, 11);
    b.coinsRow(25, last, 12);
  } else {
    b.platform(6, 10, 12);
    b.coinsRow(6, 10, 11);
    b.platform(11, 15, 10);
    b.coinsRow(11, 15, 9);
    b.platform(18, 22, 12);
    b.coinsRow(18, 22, 11);
    b.coinArc(23, last, 13, 2);
  }
  // Treasure gems in every warp zone, above the coins.
  if (variant === 0) {
    b.diamond(18, 10);
    b.ruby(14, 13);
    b.emerald(9, 10);
  } else if (variant === 1) {
    b.diamond(22, 8);
    b.ruby(12, 13);
    b.emerald(18, 10);
  } else if (variant === 2) {
    b.diamond(15, 10);
    b.ruby(8, 10);
    b.emerald(22, 10);
  } else {
    b.diamond(20, 10);
    b.ruby(8, 10);
    b.emerald(13, 8);
  }
  return {
    id: zoneId,
    world: parent.world,
    index: 0,
    name: ZONE_NAMES[variant],
    boss: false,
    bossName: "",
    parTime: 25,
    timeLimit: 120,
    about: "A warp zone treasure room full of coins.",
    bonus: false,
    castle: false,
    cols,
    rows: ROWS,
    width: cols * TILE,
    height: ROWS * TILE,
    tiles: b.tiles,
    startX: 3 * TILE + TILE / 2,
    startY: GROUND_ROW * TILE,
    goalX: -1000,
    goalBaseY: GROUND_ROW * TILE,
    coins: b.coins,
    bigCoins: [],
    pickups: b.pickups,
    enemies: [],
    checkpoints: [],
    warps: b.warps,
    warpExits: [],
    coinTotal: b.coins.length,
    arena: null,
    warpZone: true,
  };
}

const cache: (LevelData | null)[] = new Array(LEVEL_COUNT).fill(null);

/**
 * Returns the built map for a stage id (1..49) or a warp zone id (100 and up).
 * Maps are cached after the first call.
 */
export function getLevel(id: number): LevelData {
  const raw = Math.round(id);
  if (raw >= WARP_ZONE_BASE) {
    const hitZone = zoneCache.get(raw);
    if (hitZone) return hitZone;
    const zone = buildWarpZone(raw);
    zoneCache.set(raw, zone);
    return zone;
  }
  const n = Math.max(1, Math.min(LEVEL_COUNT, raw));
  const hit = cache[n - 1];
  if (hit) return hit;
  const built = BUILDERS[n - 1]();
  const level = finish(n, built.builder, built.arenaCols);
  cache[n - 1] = level;
  return level;
}

export { LEVELS_PER_WORLD };
