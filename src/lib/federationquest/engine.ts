/**
 * Federation Quest — game engine. Pure logic: player physics, tile collision,
 * enemies, pulse shots, pickups, lives, level clear and the leader reward.
 * No DOM and no React here.
 */

import {
  BEAM_STYLE,
  BOSSES,
  ENEMY_SPEED,
  FINALE_LEVEL,
  LEVEL_COUNT,
  MAX_LIVES,
  MAX_LIVES_CAP,
  PHYS,
  PLANET_LEVELS,
  PLAYER,
  SCORE,
  SHOT,
  T,
  TILE,
  VIEW_W,
  WEAPONS,
  componentForLevel,
  levelMeta,
  type BeamKind,
  type BossKind,
  type EnemyKind,
  type WeaponKind,
} from "./content";
import {
  getLevel,
  getSubLevel,
  solidAt,
  supportAt,
  tileAtLevel,
  type CoreSpawn,
  type EnemySpawn,
  type LevelData,
  type PickupKind,
  type ShardSpawn,
} from "./levels";

export type GameStatus = "ready" | "playing" | "paused" | "clear" | "game-over" | "victory";

export type Input = { left: boolean; right: boolean; jump: boolean; shoot: boolean };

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
  shield: boolean;
  invuln: number;
  dead: boolean;
  deadTimer: number;
  walkPhase: number;
  landSquash: number;
  shootCooldown: number;
  shootFlash: number;
  /** Suit jet fuel left, in seconds. Refills on the ground. */
  jetFuel: number;
  /** True while the suit jets push Nova up. */
  jetActive: boolean;
  /** Current weapon. Laser at the start and after a death. */
  weapon: WeaponKind;
};

export type EnemyState = {
  id: number;
  kind: EnemyKind;
  /** Centre x. Feet y for ground enemies; centre y for flyers. */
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
  spawnX: number;
  spawnY: number;
  spawnDir: number;
  phase: number;
};

export type ShotState = { x: number; y: number; w: number; h: number; vx: number; vy: number; life: number; dmg: number; kind: WeaponKind };
/** A hostile energy orb from a turret or a boss. */
export type FoeState = { id: number; x: number; y: number; w: number; h: number; vx: number; vy: number; life: number };
/** A timed energy column in the level. Lit while ((time + phase) % period) < on. */
export type BeamState = { kind: BeamKind; x: number; top: number; bottom: number; on: number; period: number; phase: number };
export type BossState = {
  kind: BossKind;
  name: string;
  /** Centre x. */
  x: number;
  /** Floor y. */
  baseY: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  /** 0-based phase. Phases follow the boss HP thirds (halves on two-phase bosses). */
  phase: number;
  /** True while the fight is on. */
  active: boolean;
  state: "idle" | "active" | "dead";
  timer: number;
  t: number;
  hurt: number;
};
export type AsteroidState = {
  id: number;
  /** Centre in pixels. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Radius in pixels. */
  r: number;
  /** 1 = big rock (splits in two when shot), 0 = small rock. */
  size: 0 | 1;
  rot: number;
  spin: number;
};
export type WarpState = { x: number; y: number; groundY: number; subIndex: number; used: boolean };
/** Saved main-level state while Nova is inside a rift sub-level. */
type SubReturn = {
  level: LevelData;
  enemies: EnemyState[];
  shardsState: ShardState[];
  coresState: CoreState[];
  pickupsState: PickupState[];
  checkpoints: CheckpointState[];
  warpsState: WarpState[];
  foes: FoeState[];
  beams: BeamState[];
  boss: BossState | null;
  asteroids: AsteroidState[];
  asteroidTimer: number;
  spawnX: number;
  spawnY: number;
  returnX: number;
  returnY: number;
};
export type ShardState = ShardSpawn & { taken: boolean };
export type CoreState = CoreSpawn & { taken: boolean };
export type PickupState = { kind: PickupKind; x: number; y: number; taken: boolean };
export type CheckpointState = { x: number; y: number; taken: boolean };

export type Particle = {
  kind: "dust" | "spark" | "ring" | "shard" | "star";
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

export type ClearInfo = {
  levelId: number;
  levelName: string;
  time: number;
  timeLeft: number;
  timeBonus: number;
  shardBonus: number;
  base: number;
  score: number;
  stars: number;
  timeBeat: boolean;
  shardGoal: boolean;
  shards: number;
  shardTotal: number;
  hitsTaken: number;
  enemiesDefeated: number;
  nextLevel: number | null;
  leader: boolean;
  componentName: string;
  componentDesc: string;
  finale: boolean;
  won: boolean;
  core: boolean;
};

export type RunState = {
  levelId: number;
  level: LevelData;
  status: GameStatus;
  time: number;
  timeLeft: number;
  timeLimit: number;
  score: number;
  shards: number;
  cores: number;
  lives: number;
  player: PlayerState;
  cameraX: number;
  shake: number;
  enemies: EnemyState[];
  shots: ShotState[];
  shardsState: ShardState[];
  coresState: CoreState[];
  pickupsState: PickupState[];
  checkpoints: CheckpointState[];
  particles: Particle[];
  texts: FloatText[];
  prevJump: boolean;
  jumpBuffer: number;
  spawnX: number;
  spawnY: number;
  hitsTaken: number;
  enemiesDefeated: number;
  sfx: string[];
  lastClear: ClearInfo | null;
  failReason: string;
  /** Seconds left on the beacon light after a clear, before the popup shows. */
  exitTimer: number;
  /** Space warps in the current main level. Empty inside a rift. */
  warpsState: WarpState[];
  /** Falling asteroids. */
  asteroids: AsteroidState[];
  asteroidTimer: number;
  nextAsteroidId: number;
  /** Seeded random state, so a run repeats the same asteroid pattern. */
  rngState: number;
  /** Saved main level while inside a rift sub-level; null on the main level. */
  sub: SubReturn | null;
  /** Number of rifts cleared in this run. */
  subCleared: number;
  /** Shards collected inside rifts (bonus; main-level shards stay separate). */
  bonusShards: number;
  /** White-out flash after a warp jump, 1 down to 0. */
  warpFlash: number;
  /** Short pause before Nova can use another warp after an exit. */
  warpCooldown: number;
  /** Hostile orbs in flight (turret and boss shots). */
  foes: FoeState[];
  nextFoeId: number;
  /** Timed energy columns in the current level. Empty inside a rift. */
  beams: BeamState[];
  /** The level boss. Null inside a rift. */
  boss: BossState | null;
};

export type HudState = {
  levelId: number;
  levelName: string;
  world: number;
  indexInWorld: number;
  leader: boolean;
  finale: boolean;
  status: GameStatus;
  score: number;
  shards: number;
  shardTotal: number;
  cores: number;
  coreTotal: number;
  lives: number;
  time: number;
  timeLeft: number;
  timeLimit: number;
  parTime: number;
  shield: boolean;
  dead: boolean;
  lastClear: ClearInfo | null;
  failReason: string;
  enemiesDefeated: number;
  hitsTaken: number;
  progressPct: number;
  exitTimer: number;
  checkpointReached: boolean;
  /** True while Nova is inside a rift sub-level. */
  inRift: boolean;
  riftName: string;
  /** Suit jet fuel, 0..1. */
  jetFuel: number;
  jetActive: boolean;
  riftCleared: number;
  /** Current weapon. */
  weapon: WeaponKind;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  bossPhases: number;
  bossActive: boolean;
  bossDown: boolean;
};

const NO_INPUT: Input = { left: false, right: false, jump: false, shoot: false };
const DT_MAX = 1 / 30;
const CLEAR_DELAY = 0.95;
const FINALE_DELAY = 1.8;
const ENEMY_LEASH = 48;
/** Nova is close enough to wake the boss at this distance from the boss centre. */
const BOSS_AWAKE = VIEW_W * 0.82;
/** Hostile orb size in pixels. */
const FOE_SIZE = 18;
/** Turret fire: first shot delay and gap between shots. */
const TURRET_FIRST = 1.6;
const TURRET_GAP = 1.9;

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

function boxesOverlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function enemyBox(e: EnemyState): { x: number; y: number; w: number; h: number } {
  if (e.kind === "flyer") return { x: e.x - e.w / 2, y: e.y - e.h / 2, w: e.w, h: e.h };
  return { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
}

/* ------------------------------ state creation ----------------------------- */

function makeEnemy(id: number, sp: EnemySpawn): EnemyState {
  const base: EnemyState = {
    id,
    kind: sp.kind,
    x: sp.x,
    y: sp.y,
    w: 26,
    h: 24,
    vx: 0,
    vy: 0,
    dir: sp.dir,
    onGround: false,
    state: "alive",
    timer: 0.4,
    t: 0,
    range: sp.range ?? 60,
    amp: sp.amp ?? 16,
    spawnX: sp.x,
    spawnY: sp.y,
    spawnDir: sp.dir,
    phase: ((sp.tx * 0.63) % 6) + 0.4,
  };
  if (sp.kind === "hopper") {
    base.w = 26;
    base.h = 26;
    base.timer = 0.7;
  } else if (sp.kind === "flyer") {
    base.w = 28;
    base.h = 22;
  } else if (sp.kind === "spiky") {
    base.w = 28;
    base.h = 24;
  } else if (sp.kind === "turret") {
    base.w = 30;
    base.h = 28;
    base.timer = TURRET_FIRST;
  } else if (sp.kind === "charger") {
    base.w = 26;
    base.h = 24;
  }
  return base;
}

function makeBoss(level: LevelData): BossState | null {
  if (!level.boss) return null;
  const profile = BOSSES[level.boss.kind];
  return {
    kind: level.boss.kind,
    name: level.boss.name,
    x: level.boss.x,
    baseY: level.boss.baseY,
    w: profile.w,
    h: profile.h,
    hp: level.boss.hp,
    maxHp: level.boss.hp,
    phase: 0,
    active: false,
    state: "idle",
    timer: 0,
    t: 0,
    hurt: 0,
  };
}

export function createRun(opts: { level: number }): RunState {
  const levelId = clamp(Math.round(opts.level) || 1, 1, LEVEL_COUNT);
  const level = getLevel(levelId);
  const p: PlayerState = {
    x: level.startX - PLAYER.w / 2,
    y: level.startY - PLAYER.h,
    w: PLAYER.w,
    h: PLAYER.h,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    coyote: 0,
    shield: false,
    invuln: 0,
    dead: false,
    deadTimer: 0,
    walkPhase: 0,
    landSquash: 0,
    shootCooldown: 0,
    shootFlash: 0,
    jetFuel: PHYS.jetFuelMax,
    jetActive: false,
    weapon: "laser",
  };
  return {
    levelId,
    level,
    status: "ready",
    time: 0,
    timeLeft: level.timeLimit,
    timeLimit: level.timeLimit,
    score: 0,
    shards: 0,
    cores: 0,
    lives: MAX_LIVES,
    player: p,
    cameraX: clamp(p.x - VIEW_W * 0.35, 0, Math.max(0, level.width - VIEW_W)),
    shake: 0,
    enemies: level.enemies.map((sp, i) => makeEnemy(i, sp)),
    shots: [],
    shardsState: level.shards.map((c) => ({ ...c, taken: false })),
    coresState: level.cores.map((c) => ({ ...c, taken: false })),
    pickupsState: level.pickups.map((pk) => ({ ...pk, taken: false })),
    checkpoints: level.checkpoints.map((c) => ({ ...c, taken: false })),
    particles: [],
    texts: [],
    prevJump: false,
    jumpBuffer: 0,
    spawnX: level.startX,
    spawnY: level.startY,
    hitsTaken: 0,
    enemiesDefeated: 0,
    sfx: [],
    lastClear: null,
    failReason: "",
    exitTimer: 0,
    warpsState: level.warps.map((w) => ({ ...w, used: false })),
    asteroids: [],
    asteroidTimer: 2.2,
    nextAsteroidId: 1,
    rngState: (((levelId + 7) * 2654435761) ^ 0x9e3779b9) >>> 0 || 1,
    sub: null,
    subCleared: 0,
    bonusShards: 0,
    warpFlash: 0,
    warpCooldown: 0,
    foes: [],
    nextFoeId: 1,
    beams: level.beams.map((bm) => ({ ...bm })),
    boss: makeBoss(level),
  };
}

export function beginRun(g: RunState): void {
  if (g.status !== "ready") return;
  g.status = "playing";
  g.time = 0;
  g.timeLeft = g.timeLimit;
  g.prevJump = false;
  g.jumpBuffer = 0;
  g.exitTimer = 0;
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

function pushParticle(g: RunState, p: Particle): void {
  if (g.particles.length > 200) g.particles.shift();
  g.particles.push(p);
}

function dust(g: RunState, x: number, y: number, count: number, color = "#ffffff"): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI;
    const sp = 30 + Math.random() * 70;
    pushParticle(g, {
      kind: "dust",
      x: x + (Math.random() - 0.5) * 14,
      y,
      vx: Math.cos(a) * sp * (Math.random() < 0.5 ? -1 : 1),
      vy: -Math.random() * 40 - 10,
      size: 2.5 + Math.random() * 3,
      color,
      life: 0.26 + Math.random() * 0.2,
      maxLife: 0.46,
      gravity: -60,
      spin: 0,
    });
  }
}

function sparks(g: RunState, x: number, y: number, count: number, color: string, power = 120): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = power * (0.35 + Math.random() * 0.75);
    pushParticle(g, {
      kind: "spark",
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 40,
      size: 1.8 + Math.random() * 2.4,
      color,
      life: 0.3 + Math.random() * 0.28,
      maxLife: 0.58,
      gravity: 260,
      spin: 0,
    });
  }
}

function ring(g: RunState, x: number, y: number, color: string, size = 8): void {
  pushParticle(g, {
    kind: "ring",
    x,
    y,
    vx: 0,
    vy: 0,
    size,
    color,
    life: 0.34,
    maxLife: 0.34,
    gravity: 0,
    spin: 0,
  });
}

function shardsBurst(g: RunState, x: number, y: number, color: string, count: number): void {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
    const sp = 120 + Math.random() * 150;
    pushParticle(g, {
      kind: "shard",
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: 4 + Math.random() * 4,
      color,
      life: 0.5 + Math.random() * 0.25,
      maxLife: 0.75,
      gravity: 1500,
      spin: (Math.random() - 0.5) * 14,
    });
  }
}

function addText(g: RunState, x: number, y: number, text: string, color: string): void {
  if (g.texts.length > 20) g.texts.shift();
  g.texts.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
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
    t.y -= 42 * dt;
    if (t.life <= 0) g.texts.splice(i, 1);
  }
  g.shake = Math.max(0, g.shake - dt * 36);
  const p = g.player;
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.landSquash > 0) p.landSquash = Math.max(0, p.landSquash - dt * 5);
  if (p.shootCooldown > 0) p.shootCooldown = Math.max(0, p.shootCooldown - dt);
  if (p.shootFlash > 0) p.shootFlash = Math.max(0, p.shootFlash - dt);
  if (p.onGround && Math.abs(p.vx) > 20) p.walkPhase += Math.abs(p.vx) * dt * 0.055;
  if (g.warpFlash > 0) g.warpFlash = Math.max(0, g.warpFlash - dt * 2.4);
  if (g.warpCooldown > 0) g.warpCooldown = Math.max(0, g.warpCooldown - dt);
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
  const maxX = g.level.width - p.w;
  if (p.x > maxX) {
    p.x = maxX;
    p.vx = 0;
  }
}

function movePlayerY(g: RunState, dy: number): void {
  const p = g.player;
  const prevBottom = p.y + p.h;
  p.y += dy;
  p.onGround = false;
  if (dy >= 0) {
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
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (!solidAt(g.level, tx, ty)) continue;
        p.y = (ty + 1) * TILE;
        p.vy = 0;
        return;
      }
    }
    // The sky is the ceiling: Nova cannot fly above the top of the map.
    if (p.y < 0) {
      p.y = 0;
      p.vy = 0;
    }
  }
}

function killPlayer(g: RunState, reason: string): void {
  const p = g.player;
  if (p.dead) return;
  p.dead = true;
  p.deadTimer = 1.1;
  p.vy = -420;
  p.vx = 0;
  p.jetActive = false;
  p.shield = false;
  g.lives = Math.max(0, g.lives - 1);
  g.failReason = reason;
  g.shots.length = 0;
  g.foes.length = 0;
  p.weapon = "laser";
  g.sfx.push("die");
}

function hurtPlayer(g: RunState, sourceX: number, reason: string): void {
  const p = g.player;
  if (p.dead || p.invuln > 0 || g.status !== "playing") return;
  g.hitsTaken += 1;
  if (p.shield) {
    p.shield = false;
    p.invuln = 1.8;
    p.vx = (p.x + p.w / 2 < sourceX ? -1 : 1) * PHYS.hurtKnock * 0.85;
    p.vy = -280;
    p.onGround = false;
    addText(g, p.x + p.w / 2, p.y - 6, "SHIELD DOWN", "#7dd3fc");
    sparks(g, p.x + p.w / 2, p.y + p.h / 2, 12, "#7dd3fc", 130);
    ring(g, p.x + p.w / 2, p.y + p.h / 2, "#bae6fd", 14);
    g.sfx.push("shieldBreak");
    return;
  }
  p.vx = (p.x + p.w / 2 < sourceX ? -1 : 1) * 150;
  killPlayer(g, reason);
}

function touchSpikes(g: RunState): void {
  const p = g.player;
  const { tx0, ty0, tx1, ty1 } = overlapTiles(g, p.x + 3, p.y + 2, p.w - 6, p.h - 4);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (tileAtLevel(g.level, tx, ty) === T.SPIKE) {
        hurtPlayer(g, tx * TILE + TILE / 2, "Hit a hazard");
        return;
      }
    }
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
    e.timer = e.kind === "hopper" ? 0.7 : e.kind === "turret" ? TURRET_FIRST : 0.4;
    e.t = 0;
  }
  g.shots.length = 0;
  g.foes.length = 0;
  g.nextFoeId = 1;
}

function respawn(g: RunState): void {
  const p = g.player;
  p.dead = false;
  p.x = g.spawnX - p.w / 2;
  p.y = g.spawnY - p.h;
  p.vx = 0;
  p.vy = 0;
  p.facing = 1;
  p.onGround = true;
  p.invuln = 2.0;
  p.coyote = 0;
  p.shield = false;
  p.shootCooldown = 0;
  p.shootFlash = 0;
  p.jetFuel = PHYS.jetFuelMax;
  p.jetActive = false;
  p.weapon = "laser";
  g.timeLeft = g.timeLimit;
  g.jumpBuffer = 0;
  g.prevJump = true;
  g.particles.length = 0;
  g.texts.length = 0;
  g.asteroids.length = 0;
  g.asteroidTimer = 1.8;
  resetEnemies(g);
  // The boss waits again at full health after a death.
  if (g.boss) {
    g.boss.hp = g.boss.maxHp;
    g.boss.phase = 0;
    g.boss.state = "idle";
    g.boss.active = false;
    g.boss.timer = 0;
    g.boss.t = 0;
    g.boss.hurt = 0;
  }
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
      e.x = e.spawnX + Math.sin(e.t * 1.2 + e.phase) * e.range;
      e.y = e.spawnY + Math.sin(e.t * 2.3 + e.phase * 0.5) * e.amp;
      continue;
    }

    if (e.kind === "turret") {
      // Fixed gun. It fires a slow orb at Nova's chest height when Nova is in front of it.
      e.timer -= dt;
      const dx = p.x + p.w / 2 - e.x;
      if (!p.dead && e.timer <= 0 && dx < -24 && dx > -560) {
        e.timer = TURRET_GAP;
        const chest = p.y + p.h * 0.42;
        spawnFoe(g, e.x - e.w / 2 - FOE_SIZE - 2, chest - FOE_SIZE / 2, -ENEMY_SPEED.turret, 0, 3.4);
        g.sfx.push("foe");
      }
      continue;
    }

    const wasGround = e.onGround;
    e.timer -= dt;
    e.vy = Math.min(PHYS.maxFall, e.vy + PHYS.gravity * dt);

    if (e.kind === "charger") {
      // Walks a short beat, then rushes straight at Nova when Nova is close.
      const dx = p.x + p.w / 2 - e.x;
      const close = !p.dead && Math.abs(dx) < 190 && Math.abs(p.y + p.h - e.y) < 70;
      if (close) {
        e.dir = dx >= 0 ? 1 : -1;
        e.vx = e.dir * ENEMY_SPEED.chargerRush;
      } else {
        if (e.x - e.spawnX > ENEMY_LEASH) e.dir = -1;
        else if (e.x - e.spawnX < -ENEMY_LEASH) e.dir = 1;
        e.vx = e.dir * ENEMY_SPEED.chargerWalk;
      }
      if (enemyMoveX(g, e, e.vx * dt) && !close) e.dir = -e.dir;
      enemyMoveY(g, e, e.vy * dt);
      if (e.onGround && !hasFloorAhead(g, e) && !close) e.dir = -e.dir;
    } else if (e.kind === "hopper") {
      if (e.onGround) {
        if (e.timer <= 0 && !p.dead) {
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
      if (e.onGround && !wasGround) e.timer = 0.78;
      if (e.onGround && e.vx !== 0 && !hasFloorAhead(g, e)) e.dir = -e.dir;
    } else {
      // Crawlers and spike mines patrol a short stretch around their spawn.
      // They never wander across the whole level into another set piece.
      if (e.x - e.spawnX > ENEMY_LEASH) e.dir = -1;
      else if (e.x - e.spawnX < -ENEMY_LEASH) e.dir = 1;
      e.vx = e.dir * (e.kind === "spiky" ? ENEMY_SPEED.spiky : ENEMY_SPEED.crawler);
      if (enemyMoveX(g, e, e.vx * dt)) e.dir = -e.dir;
      enemyMoveY(g, e, e.vy * dt);
      if (e.onGround && !hasFloorAhead(g, e)) e.dir = -e.dir;
    }

    if (e.y > g.level.height + 120) e.state = "dead";
  }
}

function zapEnemy(g: RunState, e: EnemyState): void {
  e.state = "dead";
  e.timer = 0;
  e.vx = 0;
  g.score += SCORE.zap;
  g.enemiesDefeated += 1;
  const b = enemyBox(e);
  addText(g, e.x, b.y - 6, `+${SCORE.zap}`, "#7dd3fc");
  sparks(g, e.x, b.y + b.h / 2, 10, "#7dd3fc", 140);
  ring(g, e.x, b.y + b.h / 2, "#e0f2fe", 12);
  g.sfx.push("zap");
}

function stompEnemy(g: RunState, e: EnemyState, input: Input): void {
  const p = g.player;
  const b = enemyBox(e);
  e.state = "squashed";
  e.timer = 0.45;
  e.vx = 0;
  g.score += SCORE.stomp;
  g.enemiesDefeated += 1;
  addText(g, e.x, b.y - 8, `+${SCORE.stomp}`, "#c4b5fd");
  sparks(g, e.x, b.y + b.h / 2, 8, "#ddd6fe", 110);
  ring(g, e.x, b.y + b.h / 2, "#ffffff", 12);
  p.y = b.y - p.h;
  p.vy = input.jump ? -560 : PHYS.stompBounce;
  p.onGround = false;
  p.coyote = 0;
  g.shake = Math.max(g.shake, 3);
  g.sfx.push("stomp");
}

function collideEnemies(g: RunState, input: Input, prevBottom: number): void {
  const p = g.player;
  if (p.dead) return;
  for (const e of g.enemies) {
    if (e.state !== "alive") continue;
    const b = enemyBox(e);
    if (!boxesOverlap(p.x, p.y, p.w, p.h, b.x, b.y, b.w, b.h)) continue;
    // Stomp when Nova falls onto the top of the enemy. A small grace band above
    // the head makes a landing on the edge of an enemy count as a stomp.
    const fromTop = p.vy > 0 && prevBottom <= b.y + 16;
    if (e.kind !== "spiky" && fromTop) {
      stompEnemy(g, e, input);
    } else {
      hurtPlayer(g, e.x, "Hit by an enemy");
      if (p.dead) return;
    }
  }
}

/* ---------------------------------- shots --------------------------------- */

function updateShots(g: RunState, dt: number, shooting: boolean): void {
  const p = g.player;
  if (!p.dead && shooting && p.shootCooldown <= 0) {
    // Fire while shoot is held. The weapon sets the cooldown, bolt size, damage and count.
    const w = WEAPONS[p.weapon];
    const cx = p.x + p.w / 2 + p.facing * (p.w / 2 + 5);
    const cy = p.y + p.h * 0.42;
    for (let k = 0; k < w.count; k++) {
      // Spread Shot fires a fan; the middle bolt flies straight along the aim line.
      const ang = w.count === 1 ? 0 : (k - (w.count - 1) / 2) * w.angle;
      g.shots.push({
        x: cx - w.w / 2,
        y: cy - w.h / 2 + Math.sin(ang) * 20,
        w: w.w,
        h: w.h,
        vx: p.facing * w.speed * Math.cos(ang),
        vy: w.speed * Math.sin(ang),
        life: SHOT.life,
        dmg: w.dmg,
        kind: w.kind,
      });
    }
    p.shootCooldown = w.cooldown;
    p.shootFlash = 0.12;
    g.sfx.push(p.weapon === "plasma" ? "shootHeavy" : "shoot");
  }

  for (let i = g.shots.length - 1; i >= 0; i--) {
    const s = g.shots[i];
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0 || s.x < -s.w || s.x > g.level.width + s.w || s.y < -40 || s.y > g.level.height + 40) {
      g.shots.splice(i, 1);
      continue;
    }
    const tx = Math.floor((s.x + s.w / 2) / TILE);
    const ty = Math.floor((s.y + s.h / 2) / TILE);
    if (solidAt(g.level, tx, ty)) {
      sparks(g, s.x + s.w / 2, s.y + s.h / 2, 4, "#bae6fd", 70);
      g.shots.splice(i, 1);
      continue;
    }
    let hit = false;
    // Player bolts break asteroids, enemies, hostile orbs and hit the boss.
    // A big asteroid splits in two small rocks.
    for (let j = g.asteroids.length - 1; j >= 0; j--) {
      const a = g.asteroids[j];
      if (boxesOverlap(s.x, s.y, s.w, s.h, a.x - a.r, a.y - a.r, a.r * 2, a.r * 2)) {
        breakAsteroid(g, j);
        hit = true;
        break;
      }
    }
    if (!hit) {
      for (const e of g.enemies) {
        if (e.state !== "alive") continue;
        const b = enemyBox(e);
        if (boxesOverlap(s.x, s.y, s.w, s.h, b.x, b.y, b.w, b.h)) {
          zapEnemy(g, e);
          hit = true;
          break;
        }
      }
    }
    if (!hit) {
      // Shoot down a hostile orb before it reaches Nova.
      for (let j = g.foes.length - 1; j >= 0; j--) {
        const f = g.foes[j];
        if (boxesOverlap(s.x, s.y, s.w, s.h, f.x, f.y, f.w, f.h)) {
          g.foes.splice(j, 1);
          g.score += SCORE.intercept;
          sparks(g, f.x + f.w / 2, f.y + f.h / 2, 6, "#fda4af", 110);
          ring(g, f.x + f.w / 2, f.y + f.h / 2, "#fecdd3", 8);
          g.sfx.push("foeDown");
          hit = true;
          break;
        }
      }
    }
    if (!hit && g.boss && g.boss.state !== "dead") {
      const bb = bossBox(g.boss);
      if (boxesOverlap(s.x, s.y, s.w, s.h, bb.x, bb.y, bb.w, bb.h)) {
        damageBoss(g, s.dmg);
        hit = true;
      }
    }
    if (hit) g.shots.splice(i, 1);
  }
}

/* --------------------------- foes, boss and beams --------------------------- */

/** Adds a hostile energy orb. */
function spawnFoe(g: RunState, x: number, y: number, vx: number, vy: number, life: number): void {
  g.foes.push({ id: g.nextFoeId++, x, y, w: FOE_SIZE, h: FOE_SIZE, vx, vy, life });
}

function updateFoes(g: RunState, dt: number): void {
  const p = g.player;
  for (let i = g.foes.length - 1; i >= 0; i--) {
    const f = g.foes[i];
    f.life -= dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.life <= 0) {
      g.foes.splice(i, 1);
      continue;
    }
    const tx = Math.floor((f.x + f.w / 2) / TILE);
    const ty = Math.floor((f.y + f.h / 2) / TILE);
    if (ty >= g.level.rows || solidAt(g.level, tx, ty)) {
      sparks(g, f.x + f.w / 2, f.y + f.h / 2, 6, "#fda4af", 90);
      g.foes.splice(i, 1);
      continue;
    }
    if (!p.dead && boxesOverlap(f.x + 2, f.y + 2, f.w - 4, f.h - 4, p.x + 3, p.y + 3, p.w - 6, p.h - 4)) {
      g.foes.splice(i, 1);
      sparks(g, f.x + f.w / 2, f.y + f.h / 2, 10, "#fda4af", 130);
      ring(g, f.x + f.w / 2, f.y + f.h / 2, "#fecdd3", 10);
      hurtPlayer(g, f.x, "Hit by enemy fire");
      if (p.dead) return;
    }
  }
}

/** Centre y of the boss body at its current bob. */
export function bossCenterY(b: { baseY: number; h: number; t: number }): number {
  return b.baseY - b.h / 2 - 4 + Math.sin(b.t * 1.6) * 8;
}

/** The boss hit box in pixels. */
export function bossBox(b: BossState): { x: number; y: number; w: number; h: number } {
  return { x: b.x - b.w / 2, y: bossCenterY(b) - b.h / 2, w: b.w, h: b.h };
}

function damageBoss(g: RunState, dmg: number): void {
  const b = g.boss;
  if (!b || b.state === "dead") return;
  if (b.state === "idle") {
    b.state = "active";
    b.active = true;
    b.timer = 1.2;
  }
  b.hp = Math.max(0, b.hp - dmg);
  b.hurt = 0.09;
  g.score += SCORE.bossHit;
  g.shake = Math.max(g.shake, 2);
  const bb = bossBox(b);
  sparks(g, bb.x + 12 + Math.random() * (bb.w - 24), bb.y + 24 + Math.random() * (bb.h - 48), 4, "#fde047", 110);
  b.phase = Math.min(BOSSES[b.kind].intervals.length - 1, Math.floor((1 - b.hp / b.maxHp) * BOSSES[b.kind].intervals.length));
  if (b.hp <= 0) killBoss(g);
}

function killBoss(g: RunState): void {
  const b = g.boss;
  if (!b) return;
  b.hp = 0;
  b.state = "dead";
  b.active = false;
  b.t = 0;
  g.foes.length = 0;
  g.score += SCORE.boss;
  g.enemiesDefeated += 1;
  const bb = bossBox(b);
  const cy = bossCenterY(b);
  sparks(g, b.x, cy, 44, "#fde047", 270);
  sparks(g, b.x, cy, 32, "#fb7185", 230);
  sparks(g, b.x, cy, 18, "#ffffff", 190);
  ring(g, b.x, cy, "#ffffff", 50);
  ring(g, b.x, cy, "#fda4af", 32);
  addText(g, b.x, bb.y - 14, "BOSS DOWN!", "#fde047");
  addText(g, b.x, bb.y + 4, `+${SCORE.boss}`, "#fde047");
  g.shake = Math.max(g.shake, 11);
  g.sfx.push("bossDown");
}

function updateBoss(g: RunState, dt: number): void {
  const b = g.boss;
  if (!b) return;
  b.t += dt;
  if (b.state === "dead") return;
  b.hurt = Math.max(0, b.hurt - dt);
  const p = g.player;
  if (b.state === "idle") {
    if (!p.dead && p.x + p.w > b.x - BOSS_AWAKE) {
      b.state = "active";
      b.active = true;
      b.timer = 1.2;
      // Boss fights are one-on-one: falling rocks clear out when the boss wakes.
      g.asteroids.length = 0;
      const bb = bossBox(b);
      addText(g, b.x, bb.y - 14, b.name.toUpperCase(), "#fda4af");
      ring(g, b.x, bossCenterY(b), "#fecdd3", 28);
      g.shake = Math.max(g.shake, 5);
      g.sfx.push("boss");
    }
    return;
  }
  const profile = BOSSES[b.kind];
  const phases = profile.intervals.length;
  b.phase = Math.min(phases - 1, Math.floor((1 - b.hp / b.maxHp) * phases));
  if (p.dead) return;
  b.timer -= dt;
  if (b.timer <= 0) {
    b.timer = profile.intervals[b.phase];
    // An aimed orb at Nova's chest height, fired from the front of the boss.
    const chest = p.y + p.h * 0.42;
    spawnFoe(g, b.x - b.w / 2 - FOE_SIZE - 2, chest - FOE_SIZE / 2, -profile.orbSpeed, 0, 4.6);
    g.sfx.push("foe");
  }
  // The hull hurts on contact.
  if (boxesOverlap(p.x + 3, p.y + 3, p.w - 6, p.h - 4, b.x - b.w / 2, bossBox(b).y, b.w, b.h)) {
    hurtPlayer(g, b.x, `Hit by ${b.name}`);
  }
}

/** True while a timed energy column is lit. */
export function beamLit(bm: { on: number; period: number; phase: number }, time: number): boolean {
  if (bm.period <= 0 || bm.on <= 0) return false;
  const m = (time + bm.phase) % bm.period;
  return (m < 0 ? m + bm.period : m) < bm.on;
}

function updateBeams(g: RunState): void {
  const p = g.player;
  if (p.dead) return;
  for (const bm of g.beams) {
    if (!beamLit(bm, g.time)) continue;
    if (boxesOverlap(p.x + 4, p.y + 3, p.w - 8, p.h - 5, bm.x - 10, bm.top, 20, bm.bottom - bm.top)) {
      hurtPlayer(g, bm.x, BEAM_STYLE[bm.kind].hit);
      return;
    }
  }
}

/** Nova Bomb: clears enemies and hostile orbs in view, breaks rocks and hits the boss. */
function novaBlast(g: RunState): void {
  const p = g.player;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const x0 = g.cameraX - 40;
  const x1 = g.cameraX + VIEW_W + 40;
  let hits = 0;
  for (const e of g.enemies) {
    if (e.state !== "alive") continue;
    if (e.x < x0 || e.x > x1) continue;
    zapEnemy(g, e);
    hits += 1;
  }
  for (let i = g.asteroids.length - 1; i >= 0; i--) {
    const a = g.asteroids[i];
    if (a.x >= x0 && a.x <= x1) breakAsteroid(g, i);
  }
  g.foes.length = 0;
  if (g.boss && g.boss.state !== "dead") damageBoss(g, SCORE.nova);
  ring(g, cx, cy, "#fde047", 60);
  ring(g, cx, cy, "#ffffff", 96);
  sparks(g, cx, cy, 26, "#fde047", 260);
  g.shake = Math.max(g.shake, 8);
  addText(g, cx, p.y - 12, hits > 0 ? `NOVA BLAST! x${hits}` : "NOVA BLAST!", "#fde047");
  g.sfx.push("nova");
}

/* -------------------------------- asteroids ------------------------------- */

/** Small seeded random number in [0, 1). The state lives in the run. */
function nextRand(g: RunState): number {
  let x = g.rngState || 1;
  x ^= x << 13;
  x >>>= 0;
  x ^= x >>> 17;
  x ^= x << 13;
  x >>>= 0;
  g.rngState = x || 1;
  return x / 4294967296;
}

function asteroidInterval(g: RunState): number {
  const lv = g.level;
  const rate = g.sub ? 0.75 : lv.asteroidRate;
  const stage = lv.index > 0 ? lv.index : 1;
  const base = 2.9 - lv.world * 0.12 - stage * 0.08;
  const factor = g.sub ? 0.62 : 1;
  return Math.max(0.9, (base * factor * (0.75 + nextRand(g) * 0.5)) / Math.max(0.25, rate));
}

function spawnAsteroid(g: RunState): void {
  if (g.asteroids.length >= 5) return;
  const lv = g.level;
  const px = g.player.x + g.player.w / 2;
  const camLeft = g.cameraX;
  // Prefer the space ahead of Nova, where the blaster can reach, and keep
  // clear of Nova's own column so the warning is always fair.
  let ax = px + 170;
  for (let tries = 0; tries < 8; tries++) {
    const ahead = 0.35 + nextRand(g) * 0.72;
    ax = camLeft + ahead * VIEW_W;
    if (Math.abs(ax - px) > 135) break;
  }
  const lo = camLeft + 24;
  const hi = Math.max(lo, Math.min(lv.width - 24, camLeft + VIEW_W - 24));
  ax = clamp(ax, lo, hi);
  if (Math.abs(ax - px) <= 95) {
    ax = px > camLeft + VIEW_W / 2 ? lo : hi;
  }
  const big = nextRand(g) < (g.sub ? 0.45 : 0.35);
  const r = big ? 17 : 10;
  const speed = (big ? 150 : 185) + nextRand(g) * 55 + (g.sub ? 30 : 0);
  g.asteroids.push({
    id: g.nextAsteroidId++,
    x: ax,
    y: -r - 12,
    vx: (nextRand(g) - 0.5) * 70,
    vy: speed,
    r,
    size: big ? 1 : 0,
    rot: nextRand(g) * Math.PI * 2,
    spin: (nextRand(g) - 0.5) * 2.8,
  });
}

/** A pulse bolt or a small rock breaks a small asteroid; a big rock splits. */
function breakAsteroid(g: RunState, index: number): void {
  const a = g.asteroids[index];
  if (!a) return;
  g.asteroids.splice(index, 1);
  sparks(g, a.x, a.y, a.size === 1 ? 10 : 12, "#fdba74", 150);
  ring(g, a.x, a.y, "#fed7aa", 10);
  if (a.size === 1) {
    g.score += SCORE.asteroid;
    addText(g, a.x, a.y - 10, `+${SCORE.asteroid}`, "#fdba74");
    for (const side of [-1, 1]) {
      g.asteroids.push({
        id: g.nextAsteroidId++,
        x: a.x + side * 6,
        y: a.y,
        vx: side * (70 + nextRand(g) * 50),
        vy: a.vy * 0.85,
        r: 10,
        size: 0,
        rot: nextRand(g) * Math.PI * 2,
        spin: side * (1.4 + nextRand(g) * 1.4),
      });
    }
    g.sfx.push("asteroidBreak");
  } else {
    g.score += SCORE.asteroidSmall;
    addText(g, a.x, a.y - 10, `+${SCORE.asteroidSmall}`, "#fdba74");
    g.sfx.push("asteroid");
  }
}

function updateAsteroids(g: RunState, dt: number): void {
  g.asteroidTimer -= dt;
  if (g.asteroidTimer <= 0) {
    // Each level sets its own asteroid rate: asteroid fields rain rocks, station and refinery levels stay calm.
    const rate = g.sub ? 0.75 : g.level.asteroidRate;
    const bossFight = g.boss !== null && g.boss.state !== "idle";
    if (rate > 0 && !bossFight) spawnAsteroid(g);
    g.asteroidTimer = rate > 0 && !bossFight ? asteroidInterval(g) : 0.5;
  }
  const p = g.player;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  for (let i = g.asteroids.length - 1; i >= 0; i--) {
    const a = g.asteroids[i];
    a.rot += a.spin * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    if (a.y > g.level.height + 60 || a.x < -80 || a.x > g.level.width + 80) {
      g.asteroids.splice(i, 1);
      continue;
    }
    // Hit the ground, a block or a floating rock: it shatters.
    const ty = Math.floor((a.y + a.r * 0.6) / TILE);
    const tx = Math.floor(a.x / TILE);
    const tile = tileAtLevel(g.level, tx, ty);
    if (tile === T.GROUND || tile === T.BLOCK || tile === T.ROCK || tile === T.PLATFORM) {
      if (a.y + a.r * 0.6 > ty * TILE) {
        sparks(g, a.x, ty * TILE, 8, "#d6d3d1", 120);
        ring(g, a.x, ty * TILE, "#fdba74", 9);
        if (Math.abs(a.x - cx) < 320) g.sfx.push("asteroid");
        g.asteroids.splice(i, 1);
        continue;
      }
    }
    if (p.dead) continue;
    if (Math.abs(a.x - cx) < a.r + p.w / 2 - 4 && Math.abs(a.y - cy) < a.r + p.h / 2 - 4) {
      g.asteroids.splice(i, 1);
      sparks(g, a.x, a.y, 14, "#fdba74", 170);
      ring(g, a.x, a.y, "#fed7aa", 13);
      g.shake = Math.max(g.shake, 4);
      g.sfx.push("asteroid");
      hurtPlayer(g, a.x, "Hit by an asteroid");
      if (p.dead) return;
    }
  }
}

/* ---------------------------------- warps --------------------------------- */

/** Returns true when Nova entered a rift sub-level this frame. */
function checkWarps(g: RunState): boolean {
  if (g.sub || g.warpCooldown > 0 || g.warpsState.length === 0) return false;
  const p = g.player;
  if (p.dead) return false;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  for (const w of g.warpsState) {
    if (w.used) continue;
    if (Math.abs(w.x - cx) < 20 && Math.abs(w.y - cy) < 28) {
      enterSubLevel(g, w);
      return true;
    }
  }
  return false;
}

function enterSubLevel(g: RunState, w: WarpState): void {
  const sub = getSubLevel(g.levelId, w.subIndex);
  const p = g.player;
  w.used = true;
  g.sub = {
    level: g.level,
    enemies: g.enemies,
    shardsState: g.shardsState,
    coresState: g.coresState,
    pickupsState: g.pickupsState,
    checkpoints: g.checkpoints,
    warpsState: g.warpsState,
    foes: g.foes,
    beams: g.beams,
    boss: g.boss,
    asteroids: g.asteroids,
    asteroidTimer: g.asteroidTimer,
    spawnX: g.spawnX,
    spawnY: g.spawnY,
    returnX: w.x,
    returnY: w.groundY,
  };
  g.level = sub;
  g.enemies = sub.enemies.map((sp, i) => makeEnemy(i, sp));
  g.shardsState = sub.shards.map((c) => ({ ...c, taken: false }));
  g.coresState = sub.cores.map((c) => ({ ...c, taken: false }));
  g.pickupsState = sub.pickups.map((pk) => ({ ...pk, taken: false }));
  g.checkpoints = sub.checkpoints.map((c) => ({ ...c, taken: false }));
  g.warpsState = [];
  g.foes = [];
  g.beams = [];
  g.boss = null;
  g.asteroids = [];
  g.asteroidTimer = 1.3;
  g.shots.length = 0;
  g.spawnX = sub.startX;
  g.spawnY = sub.startY;
  p.x = sub.startX - p.w / 2;
  p.y = sub.startY - p.h;
  p.vx = 0;
  p.vy = 0;
  p.facing = 1;
  p.onGround = true;
  p.jetActive = false;
  p.coyote = 0;
  g.jumpBuffer = 0;
  g.prevJump = true;
  g.cameraX = clamp(p.x + p.w / 2 - VIEW_W * 0.35, 0, Math.max(0, sub.width - VIEW_W));
  g.warpFlash = 1;
  g.sfx.push("warp");
  ring(g, p.x + p.w / 2, p.y + p.h / 2, "#c4b5fd", 20);
  addText(g, p.x + p.w / 2, p.y - 14, `RIFT ${w.subIndex + 1}`, "#c4b5fd");
}

function exitSubLevel(g: RunState): void {
  const s = g.sub;
  if (!s) return;
  const p = g.player;
  g.sub = null;
  g.subCleared += 1;
  g.level = s.level;
  g.enemies = s.enemies;
  g.shardsState = s.shardsState;
  g.coresState = s.coresState;
  g.pickupsState = s.pickupsState;
  g.checkpoints = s.checkpoints;
  g.warpsState = s.warpsState;
  g.foes = s.foes;
  g.beams = s.beams;
  g.boss = s.boss;
  g.asteroids = [];
  g.asteroidTimer = Math.max(1.6, s.asteroidTimer);
  g.spawnX = s.spawnX;
  g.spawnY = s.spawnY;
  p.x = clamp(s.returnX - p.w / 2, 0, g.level.width - p.w);
  p.y = s.returnY - p.h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  p.jetActive = false;
  p.coyote = 0;
  p.invuln = Math.max(p.invuln, 0.9);
  g.jumpBuffer = 0;
  g.prevJump = true;
  g.shots.length = 0;
  g.warpCooldown = 0.4;
  g.warpFlash = 1;
  g.score += SCORE.rift;
  g.sfx.push("rift");
  g.cameraX = clamp(p.x + p.w / 2 - VIEW_W * 0.4, 0, Math.max(0, g.level.width - VIEW_W));
  ring(g, p.x + p.w / 2, p.y + p.h / 2, "#67e8f9", 22);
  sparks(g, p.x + p.w / 2, p.y + p.h / 2, 14, "#c4b5fd", 170);
  addText(g, p.x + p.w / 2, p.y - 16, `RIFT CLEARED +${SCORE.rift}`, "#67e8f9");
}

/* ------------------------------- collectables ------------------------------ */

function collectShards(g: RunState): void {
  const p = g.player;
  if (p.dead) return;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  for (const c of g.shardsState) {
    if (c.taken) continue;
    if (Math.abs(c.x - cx) < p.w / 2 + 11 && Math.abs(c.y - cy) < p.h / 2 + 11) {
      c.taken = true;
      if (g.sub) g.bonusShards += 1;
      else g.shards += 1;
      g.score += SCORE.shard;
      addText(g, c.x, c.y - 12, `+${SCORE.shard}`, "#fde047");
      sparks(g, c.x, c.y, 5, "#fde047", 85);
      g.sfx.push("shard");
    }
  }
  for (const c of g.coresState) {
    if (c.taken) continue;
    if (Math.abs(c.x - cx) < p.w / 2 + 13 && Math.abs(c.y - cy) < p.h / 2 + 15) {
      c.taken = true;
      g.cores += 1;
      g.score += SCORE.core;
      addText(g, c.x, c.y - 16, `+${SCORE.core} STELLAR CORE`, "#f0abfc");
      sparks(g, c.x, c.y, 16, "#f0abfc", 160);
      ring(g, c.x, c.y, "#ffffff", 16);
      g.sfx.push("core");
    }
  }
  for (const pk of g.pickupsState) {
    if (pk.taken) continue;
    if (Math.abs(pk.x - cx) < p.w / 2 + 13 && Math.abs(pk.y - cy) < p.h / 2 + 15) {
      pk.taken = true;
      ring(g, pk.x, pk.y, "#7dd3fc", 16);
      sparks(g, pk.x, pk.y, 12, "#7dd3fc", 130);
      if (pk.kind === "shield") {
        if (!p.shield) {
          p.shield = true;
          addText(g, pk.x, pk.y - 18, "SHIELD UP", "#7dd3fc");
        } else {
          g.score += SCORE.shield;
          addText(g, pk.x, pk.y - 18, `+${SCORE.shield}`, "#7dd3fc");
        }
        g.sfx.push("shield");
      } else if (pk.kind === "spread" || pk.kind === "plasma") {
        p.weapon = pk.kind;
        g.score += SCORE.pickup;
        addText(g, pk.x, pk.y - 18, WEAPONS[pk.kind].name.toUpperCase(), "#fde047");
        g.sfx.push("weapon");
      } else if (pk.kind === "life") {
        const gained = g.lives < MAX_LIVES_CAP;
        if (gained) g.lives += 1;
        g.score += SCORE.pickup * (gained ? 1 : 2);
        addText(g, pk.x, pk.y - 18, gained ? "EXTRA LIFE" : "MAX LIVES", "#fb7185");
        g.sfx.push("life");
      } else if (pk.kind === "nova") {
        g.score += SCORE.pickup;
        novaBlast(g);
      }
    }
  }
}

function checkCheckpoints(g: RunState): void {
  const p = g.player;
  if (p.dead) return;
  for (const cp of g.checkpoints) {
    if (cp.taken) continue;
    if (p.x + p.w > cp.x - 8 && p.x < cp.x + 16 && p.y + p.h > cp.y - 180) {
      cp.taken = true;
      g.spawnX = cp.x;
      g.spawnY = cp.y;
      g.sfx.push("checkpoint");
      addText(g, cp.x, cp.y - 86, "Checkpoint", "#7dd3fc");
      sparks(g, cp.x, cp.y - 52, 12, "#7dd3fc", 120);
      ring(g, cp.x, cp.y - 44, "#bae6fd", 16);
    }
  }
}

/* ---------------------------------- flow ---------------------------------- */

function clearLevel(g: RunState): void {
  const level = g.level;
  const base = SCORE.clear;
  const timeBonus = Math.floor(g.timeLeft) * SCORE.timeBonus;
  const shardBonus = g.shards * SCORE.shardBonus;
  g.score += base + timeBonus + shardBonus;
  const timeBeat = g.time <= level.parTime;
  const shardGoal = g.shards >= Math.ceil(level.shardTotal * 0.7);
  const finale = level.finale;
  const stars = 1 + Number(timeBeat) + Number(shardGoal);
  const won = finale;
  const nextLevel = level.id < PLANET_LEVELS ? level.id + 1 : null;
  const comp = componentForLevel(level.id);
  g.status = won ? "victory" : "clear";
  g.lastClear = {
    levelId: level.id,
    levelName: level.name,
    time: g.time,
    timeLeft: g.timeLeft,
    timeBonus,
    shardBonus,
    base,
    score: g.score,
    stars,
    timeBeat,
    shardGoal,
    shards: g.shards,
    shardTotal: level.shardTotal,
    hitsTaken: g.hitsTaken,
    enemiesDefeated: g.enemiesDefeated,
    nextLevel,
    leader: level.leader,
    componentName: comp?.name ?? "",
    componentDesc: comp?.desc ?? "",
    finale,
    won,
    core: g.cores > 0,
  };
  g.exitTimer = won ? FINALE_DELAY : CLEAR_DELAY;
  const p = g.player;
  p.vx = 0;
  p.invuln = 0;
  p.shootFlash = 0;
  p.facing = 1;
  g.shots.length = 0;
  g.sfx.push(won ? "victory" : level.leader ? "leader" : "clear");
  // Bright beacon burst and a ring of sparks around Nova.
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  sparks(g, cx, cy, 20, "#fde047", 210);
  sparks(g, cx, cy, 14, "#7dd3fc", 170);
  ring(g, cx, cy, "#ffffff", 24);
  addText(g, cx, p.y - 10, finale ? "GALAXY SAVED!" : level.leader ? "COMMANDER FOUND!" : "BEACON REACHED!", "#fde047");
}

/** Keeps Nova moving with gravity behind the popup so a jump into the beacon lands. */
function settleAfterClear(g: RunState, dt: number): void {
  const p = g.player;
  if (p.dead) return;
  const f = PHYS.friction * dt;
  if (Math.abs(p.vx) <= f) p.vx = 0;
  else p.vx -= Math.sign(p.vx) * f;
  p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.gravity * dt);
  movePlayerX(g, p.vx * dt);
  movePlayerY(g, p.vy * dt);
  if (p.onGround) p.vx = 0;
}

function touchGoal(g: RunState): void {
  const p = g.player;
  if (p.dead) return;
  const level = g.level;
  // The beacon stays locked until the level boss is down.
  if (g.boss && g.boss.state !== "dead") return;
  if (p.x + p.w > level.goalX - 22 && p.x < level.goalX + 22 && p.y + p.h > level.goalBaseY - 190) {
    if (g.sub) exitSubLevel(g);
    else clearLevel(g);
  }
}

export function updateRun(g: RunState, dtRaw: number, input: Input = NO_INPUT): void {
  const dt = clamp(Number.isFinite(dtRaw) ? dtRaw : 0, 0.001, DT_MAX);

  if (g.status !== "playing") {
    if (g.status === "clear" || g.status === "victory") {
      if (g.exitTimer > 0) {
        g.exitTimer = Math.max(0, g.exitTimer - dt);
        updateEffects(g, dt);
        settleAfterClear(g, dt);
      } else {
        updateEffects(g, dt);
      }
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

  const jumpPressed = input.jump && !g.prevJump;
  g.prevJump = input.jump;
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const accel = p.onGround ? PHYS.runAccel : PHYS.airAccel;
  if (dir !== 0) {
    p.facing = dir > 0 ? 1 : -1;
    if (Math.abs(p.vx) <= PHYS.runSpeed || Math.sign(p.vx) !== dir) {
      p.vx = clamp(p.vx + dir * accel * dt, -PHYS.runSpeed, PHYS.runSpeed);
    } else {
      p.vx -= dir * PHYS.friction * 0.4 * dt;
    }
  } else {
    const f = (p.onGround ? PHYS.friction : PHYS.airAccel * 0.4) * dt;
    if (Math.abs(p.vx) <= f) p.vx = 0;
    else p.vx -= Math.sign(p.vx) * f;
  }

  /* --------------------------- jump and suit jets ------------------------ */

  if (p.onGround) {
    p.coyote = PHYS.coyote;
    p.jetActive = false;
    p.jetFuel = Math.min(PHYS.jetFuelMax, p.jetFuel + PHYS.jetFuelRefill * dt);
  } else {
    p.coyote = Math.max(0, p.coyote - dt);
  }

  if (jumpPressed) {
    if (p.onGround || p.coyote > 0) {
      g.jumpBuffer = PHYS.buffer;
    } else if (p.jetFuel > 0.05) {
      // A second press in the air lights the suit jets. Hold to fly.
      p.jetActive = true;
      g.sfx.push("jet");
      ring(g, p.x + p.w / 2, p.y + p.h - 4, "#67e8f9", 7);
    }
  }
  g.jumpBuffer = Math.max(0, g.jumpBuffer - dt);

  if (g.jumpBuffer > 0 && p.coyote > 0) {
    g.jumpBuffer = 0;
    p.coyote = 0;
    p.vy = PHYS.jumpVel;
    p.onGround = false;
    p.landSquash = 0;
    p.jetActive = false;
    dust(g, p.x + p.w / 2, p.y + p.h, 5);
    g.sfx.push("jump");
  }

  if (!input.jump) p.jetActive = false;
  if (p.jetActive) {
    if (p.jetFuel <= 0 || p.onGround) {
      p.jetActive = false;
    } else {
      p.jetFuel = Math.max(0, p.jetFuel - dt);
      p.vy = Math.max(p.vy - PHYS.jetThrust * dt, -PHYS.jetMaxRise);
      p.landSquash = 0;
      // Thruster puffs under the boots.
      if (Math.random() < 0.55) {
        pushParticle(g, {
          kind: "spark",
          x: p.x + p.w / 2 + (Math.random() - 0.5) * 10,
          y: p.y + p.h,
          vx: (Math.random() - 0.5) * 60,
          vy: 120 + Math.random() * 80,
          size: 1.8 + Math.random() * 1.8,
          color: Math.random() < 0.5 ? "#67e8f9" : "#fde047",
          life: 0.22 + Math.random() * 0.14,
          maxLife: 0.36,
          gravity: 0,
          spin: 0,
        });
      }
    }
  }
  if (!p.jetActive && !input.jump && p.vy < -PHYS.jumpCut) p.vy = -PHYS.jumpCut;

  /* ------------------------------- motion ------------------------------- */

  const wasGround = p.onGround;
  const wasVy = p.vy;
  const prevBottom = p.y + p.h;

  p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.gravity * dt);
  movePlayerX(g, p.vx * dt);
  movePlayerY(g, p.vy * dt);

  if (p.onGround && !wasGround) {
    if (wasVy > 420) dust(g, p.x + p.w / 2, p.y + p.h, 6);
    p.landSquash = 1;
  }

  if (p.y > g.level.height + 56) {
    killPlayer(g, "Fell into the void");
    return;
  }

  // Shoot when the fire input is held. updateShots handles the cooldown and
  // moves all live bolts.
  updateShots(g, dt, input.shoot === true);
  updateEnemies(g, dt);
  updateBoss(g, dt);
  updateFoes(g, dt);
  updateBeams(g);
  if (p.dead || g.status !== "playing") return;
  updateAsteroids(g, dt);
  if (p.dead || g.status !== "playing") return;
  collideEnemies(g, input, prevBottom);
  if (p.dead || g.status !== "playing") return;

  touchSpikes(g);
  if (p.dead || g.status !== "playing") return;

  collectShards(g);
  checkCheckpoints(g);
  if (!g.sub && checkWarps(g)) return;
  touchGoal(g);
  if (g.status !== "playing") return;

  /* ------------------------------- camera ------------------------------- */

  const speedLead = clamp(p.vx * 0.16, -60, 70);
  const target = clamp(p.x + p.w / 2 - VIEW_W * 0.4 + speedLead, 0, Math.max(0, g.level.width - VIEW_W));
  g.cameraX += (target - g.cameraX) * Math.min(1, dt * 8);
}

export function snapshotHud(g: RunState): HudState {
  const level = g.level;
  const p = g.player;
  return {
    levelId: g.levelId,
    levelName: level.name,
    world: level.world,
    indexInWorld: level.index,
    leader: level.leader,
    finale: level.finale,
    status: g.status,
    score: g.score,
    shards: g.shards,
    shardTotal: level.shardTotal,
    cores: g.cores,
    coreTotal: level.coreTotal,
    lives: g.lives,
    time: g.time,
    timeLeft: g.timeLeft,
    timeLimit: g.timeLimit,
    parTime: level.parTime,
    shield: p.shield,
    dead: p.dead,
    lastClear: g.lastClear,
    failReason: g.failReason,
    enemiesDefeated: g.enemiesDefeated,
    hitsTaken: g.hitsTaken,
    progressPct: clamp((p.x + p.w / 2) / Math.max(1, level.goalX), 0, 1),
    exitTimer: g.exitTimer,
    checkpointReached: g.spawnX !== level.startX && !g.sub,
    inRift: g.sub !== null,
    riftName: g.sub ? level.name : "",
    jetFuel: clamp(p.jetFuel / PHYS.jetFuelMax, 0, 1),
    jetActive: p.jetActive,
    riftCleared: g.subCleared,
    weapon: p.weapon,
    bossName: g.boss?.name ?? "",
    bossHp: g.boss?.hp ?? 0,
    bossMaxHp: g.boss?.maxHp ?? 0,
    bossPhase: g.boss?.phase ?? 0,
    bossPhases: g.boss ? BOSSES[g.boss.kind].intervals.length : 0,
    bossActive: g.boss?.state === "active",
    bossDown: g.boss?.state === "dead",
  };
}

export function visibleRange(g: RunState): { x0: number; x1: number } {
  const x0 = Math.max(0, Math.floor(g.cameraX / TILE) - 1);
  const x1 = Math.min(g.level.cols - 1, Math.ceil((g.cameraX + VIEW_W) / TILE) + 1);
  return { x0, x1 };
}

/** True when the run is on the final level (level 12). */
export function isLastStand(levelId: number): boolean {
  return levelId >= PLANET_LEVELS;
}

/** Short text for the current level's goal, used by the UI. */
export function goalHintFor(levelId: number): string {
  const m = levelMeta(levelId);
  if (m.finale) return "Defeat the Galactic Overlord";
  return `Defeat ${m.boss}`;
}
