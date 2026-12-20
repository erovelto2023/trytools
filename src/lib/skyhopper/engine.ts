/**
 * Skyhopper 2030 — game engine. Pure logic: player physics, tile collision,
 * enemies, items, scoring, lives and level flow. No DOM and no React here.
 */

import {
  CASTLE_LEVEL,
  DIFFICULTIES_BY_ID,
  ENEMY_SPEED,
  GEMS,
  LEVEL_COUNT,
  MAX_LIVES,
  MODES_BY_ID,
  PHYS,
  PLAYER_BIG,
  PLAYER_SMALL,
  SCORE,
  STANDARD_LEVELS,
  T,
  TILE,
  VIEW_H,
  VIEW_W,
  WORLD_COUNT,
  levelMeta,
  type DifficultyId,
  type EnemyKind,
  type ModeId,
} from "./content";
import { getLevel, solidAt, supportAt, tileAtLevel, type LevelData, type PickupKind, type WarpSpawn } from "./levels";

export type GameStatus = "ready" | "playing" | "paused" | "clear" | "game-over" | "victory";

export type Input = { left: boolean; right: boolean; jump: boolean; down?: boolean };

export type PlayerState = {
  /** Top-left corner in pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  coyote: number;
  big: boolean;
  invuln: number;
  dead: boolean;
  deadTimer: number;
  walkPhase: number;
  landSquash: number;
};

export type EnemyState = {
  id: number;
  kind: EnemyKind;
  /** Centre x and feet y in pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  dir: number;
  onGround: boolean;
  state: "alive" | "squashed" | "dead";
  timer: number;
  t: number;
  range: number;
  amp: number;
  hp: number;
  maxHp: number;
  hurt: number;
  jumpTimer: number;
  bossName: string;
  arenaLeft: number;
  arenaRight: number;
  spawnX: number;
  spawnY: number;
  spawnDir: number;
  phase: number;
};

export type ItemState = {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  dir: number;
  state: "emerging" | "active";
  targetY: number;
};

export type CoinState = { x: number; y: number; taken: boolean };
export type PickupState = { kind: PickupKind; x: number; y: number; taken: boolean };
export type CheckpointState = { x: number; y: number; taken: boolean };

export type Particle = {
  kind: "dust" | "shard" | "spark" | "ring" | "star";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  spin: number;
};

export type FloatText = { x: number; y: number; text: string; color: string; life: number; maxLife: number };
export type BlockBump = { tx: number; ty: number; t: number };
export type CoinPop = { x: number; y: number; vy: number; life: number; maxLife: number };

export type ClearInfo = {
  levelId: number;
  levelName: string;
  bossName: string;
  time: number;
  timeLeft: number;
  timeBonus: number;
  coinBonus: number;
  base: number;
  score: number;
  stars: number;
  timeBeat: boolean;
  coinGoal: boolean;
  coins: number;
  coinTotal: number;
  hitsTaken: number;
  enemiesDefeated: number;
  bossDefeated: boolean;
  nextLevel: number | null;
  won: boolean;
  bigCoin: boolean;
};

export type ParentSnap = {
  levelId: number;
  level: LevelData;
  enemies: EnemyState[];
  items: ItemState[];
  coinsState: CoinState[];
  bigCoinsState: CoinState[];
  pickupsState: PickupState[];
  checkpoints: CheckpointState[];
  spawnX: number;
  spawnY: number;
  bossDefeated: boolean;
  /** Pipe tile in the main level where Pip comes out. -1 = use the sub-level's exit pipe target. */
  returnTx: number;
  returnTy: number;
};

export type RunState = {
  mode: ModeId;
  levelId: number;
  /** Id of the bonus room Pip is in (42..49), or 0 when he is in a normal stage or warp zone. */
  bonusId: number;
  /** Saved main-level state while Pip is inside a bonus room or warp zone. */
  parent: ParentSnap | null;
  level: LevelData;
  status: GameStatus;
  time: number;
  timeLeft: number;
  score: number;
  coins: number;
  lives: number;
  player: PlayerState;
  cameraX: number;
  shake: number;
  enemies: EnemyState[];
  items: ItemState[];
  coinsState: CoinState[];
  checkpoints: CheckpointState[];
  particles: Particle[];
  texts: FloatText[];
  bumps: BlockBump[];
  pops: CoinPop[];
  prevJump: boolean;
  /** Down was held on the last frame. Used so a warp pipe fires once per press. */
  prevDown: boolean;
  jumpBuffer: number;
  spawnX: number;
  spawnY: number;
  combo: number;
  comboTimer: number;
  hitsTaken: number;
  enemiesDefeated: number;
  bossDefeated: boolean;
  sfx: string[];
  lastClear: ClearInfo | null;
  failReason: string;
  /** Seconds left on the level intro card. The UI ticks it down before play starts. */
  introTimer: number;
  /** Seconds left on the flag-exit run. The result popup waits for it to reach 0. */
  exitTimer: number;
  /** "normal" or "easy". Easy gives more lives, more time and no knockback. */
  difficulty: DifficultyId;
  /** Time limit for this run (seconds), already scaled by difficulty. */
  timeLimit: number;
  /** Hidden Star Coins on this level and how many Pip has taken. */
  bigCoinsState: CoinState[];
  bigCoins: number;
  /** Gems (diamonds, rubies, emeralds) picked up on this run. */
  pickupsState: PickupState[];
  gems: number;
  /** 0 = flag at the top of the pole, 1 = flag lowered to the base. */
  flagDrop: number;
  /** Name of the world just cleared, shown on a card before the next level card. */
  worldClear: string;
  worldClearTimer: number;
};

export type HudState = {
  mode: ModeId;
  levelId: number;
  /** Id of the bonus room Pip is in (42..49), or 0. */
  bonusId: number;
  /** True while Pip is inside a warp zone treasure sub-level. */
  warpZone: boolean;
  levelName: string;
  world: number;
  indexInWorld: number;
  status: GameStatus;
  score: number;
  coins: number;
  coinTotal: number;
  lives: number;
  time: number;
  timeLeft: number;
  timeLimit: number;
  parTime: number;
  big: boolean;
  combo: number;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossDefeated: boolean;
  checkpointReached: boolean;
  dead: boolean;
  lastClear: ClearInfo | null;
  failReason: string;
  enemiesDefeated: number;
  hitsTaken: number;
  progressPct: number;
  introTimer: number;
  exitTimer: number;
  difficulty: DifficultyId;
  bigCoins: number;
  bigCoinTotal: number;
  gems: number;
  gemTotal: number;
};

const NO_INPUT: Input = { left: false, right: false, jump: false };
const MAX_LIVES_CAP = 9;
const DT_MAX = 1 / 30;
/** How long the level intro card shows before Pip can move (seconds). */
export const INTRO_TIME = 1.7;
/** How long the "WORLD CLEAR" card shows before the next level card (seconds). */
export const WORLD_CLEAR_TIME = 1.25;
/** Speed of the flag-exit run in pixels per second. */
const EXIT_SPEED = 250;
const EXIT_MAX_TIME = 4;
/** The exit run always shows for at least this long (seconds). */
const EXIT_MIN_TIME = 0.45;

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

function boxesOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function enemyBox(e: EnemyState): { x: number; y: number; w: number; h: number } {
  return { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
}

function playerBox(p: PlayerState): { x: number; y: number; w: number; h: number } {
  return { x: p.x, y: p.y, w: p.w, h: p.h };
}

/* ------------------------------ state creation ----------------------------- */

function makeEnemy(id: number, sp: LevelData["enemies"][number], level: LevelData): EnemyState {
  const base = {
    id,
    kind: sp.kind,
    x: sp.x,
    y: sp.kind === "flyer" ? sp.y + 11 : sp.y,
    w: 26,
    h: 24,
    vx: 0,
    vy: 0,
    dir: sp.dir,
    onGround: false,
    state: "alive" as const,
    timer: 0.4,
    t: (sp.tx * 0.63) % 6,
    range: sp.range ?? 80,
    amp: sp.amp ?? 20,
    hp: 0,
    maxHp: 0,
    hurt: 0,
    jumpTimer: 1.1,
    bossName: "",
    arenaLeft: 0,
    arenaRight: 0,
    spawnX: sp.x,
    spawnY: sp.kind === "flyer" ? sp.y + 11 : sp.y,
    spawnDir: sp.dir,
    phase: sp.tx * 1.7,
  };
  if (sp.kind === "spiky") {
    base.w = 28;
    base.h = 24;
  } else if (sp.kind === "hopper") {
    base.w = 26;
    base.h = 26;
    base.timer = 0.7;
  } else if (sp.kind === "flyer") {
    base.w = 28;
    base.h = 22;
    base.y = base.spawnY;
  } else if (sp.kind === "boss") {
    base.w = 72;
    base.h = 62;
    base.hp = sp.hp ?? 3;
    base.maxHp = sp.hp ?? 3;
    base.bossName = sp.bossName ?? "Boss";
    base.arenaLeft = (level.arena?.left ?? 0) + 36;
    base.arenaRight = (level.arena?.right ?? level.width) - 36;
    base.jumpTimer = 1.2;
  }
  return base;
}

export function createRun(opts: { mode: ModeId; level: number; difficulty?: DifficultyId; worldClear?: string }): RunState {
  const levelId = clamp(Math.round(opts.level), 1, LEVEL_COUNT);
  const diff = DIFFICULTIES_BY_ID[opts.difficulty ?? "normal"] ?? DIFFICULTIES_BY_ID.normal;
  // Copy the tile grid per run, because ? blocks and bricks change during play.
  const source = getLevel(levelId);
  const level: LevelData = { ...source, tiles: source.tiles.slice() };
  const timeLimit = Math.round(level.timeLimit * diff.timeMul);
  const p: PlayerState = {
    x: level.startX - PLAYER_SMALL.w / 2,
    y: level.startY - PLAYER_SMALL.h,
    w: PLAYER_SMALL.w,
    h: PLAYER_SMALL.h,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    coyote: 0,
    big: false,
    invuln: 0,
    dead: false,
    deadTimer: 0,
    walkPhase: 0,
    landSquash: 0,
  };
  return {
    mode: opts.mode,
    levelId,
    bonusId: 0,
    parent: null,
    level,
    status: "ready",
    time: 0,
    timeLeft: timeLimit,
    score: 0,
    coins: 0,
    lives: diff.lives || MAX_LIVES,
    player: p,
    cameraX: clamp(p.x - VIEW_W * 0.35, 0, Math.max(0, level.width - VIEW_W)),
    shake: 0,
    enemies: level.enemies.map((sp, i) => makeEnemy(i, sp, level)),
    items: [],
    coinsState: level.coins.map((c) => ({ x: c.x, y: c.y, taken: false })),
    bigCoinsState: level.bigCoins.map((c) => ({ x: c.x, y: c.y, taken: false })),
    bigCoins: 0,
    pickupsState: level.pickups.map((p) => ({ kind: p.kind, x: p.x, y: p.y, taken: false })),
    gems: 0,
    checkpoints: level.checkpoints.map((c) => ({ x: c.x, y: c.y, taken: false })),
    particles: [],
    texts: [],
    bumps: [],
    pops: [],
    prevJump: false,
    prevDown: false,
    jumpBuffer: 0,
    spawnX: level.startX,
    spawnY: level.startY,
    combo: 0,
    comboTimer: 0,
    hitsTaken: 0,
    enemiesDefeated: 0,
    bossDefeated: false,
    sfx: [],
    lastClear: null,
    failReason: "",
    introTimer: 0,
    exitTimer: 0,
    difficulty: diff.id,
    timeLimit,
    flagDrop: 0,
    worldClear: opts.worldClear ?? "",
    worldClearTimer: 0,
  };
}

export function beginRun(g: RunState): void {
  if (g.status !== "ready") return;
  g.status = "playing";
  g.time = 0;
  g.timeLeft = g.timeLimit;
  g.prevJump = false;
  g.prevDown = true;
  g.jumpBuffer = 0;
  g.introTimer = INTRO_TIME;
  g.exitTimer = 0;
  g.flagDrop = 0;
  g.worldClearTimer = g.worldClear ? WORLD_CLEAR_TIME : 0;
  g.sfx.push("start");
}

export function pauseRun(g: RunState): void {
  if (g.status === "playing") g.status = "paused";
}

export function resumeRun(g: RunState): void {
  if (g.status === "paused") {
    g.status = "playing";
    g.prevJump = true;
  }
}

/* --------------------------------- effects -------------------------------- */

function dust(g: RunState, x: number, y: number, count: number, color = "#ffffff"): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI;
    const sp = 30 + Math.random() * 70;
    g.particles.push({
      kind: "dust",
      x: x + (Math.random() - 0.5) * 14,
      y,
      vx: Math.cos(a) * sp * (Math.random() < 0.5 ? -1 : 1),
      vy: -Math.random() * 40 - 10,
      size: 3 + Math.random() * 3,
      color,
      life: 0.3 + Math.random() * 0.2,
      maxLife: 0.5,
      gravity: -60,
      spin: 0,
    });
  }
}

function sparks(g: RunState, x: number, y: number, count: number, color: string, power = 120): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = power * (0.35 + Math.random() * 0.75);
    g.particles.push({
      kind: "spark",
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 40,
      size: 2 + Math.random() * 2.5,
      color,
      life: 0.35 + Math.random() * 0.3,
      maxLife: 0.65,
      gravity: 260,
      spin: 0,
    });
  }
}

function ring(g: RunState, x: number, y: number, color: string, size = 8): void {
  g.particles.push({
    kind: "ring",
    x,
    y,
    vx: 0,
    vy: 0,
    size,
    color,
    life: 0.32,
    maxLife: 0.32,
    gravity: 0,
    spin: 0,
  });
}

function shards(g: RunState, x: number, y: number, color: string, count: number): void {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
    const sp = 120 + Math.random() * 150;
    g.particles.push({
      kind: "shard",
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: 5 + Math.random() * 4,
      color,
      life: 0.55 + Math.random() * 0.25,
      maxLife: 0.8,
      gravity: 1500,
      spin: (Math.random() - 0.5) * 14,
    });
  }
}

function addText(g: RunState, x: number, y: number, text: string, color: string): void {
  if (g.texts.length > 24) g.texts.shift();
  g.texts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
}

function updateEffects(g: RunState, dt: number): void {
  for (let i = g.particles.length - 1; i >= 0; i--) {
    const p = g.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      g.particles.splice(i, 1);
      continue;
    }
    if (p.kind !== "ring") {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.spin += dt * 8;
    }
  }
  for (let i = g.texts.length - 1; i >= 0; i--) {
    const t = g.texts[i];
    t.life -= dt;
    t.y -= 44 * dt;
    if (t.life <= 0) g.texts.splice(i, 1);
  }
  for (let i = g.bumps.length - 1; i >= 0; i--) {
    g.bumps[i].t += dt;
    if (g.bumps[i].t >= 0.22) g.bumps.splice(i, 1);
  }
  for (let i = g.pops.length - 1; i >= 0; i--) {
    const c = g.pops[i];
    c.life -= dt;
    c.vy += 1900 * dt;
    c.y += c.vy * dt;
    if (c.life <= 0) g.pops.splice(i, 1);
  }
  g.shake = Math.max(0, g.shake - dt * 36);
  if (g.comboTimer > 0) {
    g.comboTimer -= dt;
    if (g.comboTimer <= 0) g.combo = 0;
  }
  const p = g.player;
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.landSquash > 0) p.landSquash = Math.max(0, p.landSquash - dt * 5);
  if (p.onGround && Math.abs(p.vx) > 20) p.walkPhase += Math.abs(p.vx) * dt * 0.055;
}

/* --------------------------------- blocks --------------------------------- */

function bumpOffset(g: RunState, tx: number, ty: number): number {
  for (const b of g.bumps) {
    if (b.tx === tx && b.ty === ty) return Math.sin(Math.min(1, b.t / 0.22) * Math.PI) * -7;
  }
  return 0;
}

export { bumpOffset };

function hitBlock(g: RunState, tx: number, ty: number): void {
  const t = tileAtLevel(g.level, tx, ty);
  if (t === T.QCOIN || t === T.QPOWER) {
    g.level.tiles[ty * g.level.cols + tx] = T.USED;
    g.bumps.push({ tx, ty, t: 0 });
    if (t === T.QCOIN) {
      g.pops.push({ x: tx * TILE + TILE / 2, y: ty * TILE - 6, vy: -470, life: 0.55, maxLife: 0.55 });
      addCoin(g, tx * TILE + TILE / 2, ty * TILE - 24);
      sparks(g, tx * TILE + TILE / 2, ty * TILE, 6, "#fde047", 90);
    } else {
      g.items.push({
        x: tx * TILE + 3,
        y: ty * TILE + 4,
        w: 26,
        h: 24,
        vx: 0,
        vy: 0,
        dir: 1,
        state: "emerging",
        targetY: ty * TILE - 24,
      });
      g.sfx.push("powerupAppear");
      ring(g, tx * TILE + TILE / 2, ty * TILE, "#fda4af", 10);
    }
    return;
  }
  if (t === T.BRICK) {
    if (g.player.big) {
      g.level.tiles[ty * g.level.cols + tx] = T.EMPTY;
      shards(g, tx * TILE + TILE / 2, ty * TILE + TILE / 2, "#f59e0b", 7);
      g.score += SCORE.brick;
      g.sfx.push("brick");
      g.shake = Math.max(g.shake, 2.5);
    } else {
      g.bumps.push({ tx, ty, t: 0 });
      g.sfx.push("bump");
    }
    return;
  }
  g.bumps.push({ tx, ty, t: 0 });
  g.sfx.push("bump");
}

function addCoin(g: RunState, x: number, y: number): void {
  g.coins += 1;
  g.score += SCORE.coin;
  addText(g, x, y, `+${SCORE.coin}`, "#fde047");
  g.sfx.push("coin");
  // Every 100 coins gives an extra life.
  if (g.coins > 0 && g.coins % SCORE.extraLifeAt === 0) {
    if (g.lives < MAX_LIVES_CAP) {
      g.lives += 1;
      g.sfx.push("1up");
      addText(g, x, y - 22, "1-UP!", "#4ade80");
    } else {
      g.score += SCORE.life;
      addText(g, x, y - 22, `1-UP +${SCORE.life}`, "#86efac");
    }
  }
}

/* --------------------------------- player --------------------------------- */

function overlapTiles(
  g: RunState,
  x: number,
  y: number,
  w: number,
  h: number
): { tx0: number; ty0: number; tx1: number; ty1: number } {
  return {
    tx0: Math.floor(x / TILE),
    ty0: Math.floor(y / TILE),
    tx1: Math.floor((x + w - 0.001) / TILE),
    ty1: Math.floor((y + h - 0.001) / TILE),
  };
}

function movePlayerX(g: RunState, dx: number): void {
  const p = g.player;
  p.x += dx;
  if (dx === 0) return;
  const { tx0, ty0, tx1, ty1 } = overlapTiles(g, p.x, p.y, p.w, p.h);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (!solidAt(g.level, tx, ty)) continue;
      if (dx > 0) p.x = tx * TILE - p.w;
      else p.x = (tx + 1) * TILE;
      p.vx = 0;
      return;
    }
  }
  if (p.x < 0) {
    p.x = 0;
    p.vx = 0;
  }
}

function movePlayerY(g: RunState, dy: number): void {
  const p = g.player;
  const prevBottom = p.y + p.h;
  p.y += dy;
  p.onGround = false;
  if (dy > 0) {
    const { tx0, ty0, tx1, ty1 } = overlapTiles(g, p.x, p.y, p.w, p.h);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = tileAtLevel(g.level, tx, ty);
        if (solidAt(g.level, tx, ty)) {
          p.y = ty * TILE - p.h;
          p.vy = 0;
          p.onGround = true;
          return;
        }
        if (t === T.PLATFORM && prevBottom <= ty * TILE + 0.6) {
          p.y = ty * TILE - p.h;
          p.vy = 0;
          p.onGround = true;
          return;
        }
      }
    }
  } else if (dy < 0) {
    const { tx0, ty0, tx1, ty1 } = overlapTiles(g, p.x, p.y, p.w, p.h);
    let hitTx = -1;
    let hitTy = -1;
    let bestDist = Infinity;
    const cx = p.x + p.w / 2;
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (!solidAt(g.level, tx, ty)) continue;
        const dist = Math.abs(tx * TILE + TILE / 2 - cx);
        if (dist < bestDist) {
          bestDist = dist;
          hitTx = tx;
          hitTy = ty;
        }
      }
    }
    if (hitTx >= 0) {
      p.y = (hitTy + 1) * TILE;
      p.vy = 0;
      hitBlock(g, hitTx, hitTy);
    }
  }
}

function touchSpikes(g: RunState): void {
  const p = g.player;
  const { tx0, ty0, tx1, ty1 } = overlapTiles(g, p.x + 3, p.y + 2, p.w - 6, p.h - 4);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (tileAtLevel(g.level, tx, ty) === T.SPIKES) {
        hurtPlayer(g, tx * TILE + TILE / 2);
        return;
      }
    }
  }
}

function growPlayer(g: RunState): void {
  const p = g.player;
  if (p.big) return;
  p.big = true;
  p.y -= PLAYER_BIG.h - PLAYER_SMALL.h;
  p.w = PLAYER_BIG.w;
  p.h = PLAYER_BIG.h;
  // If the head now sits in a block, keep the feet where they are.
  const { tx0, ty0, tx1, ty1 } = overlapTiles(g, p.x, p.y, p.w, p.h);
  let stuck = false;
  for (let ty = ty0; ty <= ty1 && !stuck; ty++) for (let tx = tx0; tx <= tx1 && !stuck; tx++) if (solidAt(g.level, tx, ty)) stuck = true;
  if (stuck) p.y += PLAYER_BIG.h - PLAYER_SMALL.h;
  p.invuln = Math.max(p.invuln, 0.8);
  g.score += SCORE.berry;
  addText(g, p.x + p.w / 2, p.y - 6, "SUPER!", "#fb7185");
  sparks(g, p.x + p.w / 2, p.y + p.h / 2, 14, "#fda4af", 150);
  ring(g, p.x + p.w / 2, p.y + p.h / 2, "#fb7185", 14);
  g.sfx.push("powerup");
}

function killPlayer(g: RunState, reason: string): void {
  const p = g.player;
  if (p.dead) return;
  p.dead = true;
  p.deadTimer = 1.25;
  p.vy = -470;
  p.vx = 0;
  g.lives = Math.max(0, g.lives - 1);
  g.failReason = reason;
  g.combo = 0;
  g.comboTimer = 0;
  g.sfx.push("die");
}

function hurtPlayer(g: RunState, sourceX: number): void {
  const p = g.player;
  if (p.dead || p.invuln > 0 || g.status !== "playing") return;
  g.hitsTaken += 1;
  if (p.big) {
    p.big = false;
    p.y += PLAYER_BIG.h - PLAYER_SMALL.h;
    p.w = PLAYER_SMALL.w;
    p.h = PLAYER_SMALL.h;
    p.invuln = 1.8;
    // Easy mode: Pip shrinks but is not thrown back.
    if (g.difficulty === "normal") {
      p.vx = (p.x + p.w / 2 < sourceX ? -1 : 1) * PHYS.hurtKnock;
      p.vy = -320;
      p.onGround = false;
    }
    g.combo = 0;
    addText(g, p.x + p.w / 2, p.y - 6, "Ouch!", "#fca5a5");
    sparks(g, p.x + p.w / 2, p.y + p.h / 2, 8, "#fca5a5", 110);
    g.sfx.push("hurt");
  } else {
    p.vx = (p.x + p.w / 2 < sourceX ? -1 : 1) * 150;
    killPlayer(g, "Hit by an enemy");
  }
}

function resetEnemies(g: RunState): void {
  for (const e of g.enemies) {
    e.x = e.spawnX;
    e.y = e.spawnY;
    e.vx = 0;
    e.vy = 0;
    e.dir = e.spawnDir;
    e.onGround = false;
    e.state = "alive";
    e.timer = e.kind === "hopper" ? 0.7 : 0.4;
    e.t = (e.spawnX / TILE) * 0.63;
    e.hurt = 0;
    e.hp = e.maxHp;
    e.jumpTimer = 1.2;
  }
  g.bossDefeated = false;
}

function respawn(g: RunState): void {
  const p = g.player;
  p.dead = false;
  p.big = false;
  p.w = PLAYER_SMALL.w;
  p.h = PLAYER_SMALL.h;
  p.x = g.spawnX - p.w / 2;
  p.y = g.spawnY - p.h;
  p.vx = 0;
  p.vy = 0;
  p.facing = 1;
  p.onGround = true;
  p.invuln = 2.2;
  p.coyote = 0;
  g.timeLeft = g.timeLimit;
  g.jumpBuffer = 0;
  g.prevJump = true;
  g.prevDown = true;
  g.combo = 0;
  g.comboTimer = 0;
  g.items.length = 0;
  g.pops.length = 0;
  g.bumps.length = 0;
  g.particles.length = 0;
  resetEnemies(g);
  g.cameraX = clamp(p.x + p.w / 2 - VIEW_W * 0.35, 0, Math.max(0, g.level.width - VIEW_W));
}

/* --------------------------------- enemies -------------------------------- */

function enemyMoveX(g: RunState, e: EnemyState, dx: number): boolean {
  if (dx === 0) return false;
  e.x += dx;
  const half = e.w / 2;
  const top = Math.floor((e.y - e.h) / TILE);
  const bottom = Math.floor((e.y - 0.01) / TILE);
  if (dx > 0) {
    const tx = Math.floor((e.x + half - 0.001) / TILE);
    for (let ty = top; ty <= bottom; ty++) {
      if (solidAt(g.level, tx, ty)) {
        e.x = tx * TILE - half;
        e.vx = 0;
        return true;
      }
    }
  } else {
    const tx = Math.floor((e.x - half + 0.001) / TILE);
    for (let ty = top; ty <= bottom; ty++) {
      if (solidAt(g.level, tx, ty)) {
        e.x = (tx + 1) * TILE + half;
        e.vx = 0;
        return true;
      }
    }
  }
  return false;
}

function enemyMoveY(g: RunState, e: EnemyState, dy: number): boolean {
  const prevBottom = e.y;
  e.y += dy;
  e.onGround = false;
  const left = Math.floor((e.x - e.w / 2 + 0.001) / TILE);
  const right = Math.floor((e.x + e.w / 2 - 0.001) / TILE);
  if (dy >= 0) {
    const ty = Math.floor((e.y - 0.001) / TILE);
    for (let tx = left; tx <= right; tx++) {
      const t = tileAtLevel(g.level, tx, ty);
      if (solidAt(g.level, tx, ty) || (t === T.PLATFORM && prevBottom <= ty * TILE + 0.6)) {
        e.y = ty * TILE;
        e.vy = 0;
        e.onGround = true;
        return true;
      }
    }
  } else {
    const ty = Math.floor((e.y - e.h) / TILE);
    for (let tx = left; tx <= right; tx++) {
      if (solidAt(g.level, tx, ty)) {
        e.y = (ty + 1) * TILE + e.h;
        e.vy = 0;
        return true;
      }
    }
  }
  return false;
}

function hasFloorAhead(g: RunState, e: EnemyState): boolean {
  const px = e.x + e.dir * (e.w / 2 + 5);
  const py = e.y + 5;
  return supportAt(g.level, Math.floor(px / TILE), Math.floor(py / TILE));
}

function updateEnemies(g: RunState, dt: number): void {
  const p = g.player;
  for (const e of g.enemies) {
    if (e.state === "squashed") {
      e.timer -= dt;
      if (e.timer <= 0) e.state = "dead";
      continue;
    }
    if (e.state === "dead") continue;

    if (e.kind === "flyer") {
      e.t += dt;
      e.x = e.spawnX + Math.sin(e.t * 1.25 + e.phase) * e.range;
      e.y = e.spawnY + Math.sin(e.t * 2.5) * e.amp;
      continue;
    }

    if (e.kind === "boss") {
      updateBoss(g, e, dt, p);
      continue;
    }

    const wasGround = e.onGround;
    e.timer -= dt;
    e.vy = Math.min(PHYS.maxFall, e.vy + PHYS.gravity * dt);

    if (e.kind === "hopper") {
      if (e.onGround) {
        if (e.timer <= 0) {
          e.dir = p.x + p.w / 2 >= e.x ? 1 : -1;
          e.vx = e.dir * ENEMY_SPEED.hopperHop;
          e.vy = ENEMY_SPEED.hopperJump;
          e.onGround = false;
        } else {
          e.vx = 0;
        }
      }
      enemyMoveX(g, e, e.vx * dt);
      enemyMoveY(g, e, e.vy * dt);
      if (e.onGround && !wasGround) e.timer = 0.75;
      if (e.onGround && e.vx !== 0 && !hasFloorAhead(g, e)) {
        e.dir = -e.dir;
      }
      continue;
    }

    e.vx = e.dir * (e.kind === "spiky" ? ENEMY_SPEED.spiky : ENEMY_SPEED.walker);
    if (enemyMoveX(g, e, e.vx * dt)) e.dir = -e.dir;
    enemyMoveY(g, e, e.vy * dt);
    if (e.onGround && !hasFloorAhead(g, e)) e.dir = -e.dir;
  }
}

function updateBoss(g: RunState, b: EnemyState, dt: number, p: PlayerState): void {
  if (b.hurt > 0) b.hurt = Math.max(0, b.hurt - dt);
  const wasGround = b.onGround;
  b.jumpTimer -= dt;
  if (b.onGround) {
    b.vx = 0;
    if (b.jumpTimer <= 0 && !p.dead) {
      const dir = p.x + p.w / 2 >= b.x ? 1 : -1;
      const phase = 1 - b.hp / Math.max(1, b.maxHp);
      b.vx = dir * (152 + phase * 58);
      b.vy = -715 - phase * 25;
      b.onGround = false;
      b.jumpTimer = 1.42 - phase * 0.22;
      g.sfx.push("bossJump");
      dust(g, b.x, b.y, 8, "#d6d3d1");
    }
  }
  b.vy = Math.min(PHYS.maxFall, b.vy + PHYS.gravity * dt);
  enemyMoveX(g, b, b.vx * dt);
  enemyMoveY(g, b, b.vy * dt);
  if (b.x < b.arenaLeft) {
    b.x = b.arenaLeft;
    b.vx = 0;
  } else if (b.x > b.arenaRight) {
    b.x = b.arenaRight;
    b.vx = 0;
  }
  if (b.onGround && !wasGround) {
    g.shake = Math.max(g.shake, 6);
    dust(g, b.x - 20, b.y, 5, "#e7e5e4");
    dust(g, b.x + 20, b.y, 5, "#e7e5e4");
  }
}

function stompEnemy(g: RunState, e: EnemyState, input: Input): void {
  const p = g.player;
  e.state = "squashed";
  e.timer = 0.45;
  e.vx = 0;
  g.combo = Math.min(5, g.combo + 1);
  g.comboTimer = 2.6;
  const pts = SCORE.stomp * Math.min(4, g.combo);
  g.score += pts;
  g.enemiesDefeated += 1;
  addText(g, e.x, e.y - e.h - 8, g.combo > 1 ? `+${pts}  x${Math.min(4, g.combo)}` : `+${pts}`, "#c4b5fd");
  sparks(g, e.x, e.y - e.h / 2, 8, "#ddd6fe", 110);
  ring(g, e.x, e.y - e.h / 2, "#ffffff", 12);
  p.y = e.y - e.h - p.h;
  p.vy = input.jump ? PHYS.stompHold : PHYS.stompBounce;
  p.onGround = false;
  p.coyote = 0;
  g.shake = Math.max(g.shake, 3);
  g.sfx.push("stomp");
}

function hurtBoss(g: RunState, b: EnemyState, input: Input): void {
  const p = g.player;
  b.hp -= 1;
  b.hurt = 0.95;
  p.y = b.y - b.h - p.h;
  p.vy = input.jump ? PHYS.bossBounceHold : PHYS.bossBounce;
  p.onGround = false;
  p.coyote = 0;
  if (b.hp <= 0) {
    b.hp = 0;
    b.state = "dead";
    b.vx = 0;
    g.bossDefeated = true;
    g.score += SCORE.bossDown;
    g.sfx.push("bossDown");
    g.shake = 15;
    addText(g, b.x, b.y - b.h - 16, "BOSS DOWN!", "#fde047");
    sparks(g, b.x, b.y - b.h / 2, 26, "#fbbf24", 260);
    sparks(g, b.x, b.y - b.h / 2, 18, "#f472b6", 200);
    ring(g, b.x, b.y - b.h / 2, "#fde047", 30);
    shards(g, b.x, b.y - b.h / 2, "#64748b", 8);
  } else {
    g.score += SCORE.bossHit;
    g.sfx.push("bossHit");
    g.shake = 9;
    addText(g, b.x, b.y - b.h - 14, b.hp === 1 ? "ONE MORE HIT!" : "BOSS HIT!", "#fca5a5");
    sparks(g, b.x, b.y - b.h, 14, "#fca5a5", 180);
    ring(g, b.x, b.y - b.h / 2, "#ffffff", 18);
  }
}

/* --------------------------------- items ---------------------------------- */

function updateItems(g: RunState, dt: number): void {
  const p = g.player;
  for (let i = g.items.length - 1; i >= 0; i--) {
    const it = g.items[i];
    if (it.state === "emerging") {
      it.y -= 86 * dt;
      if (it.y <= it.targetY) {
        it.y = it.targetY;
        it.state = "active";
        it.vx = it.dir * ENEMY_SPEED.berry;
      }
    } else {
      it.vy = Math.min(PHYS.maxFall, it.vy + PHYS.gravity * dt);
      // Horizontal move with wall turn.
      const prevX = it.x;
      it.x += it.vx * dt;
      const ty0 = Math.floor(it.y / TILE);
      const ty1 = Math.floor((it.y + it.h - 0.001) / TILE);
      if (it.vx > 0) {
        const tx = Math.floor((it.x + it.w - 0.001) / TILE);
        for (let ty = ty0; ty <= ty1; ty++) {
          if (solidAt(g.level, tx, ty)) {
            it.x = tx * TILE - it.w;
            it.dir = -1;
            it.vx = it.dir * ENEMY_SPEED.berry;
            break;
          }
        }
      } else {
        const tx = Math.floor(it.x / TILE);
        for (let ty = ty0; ty <= ty1; ty++) {
          if (solidAt(g.level, tx, ty)) {
            it.x = (tx + 1) * TILE;
            it.dir = 1;
            it.vx = it.dir * ENEMY_SPEED.berry;
            break;
          }
        }
      }
      if (it.x === prevX) {
        /* No movement needed; the next frames handle gravity. */
      }
      // Vertical move onto solid tiles and platforms.
      const prevBottom = it.y + it.h;
      it.y += it.vy * dt;
      if (it.vy >= 0) {
        const left = Math.floor(it.x / TILE);
        const right = Math.floor((it.x + it.w - 0.001) / TILE);
        const ty = Math.floor((it.y + it.h - 0.001) / TILE);
        let landed = false;
        for (let tx = left; tx <= right; tx++) {
          const t = tileAtLevel(g.level, tx, ty);
          if (solidAt(g.level, tx, ty) || (t === T.PLATFORM && prevBottom <= ty * TILE + 0.6)) {
            it.y = ty * TILE - it.h;
            it.vy = 0;
            landed = true;
            break;
          }
        }
        if (!landed) {
          /* Keep falling. */
        }
      } else {
        const ty = Math.floor(it.y / TILE);
        const left = Math.floor(it.x / TILE);
        const right = Math.floor((it.x + it.w - 0.001) / TILE);
        for (let tx = left; tx <= right; tx++) {
          if (solidAt(g.level, tx, ty)) {
            it.y = (ty + 1) * TILE;
            it.vy = 0;
            break;
          }
        }
      }
    }

    if (it.y > g.level.height + 80) {
      g.items.splice(i, 1);
      continue;
    }

    if (!p.dead && boxesOverlap(p.x, p.y, p.w, p.h, it.x, it.y, it.w, it.h)) {
      g.items.splice(i, 1);
      if (!p.big) growPlayer(g);
      else {
        g.score += SCORE.berry;
        addText(g, p.x + p.w / 2, p.y - 6, `+${SCORE.berry}`, "#fda4af");
        sparks(g, it.x + it.w / 2, it.y + it.h / 2, 10, "#fda4af", 130);
        g.sfx.push("powerup");
      }
    }
  }
}

/* -------------------------------- pickups --------------------------------- */

function collectCoins(g: RunState): void {
  const p = g.player;
  if (p.dead) return;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  for (const c of g.coinsState) {
    if (c.taken) continue;
    if (Math.abs(c.x - cx) < p.w / 2 + 10 && Math.abs(c.y - cy) < p.h / 2 + 10) {
      c.taken = true;
      addCoin(g, c.x, c.y - 12);
      sparks(g, c.x, c.y, 5, "#fde047", 80);
    }
  }
  for (const c of g.bigCoinsState) {
    if (c.taken) continue;
    if (Math.abs(c.x - cx) < p.w / 2 + 12 && Math.abs(c.y - cy) < p.h / 2 + 14) {
      c.taken = true;
      g.bigCoins += 1;
      g.score += SCORE.bigCoin;
      addText(g, c.x, c.y - 16, `+${SCORE.bigCoin} STAR COIN!`, "#fde047");
      sparks(g, c.x, c.y, 14, "#fde047", 150);
      ring(g, c.x, c.y, "#ffffff", 16);
      g.sfx.push("starCoin");
    }
  }
}

/** Gems give points. Extra life hearts give one more life, or points at the cap. */
function collectPickups(g: RunState): void {
  const p = g.player;
  if (p.dead) return;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  for (const pk of g.pickupsState) {
    if (pk.taken) continue;
    if (Math.abs(pk.x - cx) < p.w / 2 + 14 && Math.abs(pk.y - cy) < p.h / 2 + 16) {
      pk.taken = true;
      if (pk.kind === "life") {
        ring(g, pk.x, pk.y, "#86efac", 16);
        sparks(g, pk.x, pk.y, 14, "#4ade80", 140);
        if (g.lives < MAX_LIVES_CAP) {
          g.lives += 1;
          g.sfx.push("1up");
          addText(g, pk.x, pk.y - 18, "1-UP!", "#4ade80");
        } else {
          g.score += SCORE.life;
          g.sfx.push("powerup");
          addText(g, pk.x, pk.y - 18, `+${SCORE.life}`, "#86efac");
        }
      } else {
        const gem = GEMS[pk.kind];
        g.gems += 1;
        g.score += gem.score;
        addText(g, pk.x, pk.y - 18, `+${gem.score}`, gem.color);
        sparks(g, pk.x, pk.y, 12, gem.color, 140);
        ring(g, pk.x, pk.y, "#ffffff", 12);
        g.sfx.push(pk.kind === "diamond" ? "diamond" : "gem");
      }
    }
  }
}

function checkCheckpoints(g: RunState): void {
  const p = g.player;
  if (p.dead) return;
  for (const cp of g.checkpoints) {
    if (cp.taken) continue;
    if (p.x + p.w > cp.x && p.y + p.h > cp.y - 200) {
      cp.taken = true;
      g.spawnX = cp.x;
      g.spawnY = cp.y;
      g.sfx.push("checkpoint");
      addText(g, cp.x, cp.y - 90, "Checkpoint", "#7dd3fc");
      sparks(g, cp.x, cp.y - 60, 12, "#7dd3fc", 120);
    }
  }
}

/* -------------------------------- collisions ------------------------------- */

function collideEnemies(g: RunState, input: Input, prevBottom: number): void {
  const p = g.player;
  if (p.dead) return;

  for (const e of g.enemies) {
    if (e.state !== "alive") continue;
    const b = enemyBox(e);
    if (!boxesOverlap(p.x, p.y, p.w, p.h, b.x, b.y, b.w, b.h)) continue;

    if (e.kind === "boss") {
      if (e.hurt > 0) continue;
      const fromTop = p.vy > 0 && prevBottom <= b.y + 14;
      if (fromTop) hurtBoss(g, e, input);
      else hurtPlayer(g, e.x);
      if (p.dead) return;
      continue;
    }

    const fromTop = p.vy > 0 && prevBottom <= b.y + 10;
    if (e.kind !== "spiky" && fromTop) {
      stompEnemy(g, e, input);
    } else {
      hurtPlayer(g, e.x);
      if (p.dead) return;
    }
  }
}

/* --------------------------------- flow ----------------------------------- */

function clearLevel(g: RunState): void {
  const level = g.level;
  const meta = levelMeta(level.id);
  const base = SCORE.clear;
  const timeBonus = Math.floor(g.timeLeft) * SCORE.timeBonus;
  const coinBonus = g.coins * SCORE.coinBonus;
  g.score += base + timeBonus + coinBonus;
  const timeBeat = g.time <= level.parTime;
  const coinGoal = g.coins >= Math.ceil(level.coinTotal * 0.7);
  const stars = 1 + Number(timeBeat) + Number(coinGoal);
  const won = g.mode === "campaign" && level.id === CASTLE_LEVEL;
  g.status = won ? "victory" : "clear";
  g.lastClear = {
    levelId: level.id,
    levelName: level.name,
    bossName: level.boss ? level.bossName : "",
    time: g.time,
    timeLeft: g.timeLeft,
    timeBonus,
    coinBonus,
    base,
    score: g.score,
    stars: g.mode === "campaign" ? stars : 0,
    timeBeat,
    coinGoal,
    coins: g.coins,
    coinTotal: level.coinTotal,
    hitsTaken: g.hitsTaken,
    enemiesDefeated: g.enemiesDefeated,
    bossDefeated: g.bossDefeated,
    nextLevel: level.bonus ? null : level.id < STANDARD_LEVELS ? level.id + 1 : level.id === STANDARD_LEVELS ? CASTLE_LEVEL : null,
    won,
    bigCoin: g.bigCoins > 0,
  };
  g.sfx.push(won ? "victory" : "clear");
  sparks(g, g.player.x + g.player.w / 2, g.player.y + g.player.h / 2, 22, "#fde047", 200);
  ring(g, g.player.x + g.player.w / 2, g.player.y + g.player.h / 2, "#ffffff", 22);
  // Mario-style exit: Pip runs to the right and leaves the screen.
  const p = g.player;
  p.vx = 0;
  p.facing = 1;
  p.invuln = 0;
  g.exitTimer = EXIT_MAX_TIME;
  g.flagDrop = 0;
}

/** Plays the flag-exit run after a clear. Pip moves on his own and the camera holds still. */
function updateExit(g: RunState, dt: number): void {
  const p = g.player;
  g.exitTimer = Math.max(0, g.exitTimer - dt);
  updateEffects(g, dt);
  // The flag slides down the pole as Pip runs away.
  g.flagDrop = Math.min(1, g.flagDrop + dt / 0.4);
  p.facing = 1;
  p.invuln = 0;
  p.vx = Math.min(EXIT_SPEED, p.vx + 1400 * dt);
  const wasGround = p.onGround;
  p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.gravity * dt);
  movePlayerX(g, p.vx * dt);
  movePlayerY(g, p.vy * dt);
  if (p.onGround && !wasGround) {
    p.landSquash = 1;
    dust(g, p.x + p.w / 2, p.y + p.h, 4);
  }
  // End when Pip has reached the right edge of the screen or of the level and
  // has landed on the floor. A jump into the flag must touch down first.
  const elapsed = EXIT_MAX_TIME - g.exitTimer;
  const atRightEdge = p.x + p.w >= g.cameraX + VIEW_W - 0.5 || p.x + p.w >= g.level.width - 0.5;
  if ((elapsed >= EXIT_MIN_TIME && atRightEdge && p.onGround) || g.exitTimer <= 0) g.exitTimer = 0;
}

/** Runs behind the result popup: particles settle and the flag rises again. */
function updateAfterClear(g: RunState, dt: number): void {
  updateEffects(g, dt);
  g.flagDrop = Math.max(0, g.flagDrop - dt / 0.55);
}

/**
 * Moves Pip into a sub-level (a hidden bonus room or a warp zone) and saves the
 * main level for the way back. returnTx/returnTy is the pipe in the main level
 * where he comes out, or -1 for a bonus room (its exit pipe names the target).
 */
function enterSubLevel(g: RunState, toLevel: number, returnTx: number, returnTy: number): void {
  if (g.parent) return;
  const src = getLevel(toLevel);
  g.parent = {
    levelId: g.levelId,
    level: g.level,
    enemies: g.enemies,
    items: g.items,
    coinsState: g.coinsState,
    bigCoinsState: g.bigCoinsState,
    pickupsState: g.pickupsState,
    checkpoints: g.checkpoints,
    spawnX: g.spawnX,
    spawnY: g.spawnY,
    bossDefeated: g.bossDefeated,
    returnTx,
    returnTy,
  };
  g.level = { ...src, tiles: src.tiles.slice() };
  g.levelId = src.id;
  g.bonusId = src.bonus ? src.id : 0;
  g.enemies = [];
  g.items = [];
  g.coinsState = src.coins.map((c) => ({ x: c.x, y: c.y, taken: false }));
  g.bigCoinsState = src.bigCoins.map((c) => ({ x: c.x, y: c.y, taken: false }));
  g.pickupsState = src.pickups.map((pk) => ({ kind: pk.kind, x: pk.x, y: pk.y, taken: false }));
  g.checkpoints = [];
  g.bumps = [];
  g.pops = [];
  g.bossDefeated = false;
  g.spawnX = src.startX;
  g.spawnY = src.startY;
  const p = g.player;
  p.x = src.startX - p.w / 2;
  p.y = src.startY - p.h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  p.coyote = PHYS.coyote;
  p.dead = false;
  g.jumpBuffer = 0;
  g.cameraX = clamp(p.x + p.w / 2 - VIEW_W * 0.4, 0, Math.max(0, g.level.width - VIEW_W));
  ring(g, p.x + p.w / 2, p.y + p.h / 2, "#fde047", 24);
  sparks(g, p.x + p.w / 2, p.y + p.h / 2, 16, "#fde047", 170);
  addText(g, p.x + p.w / 2, p.y - 8, src.warpZone ? "WARP ZONE!" : "BONUS ROOM!", "#fde047");
  g.sfx.push("warp");
}

/**
 * Takes the return pipe of a bonus room or warp zone back to the saved main
 * level, on top of the pipe named by the entry warp (or by the bonus exit pipe).
 */
function exitSubLevel(g: RunState, wp: WarpSpawn): boolean {
  const par = g.parent;
  if (!par) return false;
  const keepTime = g.timeLeft;
  g.level = par.level;
  g.levelId = par.levelId;
  g.enemies = par.enemies;
  g.items = par.items;
  g.coinsState = par.coinsState;
  g.bigCoinsState = par.bigCoinsState;
  g.pickupsState = par.pickupsState;
  g.checkpoints = par.checkpoints;
  g.spawnX = par.spawnX;
  g.spawnY = par.spawnY;
  g.bossDefeated = par.bossDefeated;
  g.parent = null;
  g.bonusId = 0;
  g.timeLeft = keepTime;
  g.bumps = [];
  g.pops = [];
  const p = g.player;
  const outTx = par.returnTx >= 0 ? par.returnTx : wp.toTx;
  const outTy = par.returnTy >= 0 ? par.returnTy : wp.toTy;
  p.x = (outTx + 1) * TILE - p.w / 2;
  p.y = outTy * TILE - p.h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  p.coyote = PHYS.coyote;
  p.dead = false;
  g.jumpBuffer = 0;
  g.cameraX = clamp(p.x + p.w / 2 - VIEW_W * 0.4, 0, Math.max(0, g.level.width - VIEW_W));
  ring(g, p.x + p.w / 2, p.y + p.h / 2, "#ffffff", 16);
  sparks(g, p.x + p.w / 2, p.y + p.h / 2, 10, "#7dd3fc", 140);
  addText(g, p.x + p.w / 2, p.y - 8, "WARP!", "#7dd3fc");
  g.sfx.push("warp");
  return true;
}

/** True when Pip stands on the rim of a warp pipe and presses Down. */
function tryWarp(g: RunState): boolean {
  const p = g.player;
  if (!p.onGround) return false;
  const feet = p.y + p.h;
  const cx = p.x + p.w / 2;
  for (const wp of g.level.warps) {
    if (Math.abs(feet - wp.fromTy * TILE) > 2) continue;
    const left = wp.fromTx * TILE + 2;
    const right = (wp.fromTx + 2) * TILE - 2;
    if (cx < left || cx > right) continue;
    ring(g, cx, p.y + p.h / 2, "#ffffff", 16);
    sparks(g, cx, p.y + p.h / 2, 10, "#7dd3fc", 140);
    // A pipe that leads to a hidden bonus room or a warp zone.
    if (wp.toLevel !== undefined && wp.toLevel > 0) {
      enterSubLevel(g, wp.toLevel, wp.toTx, wp.toTy);
      return true;
    }
    // The return pipe inside a bonus room or warp zone: go back to the main level.
    if (wp.toLevel === -1) return exitSubLevel(g, wp);
    // Plain same-level warp: pop out on top of the exit pipe.
    p.x = (wp.toTx + 1) * TILE - p.w / 2;
    p.y = wp.toTy * TILE - p.h;
    p.vx = 0;
    p.vy = 0;
    p.onGround = true;
    p.coyote = PHYS.coyote;
    p.dead = false;
    g.jumpBuffer = 0;
    g.cameraX = clamp(p.x + p.w / 2 - VIEW_W * 0.4, 0, Math.max(0, g.level.width - VIEW_W));
    ring(g, p.x + p.w / 2, p.y + p.h / 2, "#ffffff", 16);
    sparks(g, p.x + p.w / 2, p.y + p.h / 2, 10, "#7dd3fc", 140);
    addText(g, p.x + p.w / 2, p.y - 8, "WARP!", "#7dd3fc");
    g.sfx.push("warp");
    return true;
  }
  return false;
}

function touchGoal(g: RunState): void {
  const p = g.player;
  if (p.dead) return;
  const level = g.level;
  if (level.boss && !g.bossDefeated) return;
  if (p.x + p.w > level.goalX - 12 && p.x < level.goalX + 12 && p.y + p.h > level.goalBaseY - 10 * TILE) {
    clearLevel(g);
  }
}

export function updateRun(g: RunState, dtRaw: number, input: Input = NO_INPUT): void {
  const dt = clamp(Number.isFinite(dtRaw) ? dtRaw : 0, 0.001, DT_MAX);
  if (g.status !== "playing") {
    if (g.status === "clear" || g.status === "victory") {
      if (g.exitTimer > 0) updateExit(g, dt);
      else updateAfterClear(g, dt);
    }
    return;
  }
  g.time += dt;
  updateEffects(g, dt);

  const p = g.player;
  if (p.dead) {
    p.deadTimer -= dt;
    p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.gravity * 0.8 * dt);
    p.y += p.vy * dt;
    if (p.deadTimer <= 0) {
      if (g.lives <= 0) {
        g.status = "game-over";
        g.sfx.push("gameover");
      } else {
        respawn(g);
      }
    }
    return;
  }

  g.timeLeft -= dt;
  if (g.timeLeft <= 0) {
    g.timeLeft = 0;
    killPlayer(g, "Time up!");
    return;
  }

  /* ------------------------------- input -------------------------------- */

  if (input.jump && !g.prevJump) g.jumpBuffer = PHYS.buffer;
  g.prevJump = input.jump;
  const down = input.down === true;
  g.jumpBuffer = Math.max(0, g.jumpBuffer - dt);

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const accel = p.onGround ? PHYS.runAccel : PHYS.airAccel;
  if (dir !== 0) {
    p.facing = dir > 0 ? 1 : -1;
    const cap = PHYS.runSpeed;
    if (Math.abs(p.vx) <= cap || Math.sign(p.vx) !== dir) {
      p.vx = clamp(p.vx + dir * accel * dt, -cap, cap);
    } else {
      // Over the cap (after a knockback): ease back toward it.
      p.vx -= dir * PHYS.friction * 0.4 * dt;
    }
  } else {
    const f = (p.onGround ? PHYS.friction : PHYS.airAccel * 0.4) * dt;
    if (Math.abs(p.vx) <= f) p.vx = 0;
    else p.vx -= Math.sign(p.vx) * f;
  }

  /* -------------------------------- jump -------------------------------- */

  if (p.onGround) p.coyote = PHYS.coyote;
  else p.coyote = Math.max(0, p.coyote - dt);

  if (g.jumpBuffer > 0 && p.coyote > 0) {
    g.jumpBuffer = 0;
    p.coyote = 0;
    p.vy = PHYS.jumpVel;
    p.onGround = false;
    p.landSquash = 0;
    dust(g, p.x + p.w / 2, p.y + p.h, 5);
    g.sfx.push("jump");
  }
  if (!input.jump && p.vy < -PHYS.jumpCut) p.vy = -PHYS.jumpCut;

  /* ------------------------------- motion ------------------------------- */

  const wasGround = p.onGround;
  const wasVy = p.vy;
  const prevBottom = p.y + p.h;

  p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.gravity * dt);
  movePlayerX(g, p.vx * dt);
  movePlayerY(g, p.vy * dt);

  if (p.onGround && !wasGround) {
    if (wasVy > 420) {
      dust(g, p.x + p.w / 2, p.y + p.h, 6);
      if (g.combo > 0) {
        g.combo = 0;
        g.comboTimer = 0;
      }
    }
    p.landSquash = 1;
  }

  if (p.y > g.level.height + 56) {
    killPlayer(g, "Fell into a pit");
    return;
  }

  // Warp pipes: press Down while standing on a marked pipe rim.
  if (down && !g.prevDown) tryWarp(g);
  g.prevDown = down;

  // Stomps and side hits use the bottom position before this frame's move.
  updateEnemies(g, dt);
  collideEnemies(g, input, prevBottom);
  if (p.dead || g.status !== "playing") return;

  touchSpikes(g);
  if (p.dead || g.status !== "playing") return;

  collectCoins(g);
  collectPickups(g);
  updateItems(g, dt);
  checkCheckpoints(g);
  touchGoal(g);
  if (g.status !== "playing") return;

  /* ------------------------------- camera ------------------------------- */

  const speedLead = clamp(p.vx * 0.16, -60, 70);
  const target = clamp(p.x + p.w / 2 - VIEW_W * 0.4 + speedLead, 0, Math.max(0, g.level.width - VIEW_W));
  g.cameraX += (target - g.cameraX) * Math.min(1, dt * 8);
}

export function snapshotHud(g: RunState): HudState {
  const level = g.level;
  const boss = g.enemies.find((e) => e.kind === "boss");
  const p = g.player;
  return {
    mode: g.mode,
    levelId: g.levelId,
    bonusId: g.bonusId,
    warpZone: level.warpZone === true,
    levelName: level.name,
    world: level.world,
    indexInWorld: level.index,
    status: g.status,
    score: g.score,
    coins: g.coins,
    coinTotal: level.coinTotal,
    lives: g.lives,
    time: g.time,
    timeLeft: g.timeLeft,
    timeLimit: level.timeLimit,
    parTime: level.parTime,
    big: p.big,
    combo: g.combo,
    bossName: level.boss ? level.bossName : "",
    bossHp: boss ? boss.hp : 0,
    bossMaxHp: boss ? boss.maxHp : 0,
    bossDefeated: g.bossDefeated,
    checkpointReached: g.spawnX !== level.startX,
    dead: p.dead,
    lastClear: g.lastClear,
    failReason: g.failReason,
    enemiesDefeated: g.enemiesDefeated,
    hitsTaken: g.hitsTaken,
    progressPct: clamp((p.x + p.w / 2) / Math.max(1, level.goalX), 0, 1),
    introTimer: g.introTimer,
    exitTimer: g.exitTimer,
    difficulty: g.difficulty,
    bigCoins: g.bigCoins,
    bigCoinTotal: g.bigCoinsState.length,
    gems: g.gems,
    gemTotal: g.pickupsState.filter((pk) => pk.kind !== "life").length,
  };
}

/** Mode and world helpers used by the UI. */
export function modeName(id: ModeId): string {
  return MODES_BY_ID[id]?.name ?? id;
}

export function worldCount(): number {
  return WORLD_COUNT;
}

export function visibleRange(g: RunState): { x0: number; x1: number } {
  const x0 = Math.max(0, Math.floor(g.cameraX / TILE) - 1);
  const x1 = Math.min(g.level.cols - 1, Math.ceil((g.cameraX + VIEW_W) / TILE) + 1);
  return { x0, x1 };
}

export function groundHeight(): number {
  return VIEW_H;
}
