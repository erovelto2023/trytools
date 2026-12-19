/**
 * Space Defender 2030 — game rules.
 * Pure TypeScript: seeded random numbers, spawning, enemy AI, bosses, hazards,
 * power-ups, scoring, modes and HUD snapshots. No browser code lives here.
 */

import {
  ACHIEVEMENTS,
  BOSSES,
  CAMPAIGN_MISSIONS,
  EFFECT_INFO,
  EFFECT_KEYS,
  ENEMIES,
  EVENTS,
  FORMATION_ORDER,
  GALAXIES,
  GALAXY_COUNT,
  MAX_UPGRADE,
  MAX_WEAPON_LEVEL,
  MISSIONS_PER_GALAXY,
  MODES_BY_ID,
  POWERS,
  POWERS_BY_ID,
  RARE_ITEMS,
  SHIPS,
  START_LIVES,
  UPGRADES,
  VIEW_H,
  VIEW_W,
  WEAPONS,
  type ActiveEvent,
  type BossState,
  type ClearInfo,
  type Effects,
  type EnemyBullet,
  type EnemyKind,
  type EnemyState,
  type EventId,
  type FormationKind,
  type Hazard,
  type HudEffect,
  type HudState,
  type InputState,
  type ModeId,
  type Objective,
  type ObjectiveKind,
  type Pickup,
  type PlayerBullet,
  type PlayerState,
  type PowerId,
  type RunState,
  type RunStats,
  type ShipDef,
  type ShipId,
  type SpawnOrder,
  type Status,
  type UpgradeId,
  type WeaponDef,
  type WeaponId,
} from "./content";

export { VIEW_W, VIEW_H, CAMPAIGN_MISSIONS, GALAXY_COUNT, BOSSES, SHIPS, WEAPONS, POWERS, GALAXIES, ENEMIES, MODES_BY_ID };

/* ------------------------------ small helpers ----------------------------- */

const TAU = Math.PI * 2;
const MAX_PARTICLES = 260;
const MAX_PLAYER_BULLETS = 220;
const MAX_ENEMY_BULLETS = 260;
const MAX_TEXT_ITEMS = 24;
const PLAYER_R = 10;
const MIN_PLAYER_Y = 190;
const MAX_PLAYER_Y = VIEW_H - 28;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function hashText(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** The UTC calendar date as YYYY-MM-DD. It matches the day key of the online Daily board. */
export function todayString(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function dailySeed(date: string): number {
  return hashText(`space-defender-daily:${date}`) >>> 0 || 1;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${m}:${String(rest).padStart(2, "0")}`;
}

/** Deterministic 32-bit random step kept inside the run state. */
export function nextRand(g: RunState): number {
  let t = (g.rngState = (g.rngState + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function randRange(g: RunState, min: number, max: number): number {
  return min + (max - min) * nextRand(g);
}

function pick<T>(g: RunState, list: T[]): T {
  return list[Math.floor(nextRand(g) * list.length) % list.length];
}

function chance(g: RunState, probability: number): boolean {
  return nextRand(g) < probability;
}

export function shipById(id: ShipId): ShipDef {
  return SHIPS.find((ship) => ship.id === id) ?? SHIPS[0];
}

export function weaponById(id: WeaponId): WeaponDef {
  return WEAPONS.find((weapon) => weapon.id === id) ?? WEAPONS[0];
}

export function powerById(id: PowerId) {
  return POWERS_BY_ID[id] ?? POWERS[0];
}

export function sanitizeUpgrades(raw: unknown): Record<UpgradeId, number> {
  const out = {} as Record<UpgradeId, number>;
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  for (const upgrade of UPGRADES) {
    const value = Number(source[upgrade.id]);
    out[upgrade.id] = Number.isFinite(value) ? clamp(Math.round(value), 0, MAX_UPGRADE) : 0;
  }
  return out;
}

export function galaxyForMission(level: number): number {
  const safe = clamp(Math.round(Number.isFinite(level) ? level : 1), 1, CAMPAIGN_MISSIONS);
  return Math.min(GALAXY_COUNT - 1, Math.floor((safe - 1) / MISSIONS_PER_GALAXY));
}

export function missionInGalaxy(level: number): number {
  const safe = clamp(Math.round(Number.isFinite(level) ? level : 1), 1, CAMPAIGN_MISSIONS);
  return ((safe - 1) % MISSIONS_PER_GALAXY) + 1;
}

const MISSION_OBJECTIVES: ObjectiveKind[] = [
  "elimination",
  "collection",
  "survival",
  "defense",
  "elimination",
  "assault",
  "rescue",
  "elimination",
  "time",
];

export function missionObjectiveKind(level: number): ObjectiveKind {
  const galaxy = galaxyForMission(level);
  const m = missionInGalaxy(level);
  if (m === MISSIONS_PER_GALAXY) return "boss";
  return MISSION_OBJECTIVES[(m - 1 + galaxy) % MISSION_OBJECTIVES.length];
}

/** Which galaxy supplies the background and enemy pool for a run. */
export function galaxyForRun(g: RunState): number {
  if (g.mode === "campaign") return g.galaxy;
  if (g.mode === "bossrush") return g.boss ? g.boss.index : 0;
  if (g.mode === "survival") return 1;
  if (g.mode === "daily") return Math.min(GALAXY_COUNT - 1, Math.floor((Math.max(1, g.wave) - 1) / 2));
  return Math.min(GALAXY_COUNT - 1, Math.floor((Math.max(1, g.wave) - 1) / 3));
}

/** Rising difficulty number. It scales enemy health, speed and fire rate. */
export function difficultyTier(g: RunState): number {
  switch (g.mode) {
    case "campaign":
      return g.galaxy + (missionInGalaxy(g.level) - 1) * 0.08;
    case "bossrush":
      return g.bossCount * 0.8;
    case "survival":
      return g.time / 26;
    case "time":
      return (90 - g.timeLeft) / 20;
    case "endless":
    case "daily":
    case "defense":
      return (Math.max(1, g.wave) - 1) * 0.42;
  }
}

export function multiplierFor(combo: number): number {
  if (combo >= 25) return 8;
  if (combo >= 15) return 5;
  if (combo >= 10) return 4;
  if (combo >= 5) return 3;
  if (combo >= 3) return 2;
  return 1;
}

export function accuracyBonusFor(accuracy: number): { bonus: number; label: string } {
  if (accuracy >= 0.95) return { bonus: 10000, label: "Master pilot bonus" };
  if (accuracy >= 0.9) return { bonus: 5000, label: "Elite shooter bonus" };
  if (accuracy >= 0.8) return { bonus: 2000, label: "Accuracy bonus" };
  return { bonus: 0, label: "" };
}

function isDefenseMode(g: RunState): boolean {
  return g.mode === "defense" || (g.mode === "campaign" && g.objective.kind === "defense");
}

function defaultEffects(): Effects {
  const out = {} as Effects;
  for (const key of EFFECT_KEYS) out[key] = 0;
  return out;
}

function defaultStats(): RunStats {
  return {
    kills: 0,
    shotsFired: 0,
    shotsHit: 0,
    bossKills: 0,
    powerups: 0,
    rare: 0,
    cores: 0,
    asteroids: 0,
    maxCombo: 0,
    damageTaken: 0,
    wavesCleared: 0,
  };
}

function emptyObjective(partial: Partial<Objective>): Objective {
  return {
    kind: "elimination",
    label: "",
    need: 1,
    have: 0,
    timeLeft: 0,
    stationHp: 0,
    maxStationHp: 0,
    done: false,
    ...partial,
  };
}

function makeObjective(g: RunState): Objective {
  if (g.mode === "campaign") {
    const galaxy = galaxyForMission(g.level);
    const m = missionInGalaxy(g.level);
    const kind = missionObjectiveKind(g.level);
    const stationMax = 110 + galaxy * 12;
    switch (kind) {
      case "elimination": {
        const need = 12 + galaxy * 2 + m;
        return emptyObjective({ kind, label: `Destroy ${need} enemies`, need });
      }
      case "collection": {
        const need = 5 + Math.floor(galaxy / 2) + (m % 3);
        return emptyObjective({ kind, label: `Collect ${need} energy cores`, need });
      }
      case "survival": {
        const need = 20 + galaxy * 2;
        return emptyObjective({ kind, label: `Survive ${need} seconds`, need, timeLeft: need });
      }
      case "defense": {
        const need = 25 + galaxy * 2;
        return emptyObjective({
          kind,
          label: `Defend the station for ${need} seconds`,
          need,
          timeLeft: need,
          stationHp: stationMax,
          maxStationHp: stationMax,
        });
      }
      case "rescue": {
        const need = 4 + Math.floor(galaxy / 2);
        return emptyObjective({ kind, label: `Rescue ${need} astronauts`, need });
      }
      case "assault":
        return emptyObjective({ kind, label: "Destroy the alien installation", need: 1 });
      case "time": {
        const need = 14 + galaxy * 2;
        const time = 30 + galaxy * 2;
        return emptyObjective({ kind, label: `Destroy ${need} enemies before time runs out`, need, timeLeft: time });
      }
      case "boss":
        return emptyObjective({ kind, label: `Defeat ${BOSSES[Math.min(galaxy, BOSSES.length - 1)].name}`, need: 1 });
    }
  }
  if (g.mode === "endless") return emptyObjective({ label: "Clear wave 1" });
  if (g.mode === "daily") return emptyObjective({ label: "Clear wave 1 of 6" });
  if (g.mode === "bossrush") return emptyObjective({ kind: "boss", label: `Defeat ${BOSSES[0].name}` });
  if (g.mode === "survival") return emptyObjective({ kind: "survival", label: "Survive the asteroid field", need: 0 });
  if (g.mode === "time") return emptyObjective({ label: "Score attack", need: 0, timeLeft: 90 });
  return emptyObjective({
    kind: "defense",
    label: "Defend the Earth station",
    need: 0,
    stationHp: 300,
    maxStationHp: 300,
  });
}

/* -------------------------------- run start ------------------------------- */

export type CreateRunOptions = {
  mode: ModeId;
  shipId: ShipId;
  weaponId: WeaponId;
  upgrades: Record<UpgradeId, number>;
  level?: number;
  seed?: number;
  dailyDate?: string | null;
};

export function createRun(opts: CreateRunOptions): RunState {
  const up = sanitizeUpgrades(opts.upgrades);
  const ship = shipById(opts.shipId);
  const level = opts.mode === "campaign" ? clamp(Math.round(opts.level ?? 1), 1, CAMPAIGN_MISSIONS) : 1;
  const galaxy = opts.mode === "campaign" ? galaxyForMission(level) : 0;
  const dailyDate = opts.mode === "daily" ? opts.dailyDate ?? todayString() : null;
  const seed =
    opts.mode === "daily"
      ? dailySeed(dailyDate ?? todayString())
      : (Number.isFinite(opts.seed) && (opts.seed ?? 0) > 0 ? Math.floor(opts.seed as number) : Math.floor(Math.random() * 0xffffffff) || 1) >>> 0;
  const maxHp = Math.round(100 * ship.armor * (1 + 0.1 * up.armor));
  const maxShield = up.shields;
  const maxMissiles = 4 + 2 * up.missiles + (ship.id === "hunter" ? 2 : 0);
  const abilityMax = Math.max(5, ship.abilityCooldown * (1 - 0.08 * up.energy));
  const player: PlayerState = {
    x: VIEW_W / 2,
    y: VIEW_H - 88,
    vx: 0,
    vy: 0,
    hp: maxHp,
    maxHp,
    shield: maxShield,
    invuln: 1.6,
    missiles: maxMissiles,
    maxMissiles,
    weaponLevel: 1,
    abilityCharge: abilityMax,
    abilityMax,
    reviveAvailable: ship.id === "phoenix",
    fireTimer: 0,
    specialTimer: 0,
    hitFlash: 0,
  };
  const g: RunState = {
    mode: opts.mode,
    status: "ready",
    seed: seed >>> 0,
    rngState: (seed ^ 0x9e3779b9) >>> 0 || 1,
    dailyDate,
    level,
    galaxy,
    time: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    lives: START_LIVES,
    maxLives: 5,
    shipId: ship.id,
    weaponId: weaponById(opts.weaponId).id,
    upgrades: up,
    player,
    enemies: [],
    playerBullets: [],
    enemyBullets: [],
    pickups: [],
    hazards: [],
    boss: null,
    particles: [],
    texts: [],
    allies: [],
    effects: defaultEffects(),
    event: null,
    announce: null,
    objective: emptyObjective({}),
    nextId: 1,
    spawnQueue: [],
    spawnTimer: 0.8,
    wave: 1,
    wavePhase: "idle",
    waveClearTimer: 0,
    hazardTimer: 2.4,
    rescueTimer: 1.4,
    permanentCore: false,
    bossQueued: null,
    bossCount: 0,
    bossDefeatedAt: -99,
    timeLeft: opts.mode === "time" ? 90 : 0,
    pointer: null,
    sfx: [],
    shake: 0,
    stats: defaultStats(),
    lastClear: null,
    creditsEarned: 0,
    clearedGalaxiesBefore: 0,
    missionClear: false,
  };
  g.objective = makeObjective(g);
  return g;
}

export function beginRun(g: RunState): void {
  if (g.status !== "ready") return;
  g.status = "playing";
  g.pointer = null;
  g.sfx.push("start");
  const galaxyDef = GALAXIES[g.galaxy];
  if (g.mode === "campaign") {
    announce(g, galaxyDef.name.toUpperCase(), `Mission ${g.level} · ${g.objective.label}`, 2.4);
    setupCampaignMission(g);
  } else if (g.mode === "bossrush") {
    g.bossCount = 0;
    g.bossQueued = null;
    spawnBoss(g, 0);
  } else if (g.mode === "endless" || g.mode === "daily" || g.mode === "defense") {
    startWave(g, 1);
  } else if (g.mode === "time") {
    g.timeLeft = 90;
    g.spawnTimer = 0.7;
    announce(g, "TIME ATTACK", "Score as high as you can in 90 seconds.", 2.2);
  } else if (g.mode === "survival") {
    g.wave = 1;
    g.galaxy = 1;
    g.spawnTimer = 2.4;
    g.hazardTimer = 0.5;
    g.objective = emptyObjective({ kind: "survival", label: "Survive the asteroid field", need: 0 });
    announce(g, "SURVIVAL", "Stay alive in the asteroid field as long as you can.", 2.2);
  }
}

function setupCampaignMission(g: RunState): void {
  const kind = g.objective.kind;
  if (kind === "boss") {
    spawnBoss(g, g.galaxy);
  } else if (kind === "assault") {
    spawnInstallation(g);
    g.spawnTimer = 2.6;
  } else if (kind === "rescue") {
    g.rescueTimer = 1.0;
    g.spawnTimer = 0.6;
  } else {
    g.spawnTimer = 0.6;
  }
}

/* ------------------------------ state mutations ---------------------------- */

function announce(g: RunState, title: string, sub: string, duration = 2): void {
  g.announce = { title, sub, until: g.time + duration };
}

function burst(g: RunState, x: number, y: number, count: number, color: string): void {
  for (let i = 0; i < count; i++) {
    if (g.particles.length >= MAX_PARTICLES) g.particles.shift();
    const angle = nextRand(g) * TAU;
    const speed = randRange(g, 40, 210);
    const life = randRange(g, 0.25, 0.7);
    g.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      max: life,
      size: randRange(g, 1.4, 3.6),
      color,
    });
  }
}

function floatText(g: RunState, x: number, y: number, text: string, color: string): void {
  if (g.texts.length >= MAX_TEXT_ITEMS) g.texts.shift();
  g.texts.push({ x: clamp(x, 40, VIEW_W - 40), y, text, life: 0.95, max: 0.95, color });
}

function addScore(g: RunState, base: number): number {
  let mult = multiplierFor(g.combo);
  if (g.effects.score > 0) mult *= 2;
  if (g.event?.id === "double-score") mult *= 2;
  const points = Math.round(base * mult);
  g.score += points;
  return points;
}

function hasShieldAura(g: RunState, target: EnemyState): boolean {
  if (target.kind === "shield") return false;
  for (const other of g.enemies) {
    if (other.kind !== "shield" || other.hp <= 0) continue;
    const dx = other.x - target.x;
    const dy = other.y - target.y;
    if (dx * dx + dy * dy < 105 * 105) return true;
  }
  return false;
}

/** Apply damage to one enemy. Handles shields, phantoms, kills and drops. */
export function damageEnemy(g: RunState, e: EnemyState, dmg: number, silent = false): void {
  if (e.hp <= 0) return;
  if (e.kind === "phantom" && e.state === 1) return;
  let final = dmg;
  if (hasShieldAura(g, e)) final *= 0.5;
  e.hp -= final;
  if (e.hp > 0) return;
  e.hp = 0;
  killEnemy(g, e, silent);
}

function killEnemy(g: RunState, e: EnemyState, silent: boolean): void {
  const def = ENEMIES[e.kind];
  // Assault installation counts as the mission target.
  if (e.isInstallation) {
    burst(g, e.x, e.y, 34, def.color);
    burst(g, e.x, e.y, 20, "#fbbf24");
    for (let i = 0; i < 3; i++) dropPickup(g, e.x + (i - 1) * 28, e.y, "power", i === 0 ? "triple" : i === 1 ? "repair" : "shield");
    g.shake = Math.max(g.shake, 18);
    g.sfx.push("bossdown");
    if (g.objective.kind === "assault") {
      g.objective.have = 1;
    }
    if (silent) return;
  } else {
    burst(g, e.x, e.y, e.kind === "destroyer" || e.kind === "mothership" ? 18 : 8, e.golden ? "#fde047" : def.color);
    if (g.sfx.length < 8) g.sfx.push(e.kind === "destroyer" || e.kind === "mothership" ? "explode" : "kill");
  }
  if (!silent) {
    g.combo += 1;
    g.comboTimer = 3.2;
    g.stats.kills += 1;
    g.stats.maxCombo = Math.max(g.stats.maxCombo, g.combo);
    const points = addScore(g, e.golden ? 3000 : def.score);
    const mult = multiplierFor(g.combo);
    floatText(g, e.x, e.y, mult > 1 ? `+${points} x${mult}` : `+${points}`, e.golden ? "#fde047" : "#e2e8f0");
  }
  // drops
  if (e.carryCore) {
    dropPickup(g, e.x, e.y, "core");
  } else if (g.objective.kind === "collection" && chance(g, 0.14)) {
    dropPickup(g, e.x, e.y, "core");
  }
  const powerChance =
    e.golden || e.isInstallation
      ? 1
      : e.kind === "mothership"
        ? 0.75
        : e.kind === "destroyer"
          ? 0.42
          : e.kind === "kamikaze"
            ? 0
            : 0.11;
  if (chance(g, powerChance)) {
    dropPickup(g, e.x, e.y, "power", pickPower(g));
    if (e.golden) dropPickup(g, e.x + 18, e.y, "power", pickPower(g));
  }
  if (chance(g, e.golden ? 0.35 : 0.025)) {
    dropPickup(g, e.x + 10, e.y, "rare");
  }
}

function pickPower(g: RunState): PowerId {
  const weights: [PowerId, number][] = [
    ["double", 1],
    ["triple", 0.7],
    ["rapid", 1],
    ["shield", 0.9],
    ["life", 0.22],
    ["missiles", 0.9],
    ["energy", 0.7],
    ["speed", 0.8],
    ["magnet", 0.6],
    ["emp", 0.7],
    ["megabomb", 0.5],
    ["timeslow", 0.7],
    ["repair", 0.9],
    ["invincible", 0.4],
    ["score", 0.7],
  ];
  let total = 0;
  for (const [, weight] of weights) total += weight;
  let roll = nextRand(g) * total;
  for (const [id, weight] of weights) {
    roll -= weight;
    if (roll <= 0) return id;
  }
  return "double";
}

function dropPickup(g: RunState, x: number, y: number, kind: Pickup["kind"], power: PowerId | null = null): void {
  if (g.pickups.length > 30) return;
  const rare = kind === "rare" ? pick(g, RARE_ITEMS) : "";
  g.pickups.push({
    x: clamp(x, 20, VIEW_W - 20),
    y: Math.max(10, y),
    vx: kind === "astronaut" ? randRange(g, -16, 16) : randRange(g, -22, 22),
    vy: kind === "astronaut" ? 38 : kind === "core" ? 54 : kind === "power" ? 62 : 58,
    r: kind === "astronaut" ? 12 : kind === "core" ? 10 : 13,
    kind,
    power,
    rare,
    age: 0,
    life: kind === "astronaut" ? 20 : 14,
  });
}

/* ------------------------------- player actions ---------------------------- */

function aimPoint(g: RunState): { x: number; y: number } {
  if (isDefenseMode(g)) return { x: VIEW_W / 2, y: VIEW_H - 20 };
  const p = g.player;
  if (g.effects.cloak > 0) return { x: p.x, y: VIEW_H + 60 };
  return { x: p.x, y: p.y };
}

function abilityPower(g: RunState): number {
  const ship = shipById(g.shipId);
  let power = ship.firepower * (1 + 0.08 * g.upgrades.weapons) * (1 + 0.18 * difficultyTier(g));
  if (g.effects.double > 0) power *= 1.6;
  return power;
}

function addPBullet(
  g: RunState,
  x: number,
  y: number,
  vx: number,
  vy: number,
  opts: { r: number; dmg: number; color: string; kind: string; pierce?: number; homing?: boolean; life?: number; splash?: number }
): void {
  if (g.playerBullets.length >= MAX_PLAYER_BULLETS) return;
  g.playerBullets.push({
    x,
    y,
    vx,
    vy,
    r: opts.r,
    dmg: opts.dmg,
    pierce: opts.pierce ?? 0,
    homing: opts.homing ?? false,
    life: opts.life ?? 2.4,
    kind: opts.kind,
    color: opts.color,
    splash: opts.splash ?? 0,
    hit: false,
    hitIds: [],
  });
  g.stats.shotsFired += 1;
}

function firePrimary(g: RunState): void {
  const p = g.player;
  const ship = shipById(g.shipId);
  const weapon = weaponById(g.weaponId);
  let rate = weapon.rate * (1 + 0.05 * g.upgrades.targeting);
  if (g.effects.rapid > 0) rate *= 1.7;
  if (g.event?.id === "weapon-overload") rate *= 1.3;
  if (g.effects.barrage > 0) rate *= 1.5;
  if (g.effects.overdrive > 0) rate *= 1.25;
  p.fireTimer = 1 / rate;

  let dmgMult = ship.firepower * (1 + 0.08 * g.upgrades.weapons) * (1 + 0.15 * (p.weaponLevel - 1));
  if (g.effects.double > 0) dmgMult *= 2;
  if (g.event?.id === "weapon-overload") dmgMult *= 1.5;
  if (g.effects.cloak > 0) dmgMult *= 1.5;

  const L = p.weaponLevel;
  const nx = p.x;
  const ny = p.y - 18;
  const baseDmg = weapon.damage * dmgMult;
  const color = weapon.color;

  if (g.weaponId === "laser") {
    const speed = 650;
    const lanes: { off: number; ang: number }[] = [{ off: 0, ang: 0 }];
    if (L >= 2) lanes.push({ off: -8, ang: 0 }, { off: 8, ang: 0 });
    if (L >= 3) lanes.splice(0, 1, { off: 0, ang: 0 }, { off: -9, ang: -0.05 }, { off: 9, ang: 0.05 });
    if (L >= 4) lanes.push({ off: -15, ang: -0.2 }, { off: 15, ang: 0.2 });
    if (L >= 5) lanes.push({ off: -17, ang: -0.38 }, { off: 17, ang: 0.38 });
    for (const lane of lanes) {
      addPBullet(g, nx + lane.off, ny, Math.sin(lane.ang) * speed, -Math.cos(lane.ang) * speed, {
        r: L >= 5 ? 4 : 3.4,
        dmg: baseDmg,
        color,
        kind: "laser",
      });
    }
  } else if (g.weaponId === "plasma") {
    const speed = 540;
    const positions = L >= 5 ? [-13, 0, 13] : L >= 3 ? [-9, 9] : [0];
    const splash = L >= 3 ? 26 + L * 5 : 0;
    for (const off of positions) {
      addPBullet(g, nx + off, ny, 0, -speed, {
        r: 7 + (L >= 4 ? 1.5 : 0),
        dmg: baseDmg,
        color,
        kind: "plasma",
        splash,
      });
    }
  } else if (g.weaponId === "spread") {
    const count = 3 + Math.floor((L - 1) / 2);
    const total = 0.5 + 0.07 * L;
    const speed = 590;
    for (let i = 0; i < count; i++) {
      const angle = count > 1 ? -total / 2 + (total * i) / (count - 1) : 0;
      addPBullet(g, nx, ny, Math.sin(angle) * speed, -Math.cos(angle) * speed, {
        r: 4,
        dmg: baseDmg,
        color,
        kind: "spread",
      });
    }
  } else if (g.weaponId === "seeker") {
    const count = 1 + Math.floor((L - 1) / 2);
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) / 2) * 14;
      addPBullet(g, nx + off, ny, off * 2.2, -430, {
        r: 4.6,
        dmg: baseDmg,
        color,
        kind: "seeker",
        homing: true,
        life: 2.8,
      });
    }
  } else {
    // railgun
    addPBullet(g, nx, ny, 0, -940, {
      r: L >= 4 ? 5.4 : 4.2,
      dmg: baseDmg,
      color,
      kind: "rail",
      pierce: 2 + L,
      life: 1.2,
    });
    if (L >= 4) {
      addPBullet(g, nx - 9, ny, -110, -900, { r: 3, dmg: baseDmg * 0.5, color, kind: "rail", pierce: 1, life: 1.2 });
      addPBullet(g, nx + 9, ny, 110, -900, { r: 3, dmg: baseDmg * 0.5, color, kind: "rail", pierce: 1, life: 1.2 });
    }
  }

  if (g.effects.barrage > 0) {
    for (const angle of [-0.62, -0.34, 0.34, 0.62]) {
      addPBullet(g, nx, ny + 4, Math.sin(angle) * 600, -Math.cos(angle) * 600, {
        r: 3.6,
        dmg: baseDmg * 0.6,
        color: "#fca5a5",
        kind: "laser",
      });
    }
  }
  if (g.sfx.length < 6) g.sfx.push(weapon.sfx);
}

/** Fire one homing missile from the bay. Returns false when the bay is empty. */
export function fireSpecial(g: RunState): boolean {
  if (g.status !== "playing") return false;
  const p = g.player;
  if (p.specialTimer > 0) return false;
  if (p.missiles <= 0) {
    if (g.sfx.length < 6) g.sfx.push("empty");
    return false;
  }
  p.missiles -= 1;
  p.specialTimer = 0.26;
  const ship = shipById(g.shipId);
  const dmg = 52 * ship.firepower * (1 + 0.1 * g.upgrades.missiles) * (1 + 0.15 * difficultyTier(g)) * (g.effects.double > 0 ? 1.8 : 1);
  addPBullet(g, p.x, p.y - 12, 0, -420, {
    r: 5.2,
    dmg,
    color: "#fb7185",
    kind: "missile",
    homing: true,
    life: 3.2,
    splash: 44,
  });
  if (g.sfx.length < 6) g.sfx.push("missile");
  return true;
}

/** Activate the ship's special ability when its energy is full. */
export function useAbility(g: RunState): boolean {
  if (g.status !== "playing") return false;
  const p = g.player;
  if (p.abilityCharge < p.abilityMax) {
    if (g.sfx.length < 6) g.sfx.push("empty");
    return false;
  }
  p.abilityCharge = 0;
  const ship = shipById(g.shipId);
  const power = abilityPower(g);
  g.shake = Math.max(g.shake, 6);
  g.sfx.push("ability");
  switch (g.shipId) {
    case "falcon": {
      const width = 34;
      for (const e of g.enemies) {
        if (e.hp > 0 && Math.abs(e.x - p.x) < width + e.r && e.y < p.y) damageEnemy(g, e, 115 * power);
      }
      if (g.boss && Math.abs(g.boss.x - p.x) < 90) hitBoss(g, 150 * power, p.x, 120);
      for (let y = p.y - 20; y > 0; y -= 34) {
        if (g.particles.length < MAX_PARTICLES - 2) {
          g.particles.push({ x: p.x + randRange(g, -6, 6), y, vx: 0, vy: -220, life: 0.3, max: 0.3, size: 4, color: "#67e8f9" });
        }
      }
      g.enemies = g.enemies.filter((e) => e.hp > 0);
      break;
    }
    case "viper":
      g.effects.overdrive = Math.max(g.effects.overdrive, 4);
      p.invuln = Math.max(p.invuln, 0.8);
      break;
    case "titan":
      p.shield = Math.min(5, p.shield + 3);
      p.invuln = Math.max(p.invuln, 1.5);
      break;
    case "phantom":
      g.effects.cloak = Math.max(g.effects.cloak, 5);
      break;
    case "nova": {
      burst(g, p.x, p.y, 30, "#f472b6");
      g.shake = Math.max(g.shake, 11);
      for (const e of g.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 240) damageEnemy(g, e, 135 * power);
      }
      if (g.boss && Math.hypot(g.boss.x - p.x, g.boss.y - p.y) < 280) hitBoss(g, 170 * power, g.boss.x, g.boss.y);
      for (const b of g.enemyBullets) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < 190) burst(g, b.x, b.y, 1, "#f9a8d4");
      }
      g.enemyBullets = g.enemyBullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) >= 190);
      g.enemies = g.enemies.filter((e) => e.hp > 0);
      break;
    }
    case "hunter": {
      for (let i = 0; i < 6; i++) {
        const angle = -Math.PI / 2 + (i - 2.5) * 0.24;
        addPBullet(g, p.x, p.y - 10, Math.cos(angle) * 320, Math.sin(angle) * 320 - 120, {
          r: 5,
          dmg: 46 * power * 0.8,
          color: "#fdba74",
          kind: "missile",
          homing: true,
          life: 3,
          splash: 38,
        });
      }
      break;
    }
    case "tempest": {
      const targets = g.enemies
        .filter((e) => e.hp > 0)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        .slice(0, 8);
      let lastX = p.x;
      let lastY = p.y - 12;
      targets.forEach((e, i) => {
        const dmg = 95 * power * Math.pow(0.86, i);
        const midX = (lastX + e.x) / 2 + randRange(g, -12, 12);
        const midY = (lastY + e.y) / 2 + randRange(g, -12, 12);
        burst(g, midX, midY, 3, "#67e8f9");
        damageEnemy(g, e, dmg);
        lastX = e.x;
        lastY = e.y;
      });
      if (targets.length === 0 && g.boss) hitBoss(g, 150 * power, g.boss.x, g.boss.y);
      g.enemies = g.enemies.filter((e) => e.hp > 0);
      break;
    }
    case "destroyer":
      g.effects.barrage = Math.max(g.effects.barrage, 3.5);
      break;
    case "phoenix":
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.5));
      p.invuln = Math.max(p.invuln, 1.2);
      p.reviveAvailable = true;
      burst(g, p.x, p.y, 18, "#fb7185");
      break;
    case "quantum": {
      const oldX = p.x;
      const oldY = p.y;
      p.y = Math.max(MIN_PLAYER_Y, p.y - 150);
      p.x = clamp(p.x, 40, VIEW_W - 40);
      p.invuln = Math.max(p.invuln, 1.5);
      g.enemyBullets = g.enemyBullets.filter((b) => Math.hypot(b.x - oldX, b.y - oldY) > 100 && Math.hypot(b.x - p.x, b.y - p.y) > 90);
      burst(g, oldX, oldY, 10, ship.color);
      burst(g, p.x, p.y, 10, ship.accent);
      break;
    }
  }
  const label = ship.abilityName;
  floatText(g, p.x, p.y - 34, label.toUpperCase(), ship.accent);
  return true;
}

export function applyPower(g: RunState, id: PowerId): void {
  const p = g.player;
  switch (id) {
    case "double":
      g.effects.double = Math.max(g.effects.double, 12);
      break;
    case "triple":
      if (p.weaponLevel < MAX_WEAPON_LEVEL) {
        p.weaponLevel += 1;
        floatText(g, p.x, p.y - 44, `WEAPON LEVEL ${p.weaponLevel}`, "#38bdf8");
      } else {
        g.score += 2000;
      }
      break;
    case "rapid":
      g.effects.rapid = Math.max(g.effects.rapid, 12);
      break;
    case "shield":
      p.shield = Math.min(5, p.shield + 1);
      break;
    case "life":
      g.lives = Math.min(g.maxLives, g.lives + 1);
      break;
    case "missiles":
      p.missiles = p.maxMissiles;
      break;
    case "energy":
      p.abilityCharge = p.abilityMax;
      break;
    case "speed":
      g.effects.speed = Math.max(g.effects.speed, 12);
      break;
    case "magnet":
      g.effects.magnet = Math.max(g.effects.magnet, 12);
      break;
    case "emp":
      for (const e of g.enemies) {
        if (e.hp <= 0) continue;
        e.stun = Math.max(e.stun, 4);
        damageEnemy(g, e, 20 * (1 + 0.18 * difficultyTier(g)));
      }
      if (g.boss) g.boss.stunned = Math.max(g.boss.stunned, 2.2);
      g.enemies = g.enemies.filter((e) => e.hp > 0);
      burst(g, p.x, p.y, 22, "#93c5fd");
      break;
    case "megabomb": {
      const hit = 170 * (1 + 0.2 * difficultyTier(g));
      for (const e of g.enemies) if (e.hp > 0) damageEnemy(g, e, hit);
      if (g.boss) hitBoss(g, hit * 1.2, g.boss.x, g.boss.y);
      for (const b of g.enemyBullets) burst(g, b.x, b.y, 1, b.color);
      g.enemyBullets = [];
      g.enemies = g.enemies.filter((e) => e.hp > 0);
      g.shake = Math.max(g.shake, 14);
      break;
    }
    case "timeslow":
      g.effects.timeslow = Math.max(g.effects.timeslow, 5);
      break;
    case "repair":
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.45));
      break;
    case "invincible":
      g.effects.invincible = Math.max(g.effects.invincible, 6);
      break;
    case "score":
      g.effects.score = Math.max(g.effects.score, 15);
      break;
  }
  const def = POWERS_BY_ID[id];
  floatText(g, p.x, p.y - 30, def.name.toUpperCase(), def.color);
}

/* ---------------------------------- boss ---------------------------------- */

function spawnBoss(g: RunState, index: number): void {
  const def = BOSSES[clamp(index, 0, BOSSES.length - 1)];
  const galaxy = g.mode === "campaign" ? g.galaxy : def.index;
  const hpFactor =
    g.mode === "campaign" ? 0.55 + galaxy * 0.06 : g.mode === "bossrush" ? 0.6 : 0.62;
  const hp = Math.round(def.hp * hpFactor);
  const armorHp = Math.round(hp * 0.16);
  const boss: BossState = {
    index: def.index,
    x: VIEW_W / 2,
    y: -90,
    hp,
    maxHp: hp,
    armor: [armorHp, armorHp],
    maxArmor: armorHp,
    phase: 1,
    age: 0,
    entering: 1.6,
    timer: 0,
    patternTimer: 1.1,
    patternIndex: 0,
    patternStep: 0,
    coreOpen: false,
    coreTimer: 2.4,
    invuln: 0,
    stunned: 0,
    minionTimer: 4,
    spiralAngle: 0,
    dying: 0,
  };
  g.boss = boss;
  g.permanentCore = false;
  g.objective = emptyObjective({
    kind: "boss",
    label: `Defeat ${def.name}`,
    need: 1,
    stationHp: g.objective.stationHp,
    maxStationHp: g.objective.maxStationHp,
  });
  announce(g, def.name, def.desc, 2.4);
  g.sfx.push("boss");
}

function eBullet(
  g: RunState,
  x: number,
  y: number,
  vx: number,
  vy: number,
  r: number,
  dmg: number,
  kind: string,
  color: string,
  life = 6
): void {
  if (g.enemyBullets.length >= MAX_ENEMY_BULLETS) return;
  if (x < -20 || x > VIEW_W + 20 || y < -30 || y > VIEW_H + 30) return;
  g.enemyBullets.push({ x, y, vx, vy, r, dmg, life, kind, color });
}

function aimAngleTo(g: RunState, fromX: number, fromY: number): number {
  const target = aimPoint(g);
  return Math.atan2(target.y - fromY, target.x - fromX);
}

const PATTERN_GAP: Record<string, number> = {
  fan: 1.7,
  aimed: 1.5,
  rain: 2.1,
  spiral: 1.6,
  rings: 2.0,
  laser: 2.2,
  sweep: 2.0,
  minions: 2.2,
};

function bossFire(g: RunState, boss: BossState, pattern: string): void {
  const def = BOSSES[boss.index];
  const speed = 1 + 0.1 * (boss.phase - 1);
  const cx = boss.x;
  const cy = boss.y + 26;
  switch (pattern) {
    case "fan": {
      const aim = aimAngleTo(g, cx, cy);
      for (let i = -3; i <= 3; i++) {
        const a = aim + i * 0.2;
        eBullet(g, cx, cy, Math.cos(a) * 155 * speed, Math.sin(a) * 155 * speed, 5, 12, "shot", def.accent);
      }
      break;
    }
    case "aimed": {
      const aim = aimAngleTo(g, cx, cy);
      for (let i = -1; i <= 1; i++) {
        const a = aim + i * 0.07;
        eBullet(g, cx, cy, Math.cos(a) * 235 * speed, Math.sin(a) * 235 * speed, 4, 12, "shot", def.accent);
      }
      break;
    }
    case "rain": {
      const count = 8;
      for (let i = 0; i < count; i++) {
        const x = 40 + (i * (VIEW_W - 80)) / (count - 1);
        eBullet(g, x, 12, 0, 145 * speed, 4.5, 10, "shot", def.color);
      }
      break;
    }
    case "spiral": {
      boss.spiralAngle += 0.55;
      const count = 12;
      for (let i = 0; i < count; i++) {
        const a = boss.spiralAngle + (i * TAU) / count;
        eBullet(g, cx, cy, Math.cos(a) * 140 * speed, Math.sin(a) * 140 * speed, 4.5, 10, "orb", def.accent);
      }
      break;
    }
    case "rings": {
      const count = 14;
      for (let i = 0; i < count; i++) {
        const a = (i * TAU) / count + boss.age;
        eBullet(g, cx, cy, Math.cos(a) * 128 * speed, Math.sin(a) * 128 * speed, 5, 11, "orb", def.color);
      }
      break;
    }
    case "laser": {
      const target = aimPoint(g);
      for (let i = 0; i < 5; i++) {
        const x = clamp(target.x + (i - 2) * 7, 12, VIEW_W - 12);
        eBullet(g, x, cy, 0, 400 * speed, 3.6, 14, "beam", "#f0abfc");
      }
      g.sfx.push("bosslaser");
      break;
    }
    case "sweep": {
      const count = 7;
      for (let i = 0; i < count; i++) {
        const a = Math.PI * (0.22 + (0.56 * i) / (count - 1));
        eBullet(g, cx, cy, Math.cos(a) * 150 * speed, Math.sin(a) * 150 * speed, 5, 11, "shot", def.accent);
      }
      break;
    }
    case "minions": {
      const pool = GALAXIES[def.index % GALAXY_COUNT].pool.filter((kind) => kind !== "mothership");
      for (let i = 0; i < 3; i++) {
        if (g.enemies.length >= 22) break;
        const kind = pool[(i + boss.patternStep) % pool.length];
        const x = clamp(cx + (i - 1) * 70, 40, VIEW_W - 40);
        spawnEnemy(g, makeOrder(kind, x, boss.y + 10, "sine", {
          baseX: x,
          swayAmp: 30,
          swayFreq: 1.5,
          tierBoost: 0.6,
          hpScale: 0.7,
        }));
      }
      g.sfx.push("spawn");
      break;
    }
  }
  if (g.sfx.length < 6 && pattern === "fan") g.sfx.push("bossfire");
}

/** Hit the boss. Side pods absorb hits until they break; the core takes more when open. */
export function hitBoss(g: RunState, dmg: number, x: number, _y: number): void {
  const boss = g.boss;
  if (!boss || boss.hp <= 0) return;
  if (boss.entering > 0 || boss.invuln > 0) return;
  const def = BOSSES[boss.index];
  let remaining = dmg;
  for (const side of [-1, 1]) {
    const idx = side < 0 ? 0 : 1;
    if (boss.armor[idx] > 0 && Math.abs(x - (boss.x + side * 86)) < 44) {
      const dealt = Math.min(boss.armor[idx], remaining);
      boss.armor[idx] = Math.max(0, boss.armor[idx] - dealt);
      remaining -= dealt;
      if (boss.armor[idx] <= 0) {
        burst(g, boss.x + side * 86, boss.y + 8, 20, def.accent);
        floatText(g, boss.x + side * 86, boss.y + 30, "ARMOR DOWN +1500", "#fbbf24");
        g.score += 1500;
        g.shake = Math.max(g.shake, 9);
        g.sfx.push("explode");
        if (boss.armor[0] <= 0 && boss.armor[1] <= 0) {
          g.permanentCore = true;
          boss.coreOpen = true;
          announce(g, "CORE EXPOSED", `${def.name}'s armor is gone.`, 1.8);
        }
      }
      if (remaining <= 0) return;
    }
  }
  if (Math.abs(x - boss.x) > 104) return;
  const mult = g.permanentCore ? 1.15 : boss.coreOpen ? 1.6 : 0.42;
  boss.hp = Math.max(0, boss.hp - remaining * mult);
  if (boss.hp <= 0) return;
  const nextPhase = boss.hp > boss.maxHp * 0.66 ? 1 : boss.hp > boss.maxHp * 0.33 ? 2 : 3;
  if (nextPhase > boss.phase) {
    boss.phase = nextPhase;
    boss.invuln = 0.9;
    boss.patternTimer = 1.0;
    boss.coreTimer = 2.0;
    announce(g, `PHASE ${nextPhase}`, `${def.name} changes its attack.`, 1.6);
    burst(g, boss.x, boss.y, 24, def.accent);
    g.shake = Math.max(g.shake, 10);
    g.sfx.push("bossphase");
  }
}

function updateBoss(g: RunState, dt: number, slow: number): void {
  if (g.mode === "bossrush" && !g.boss && g.bossQueued !== null && g.time - g.bossDefeatedAt >= 2.1) {
    const next = g.bossQueued;
    g.bossQueued = null;
    spawnBoss(g, next);
    return;
  }
  const boss = g.boss;
  if (!boss) return;
  const def = BOSSES[boss.index];
  boss.age += dt;
  if (boss.entering > 0) {
    boss.entering -= dt;
    const k = 1 - Math.max(0, boss.entering) / 1.6;
    const ease = 1 - Math.pow(1 - k, 2);
    boss.y = -90 + 215 * ease;
    if (boss.entering <= 0) {
      boss.y = 125;
      g.sfx.push("bossroar");
    }
    return;
  }
  boss.y = 125 + Math.sin(boss.age * 0.9) * 16;
  boss.x = VIEW_W / 2 + Math.sin(boss.age * 0.5 + boss.index) * 118;
  if (boss.invuln > 0) boss.invuln = Math.max(0, boss.invuln - dt);
  if (boss.stunned > 0) boss.stunned = Math.max(0, boss.stunned - dt);
  const armorLeft = boss.armor[0] > 0 || boss.armor[1] > 0;
  if (!armorLeft) {
    g.permanentCore = true;
    boss.coreOpen = true;
  } else {
    boss.coreTimer -= dt;
    if (boss.coreTimer <= 0) {
      boss.coreOpen = !boss.coreOpen;
      boss.coreTimer = boss.coreOpen ? (boss.phase === 3 ? 3 : 2.2) : boss.phase === 2 ? 1.8 : 2.4;
    }
  }
  if (boss.stunned > 0 || g.event?.id === "emp-storm") return;
  boss.patternTimer -= dt * slow;
  if (boss.patternTimer <= 0) {
    const list = def.patterns[Math.min(2, boss.phase - 1)];
    const pattern = list[boss.patternIndex % list.length];
    bossFire(g, boss, pattern);
    boss.patternIndex += 1;
    boss.patternStep += 1;
    const gap = PATTERN_GAP[pattern] ?? 1.7;
    boss.patternTimer = gap * (boss.phase === 3 ? 0.72 : boss.phase === 2 ? 0.86 : 1);
    if (boss.index === 6) {
      // Quantum Beast teleports to a new spot after some attacks.
      burst(g, boss.x, boss.y, 12, def.accent);
    }
  }
  if (boss.hp <= 0) defeatBoss(g);
}

function defeatBoss(g: RunState): void {
  const boss = g.boss;
  if (!boss) return;
  const def = BOSSES[boss.index];
  g.boss = null;
  g.stats.bossKills += 1;
  g.combo += 1;
  g.comboTimer = 3.2;
  g.stats.maxCombo = Math.max(g.stats.maxCombo, g.combo);
  const points = addScore(g, 25000);
  floatText(g, boss.x, boss.y, `+${points}`, "#fde047");
  g.creditsEarned += 400;
  for (let i = 0; i < 20; i++) {
    burst(g, boss.x + randRange(g, -70, 70), boss.y + randRange(g, -40, 40), 6, i % 2 ? def.accent : def.color);
  }
  for (const b of g.enemyBullets) {
    if (g.particles.length < MAX_PARTICLES) {
      g.particles.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.3, max: 0.3, size: 2, color: b.color });
    }
  }
  g.enemyBullets = [];
  g.bossDefeatedAt = g.time;
  g.shake = Math.max(g.shake, 22);
  g.sfx.push("bossdown");
  dropPickup(g, clamp(boss.x - 44, 30, VIEW_W - 30), boss.y, "power", "triple");
  dropPickup(g, boss.x, boss.y, "power", "repair");
  dropPickup(g, clamp(boss.x + 44, 30, VIEW_W - 30), boss.y, "power", g.player.missiles < g.player.maxMissiles ? "missiles" : "shield");
  if (g.mode === "campaign") {
    if (g.objective.kind === "boss") {
      g.objective.have = 1;
      g.objective.done = true;
    }
    completeMission(g);
    return;
  }
  if (g.mode === "bossrush") {
    g.bossCount += 1;
    if (g.bossCount >= BOSSES.length) {
      winRun(g, 900);
    } else {
      g.bossQueued = g.bossCount;
      g.objective = emptyObjective({
        kind: "boss",
        label: `Defeat ${BOSSES[g.bossCount].name}`,
        need: 1,
      });
      announce(g, `${BOSSES[g.bossCount].name} APPROACHES`, "Next boss incoming.", 1.8);
    }
    return;
  }
  if (g.mode === "daily") {
    winRun(g, 500);
    return;
  }
  if (g.mode === "endless") {
    g.objective.done = true;
    g.wavePhase = "clearing";
    g.waveClearTimer = 2.0;
    g.stats.wavesCleared += 1;
    applyWaveHeal(g);
  }
}

/* -------------------------------- formations ------------------------------- */

function makeOrder(kind: EnemyKind, x: number, y: number, pattern: string, extra: Partial<SpawnOrder> = {}): SpawnOrder {
  return {
    delay: extra.delay ?? 0,
    kind,
    x,
    y,
    pattern,
    baseX: extra.baseX ?? x,
    targetY: extra.targetY ?? 130,
    swayAmp: extra.swayAmp ?? 0,
    swayFreq: extra.swayFreq ?? 1.2,
    hold: extra.hold ?? 0,
    tierBoost: extra.tierBoost ?? 0,
    golden: extra.golden ?? false,
    carryCore: extra.carryCore ?? false,
    isInstallation: extra.isInstallation ?? false,
    hpScale: extra.hpScale ?? 1,
  };
}

function runPool(g: RunState): EnemyKind[] {
  const galaxy = galaxyForRun(g);
  const tier = difficultyTier(g);
  return GALAXIES[galaxy].pool.filter((kind) => kind !== "mothership" || tier >= 3 || (g.mode === "campaign" && g.galaxy >= 9));
}

function pickFormation(g: RunState, tier: number): FormationKind {
  let list = FORMATION_ORDER;
  if (tier < 1.2) list = FORMATION_ORDER.filter((kind) => kind !== "escort");
  return pick(g, list);
}

function queueFormation(g: RunState, kind: FormationKind, tier: number): void {
  const pool = runPool(g);
  const fastPool = pool.filter((k) => k === "kamikaze" || k === "interceptor" || k === "hunter" || k === "swarmer" || k === "phantom");
  const pickKind = (): EnemyKind => pick(g, pool.length > 0 ? pool : ["scout"]);
  const pickFast = (): EnemyKind => pick(g, fastPool.length > 0 ? fastPool : pool.length > 0 ? pool : ["scout"]);
  const baseTier = tier;

  if (kind === "v") {
    const n = 5 + (tier >= 4 ? 1 : 0);
    const cx = randRange(g, 150, 330);
    for (let i = 0; i < n; i++) {
      const off = i - (n - 1) / 2;
      const x = clamp(cx + off * 38, 30, VIEW_W - 30);
      g.spawnQueue.push(
        makeOrder(pickKind(), x, -30 - Math.abs(off) * 20, "hover", {
          delay: i * 0.1,
          baseX: x,
          targetY: 82 + Math.abs(off) * 22,
          swayAmp: 14,
          swayFreq: 1.3,
          tierBoost: baseTier,
        })
      );
    }
  } else if (kind === "diamond") {
    const offsets: [number, number][] = [
      [0, 0],
      [-44, 22],
      [44, 22],
      [0, 44],
      [-22, 66],
      [22, 66],
      [0, 88],
    ];
    const cx = randRange(g, 160, 320);
    offsets.forEach(([ox, oy], i) => {
      const x = clamp(cx + ox, 30, VIEW_W - 30);
      g.spawnQueue.push(
        makeOrder(pickKind(), x, -30 - i * 8, "hover", {
          delay: i * 0.09,
          baseX: x,
          targetY: 58 + oy,
          swayAmp: 10,
          swayFreq: 1.1,
          tierBoost: baseTier,
        })
      );
    });
  } else if (kind === "circle") {
    const n = 6 + (tier >= 3 ? 1 : 0);
    const cx = randRange(g, 140, 340);
    const cy = randRange(g, 150, 200);
    for (let i = 0; i < n; i++) {
      g.spawnQueue.push(
        makeOrder(pickKind(), cx, -30, "circle", {
          delay: i * 0.08,
          baseX: cx,
          targetY: cy,
          swayAmp: 78,
          swayFreq: 0.85,
          hold: 1.0,
          tierBoost: baseTier,
        })
      );
    }
  } else if (kind === "horizontal") {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const x = 52 + (i * (VIEW_W - 104)) / (n - 1);
      g.spawnQueue.push(
        makeOrder(pickKind(), x, -30 - (i % 2) * 16, "sine", {
          delay: i * 0.1,
          baseX: x,
          swayAmp: 26,
          swayFreq: 1.0,
          tierBoost: baseTier,
        })
      );
    }
  } else if (kind === "columns") {
    const cx = randRange(g, 170, 310);
    for (let col = 0; col < 2; col++) {
      for (let row = 0; row < 3; row++) {
        const x = cx + (col === 0 ? -62 : 62);
        g.spawnQueue.push(
          makeOrder(pickKind(), x, -30 - row * 34, "sine", {
            delay: col * 0.12 + row * 0.14,
            baseX: x,
            swayAmp: 26,
            swayFreq: 1.4,
            tierBoost: baseTier,
          })
        );
      }
    }
  } else if (kind === "swarm") {
    const n = Math.min(9, 6 + Math.floor(tier));
    const swarmPool = pool.includes("swarmer") ? "swarmer" : pickFast();
    for (let i = 0; i < n; i++) {
      const x = randRange(g, 40, VIEW_W - 40);
      const k = i % 3 === 0 ? pickFast() : swarmPool;
      g.spawnQueue.push(
        makeOrder(k, x, -30 - i * 14, "divePlayer", {
          delay: i * 0.12,
          baseX: x,
          swayAmp: 0,
          swayFreq: 1,
          tierBoost: baseTier,
        })
      );
    }
  } else if (kind === "surround") {
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < 3; i++) {
        const left = side === 0;
        const x = left ? -32 : VIEW_W + 32;
        const baseX = left ? 62 + i * 22 : VIEW_W - 62 - i * 22;
        g.spawnQueue.push(
          makeOrder(pickFast(), x, 70 + i * 26, "side", {
            delay: side * 0.2 + i * 0.12,
            baseX,
            targetY: 100 + i * 34,
            swayAmp: 16,
            swayFreq: 1.3,
            tierBoost: baseTier,
          })
        );
      }
    }
  } else if (kind === "split") {
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < 3; i++) {
        const x = (side === 0 ? 110 : VIEW_W - 110) + (i - 1) * 34 * (side === 0 ? 1 : -1);
        g.spawnQueue.push(
          makeOrder(pickKind(), x, -30 - i * 20, "sine", {
            delay: i * 0.12 + side * 0.16,
            baseX: x,
            swayAmp: 22,
            swayFreq: 1.3,
            tierBoost: baseTier,
          })
        );
      }
    }
  } else if (kind === "ambush") {
    for (let i = 0; i < 4; i++) {
      const x = 62 + i * 118 + randRange(g, -16, 16);
      g.spawnQueue.push(
        makeOrder(pickFast(), x, -34, "dive", {
          delay: i * 0.16,
          baseX: x,
          targetY: 84 + i * 16,
          swayAmp: 12,
          swayFreq: 1.6,
          hold: 0.4 + i * 0.07,
          tierBoost: baseTier,
        })
      );
    }
  } else {
    // escort
    g.spawnQueue.push(
      makeOrder("mothership", VIEW_W / 2, -46, "hover", {
        baseX: VIEW_W / 2,
        targetY: 92,
        swayAmp: 64,
        swayFreq: 0.55,
        hpScale: 0.85,
        tierBoost: baseTier,
      })
    );
    for (let i = 0; i < 4; i++) {
      const x = i < 2 ? 150 - i * 40 : VIEW_W - 150 + (i - 2) * 40;
      g.spawnQueue.push(
        makeOrder(pickKind(), x, -30, "hover", {
          delay: 0.15 + i * 0.1,
          baseX: x,
          targetY: 90 + (i % 2) * 26,
          swayAmp: 14,
          swayFreq: 1.5,
          tierBoost: baseTier,
        })
      );
    }
  }
}

function spawnInstallation(g: RunState): void {
  const hpTarget = 700 + g.galaxy * 220;
  const order = makeOrder("mothership", VIEW_W / 2, -60, "hover", {
    baseX: VIEW_W / 2,
    targetY: 108,
    swayAmp: 84,
    swayFreq: 0.5,
    hpScale: hpTarget / ENEMIES.mothership.hp,
    isInstallation: true,
    tierBoost: 0.5,
  });
  order.delay = 0.2;
  g.spawnQueue.push(order);
  g.objective.kind = "assault";
  g.objective.need = 1;
  g.objective.have = 0;
}

function spawnEnemy(g: RunState, order: SpawnOrder): void {
  if (g.enemies.length >= 42) return;
  const def = ENEMIES[order.kind];
  const tier = difficultyTier(g) + order.tierBoost;
  const hpScale = (1 + tier * 0.18) * order.hpScale * (order.golden ? 1.8 : 1);
  const hp = Math.max(1, Math.round(def.hp * hpScale));
  const r = def.radius * (order.golden ? 1.25 : 1) * (order.isInstallation ? 1.25 : 1);
  g.enemies.push({
    id: g.nextId++,
    kind: order.kind,
    x: order.x,
    y: order.y,
    vx: 0,
    vy: 0,
    baseX: order.baseX,
    targetY: order.targetY,
    hp,
    maxHp: hp,
    r,
    age: 0,
    pattern: order.pattern,
    swayAmp: order.swayAmp,
    swayFreq: order.swayFreq,
    hold: order.hold,
    fireTimer: def.fire > 0 ? 0.7 + nextRand(g) * def.fire : 0,
    stun: 0,
    score: order.golden ? 3000 : def.score,
    tier,
    alpha: 1,
    state: 0,
    stateTimer: order.kind === "phantom" ? 1.4 + nextRand(g) * 1.2 : 0,
    timer: 0,
    golden: order.golden,
    carryCore: order.carryCore,
    isInstallation: order.isInstallation,
    healTimer: order.kind === "repair" ? 1.2 : 0,
    seed: nextRand(g) * TAU,
  });
}

function updateSpawnQueue(g: RunState, dt: number): void {
  if (g.spawnQueue.length === 0) return;
  const remaining: SpawnOrder[] = [];
  for (const order of g.spawnQueue) {
    order.delay -= dt;
    if (order.delay <= 0) spawnEnemy(g, order);
    else remaining.push(order);
  }
  g.spawnQueue = remaining;
}

/* ---------------------------------- waves --------------------------------- */

function startWave(g: RunState, n: number): void {
  g.wave = n;
  g.spawnQueue = [];
  g.wavePhase = "spawning";
  g.waveClearTimer = 0;
  g.galaxy = galaxyForRun(g);
  const tier = difficultyTier(g);
  const keepStation = { stationHp: g.objective.stationHp, maxStationHp: g.objective.maxStationHp };

  if (g.mode === "defense") {
    if (g.objective.maxStationHp <= 0) {
      g.objective.maxStationHp = 300;
      g.objective.stationHp = 300;
    }
    g.objective.kind = "defense";
    g.objective.label = "Defend the Earth station";
    g.objective.have = 0;
    g.objective.done = false;
    if (n === 1 || n % 5 === 0) announce(g, `WAVE ${n}`, GALAXIES[g.galaxy].name, 1.6);
    if (n >= 3 && chance(g, 0.3)) startEvent(g, pick(g, EVENTS).id);
    const groups = Math.min(4, 1 + Math.floor(n / 3));
    for (let i = 0; i < groups; i++) queueFormation(g, pickFormation(g, tier), tier + i * 0.15);
    return;
  }

  const bossWave = g.mode === "daily" ? n === 6 : n % 10 === 0;
  if (bossWave) {
    const bi = g.mode === "daily" ? BOSSES.length - 1 : Math.floor(n / 10 - 1) % BOSSES.length;
    spawnBoss(g, bi);
    return;
  }
  g.objective = emptyObjective({
    label: g.mode === "daily" ? `Clear wave ${n} of 6` : `Clear wave ${n}`,
    ...keepStation,
  });
  if (n === 1 || n % 5 === 0) announce(g, `WAVE ${n}`, GALAXIES[g.galaxy].name, 1.6);
  if (chance(g, 0.36 + Math.min(0.15, n * 0.01))) {
    startEvent(g, pick(g, EVENTS).id);
  }
  const groups = Math.min(3, 1 + (n >= 4 ? 1 : 0) + (n >= 9 ? 1 : 0));
  for (let i = 0; i < groups; i++) {
    queueFormation(g, pickFormation(g, tier), tier + i * 0.15);
  }
}

function startEvent(g: RunState, id: EventId): void {
  const def = EVENTS.find((item) => item.id === id) ?? EVENTS[0];
  let duration = 10;
  const tier = difficultyTier(g);
  switch (id) {
    case "emp-storm":
      duration = 7;
      break;
    case "double-score":
      duration = 12;
      break;
    case "weapon-overload":
      duration = 10;
      break;
    case "asteroid-storm":
      duration = 8;
      break;
    case "black-hole":
      duration = 9;
      spawnBlackhole(g);
      break;
    case "reinforcements":
      duration = 12;
      spawnAllies(g);
      break;
    case "final-countdown":
      duration = 12;
      queueFormation(g, "ambush", tier + 0.6);
      queueFormation(g, "swarm", tier + 0.6);
      break;
    case "alien-invasion":
      duration = 5;
      queueFormation(g, "surround", tier + 1);
      queueFormation(g, "v", tier + 1);
      break;
    case "mothership-arrival":
      duration = 5;
      g.spawnQueue.push(
        makeOrder("mothership", VIEW_W / 2, -46, "hover", {
          baseX: VIEW_W / 2,
          targetY: 96,
          swayAmp: 70,
          swayFreq: 0.55,
          hpScale: 1.2,
          tierBoost: tier,
        })
      );
      break;
    case "golden-ship":
      duration = 5;
      g.spawnQueue.push(
        makeOrder("scout", 60, -30, "sine", {
          baseX: VIEW_W / 2,
          swayAmp: 180,
          swayFreq: 0.9,
          golden: true,
          tierBoost: tier,
        })
      );
      break;
  }
  const active: ActiveEvent = { id, name: def.name, desc: def.desc, until: g.time + duration };
  g.event = active;
  announce(g, def.name, def.desc, 2.4);
  if (g.sfx.length < 6) g.sfx.push("event");
}

function spawnAllies(g: RunState): void {
  for (const side of [-1, 1]) {
    if (g.allies.length >= 2) break;
    g.allies.push({
      x: clamp(g.player.x + side * 42, 24, VIEW_W - 24),
      y: clamp(g.player.y + 16, 40, VIEW_H - 30),
      ox: side * 42,
      oy: 18,
      fireTimer: 0.2,
      life: 12,
    });
  }
}

function keepSpawning(g: RunState, dt: number): void {
  const tier = difficultyTier(g);
  let interval = 2.3;
  let cap = 16;
  switch (g.mode) {
    case "campaign":
      interval = Math.max(1.4, 2.3 - g.galaxy * 0.05);
      cap = 16 + Math.min(6, g.galaxy);
      break;
    case "endless":
      interval = Math.max(1.15, 2.4 - g.wave * 0.025);
      cap = 18 + Math.min(8, Math.floor(g.wave / 2));
      break;
    case "daily":
      interval = 2.1;
      cap = 18;
      break;
    case "defense":
      interval = Math.max(1.4, 2.2 - g.wave * 0.02);
      cap = 18 + Math.min(6, Math.floor(g.wave / 2));
      break;
    case "time":
      interval = 1.55;
      cap = 20;
      break;
    case "survival":
      interval = Math.max(2.6, 4.4 - g.time * 0.015);
      cap = 16;
      break;
    default:
      break;
  }
  if (g.event?.id === "final-countdown") interval *= 0.45;
  const obj = g.objective;
  if (g.mode === "campaign") {
    if (obj.kind === "assault") {
      g.spawnTimer -= dt;
      if (g.spawnTimer <= 0) {
        g.spawnTimer = 3.4;
        if (g.enemies.length < 10) {
          const pool = runPool(g);
          const k = pick<EnemyKind>(g, pool.length ? pool : ["scout"]);
          const x = randRange(g, 50, VIEW_W - 50);
          g.spawnQueue.push(makeOrder(k, x, -30, "hover", { baseX: x, targetY: randRange(g, 130, 210), swayAmp: 20, swayFreq: 1.4, tierBoost: tier * 0.6 }));
        }
      }
      return;
    }
    if (obj.kind === "boss") return;
    if (obj.kind === "rescue") {
      g.rescueTimer -= dt;
      if (g.rescueTimer <= 0) {
        g.rescueTimer = 3.4;
        dropPickup(g, randRange(g, 70, VIEW_W - 70), -16, "astronaut");
        if (g.sfx.length < 6) g.sfx.push("rescue");
      }
    }
  }
  if (g.mode === "campaign" && g.objective.done) return;
  g.spawnTimer -= dt;
  if (g.spawnTimer > 0) return;
  g.spawnTimer = interval + randRange(g, 0, 0.6);
  if (g.enemies.length + g.spawnQueue.length >= cap) return;
  const before = g.spawnQueue.length;
  const formation = g.mode === "survival" ? pick(g, ["surround", "ambush", "swarm"] as FormationKind[]) : pickFormation(g, tier);
  queueFormation(g, formation, tier);
  const added = g.spawnQueue.length - before;
  // Collection missions need carriers, so mark a few ships in each new group.
  if (g.objective.kind === "collection" && added > 0) {
    g.spawnQueue[before].carryCore = true;
    if (added > 1 && nextRand(g) < 0.6) {
      const index = before + 1 + Math.floor(nextRand(g) * (added - 1));
      g.spawnQueue[Math.min(g.spawnQueue.length - 1, index)].carryCore = true;
    }
  }
}

/* -------------------------------- enemies --------------------------------- */

function sniperFire(g: RunState, e: EnemyState): void {
  const target = aimPoint(g);
  const angle = Math.atan2(target.y - e.y, target.x - e.x);
  const speed = 520 * (1 + Math.min(0.3, e.tier * 0.02));
  for (const off of [-0.016, 0.016]) {
    const a = angle + off;
    eBullet(g, e.x, e.y + 6, Math.cos(a) * speed, Math.sin(a) * speed, 3.6, 18, "beam", "#e9d5ff");
  }
  if (g.sfx.length < 6) g.sfx.push("sniper");
}

function enemyShoot(g: RunState, e: EnemyState): void {
  const def = ENEMIES[e.kind];
  const speedScale = 1 + Math.min(0.35, e.tier * 0.022);
  const aim = aimAngleTo(g, e.x, e.y);
  switch (e.kind) {
    case "scout":
      eBullet(g, e.x, e.y + 8, Math.cos(aim) * 175 * speedScale, Math.sin(aim) * 175 * speedScale, 4, 10, "shot", def.color);
      break;
    case "interceptor":
      for (const off of [-0.12, 0.12]) {
        const a = aim + off;
        eBullet(g, e.x, e.y + 8, Math.cos(a) * 185 * speedScale, Math.sin(a) * 185 * speedScale, 4, 10, "shot", def.color);
      }
      break;
    case "bomber":
      eBullet(g, e.x, e.y + 10, randRange(g, -24, 24), 108 * speedScale, 9, 16, "bomb", "#fb923c", 1.5);
      break;
    case "shield":
      eBullet(g, e.x, e.y + 8, Math.cos(aim) * 125 * speedScale, Math.sin(aim) * 125 * speedScale, 6, 12, "orb", "#86efac");
      break;
    case "swarmer":
      eBullet(g, e.x, e.y + 6, Math.cos(aim) * 200 * speedScale, Math.sin(aim) * 200 * speedScale, 3.5, 8, "shot", def.color);
      break;
    case "mothership": {
      const shots = e.isInstallation ? 10 : 5;
      const spread = e.isInstallation ? 0.25 : 0.22;
      for (let i = 0; i < shots; i++) {
        const a = e.isInstallation ? (i / shots) * TAU + e.age : aim + (i - (shots - 1) / 2) * spread;
        eBullet(g, e.x, e.y + 10, Math.cos(a) * 145 * speedScale, Math.sin(a) * 145 * speedScale, 5, 12, "orb", e.isInstallation ? "#fda4af" : def.color);
      }
      break;
    }
    case "phantom":
      for (const off of [-0.09, 0.09]) {
        const a = aim + off;
        eBullet(g, e.x, e.y + 8, Math.cos(a) * 190 * speedScale, Math.sin(a) * 190 * speedScale, 4, 10, "shot", def.color);
      }
      break;
    case "hunter": {
      const p = g.player;
      const tx = p.x + p.vx * 0.28;
      const ty = p.y + p.vy * 0.2;
      const a = Math.atan2(ty - e.y, tx - e.x);
      eBullet(g, e.x, e.y + 8, Math.cos(a) * 210 * speedScale, Math.sin(a) * 210 * speedScale, 4, 12, "shot", def.color);
      break;
    }
    case "destroyer":
      for (const off of [-0.2, 0, 0.2]) {
        const a = aim + off;
        eBullet(g, e.x, e.y + 12, Math.cos(a) * 160 * speedScale, Math.sin(a) * 160 * speedScale, 5, 12, "shot", def.color);
      }
      break;
    default:
      break;
  }
}

function updateEnemies(g: RunState, dt: number, slow: number): void {
  const edt = dt * slow;
  const player = g.player;
  const empStorm = g.event?.id === "emp-storm";
  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    const def = ENEMIES[e.kind];
    const spd = def.speed * (1 + Math.min(0.5, e.tier * 0.035)) * (e.isInstallation ? 0.6 : 1);
    e.age += edt;
    if (e.stun > 0) e.stun = Math.max(0, e.stun - dt);

    if (e.kind === "phantom") {
      e.stateTimer -= edt;
      if (e.stateTimer <= 0) {
        e.state = e.state === 0 ? 1 : 0;
        e.stateTimer = e.state === 0 ? 2.2 : 1.1;
      }
      e.alpha = e.state === 0 ? 1 : 0.22;
    } else {
      e.alpha = 1;
    }

    const pattern = e.pattern;
    if (pattern === "hover") {
      if (e.y < e.targetY) e.y += spd * edt;
      else e.y += Math.sin(e.age * 1.4 + e.seed) * 10 * edt;
      e.x = e.baseX + Math.sin(e.age * e.swayFreq + e.seed) * e.swayAmp;
    } else if (pattern === "sine") {
      e.y += spd * edt;
      e.x = e.baseX + Math.sin(e.age * e.swayFreq + e.seed) * e.swayAmp;
    } else if (pattern === "side") {
      if (Math.abs(e.baseX - e.x) > 3) e.x += Math.sign(e.baseX - e.x) * spd * 1.7 * edt;
      else e.x = e.baseX + Math.sin(e.age * e.swayFreq + e.seed) * e.swayAmp;
      if (e.y < e.targetY) e.y += spd * edt;
    } else if (pattern === "circle") {
      const k = Math.min(1, e.age / Math.max(0.25, e.hold));
      const ang = e.age * e.swayFreq + e.seed;
      const ox = e.baseX + Math.cos(ang) * e.swayAmp;
      const oy = e.targetY + Math.sin(ang) * e.swayAmp * 0.5;
      e.x = e.baseX + (ox - e.baseX) * k;
      e.y = -30 + (oy + 30) * k;
    } else if (pattern === "dive") {
      if (e.state === 0) {
        if (e.y < e.targetY) {
          e.y += spd * 1.4 * edt;
        } else {
          e.stateTimer += edt;
          e.x = e.baseX + Math.sin(e.age * e.swayFreq + e.seed) * e.swayAmp;
          if (e.stateTimer >= e.hold) {
            e.state = 1;
            const aim = aimPoint(g);
            const dx = aim.x - e.x;
            const dy = Math.max(60, aim.y - e.y);
            const len = Math.hypot(dx, dy) || 1;
            e.vx = (dx / len) * spd * 2.6;
            e.vy = (dy / len) * spd * 2.6;
          }
        }
      } else {
        e.x += e.vx * edt;
        e.y += e.vy * edt;
      }
    } else if (pattern === "divePlayer") {
      const aim = aimPoint(g);
      const dx = aim.x - e.x;
      const dy = aim.y - e.y;
      const len = Math.hypot(dx, dy) || 1;
      const wantVx = (dx / len) * spd * 1.1;
      const wantVy = Math.max(0.3, dy / len) * spd * 1.1;
      const k = Math.min(1, edt * 1.6);
      e.vx += (wantVx - e.vx) * k;
      e.vy += (wantVy - e.vy) * k;
      e.x += e.vx * edt;
      e.y += e.vy * edt;
    } else if (pattern === "chase") {
      const dx = player.x - e.x;
      e.x += clamp(dx / 30, -1, 1) * spd * 0.8 * edt;
      if (e.y < e.targetY) e.y += spd * 0.9 * edt;
      else e.y += spd * 0.25 * edt;
    } else {
      e.y += spd * 0.8 * edt;
      e.x = e.baseX + Math.sin(e.age * e.swayFreq + e.seed) * e.swayAmp;
    }

    if (pattern !== "side" && pattern !== "circle") e.x = clamp(e.x, -40, VIEW_W + 40);

    // Enemies that reach the bottom leave the field. In defense missions they hit the station.
    if (e.y > VIEW_H - 38 && isDefenseMode(g) && e.kind !== "mothership") {
      burst(g, e.x, VIEW_H - 30, 10, "#f87171");
      hitStation(g, 8);
      e.hp = 0;
      continue;
    }
    if (e.y > VIEW_H + 70 || (pattern !== "side" && pattern !== "circle" && (e.x < -60 || e.x > VIEW_W + 60))) {
      if (e.isInstallation) {
        e.x = clamp(e.x, 80, VIEW_W - 80);
        e.y = Math.min(e.y, 200);
      } else {
        e.hp = 0;
        continue;
      }
    }

    if (e.stun > 0 || empStorm) continue;
    if (e.y < 6 || e.y > VIEW_H * 0.74) continue;

    if (e.kind === "sniper") {
      if (e.healTimer > 0) {
        e.healTimer -= edt;
        if (e.healTimer <= 0) {
          sniperFire(g, e);
          e.fireTimer = def.fire * (0.9 + nextRand(g) * 0.3);
        }
      } else {
        e.fireTimer -= edt;
        if (e.fireTimer <= 0) {
          e.healTimer = 0.65;
          if (g.sfx.length < 6) g.sfx.push("charge");
        }
      }
      continue;
    }

    if (def.fire > 0) {
      e.fireTimer -= edt;
      if (e.fireTimer <= 0) {
        enemyShoot(g, e);
        e.fireTimer = def.fire * (0.85 + nextRand(g) * 0.4) * Math.min(1.25, 0.92 + e.tier * 0.03);
      }
    }
    if (e.kind === "mothership") {
      e.timer -= edt;
      if (e.timer <= 0) {
        e.timer = e.isInstallation ? 3.2 : 4.6;
        if (g.enemies.length < 26) {
          const pool = GALAXIES[galaxyForRun(g)].pool.filter((kind) => kind !== "mothership");
          const kind = pool.length ? pick(g, pool) : "scout";
          for (let i = 0; i < 2; i++) {
            const x = clamp(e.x + (i === 0 ? -34 : 34), 30, VIEW_W - 30);
            spawnEnemy(
              g,
              makeOrder(kind, x, e.y + 14, "hover", {
                baseX: x,
                targetY: e.y + 70 + i * 12,
                swayAmp: 22,
                swayFreq: 1.5,
                tierBoost: e.tier - difficultyTier(g) - 0.4,
                hpScale: 0.7,
              })
            );
          }
        }
      }
    } else if (e.kind === "repair") {
      e.healTimer -= edt;
      if (e.healTimer <= 0) {
        e.healTimer = 1.7;
        let healed = false;
        for (const other of g.enemies) {
          if (other === e || other.hp <= 0 || other.hp >= other.maxHp) continue;
          if (Math.hypot(other.x - e.x, other.y - e.y) < 110) {
            other.hp = Math.min(other.maxHp, other.hp + 10 + e.tier * 2);
            healed = true;
          }
        }
        if (healed && g.particles.length < MAX_PARTICLES - 4) {
          burst(g, e.x, e.y, 4, "#2dd4bf");
        }
      }
    }
  }
  g.enemies = g.enemies.filter((e) => e.hp > 0);
}

/* ------------------------------- player update ----------------------------- */

function hitStation(g: RunState, dmg: number): void {
  if (g.status !== "playing") return;
  const obj = g.objective;
  if (obj.maxStationHp <= 0) return;
  obj.stationHp = Math.max(0, obj.stationHp - dmg);
  g.shake = Math.max(g.shake, 7);
  g.sfx.push("station");
  floatText(g, VIEW_W / 2, VIEW_H - 60, `STATION -${dmg}`, "#f87171");
  if (obj.stationHp <= 0) {
    failRun(g);
  }
}

function loseLife(g: RunState): void {
  g.lives -= 1;
  g.enemyBullets = [];
  g.shake = Math.max(g.shake, 16);
  g.sfx.push("explode");
  burst(g, g.player.x, g.player.y, 30, "#f87171");
  if (g.lives > 0) {
    const p = g.player;
    p.hp = p.maxHp;
    p.invuln = 2.6;
    p.x = VIEW_W / 2;
    p.y = VIEW_H - 88;
    p.vx = 0;
    p.vy = 0;
    announce(g, "LIFE LOST", `${g.lives} ${g.lives === 1 ? "life" : "lives"} left.`, 1.8);
  } else {
    failRun(g);
  }
}

/** Damage the player. Returns true when the hit landed. */
export function hitPlayer(g: RunState, dmg: number): boolean {
  if (g.status !== "playing") return false;
  const p = g.player;
  if (p.invuln > 0 || g.effects.cloak > 0) return false;
  if (g.effects.invincible > 0) {
    burst(g, p.x, p.y, 4, "#fde047");
    return false;
  }
  if (p.shield > 0) {
    p.shield -= 1;
    p.invuln = 1.0;
    p.hitFlash = 0.25;
    g.stats.damageTaken += 1;
    g.shake = Math.max(g.shake, 6);
    burst(g, p.x, p.y, 12, "#22d3ee");
    g.sfx.push("shieldbreak");
    return true;
  }
  p.hp -= dmg;
  g.stats.damageTaken += dmg;
  g.combo = 0;
  g.comboTimer = 0;
  p.invuln = 1.3;
  p.hitFlash = 0.4;
  g.shake = Math.max(g.shake, 8);
  burst(g, p.x, p.y, 10, "#f87171");
  g.sfx.push("hurt");
  if (p.hp <= 0) {
    if (p.reviveAvailable) {
      p.reviveAvailable = false;
      p.hp = Math.round(p.maxHp * 0.6);
      p.invuln = 2.2;
      burst(g, p.x, p.y, 30, "#fb7185");
      announce(g, "PHOENIX REBIRTH", "Your ship returned to the fight.", 2);
      g.sfx.push("revive");
    } else {
      loseLife(g);
    }
  }
  return true;
}

function updatePlayer(g: RunState, dt: number, input: InputState): void {
  const p = g.player;
  const ship = shipById(g.shipId);
  const speed =
    300 *
    ship.speed *
    (1 + 0.08 * g.upgrades.engine) *
    (g.effects.speed > 0 ? 1.4 : 1) *
    (g.effects.overdrive > 0 ? 1.8 : 1);
  const prevX = p.x;
  const prevY = p.y;

  if (g.pointer?.active) {
    const tx = clamp(g.pointer.x, 20, VIEW_W - 20);
    const ty = clamp(g.pointer.y, MIN_PLAYER_Y, MAX_PLAYER_Y);
    const step = speed * 2.4 * dt;
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= step) {
      p.x = tx;
      p.y = ty;
    } else {
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
    }
    p.vx = clamp((p.x - prevX) / Math.max(dt, 0.001), -420, 420);
    p.vy = clamp((p.y - prevY) / Math.max(dt, 0.001), -420, 420);
  } else {
    let mx = clamp(input.mx, -1, 1);
    let my = clamp(input.my, -1, 1);
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    const k = Math.min(1, dt * 20);
    p.vx += (mx * speed - p.vx) * k;
    p.vy += (my * speed - p.vy) * k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  p.x = clamp(p.x, 20, VIEW_W - 20);
  p.y = clamp(p.y, MIN_PLAYER_Y, MAX_PLAYER_Y);
  if (p.fireTimer > 0) p.fireTimer -= dt;
  if (p.specialTimer > 0) p.specialTimer -= dt;
  if (p.abilityCharge < p.abilityMax) p.abilityCharge = Math.min(p.abilityMax, p.abilityCharge + dt);
  if (input.fire && p.fireTimer <= 0 && g.status === "playing") firePrimary(g);

  // Engine trail particles.
  if (!g.particles.length || g.particles.length < 200) {
    if (nextRand(g) < dt * 26 && g.particles.length < MAX_PARTICLES) {
      g.particles.push({
        x: p.x + randRange(g, -4, 4),
        y: p.y + 14,
        vx: randRange(g, -12, 12),
        vy: randRange(g, 60, 120),
        life: 0.28,
        max: 0.28,
        size: 2.2,
        color: g.effects.overdrive > 0 ? "#86efac" : ship.color,
      });
    }
  }
}

/* -------------------------------- bullets --------------------------------- */

function updateAllies(g: RunState, dt: number): void {
  if (g.allies.length === 0) return;
  const p = g.player;
  for (const ally of g.allies) {
    ally.life -= dt;
    const tx = clamp(p.x + ally.ox, 16, VIEW_W - 16);
    const ty = clamp(p.y + ally.oy, 30, VIEW_H - 20);
    ally.x += (tx - ally.x) * Math.min(1, dt * 8);
    ally.y += (ty - ally.y) * Math.min(1, dt * 8);
    ally.fireTimer -= dt;
    if (ally.fireTimer <= 0 && g.status === "playing") {
      ally.fireTimer = 0.34;
      addPBullet(g, ally.x, ally.y - 10, 0, -560, {
        r: 3,
        dmg: 9 * (1 + 0.2 * difficultyTier(g)),
        color: "#a5f3fc",
        kind: "laser",
      });
    }
  }
  g.allies = g.allies.filter((ally) => ally.life > 0);
}

function nearestTarget(g: RunState, x: number, y: number, maxDist: number): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestDist = maxDist;
  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    if (e.kind === "phantom" && e.state === 1) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = { x: e.x, y: e.y };
    }
  }
  if (g.boss && g.boss.entering <= 0) {
    const d = Math.hypot(g.boss.x - x, g.boss.y - y);
    if (d < bestDist + 20) best = { x: g.boss.x, y: g.boss.y };
  }
  return best;
}

function updatePlayerBullets(g: RunState, dt: number): void {
  const bullets = g.playerBullets;
  if (bullets.length === 0) return;
  const keep: PlayerBullet[] = [];
  for (const b of bullets) {
    if (b.homing) {
      const target = nearestTarget(g, b.x, b.y, 360);
      if (target) {
        const speed = Math.hypot(b.vx, b.vy) || 420;
        const current = Math.atan2(b.vy, b.vx);
        const want = Math.atan2(target.y - b.y, target.x - b.x);
        let diff = want - current;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        const turn = 4.8 * dt;
        const next = current + clamp(diff, -turn, turn);
        b.vx = Math.cos(next) * speed;
        b.vy = Math.sin(next) * speed;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.y < -30 || b.y > VIEW_H + 30 || b.x < -30 || b.x > VIEW_W + 30) continue;
    keep.push(b);
  }
  g.playerBullets = keep;
}

function damageSplash(g: RunState, x: number, y: number, radius: number, dmg: number, skip: EnemyState | null): void {
  for (const other of g.enemies) {
    if (other.hp <= 0 || other === skip) continue;
    if (Math.hypot(other.x - x, other.y - y) <= radius + other.r) {
      damageEnemy(g, other, dmg, true);
    }
  }
  if (g.boss && g.boss.entering <= 0 && Math.hypot(g.boss.x - x, g.boss.y - y) <= radius + 60) {
    hitBoss(g, dmg * 0.6, g.boss.x, g.boss.y);
  }
}

function updateEnemyBullets(g: RunState, dt: number, slow: number): void {
  const bullets = g.enemyBullets;
  if (bullets.length === 0) return;
  const edt = dt * slow;
  const keep: EnemyBullet[] = [];
  for (const b of bullets) {
    b.x += b.vx * edt;
    b.y += b.vy * edt;
    b.life -= edt;
    if (b.kind === "bomb") b.vy += 26 * edt;
    if (b.life <= 0) {
      if (b.kind === "bomb") {
        burst(g, b.x, b.y, 8, "#fb923c");
        for (let i = 0; i < 4; i++) {
          const a = (i * TAU) / 4 + 0.4;
          eBullet(g, b.x, b.y, Math.cos(a) * 130, Math.sin(a) * 130, 4, 10, "shot", "#fdba74", 4);
        }
        if (g.sfx.length < 6) g.sfx.push("explode");
      }
      continue;
    }
    if (b.x < -30 || b.x > VIEW_W + 30 || b.y < -40 || b.y > VIEW_H + 40) continue;
    keep.push(b);
  }
  g.enemyBullets = keep;
}

/* -------------------------------- hazards --------------------------------- */

function spawnAsteroid(g: RunState, rapid = false): void {
  if (g.hazards.length >= 20) return;
  const r = randRange(g, 12, rapid ? 18 : 24);
  const x = randRange(g, 28, VIEW_W - 28);
  g.hazards.push({
    kind: "asteroid",
    x,
    y: -30,
    vx: randRange(g, -42, 42),
    vy: randRange(g, rapid ? 110 : 68, rapid ? 180 : 118),
    r,
    hp: Math.round(r * 1.3),
    maxHp: Math.round(r * 1.3),
    age: 0,
    life: 40,
    state: 0,
    timer: 0,
    rot: randRange(g, 0, TAU),
  });
}

function spawnBlackhole(g: RunState): void {
  if (g.hazards.some((h) => h.kind === "blackhole")) return;
  g.hazards.push({
    kind: "blackhole",
    x: randRange(g, 110, VIEW_W - 110),
    y: randRange(g, 150, 380),
    vx: 0,
    vy: 0,
    r: 34,
    hp: 9999,
    maxHp: 9999,
    age: 0,
    life: 9,
    state: 0,
    timer: 0,
    rot: 0,
  });
}

function spawnHazard(g: RunState, kind: string): void {
  if (kind === "asteroids") {
    spawnAsteroid(g);
    if (chance(g, 0.35)) spawnAsteroid(g, true);
  } else if (kind === "mines") {
    if (g.hazards.filter((h) => h.kind === "mine").length >= 5) return;
    g.hazards.push({
      kind: "mine",
      x: randRange(g, 44, VIEW_W - 44),
      y: -24,
      vx: randRange(g, -22, 22),
      vy: randRange(g, 44, 70),
      r: 14,
      hp: 12,
      maxHp: 12,
      age: 0,
      life: 40,
      state: 0,
      timer: 0,
      rot: 0,
    });
  } else if (kind === "meteors") {
    const x = randRange(g, 20, VIEW_W - 20);
    g.hazards.push({
      kind: "asteroid",
      x,
      y: -24,
      vx: randRange(g, -130, 130),
      vy: randRange(g, 190, 270),
      r: randRange(g, 8, 14),
      hp: 10,
      maxHp: 10,
      age: 0,
      life: 30,
      state: 1,
      timer: 0,
      rot: randRange(g, 0, TAU),
    });
  } else if (kind === "blackhole") {
    spawnBlackhole(g);
  } else if (kind === "solarflare") {
    if (g.hazards.filter((h) => h.kind === "flare").length >= 2) return;
    g.hazards.push({
      kind: "flare",
      x: randRange(g, 80, VIEW_W - 80),
      y: 0,
      vx: 0,
      vy: 0,
      r: randRange(g, 42, 58),
      hp: 1,
      maxHp: 1,
      age: 0,
      life: 2,
      state: 0,
      timer: 1.3,
      rot: 0,
    });
    if (g.sfx.length < 6) g.sfx.push("warning");
  } else if (kind === "electric") {
    if (g.hazards.filter((h) => h.kind === "electric").length >= 3) return;
    g.hazards.push({
      kind: "electric",
      x: randRange(g, 56, VIEW_W - 56),
      y: randRange(g, 120, 560),
      vx: 0,
      vy: 0,
      r: 46,
      hp: 1,
      maxHp: 1,
      age: 0,
      life: 2,
      state: 0,
      timer: 1.1,
      rot: 0,
    });
  }
}

function hazardInterval(g: RunState): number {
  if (g.mode === "survival") return 1.25;
  if (g.mode === "campaign") return Math.max(1.9, 3.8 - g.galaxy * 0.13);
  if (g.mode === "time") return 3.2;
  return Math.max(2, 3.4 - Math.min(1.2, g.wave * 0.05));
}

function explodeMine(g: RunState, h: Hazard): void {
  burst(g, h.x, h.y, 16, "#fb923c");
  g.shake = Math.max(g.shake, 7);
  if (g.sfx.length < 6) g.sfx.push("explode");
  const p = g.player;
  if (Math.hypot(p.x - h.x, p.y - h.y) < 70) hitPlayer(g, 20);
  const radius = 84;
  const dmg = 45 * (1 + 0.15 * difficultyTier(g));
  for (const e of g.enemies) {
    if (e.hp > 0 && Math.hypot(e.x - h.x, e.y - h.y) < radius + e.r) damageEnemy(g, e, dmg);
  }
  if (g.boss && Math.hypot(g.boss.x - h.x, g.boss.y - h.y) < radius + 60) hitBoss(g, dmg * 0.7, g.boss.x, g.boss.y);
  g.enemies = g.enemies.filter((e) => e.hp > 0);
}

function updateHazards(g: RunState, dt: number, slow: number): void {
  const edt = dt * slow;
  const galaxy = GALAXIES[galaxyForRun(g)];
  g.hazardTimer -= dt;
  const storm = g.event?.id === "asteroid-storm";
  if (storm && nextRand(g) < dt * 5) spawnAsteroid(g, true);
  if (g.hazardTimer <= 0) {
    g.hazardTimer = hazardInterval(g);
    if (g.mode === "survival") spawnAsteroid(g, true);
    else spawnHazard(g, galaxy.hazard);
  }
  if (!g.hazards.length) return;
  const p = g.player;
  const keep: Hazard[] = [];
  for (const h of g.hazards) {
    h.age += edt;
    if (h.kind === "asteroid" || h.kind === "mine") {
      h.x += h.vx * edt;
      h.y += h.vy * edt;
      h.rot += h.vx * edt * 0.012 + 0.2 * edt;
      h.life -= edt;
      if (h.y > VIEW_H + 40 || h.life <= 0 || h.x < -50 || h.x > VIEW_W + 50) continue;
    } else if (h.kind === "blackhole") {
      h.life -= dt;
      h.rot += dt * 1.6;
      const pull = (dist: number) => clamp(1 - dist / 250, 0, 1);
      // Pull the player.
      const pdx = h.x - p.x;
      const pdy = h.y - p.y;
      const pd = Math.hypot(pdx, pdy) || 1;
      const pp = pull(pd) * 78 * dt;
      if (g.pointer?.active) {
        g.pointer = { x: g.pointer.x + (pdx / pd) * pp, y: g.pointer.y + (pdy / pd) * pp, active: true };
      } else {
        p.x = clamp(p.x + (pdx / pd) * pp, 20, VIEW_W - 20);
        p.y = clamp(p.y + (pdy / pd) * pp, MIN_PLAYER_Y, MAX_PLAYER_Y);
      }
      if (pd < h.r * 0.7) hitPlayer(g, 12);
      // Pull enemies and hurt them near the centre.
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.isInstallation) continue;
        const dx = h.x - e.x;
        const dy = h.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 250) {
          e.x += (dx / d) * pull(d) * 60 * edt;
          e.y += (dy / d) * pull(d) * 60 * edt;
        }
        if (d < 30) damageEnemy(g, e, 70 * edt);
      }
      // Pull enemy bullets in.
      for (const b of g.enemyBullets) {
        const dx = h.x - b.x;
        const dy = h.y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 230) {
          b.vx += (dx / d) * 200 * edt;
          b.vy += (dy / d) * 200 * edt;
        }
      }
      for (const pk of g.pickups) {
        const dx = h.x - pk.x;
        const dy = h.y - pk.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 200) {
          pk.x += (dx / d) * pull(d) * 50 * edt;
          pk.y += (dy / d) * pull(d) * 50 * edt;
        }
      }
      if (h.life <= 0) continue;
    } else if (h.kind === "flare") {
      if (h.state === 0) {
        h.timer -= dt;
        if (h.timer <= 0) {
          h.state = 1;
          h.timer = 0.55;
          if (g.sfx.length < 6) g.sfx.push("flare");
        }
      } else {
        h.timer -= dt;
        if (Math.abs(p.x - h.x) < h.r + 6) hitPlayer(g, 20);
        if (h.timer <= 0) continue;
      }
    } else if (h.kind === "electric") {
      if (h.state === 0) {
        h.timer -= dt;
        if (h.timer <= 0) {
          h.state = 1;
          h.timer = 0.55;
          if (g.sfx.length < 6) g.sfx.push("flare");
        }
      } else {
        h.timer -= dt;
        if (Math.hypot(p.x - h.x, p.y - h.y) < h.r) hitPlayer(g, 15);
        if (h.timer <= 0) continue;
      }
    }
    keep.push(h);
  }
  g.hazards = keep;
  g.enemies = g.enemies.filter((e) => e.hp > 0);
}

/* -------------------------------- pickups --------------------------------- */

function collectPickup(g: RunState, p: Pickup): void {
  const player = g.player;
  if (p.kind === "power" && p.power) {
    applyPower(g, p.power);
    const points = addScore(g, 500);
    g.stats.powerups += 1;
    g.sfx.push("power");
    floatText(g, p.x, p.y - 12, `+${points}`, "#fde047");
  } else if (p.kind === "core") {
    g.stats.cores += 1;
    if (g.objective.kind === "collection") g.objective.have += 1;
    const points = addScore(g, 200);
    floatText(g, p.x, p.y - 12, `+${points} CORE`, "#67e8f9");
    g.sfx.push("pickup");
  } else if (p.kind === "rare") {
    g.stats.rare += 1;
    g.creditsEarned += 120;
    const points = addScore(g, 1000);
    floatText(g, p.x, p.y - 12, `${p.rare} +${points}`, "#fbbf24");
    g.sfx.push("rare");
  } else if (p.kind === "astronaut") {
    if (g.objective.kind === "rescue") g.objective.have += 1;
    const points = addScore(g, 300);
    floatText(g, p.x, p.y - 12, `RESCUED +${points}`, "#86efac");
    g.sfx.push("pickup");
  }
  burst(g, player.x, player.y - 6, 4, "#fef3c7");
}

function updatePickups(g: RunState, dt: number): void {
  if (g.pickups.length === 0) return;
  const p = g.player;
  const magnet = g.effects.magnet > 0;
  const keep: Pickup[] = [];
  for (const pk of g.pickups) {
    pk.age += dt;
    pk.life -= dt;
    const dx = p.x - pk.x;
    const dy = p.y - pk.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (magnet && dist < 190) {
      const pull = 260 * dt;
      pk.x += (dx / dist) * Math.min(pull, dist);
      pk.y += (dy / dist) * Math.min(pull, dist);
      if (dist < 24) {
        collectPickup(g, pk);
        continue;
      }
    } else {
      if ((pk.kind === "core" || pk.kind === "rare") && dist < 68) {
        pk.x += (dx / dist) * 60 * dt;
        pk.y += (dy / dist) * 60 * dt;
      }
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      if (pk.x < 14 || pk.x > VIEW_W - 14) pk.vx *= -1;
    }
    if (pk.life <= 0 || pk.y > VIEW_H + 26) continue;
    keep.push(pk);
  }
  g.pickups = keep;
}

/* ------------------------------- collisions ------------------------------- */

function updateCollisions(g: RunState, dt: number): void {
  const p = g.player;

  // Player bullets vs enemies, boss and hazards.
  const keptBullets: PlayerBullet[] = [];
  for (const b of g.playerBullets) {
    let consumed = false;

    // Boss hit.
    if (g.boss && g.boss.entering <= 0 && !consumed) {
      const boss = g.boss;
      let hit = Math.hypot(b.x - boss.x, b.y - boss.y) < 64 + b.r;
      if (!hit) {
        for (const side of [-1, 1]) {
          const idx = side < 0 ? 0 : 1;
          if (boss.armor[idx] > 0 && Math.hypot(b.x - (boss.x + side * 86), b.y - (boss.y + 8)) < 34 + b.r) hit = true;
        }
      }
      if (hit) {
        if (!b.hit) {
          b.hit = true;
          g.stats.shotsHit += 1;
        }
        hitBoss(g, b.dmg, b.x, b.y);
        if (b.splash > 0) damageSplash(g, b.x, b.y, b.splash, b.dmg * 0.45, null);
        if (b.kind === "rail" && b.pierce > 0) {
          b.pierce -= 1;
          b.dmg *= 0.8;
        } else {
          consumed = true;
        }
      }
    }

    if (!consumed) {
      for (const e of g.enemies) {
        if (e.hp <= 0) continue;
        if (e.kind === "phantom" && e.state === 1) continue;
        if (b.hitIds.includes(e.id)) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) > e.r + b.r + 2) continue;
        if (!b.hit) {
          b.hit = true;
          g.stats.shotsHit += 1;
        }
        b.hitIds.push(e.id);
        const splash = b.splash;
        const dmg = b.dmg;
        damageEnemy(g, e, dmg);
        if (splash > 0) damageSplash(g, b.x, b.y, splash, dmg * 0.45, e);
        if (b.kind === "rail" && b.pierce > 0) {
          b.pierce -= 1;
          b.dmg *= 0.85;
        } else {
          consumed = true;
          break;
        }
      }
    }

    if (!consumed) {
      for (const h of g.hazards) {
        if (h.kind !== "asteroid" && h.kind !== "mine") continue;
        if (Math.hypot(b.x - h.x, b.y - h.y) > h.r + b.r) continue;
        if (!b.hit) {
          b.hit = true;
          g.stats.shotsHit += 1;
        }
        if (h.kind === "mine") {
          h.hp = 0;
          explodeMine(g, h);
        } else {
          h.hp -= b.dmg;
          if (h.hp <= 0) {
            burst(g, h.x, h.y, 10, "#cbd5e1");
            g.stats.asteroids += 1;
            const pts = addScore(g, 60);
            floatText(g, h.x, h.y, `+${pts}`, "#cbd5e1");
            if (g.sfx.length < 6) g.sfx.push("crack");
          }
        }
        if (b.kind === "rail" && b.pierce > 0) b.pierce -= 1;
        else consumed = true;
        break;
      }
    }

    if (!consumed) keptBullets.push(b);
  }
  g.playerBullets = keptBullets;
  g.hazards = g.hazards.filter((h) => (h.kind === "asteroid" || h.kind === "mine" ? h.hp > 0 : true));

  // Enemy bullets vs player and the station.
  const keptEnemyBullets: EnemyBullet[] = [];
  for (const b of g.enemyBullets) {
    if (!p) {
      keptEnemyBullets.push(b);
      continue;
    }
    const hitsPlayer = Math.hypot(b.x - p.x, b.y - p.y) < b.r + PLAYER_R;
    if (hitsPlayer) {
      const vulnerable = p.invuln <= 0 && g.effects.cloak <= 0;
      if (g.effects.invincible > 0) {
        burst(g, b.x, b.y, 3, "#fde047");
        continue;
      }
      if (vulnerable) {
        hitPlayer(g, b.dmg);
        continue;
      }
      if (p.invuln > 0) {
        keptEnemyBullets.push(b);
        continue;
      }
    }
    if (isDefenseMode(g) && Math.hypot(b.x - VIEW_W / 2, b.y - (VIEW_H - 22)) < 30) {
      burst(g, b.x, b.y, 4, "#f87171");
      hitStation(g, b.r > 7 ? 6 : 4);
      continue;
    }
    keptEnemyBullets.push(b);
  }
  g.enemyBullets = keptEnemyBullets;
  if (g.status !== "playing") return;

  // Enemies vs player, station, hazards.
  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + PLAYER_R) {
      const vulnerable = p.invuln <= 0 && g.effects.cloak <= 0 && g.effects.invincible <= 0;
      if (vulnerable) {
        hitPlayer(g, e.kind === "kamikaze" ? 26 : e.kind === "destroyer" ? 22 : 16);
        if (e.kind === "kamikaze") {
          e.hp = 0;
          burst(g, e.x, e.y, 12, "#ef4444");
        } else {
          damageEnemy(g, e, 9999);
        }
      } else if (g.effects.invincible > 0) {
        damageEnemy(g, e, 70 * dt * 12);
      }
    }
  }
  if (g.status !== "playing") return;
  g.enemies = g.enemies.filter((e) => e.hp > 0);

  // Enemy bullets and players vs asteroids.
  for (const h of g.hazards) {
    if (h.kind === "asteroid") {
      if (h.hp > 0 && Math.hypot(h.x - p.x, h.y - p.y) < h.r + PLAYER_R) {
        const vulnerable = p.invuln <= 0 && g.effects.cloak <= 0 && g.effects.invincible <= 0;
        if (vulnerable || g.effects.invincible > 0) {
          burst(g, h.x, h.y, 8, "#cbd5e1");
          if (vulnerable) hitPlayer(g, 15);
          h.hp = 0;
          g.shake = Math.max(g.shake, 6);
        }
      }
      if (h.hp > 0) {
        for (const e of g.enemies) {
          if (e.hp <= 0 || e.kind === "phantom") continue;
          if (Math.hypot(h.x - e.x, h.y - e.y) < h.r + e.r) {
            damageEnemy(g, e, 32 * (1 + 0.1 * difficultyTier(g)));
            h.hp -= 16;
            burst(g, h.x, h.y, 5, "#cbd5e1");
            break;
          }
        }
      }
      for (const b of g.enemyBullets) {
        if (Math.hypot(b.x - h.x, b.y - h.y) < h.r) {
          h.hp -= 8;
          break;
        }
      }
    } else if (h.kind === "mine") {
      if (h.hp > 0 && Math.hypot(h.x - p.x, h.y - p.y) < 22 + h.r) {
        h.hp = 0;
        explodeMine(g, h);
      }
    }
  }
  g.hazards = g.hazards.filter((h) => (h.kind === "asteroid" || h.kind === "mine" ? h.hp > 0 : true));
  if (g.status !== "playing") return;
  g.enemies = g.enemies.filter((e) => e.hp > 0);

  // Pickups vs player.
  const keptPickups: Pickup[] = [];
  for (const pk of g.pickups) {
    if (Math.hypot(pk.x - p.x, pk.y - p.y) < pk.r + 16) {
      collectPickup(g, pk);
    } else {
      keptPickups.push(pk);
    }
  }
  g.pickups = keptPickups;
}

/* ------------------------- objectives, results, waves ---------------------- */

function applyWaveHeal(g: RunState): void {
  const heal = Math.round(g.player.maxHp * 0.08 * g.upgrades.repair);
  if (heal <= 0) return;
  if (g.player.hp < g.player.maxHp) {
    g.player.hp = Math.min(g.player.maxHp, g.player.hp + heal);
  }
}

function failRun(g: RunState): void {
  if (g.status !== "playing") return;
  g.creditsEarned += Math.floor(g.score / 300);
  g.status = "game-over";
  g.playerBullets = [];
  if (g.sfx.length < 6) g.sfx.push("gameover");
}

function winRun(g: RunState, bonusCredits: number): void {
  if (g.status !== "playing") return;
  g.creditsEarned += bonusCredits + Math.floor(g.score / 300);
  g.status = "victory";
  g.enemyBullets = [];
  g.playerBullets = [];
  if (g.sfx.length < 6) g.sfx.push("mission");
}

function completeMission(g: RunState): void {
  if (g.status !== "playing") return;
  g.objective.done = true;
  const shots = g.stats.shotsFired;
  const accuracy = shots > 0 ? Math.min(1, g.stats.shotsHit / shots) : 0;
  const perfect = g.stats.damageTaken === 0;
  const base = 10000;
  const perfectBonus = perfect ? 15000 : 0;
  const acc = accuracyBonusFor(accuracy);
  g.score += base + perfectBonus + acc.bonus;
  const launch = (g.galaxy + 1) * 35;
  const credits = 160 + launch + (perfect ? 80 : 0) + (g.objective.kind === "boss" ? 60 : 0);
  g.creditsEarned += credits;
  const nextMission = g.level < CAMPAIGN_MISSIONS ? g.level + 1 : null;
  const info: ClearInfo = {
    mission: g.level,
    base,
    perfect,
    perfectBonus,
    accuracy,
    accuracyBonus: acc.bonus,
    accuracyLabel: acc.label,
    credits,
    nextMission,
  };
  g.lastClear = info;
  g.missionClear = true;
  g.enemyBullets = [];
  g.status = nextMission === null ? "victory" : "level-clear";
  burst(g, VIEW_W / 2, 200, 30, "#fde047");
  g.sfx.push("mission");
}

function updateObjective(g: RunState, dt: number): void {
  const obj = g.objective;
  if (g.mode === "campaign") {
    if (obj.kind === "elimination") {
      obj.have = Math.min(obj.need, g.stats.kills);
      if (obj.have >= obj.need) completeMission(g);
    } else if (obj.kind === "time") {
      obj.have = Math.min(obj.need, g.stats.kills);
      obj.timeLeft = Math.max(0, obj.timeLeft - dt);
      if (obj.have >= obj.need) completeMission(g);
      else if (obj.timeLeft <= 0) failRun(g);
    } else if (obj.kind === "survival" || obj.kind === "defense") {
      obj.timeLeft -= dt;
      if (obj.timeLeft <= 0) completeMission(g);
    } else if (obj.kind === "collection" || obj.kind === "rescue") {
      if (obj.have >= obj.need) completeMission(g);
    } else if (obj.kind === "assault") {
      if (obj.have >= 1) completeMission(g);
    }
    return;
  }
  if (g.mode === "time") {
    g.timeLeft = Math.max(0, g.timeLeft - dt);
    if (g.timeLeft <= 0) failRun(g);
  }
}

function updateWaves(g: RunState, dt: number): void {
  if (g.mode === "campaign") {
    keepSpawning(g, dt);
    return;
  }
  if (g.mode === "endless" || g.mode === "daily" || g.mode === "defense") {
    if (g.wavePhase === "spawning") {
      if (g.spawnQueue.length === 0 && g.enemies.length === 0 && !g.boss) {
        g.wavePhase = "clearing";
        g.waveClearTimer = 1.8;
        g.stats.wavesCleared += 1;
        g.objective.done = true;
        g.objective.have = 1;
        applyWaveHeal(g);
        if (g.mode === "defense" && g.objective.stationHp > 0) {
          g.objective.stationHp = Math.min(g.objective.maxStationHp, g.objective.stationHp + 12);
        }
        const bonus = addScore(g, 100 + g.wave * 25);
        floatText(g, VIEW_W / 2, 200, `WAVE CLEAR +${bonus}`, "#86efac");
        if (g.sfx.length < 6) g.sfx.push("wave");
      }
    } else if (g.wavePhase === "clearing") {
      g.waveClearTimer -= dt;
      if (g.waveClearTimer <= 0) {
        if (g.mode === "daily" && g.wave >= 6) {
          winRun(g, 500);
          return;
        }
        startWave(g, g.wave + 1);
      }
    }
    return;
  }
  if (g.mode === "bossrush") {
    return;
  }
  if (g.mode === "time") {
    keepSpawning(g, dt);
    return;
  }
  if (g.mode === "survival") {
    const wave = 1 + Math.floor(g.time / 20);
    if (wave > g.wave) {
      g.wave = wave;
      const bonus = addScore(g, 350 + wave * 40);
      floatText(g, VIEW_W / 2, 190, `WAVE ${wave} +${bonus}`, "#86efac");
      announce(g, `WAVE ${wave}`, "The field gets more dangerous.", 1.5);
      applyWaveHeal(g);
    }
    keepSpawning(g, dt);
  }
}

function decayAmbient(g: RunState, dt: number): void {
  if (g.particles.length > 0) {
    for (const pt of g.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 1 - Math.min(1, dt * 1.6);
      pt.vy *= 1 - Math.min(1, dt * 1.6);
      pt.life -= dt;
    }
    g.particles = g.particles.filter((pt) => pt.life > 0);
  }
  if (g.texts.length > 0) {
    for (const t of g.texts) {
      t.y -= 26 * dt;
      t.life -= dt;
    }
    g.texts = g.texts.filter((t) => t.life > 0);
  }
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 30);
  if (g.event && g.time >= g.event.until) g.event = null;
  if (g.announce && g.time >= g.announce.until) g.announce = null;
}

/** Advance the run by dt seconds. */
export function updateRun(g: RunState, dtRaw: number, input: InputState): void {
  const dt = clamp(Number.isFinite(dtRaw) ? dtRaw : 0, 0, 0.05);
  if (g.status === "paused" || g.status === "ready") return;
  if (g.status !== "playing") {
    decayAmbient(g, dt);
    return;
  }
  g.time += dt;
  for (const key of EFFECT_KEYS) {
    if (g.effects[key] > 0) g.effects[key] = Math.max(0, g.effects[key] - dt);
  }
  g.player.invuln = Math.max(0, g.player.invuln - dt);
  g.player.hitFlash = Math.max(0, g.player.hitFlash - dt);
  if (g.comboTimer > 0) {
    g.comboTimer -= dt;
    if (g.comboTimer <= 0) g.combo = 0;
  }

  const slow = g.effects.timeslow > 0 ? 0.4 : 1;

  updatePlayer(g, dt, input);
  updateSpawnQueue(g, dt);
  updateEnemies(g, dt, slow);
  updateBoss(g, dt, slow);
  if (g.status !== "playing") {
    decayAmbient(g, dt);
    return;
  }
  updateAllies(g, dt);
  updatePlayerBullets(g, dt);
  updateEnemyBullets(g, dt, slow);
  updateHazards(g, dt, slow);
  if (g.status !== "playing") {
    decayAmbient(g, dt);
    return;
  }
  updateCollisions(g, dt);
  updatePickups(g, dt);
  if (g.status !== "playing") {
    decayAmbient(g, dt);
    return;
  }
  if (g.boss && g.boss.hp <= 0) defeatBoss(g);
  if (g.status === "playing") updateObjective(g, dt);
  if (g.status === "playing") updateWaves(g, dt);
  decayAmbient(g, dt);
}

export function pauseRun(g: RunState): void {
  if (g.status === "playing") g.status = "paused";
}

export function resumeRun(g: RunState): void {
  if (g.status === "paused") {
    g.status = "playing";
    g.pointer = null;
  }
}

/* --------------------------------- saving --------------------------------- */

export type SavedRun = RunState & { savedAt: number };

export function hasRunProgress(g: RunState): boolean {
  return g.status === "playing" || g.status === "paused";
}

export function saveRun(g: RunState, now = Date.now()): SavedRun {
  return {
    ...g,
    pointer: null,
    particles: g.particles.slice(-40),
    texts: [],
    sfx: [],
    savedAt: now,
  };
}

export function parseSavedRun(raw: string | null): SavedRun | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<SavedRun>;
    if (!data || typeof data !== "object") return null;
    if (data.status !== "playing" && data.status !== "paused") return null;
    if (!data.mode || !data.player || typeof data.score !== "number") return null;
    if (!MODES_BY_ID[data.mode]) return null;
    const base = createRun({
      mode: data.mode,
      shipId: (data.shipId as ShipId) ?? "falcon",
      weaponId: (data.weaponId as WeaponId) ?? "laser",
      upgrades: sanitizeUpgrades(data.upgrades),
      level: data.level,
      seed: data.seed,
      dailyDate: data.dailyDate,
    });
    return {
      ...base,
      ...data,
      pointer: null,
      effects: { ...defaultEffects(), ...(data.effects ?? {}) },
      stats: { ...defaultStats(), ...(data.stats ?? {}) },
      savedAt: typeof data.savedAt === "number" ? data.savedAt : Date.now(),
    } as SavedRun;
  } catch {
    return null;
  }
}

export function restoreRun(saved: SavedRun): RunState | null {
  const { savedAt: _savedAt, ...rest } = saved;
  void _savedAt;
  if (rest.status !== "playing" && rest.status !== "paused") return null;
  const g = { ...rest } as RunState;
  g.status = "paused";
  g.pointer = null;
  g.sfx = [];
  g.particles = Array.isArray(g.particles) ? g.particles.slice(-40) : [];
  g.texts = [];
  g.effects = { ...defaultEffects(), ...g.effects };
  g.stats = { ...defaultStats(), ...g.stats };
  return g;
}

/* -------------------------------- HUD data -------------------------------- */

export function objectiveTextFor(g: RunState): string {
  const obj = g.objective;
  if (g.mode === "bossrush") return obj.label;
  if (g.mode === "survival") return `Survive · ${formatTime(g.time)} · Wave ${g.wave}`;
  if (g.mode === "time") return `Score attack · ${formatTime(g.timeLeft)} left`;
  if (g.mode === "endless") {
    return obj.kind === "boss" ? obj.label : `Clear wave ${g.wave}`;
  }
  if (g.mode === "daily") {
    return obj.kind === "boss" ? obj.label : `Clear wave ${g.wave} of 6`;
  }
  if (g.mode === "defense") return `Defend the station · ${Math.max(0, Math.ceil(obj.stationHp))} HP`;
  switch (obj.kind) {
    case "survival":
    case "defense":
    case "time":
      return `${obj.label} · ${formatTime(obj.timeLeft)}`;
    case "elimination":
    case "collection":
    case "rescue":
      return `${obj.label} · ${Math.min(obj.have, obj.need)}/${obj.need}`;
    case "assault":
      return obj.have >= 1 ? "Installation destroyed" : "Destroy the alien installation";
    case "boss":
      return obj.label;
  }
}

export function objectivePctFor(g: RunState): number {
  const obj = g.objective;
  if (g.mode === "survival") return 1;
  if (g.mode === "time") return clamp(g.timeLeft / 90, 0, 1);
  if (g.mode === "endless" || g.mode === "daily") {
    if (g.boss) return clamp(1 - g.boss.hp / g.boss.maxHp, 0, 1);
    return g.wavePhase === "clearing" ? 1 : 0;
  }
  if (g.mode === "defense") return obj.maxStationHp > 0 ? clamp(obj.stationHp / obj.maxStationHp, 0, 1) : 1;
  if (g.mode === "bossrush") return g.boss ? clamp(1 - g.boss.hp / g.boss.maxHp, 0, 1) : 0;
  switch (obj.kind) {
    case "survival":
    case "defense":
      return clamp(1 - obj.timeLeft / Math.max(1, obj.need), 0, 1);
    case "time":
      return clamp(obj.have / Math.max(1, obj.need), 0, 1);
    case "boss":
      return g.boss ? clamp(1 - g.boss.hp / g.boss.maxHp, 0, 1) : 0;
    case "elimination":
      return clamp(g.stats.kills / Math.max(1, obj.need), 0, 1);
    case "collection":
    case "rescue":
    case "assault":
      return clamp(obj.have / Math.max(1, obj.need), 0, 1);
  }
}

export function accuracyOf(g: RunState): number {
  return g.stats.shotsFired > 0 ? clamp(g.stats.shotsHit / g.stats.shotsFired, 0, 1) : 0;
}

export function snapshotHud(g: RunState): HudState {
  const p = g.player;
  const ship = shipById(g.shipId);
  const weapon = weaponById(g.weaponId);
  const galaxy = GALAXIES[clamp(galaxyForRun(g), 0, GALAXY_COUNT - 1)];
  const effects: HudEffect[] = [];
  for (const key of EFFECT_KEYS) {
    const remaining = g.effects[key];
    if (remaining > 0) {
      const info = EFFECT_INFO[key];
      const max = key === "invincible" ? 6 : key === "timeslow" || key === "cloak" ? 5 : key === "overdrive" ? 4 : key === "barrage" ? 3.5 : key === "score" ? 15 : 12;
      effects.push({ id: key, name: info.name, glyph: info.glyph, color: info.color, remaining, max });
    }
  }
  const boss = g.boss
    ? {
        name: BOSSES[g.boss.index].name,
        hpPct: clamp(g.boss.hp / g.boss.maxHp, 0, 1),
        phase: g.boss.phase,
        armor: [...g.boss.armor],
        coreOpen: g.boss.coreOpen,
      }
    : null;
  const missionLabel = g.mode === "campaign" ? `${galaxy.name} · Mission ${g.level}/120` : MODES_BY_ID[g.mode].name;
  return {
    mode: g.mode,
    status: g.status,
    score: Math.round(g.score),
    best: 0,
    level: g.level,
    galaxy: galaxy.index,
    galaxyName: galaxy.name,
    missionInGalaxy: missionInGalaxy(g.level),
    missionLabel,
    timeLeft: g.timeLeft,
    wave: g.wave,
    wavePhase: g.wavePhase,
    objective: { ...g.objective },
    objectiveText: objectiveTextFor(g),
    objectivePct: objectivePctFor(g),
    combo: g.combo,
    multiplier: multiplierFor(g.combo),
    comboTimer: Math.max(0, g.comboTimer),
    lives: g.lives,
    maxLives: g.maxLives,
    hp: Math.max(0, p.hp),
    maxHp: p.maxHp,
    shield: p.shield,
    shipName: ship.name,
    weaponName: weapon.name,
    weaponLevel: p.weaponLevel,
    abilityName: ship.abilityName,
    abilityCharge: p.abilityCharge,
    abilityMax: p.abilityMax,
    abilityReady: p.abilityCharge >= p.abilityMax,
    abilityPct: clamp(p.abilityCharge / Math.max(0.01, p.abilityMax), 0, 1),
    missiles: p.missiles,
    maxMissiles: p.maxMissiles,
    shipId: g.shipId,
    weaponId: g.weaponId,
    boss,
    effects,
    event: g.event ? { name: g.event.name, desc: g.event.desc, remaining: Math.max(0, g.event.until - g.time) } : null,
    announce: g.announce ? { title: g.announce.title, sub: g.announce.sub } : null,
    enemyCount: g.enemies.length,
    stats: { ...g.stats },
    accuracy: accuracyOf(g),
    lastClear: g.lastClear ? { ...g.lastClear } : null,
    dailyDate: g.dailyDate,
    creditsEarned: g.creditsEarned,
    totalScoreText: String(Math.round(g.score)),
  };
}

export function shareResultText(input: {
  mode: ModeId;
  score: number;
  wave: number;
  mission: number | null;
  kills: number;
  accuracy: number;
  bestCombo: number;
  url?: string;
}): string {
  const modeName = MODES_BY_ID[input.mode].name;
  const where =
    input.mode === "campaign" && input.mission ? `mission ${input.mission}` : input.mode === "endless" || input.mode === "defense" || input.mode === "daily" || input.mode === "survival" ? `wave ${input.wave}` : "";
  const acc = Math.round(input.accuracy * 100);
  const parts = [
    `Space Defender 2030 — ${modeName}${where ? `, ${where}` : ""}: ${Math.round(input.score)} points`,
    `${input.kills} kills`,
    `${acc}% accuracy`,
    `best combo x${input.bestCombo}`,
  ];
  let text = parts.join(", ") + ".";
  if (input.url) text += ` ${input.url}`;
  return text;
}

export function statusTitle(g: RunState): string {
  if (g.status === "game-over") {
    if (g.mode === "time" && g.timeLeft <= 0) return "Time is up!";
    if (isDefenseMode(g) && g.objective.maxStationHp > 0 && g.objective.stationHp <= 0) return "The station fell";
    return "Ship destroyed";
  }
  if (g.status === "victory") {
    if (g.mode === "campaign") return "Campaign cleared!";
    if (g.mode === "daily") return "Daily challenge complete!";
    if (g.mode === "bossrush") return "All bosses defeated!";
    return "Victory";
  }
  if (g.status === "level-clear") return `Mission ${g.level} cleared!`;
  return "";
}

export const ALL_ACHIEVEMENTS = ACHIEVEMENTS;
export type { Status };
