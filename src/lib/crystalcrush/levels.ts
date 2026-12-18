/**
 * Crystal Crush 2030 — level generation.
 * Campaign levels (250 across 10 worlds), Infinite Crush and the Daily Challenge
 * are all built from a seed, so every player gets the same puzzle for a date or
 * a depth. The board itself is placed by the engine from the level definition.
 */

import {
  CAMPAIGN_LEVELS,
  EVENTS,
  LEVELS_PER_WORLD,
  OBSTACLE_INFO,
  WORLDS,
  type BusyKind,
  type EventId,
  type WorldDef,
} from "./content";
import { clamp, hashString, mulberry32, pickIndex, roundTo, shuffleWithRng } from "./rng";
import type { LevelDef, ObjectiveDef, ObstacleDef } from "./types";

export function worldForLevel(level: number): number {
  return clamp(Math.floor((clamp(level, 1, CAMPAIGN_LEVELS) - 1) / LEVELS_PER_WORLD), 0, WORLDS.length - 1);
}

function starThresholds(par: number, boss: boolean): [number, number, number] {
  const safe = Math.max(1000, par);
  let s1: number;
  let s2: number;
  let s3: number;
  if (boss) {
    s1 = roundTo(safe + 7000, 500);
    s2 = roundTo(safe * 2 + 14000, 500);
    s3 = roundTo(safe * 3 + 21000, 500);
  } else {
    s1 = roundTo(safe, 500);
    s2 = roundTo(safe * 1.9, 500);
    s3 = roundTo(safe * 3, 500);
  }
  s2 = Math.max(s2, s1 + 1000);
  s3 = Math.max(s3, s2 + 1500);
  return [s1, s2, s3];
}

/** Picks the obstacles and portal pairs for a level from its world pool. */
function planObstacles(
  world: WorldDef,
  pos: number,
  budget: number,
  rng: () => number
): { obstacles: ObstacleDef[]; portals: number } {
  const obstacles: ObstacleDef[] = [];
  let portals = 0;
  if (world.obstacles.includes("portal") && pos >= 4 && (pos % 3 === 0 || pos === 25)) {
    portals = pos >= 16 ? 2 : 1;
  }
  const pool: BusyKind[] = world.obstacles.filter((kind): kind is BusyKind => kind !== "portal");
  if (budget <= 0 || pool.length === 0) return { obstacles, portals };

  const maxKinds = budget >= 6 && pos >= 10 ? 3 : budget >= 3 && pos >= 5 ? 2 : 1;
  const kindsWanted = Math.min(pool.length, budget, maxKinds);
  const chosen = shuffleWithRng(pool, rng).slice(0, kindsWanted);

  let remaining = budget;
  for (let i = 0; i < chosen.length; i += 1) {
    const kind = chosen[i];
    const slotsLeft = chosen.length - i - 1;
    const maxHere = remaining - slotsLeft;
    const share = i === chosen.length - 1 ? remaining : Math.max(1, Math.round(budget / chosen.length));
    const count = Math.max(1, Math.min(6, maxHere, share));
    remaining -= count;
    let hp = OBSTACLE_INFO[kind].hp;
    if (kind === "ice" && world.index >= 1) hp = 2;
    obstacles.push({ kind, count, hp });
  }
  return { obstacles, portals };
}

function addVoidInvasion(obstacles: ObstacleDef[]): void {
  const existing = obstacles.find((item) => item.kind === "darkMatter");
  if (existing) existing.count = Math.min(6, existing.count + 2);
  else obstacles.push({ kind: "darkMatter", count: 2, hp: 2 });
}

function obstacleTotals(obstacles: ObstacleDef[]): { total: number; rescue: number } {
  let total = 0;
  let rescue = 0;
  for (const item of obstacles) {
    total += item.count;
    if (item.kind === "chain" || item.kind === "cage") rescue += item.count;
  }
  return { total, rescue };
}

/** Builds campaign level 1..250. Every level is deterministic. */
export function buildCampaignLevel(input: number): LevelDef {
  const number = clamp(Math.floor(Number.isFinite(input) ? input : 1), 1, CAMPAIGN_LEVELS);
  const worldIndex = worldForLevel(number);
  const pos = ((number - 1) % LEVELS_PER_WORLD) + 1;
  const world = WORLDS[worldIndex];
  const rng = mulberry32(hashString(`crystal-crush:level:${number}`));
  const isBoss = pos === LEVELS_PER_WORLD;
  const colors = number <= 3 || (worldIndex === 0 && pos < 6) ? 5 : 6;

  let event: EventId | null = null;
  if (!isBoss && pos > 5 && rng() < 0.32) {
    event = EVENTS[pickIndex(rng, EVENTS.length)].id;
  }

  const budget = isBoss
    ? Math.min(6, 2 + Math.floor(worldIndex / 3))
    : pos <= 3
      ? 0
      : Math.min(12, 1 + Math.floor((pos - 1) / 2) + worldIndex);
  const plan = planObstacles(world, pos, budget, rng);
  const obstacles = plan.obstacles;
  const portals = plan.portals;
  if (event === "voidInvasion") addVoidInvasion(obstacles);

  let treasures = 0;
  if (!isBoss && worldIndex >= 1 && pos % 8 === 3) treasures = 2 + Math.floor(worldIndex / 2);
  if (event === "treasureDrop") treasures += 1;
  treasures = Math.min(6, treasures);

  const totals = obstacleTotals(obstacles);
  let moves = isBoss
    ? Math.max(15, 22 - Math.floor(worldIndex / 2))
    : Math.max(15, 24 - Math.floor(worldIndex / 2) - Math.floor((pos - 1) / 6));
  let seconds = 0;
  const pattern = pos % 8;
  let objective: ObjectiveDef;

  if (isBoss) {
    objective = {
      type: "boss",
      bossId: world.boss.id,
      name: world.boss.name,
      mechanic: world.boss.mechanic,
      hp: 800 + worldIndex * 140,
    };
  } else if (number <= 3) {
    objective = { type: "score", target: 0 };
  } else if (pattern === 1) {
    objective = {
      type: "collect",
      items: [{ color: pickIndex(rng, colors), count: Math.min(40, 10 + worldIndex * 2 + Math.floor(pos / 6) * 2) }],
    };
  } else if (pattern === 5) {
    const c1 = pickIndex(rng, colors);
    let c2 = pickIndex(rng, colors - 1);
    if (c2 >= c1) c2 += 1;
    const base = Math.min(32, 8 + worldIndex * 2);
    objective = {
      type: "collect",
      items: [
        { color: c1, count: base },
        { color: c2, count: base },
      ],
    };
  } else if (pattern === 2) {
    objective =
      totals.total > 0
        ? { type: "obstacles", count: totals.total }
        : { type: "collect", items: [{ color: pickIndex(rng, colors), count: 12 + worldIndex }] };
  } else if (pattern === 7 && totals.rescue > 0) {
    objective = { type: "rescue", count: totals.rescue };
  } else if (pattern === 3 && treasures > 0) {
    objective = { type: "treasure", count: treasures };
  } else if (pattern === 6) {
    seconds = Math.max(45, 70 - worldIndex * 2);
    moves = 0;
    objective = { type: "collect", items: [{ color: pickIndex(rng, colors), count: 12 + worldIndex * 2 }] };
  } else {
    objective = { type: "score", target: 0 };
  }

  let par =
    seconds > 0
      ? seconds * 250 + worldIndex * 500
      : moves * 300 + worldIndex * 600 + (objective.type === "score" ? 0 : 1200);
  if (objective.type === "score") {
    objective.target = Math.max(1000, roundTo(par, 500));
    par = objective.target;
  }
  const stars = starThresholds(par, isBoss);
  const boss =
    isBoss && objective.type === "boss"
      ? { id: world.boss.id, name: world.boss.name, mechanic: world.boss.mechanic, hp: objective.hp }
      : null;

  return {
    id: `campaign-${number}`,
    mode: "campaign",
    number,
    world: worldIndex,
    worldName: world.name,
    seed: hashString(`crystal-crush:board:${number}`),
    colors,
    moves,
    seconds,
    objective,
    stars,
    event,
    boss,
    obstacles,
    portals,
    treasures,
  };
}

/** Builds one depth of Infinite Crush. The seed belongs to the whole run. */
export function buildEndlessLevel(depthInput: number, seed: number): LevelDef {
  const depth = clamp(Math.floor(Number.isFinite(depthInput) ? depthInput : 1), 1, 9999);
  const safeSeed = Math.floor(seed) || 1;
  const rng = mulberry32(hashString(`crystal-crush:endless:${safeSeed}:${depth}`));
  const worldIndex = (depth - 1) % WORLDS.length;
  const world = WORLDS[worldIndex];
  const moves = Math.max(14, 22 - Math.floor(depth / 3));
  const budget = Math.min(12, 1 + depth);
  const plan = planObstacles(world, 5 + (depth % 14), budget, rng);
  const obstacles = plan.obstacles;
  const portals = plan.portals;

  let event: EventId | null = null;
  if (depth % 4 === 0) event = EVENTS[pickIndex(rng, EVENTS.length)].id;
  if (event === "voidInvasion") addVoidInvasion(obstacles);

  let treasures = depth % 6 === 0 ? 2 : 0;
  if (event === "treasureDrop") treasures += 1;
  treasures = Math.min(6, treasures);

  const totals = obstacleTotals(obstacles);
  const roll = rng();
  let objective: ObjectiveDef;
  if (roll < 0.34) {
    objective = { type: "score", target: 0 };
  } else if (roll < 0.62) {
    objective = {
      type: "collect",
      items: [{ color: pickIndex(rng, 6), count: Math.min(40, 10 + depth * 2) }],
    };
  } else if (roll < 0.82 && totals.total > 0) {
    objective = { type: "obstacles", count: totals.total };
  } else if (roll < 0.92 && treasures > 0) {
    objective = { type: "treasure", count: treasures };
  } else if (totals.rescue > 0) {
    objective = { type: "rescue", count: totals.rescue };
  } else {
    objective = { type: "score", target: 0 };
  }

  let par = moves * 320 + depth * 250 + (objective.type === "score" ? 0 : 1500);
  if (objective.type === "score") {
    objective.target = Math.max(1500, roundTo(par, 500));
    par = objective.target;
  }
  const stars = starThresholds(par, false);

  return {
    id: `endless-${depth}`,
    mode: "endless",
    number: depth,
    world: worldIndex,
    worldName: world.name,
    seed: hashString(`crystal-crush:endless-board:${safeSeed}:${depth}`),
    colors: 6,
    moves,
    seconds: 0,
    objective,
    stars,
    event,
    boss: null,
    obstacles,
    portals,
    treasures,
  };
}

/** Every player gets the same puzzle for a date. */
export function buildDailyLevel(date: string): LevelDef {
  const key = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayKey();
  const seed = hashString(`crystal-crush:daily:${key}`);
  const rng = mulberry32(seed);
  const worldIndex = seed % WORLDS.length;
  const world = WORLDS[worldIndex];
  const plan = planObstacles(world, 12, 6, rng);
  const obstacles = plan.obstacles;
  const portals = world.obstacles.includes("portal") ? 1 : 0;
  const event: EventId | null = seed % 4 === 0 ? "rush" : seed % 4 === 1 ? "magicStorm" : null;

  const c1 = pickIndex(rng, 6);
  let c2 = pickIndex(rng, 5);
  if (c2 >= c1) c2 += 1;
  const need = 12 + (worldIndex % 4) * 2;
  const objective: ObjectiveDef = {
    type: "collect",
    items: [
      { color: c1, count: need },
      { color: c2, count: need },
    ],
  };
  const moves = 20;
  const par = moves * 320 + worldIndex * 400 + 1500;
  const stars = starThresholds(par, false);

  return {
    id: `daily-${key}`,
    mode: "daily",
    number: 1,
    world: worldIndex,
    worldName: world.name,
    seed,
    colors: 6,
    moves,
    seconds: 0,
    objective,
    stars,
    event,
    boss: null,
    obstacles,
    portals,
    treasures: 0,
  };
}

/** Local date key: YYYY-MM-DD. */
export function todayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** The day before a YYYY-MM-DD key. Used for daily streaks. */
export function previousDateKey(date: string): string {
  const parts = date.split("-").map((part) => Number(part));
  const y = Number.isFinite(parts[0]) ? parts[0] : 2000;
  const m = Number.isFinite(parts[1]) ? parts[1] : 1;
  const d = Number.isFinite(parts[2]) ? parts[2] : 1;
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}
