/**
 * Maze Runner X 2030 — game data: worlds, enemies, power-ups, bosses,
 * upgrades, skins, achievements, challenges and level rules.
 */

import type { Maze } from "./maze";

export const VIEW_W = 480;
export const VIEW_H = 720;
export const PLAY_X = 12;
export const PLAY_Y = 96;
export const PLAY_W = 456;
export const PLAY_H = 516;

export const CAMPAIGN_LEVELS = 250;
export const WORLD_COUNT = 10;
export const LEVELS_PER_WORLD = 25;

/* ---------------------------------- modes --------------------------------- */

export type ModeId =
  | "campaign"
  | "classic"
  | "time"
  | "survival"
  | "endless"
  | "challenge"
  | "bossrush"
  | "daily";

export type ModeDef = { id: ModeId; name: string; short: string; desc: string };

export const MODES: ModeDef[] = [
  {
    id: "campaign",
    name: "Campaign",
    short: "Campaign",
    desc: "250 mazes across 10 worlds. Each world adds new hazards, enemies and a maze guardian to beat.",
  },
  {
    id: "classic",
    name: "Classic Arcade",
    short: "Classic",
    desc: "Clear maze after maze for score. Three lives. The next maze starts as soon as you escape.",
  },
  {
    id: "time",
    name: "Time Attack",
    short: "Time",
    desc: "One large maze and a clock that counts up. Escape as fast as you can.",
  },
  {
    id: "survival",
    name: "Survival",
    short: "Survival",
    desc: "Stay alive in an open arena. Enemy waves arrive faster and faster. Grab power-ups to last longer.",
  },
  {
    id: "endless",
    name: "Endless Maze",
    short: "Endless",
    desc: "Procedural mazes that grow harder with every escape. Your score goes up the longer you last.",
  },
  {
    id: "challenge",
    name: "Challenge Mode",
    short: "Challenge",
    desc: "Six special mazes with strict rules: no power-ups, blackout, one hit, tight timers and more.",
  },
  {
    id: "bossrush",
    name: "Boss Rush",
    short: "Boss Rush",
    desc: "Fight all ten maze guardians in a row. Break the shield pylons and strike when the core opens.",
  },
  {
    id: "daily",
    name: "Daily Maze",
    short: "Daily",
    desc: "Every pilot gets the same maze today. Escape fast for the daily leaderboard.",
  },
];

export const MODE_ORDER: ModeId[] = MODES.map((m) => m.id);
export const MODES_BY_ID = Object.fromEntries(MODES.map((m) => [m.id, m])) as Record<ModeId, ModeDef>;

/* ------------------------------- mechanics -------------------------------- */

export type MechanicId =
  | "fire"
  | "crumble"
  | "ice"
  | "dark"
  | "portal"
  | "conveyor"
  | "laser"
  | "switch"
  | "shift";

export type MechanicDef = { id: MechanicId; name: string; desc: string };

export const MECHANICS: Record<MechanicId, MechanicDef> = {
  fire: { id: "fire", name: "Ground traps", desc: "Vents in the floor flare on a timer. Cross while they are cool." },
  crumble: { id: "crumble", name: "Collapsing floor", desc: "Cracked tiles fall away for a few seconds after you step off them." },
  ice: { id: "ice", name: "Slippery ice", desc: "Ice tiles keep you sliding until you reach normal floor or a wall." },
  dark: { id: "dark", name: "Dark zone", desc: "Only the area around your robot is lit." },
  portal: { id: "portal", name: "Teleporters", desc: "Step on a portal to jump to its twin across the maze." },
  conveyor: { id: "conveyor", name: "Conveyor belts", desc: "Belts push you along the arrows while you stand on them." },
  laser: { id: "laser", name: "Laser grids", desc: "Timed beams warn, then fire across a corridor." },
  switch: { id: "switch", name: "Pressure plates", desc: "Step on every glowing plate to unlock the exit." },
  shift: { id: "shift", name: "Shifting walls", desc: "Parts of the maze open and close every few seconds." },
};

export type LayoutKind = "grid" | "braid" | "rooms" | "rings" | "arena";

export const LAYOUTS: Record<LayoutKind, { name: string; desc: string }> = {
  grid: { name: "Classic grid", desc: "Corridors with dead ends and a few loops." },
  braid: { name: "Looping corridors", desc: "Few dead ends. Many ways around." },
  rooms: { name: "Multi-room maze", desc: "Open rooms joined by narrow doors and side paths." },
  rings: { name: "Ring labyrinth", desc: "Concentric walls with gaps that lead inward." },
  arena: { name: "Open arena", desc: "Wide floor with pillar blocks." },
};

/* -------------------------------- enemies --------------------------------- */

export type EnemyKind = "patrol" | "hunter" | "stalker" | "shadow" | "laserguard";
export type EnemyDef = {
  kind: EnemyKind;
  name: string;
  desc: string;
  speed: number;
  sense: number;
  color: string;
  accent: string;
};

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  patrol: {
    kind: "patrol",
    name: "Patrol Drone",
    desc: "Follows a corridor route. It notices you when you get close.",
    speed: 3.1,
    sense: 3.6,
    color: "#fb923c",
    accent: "#fde68a",
  },
  hunter: {
    kind: "hunter",
    name: "Hunter Bot",
    desc: "Chases you through the corridors, then searches where it last saw you.",
    speed: 4.0,
    sense: 6.5,
    color: "#f43f5e",
    accent: "#fecdd3",
  },
  stalker: {
    kind: "stalker",
    name: "Speed Stalker",
    desc: "Dashes down a straight corridor when it spots you.",
    speed: 4.5,
    sense: 6.5,
    color: "#e879f9",
    accent: "#fce7f3",
  },
  shadow: {
    kind: "shadow",
    name: "Shadow Crawler",
    desc: "Fades away and appears again near you.",
    speed: 3.0,
    sense: 6,
    color: "#8b5cf6",
    accent: "#ddd6fe",
  },
  laserguard: {
    kind: "laserguard",
    name: "Laser Guard",
    desc: "Stays in one spot and fires a timed beam down the corridor.",
    speed: 0,
    sense: 10,
    color: "#facc15",
    accent: "#fef08a",
  },
};

export const ENEMY_ORDER: EnemyKind[] = ["patrol", "hunter", "stalker", "shadow", "laserguard"];

/* ------------------------------- power-ups -------------------------------- */

export type PowerId = "shield" | "speed" | "freeze" | "scanner" | "magnet" | "teleport" | "star" | "life";
export type PowerDef = { id: PowerId; name: string; desc: string; color: string; glyph: string; duration: number };

export const POWERS: PowerDef[] = [
  { id: "shield", name: "Energy Shield", desc: "Blocks the next enemy hit.", color: "#38bdf8", glyph: "S", duration: 0 },
  { id: "speed", name: "Speed Boost", desc: "Move 40% faster for 6 seconds.", color: "#4ade80", glyph: ">", duration: 6 },
  { id: "freeze", name: "Freeze Blast", desc: "Stops nearby enemies for 5 seconds.", color: "#7dd3fc", glyph: "F", duration: 5 },
  { id: "scanner", name: "Maze Scanner", desc: "Shows hidden passages and items nearby for 8 seconds.", color: "#facc15", glyph: "C", duration: 8 },
  { id: "magnet", name: "Magnet", desc: "Pulls nearby orbs and coins toward you for 8 seconds.", color: "#a78bfa", glyph: "M", duration: 8 },
  { id: "teleport", name: "Emergency Teleport", desc: "Warps you to a safe spot far from enemies.", color: "#22d3ee", glyph: "T", duration: 0 },
  { id: "star", name: "Bonus Star", desc: "Adds 1,000 score.", color: "#fde047", glyph: "*", duration: 0 },
  { id: "life", name: "Extra Life", desc: "Adds one life, up to five.", color: "#fb7185", glyph: "+", duration: 0 },
];

export const POWERS_BY_ID = Object.fromEntries(POWERS.map((p) => [p.id, p])) as Record<PowerId, PowerDef>;

/* --------------------------------- worlds --------------------------------- */

export type WorldColors = {
  bg: [string, string, string];
  wall: string;
  wallEdge: string;
  floor: string;
  floorAlt: string;
  accent: string;
};

export type WorldDef = {
  index: number;
  name: string;
  tagline: string;
  colors: WorldColors;
  layouts: LayoutKind[];
  enemies: EnemyKind[];
  mechanics: MechanicId[];
  boss: { name: string; desc: string; color: string; accent: string };
};

export const WORLDS: WorldDef[] = [
  {
    index: 0,
    name: "Neon City",
    tagline: "Glowing blue corridors and city circuits.",
    colors: { bg: ["#050b1a", "#0a1b3a", "#0f2f5c"], wall: "#1d4ed8", wallEdge: "#38bdf8", floor: "#081428", floorAlt: "#0c1f3d", accent: "#38bdf8" },
    layouts: ["grid", "braid"],
    enemies: ["patrol"],
    mechanics: [],
    boss: { name: "The Overlord", desc: "A huge security robot that blocks corridors and sends patrol drones.", color: "#38bdf8", accent: "#f97316" },
  },
  {
    index: 1,
    name: "Lost Jungle",
    tagline: "Ancient ruins, vines and thorn vents.",
    colors: { bg: ["#04140c", "#0a2a18", "#12472a"], wall: "#166534", wallEdge: "#4ade80", floor: "#071a10", floorAlt: "#0b2618", accent: "#4ade80" },
    layouts: ["grid", "braid", "rooms"],
    enemies: ["patrol", "hunter"],
    mechanics: ["fire"],
    boss: { name: "Thorn Beast", desc: "A plant creature that grows thorn vents across the maze.", color: "#22c55e", accent: "#facc15" },
  },
  {
    index: 2,
    name: "Inferno Core",
    tagline: "Volcanic caves, molten rock and failing floors.",
    colors: { bg: ["#1a0803", "#331006", "#5c1b08"], wall: "#9a3412", wallEdge: "#fb923c", floor: "#1c0b06", floorAlt: "#2c1209", accent: "#fb923c" },
    layouts: ["grid", "rooms"],
    enemies: ["patrol", "stalker", "hunter"],
    mechanics: ["fire", "crumble"],
    boss: { name: "Inferno Titan", desc: "A lava creature that turns safe paths into burning vents.", color: "#f97316", accent: "#fde047" },
  },
  {
    index: 3,
    name: "Frozen Labyrinth",
    tagline: "Frozen tunnels, crystal walls and slippery ice.",
    colors: { bg: ["#041220", "#082a45", "#0e4468"], wall: "#0369a1", wallEdge: "#7dd3fc", floor: "#061a2b", floorAlt: "#0a2438", accent: "#7dd3fc" },
    layouts: ["grid", "braid", "rings"],
    enemies: ["hunter", "stalker", "patrol"],
    mechanics: ["ice", "crumble"],
    boss: { name: "Frost King", desc: "Freezes the paths and leaves ice in every corridor.", color: "#38bdf8", accent: "#e0f2fe" },
  },
  {
    index: 4,
    name: "Shadow Realm",
    tagline: "Dark corridors, hidden symbols and fog.",
    colors: { bg: ["#0b0618", "#1b0f33", "#2e1a52"], wall: "#5b21b6", wallEdge: "#c4b5fd", floor: "#0e0a1e", floorAlt: "#17102d", accent: "#a78bfa" },
    layouts: ["grid", "rooms", "rings"],
    enemies: ["shadow", "patrol", "hunter"],
    mechanics: ["dark", "portal"],
    boss: { name: "The Phantom", desc: "Creates decoys and slips through hidden passages.", color: "#8b5cf6", accent: "#f0abfc" },
  },
  {
    index: 5,
    name: "Machine Works",
    tagline: "Steel rooms, conveyor belts and laser grids.",
    colors: { bg: ["#0c0f14", "#1c222b", "#2f3947"], wall: "#475569", wallEdge: "#fbbf24", floor: "#0d1117", floorAlt: "#151b24", accent: "#fbbf24" },
    layouts: ["rooms", "grid", "arena"],
    enemies: ["patrol", "hunter", "laserguard"],
    mechanics: ["conveyor", "laser"],
    boss: { name: "Gear Crusher", desc: "Controls moving walls, belts and mechanical traps.", color: "#94a3b8", accent: "#fbbf24" },
  },
  {
    index: 6,
    name: "Cosmic Drift",
    tagline: "Space stations, portals and shifting walls.",
    colors: { bg: ["#060818", "#101a3d", "#1e2f6b"], wall: "#4338ca", wallEdge: "#a5b4fc", floor: "#070b1e", floorAlt: "#0d1330", accent: "#818cf8" },
    layouts: ["rings", "braid", "grid"],
    enemies: ["patrol", "shadow", "stalker"],
    mechanics: ["portal", "shift"],
    boss: { name: "Void Serpent", desc: "Distorts the maze and opens dangerous portal routes.", color: "#6366f1", accent: "#67e8f9" },
  },
  {
    index: 7,
    name: "Ancient Temple",
    tagline: "Golden stone, pressure plates and crumbling paths.",
    colors: { bg: ["#171004", "#33240a", "#57400f"], wall: "#92400e", wallEdge: "#fcd34d", floor: "#191307", floorAlt: "#261d0b", accent: "#fbbf24" },
    layouts: ["rooms", "rings", "grid"],
    enemies: ["patrol", "laserguard", "hunter"],
    mechanics: ["switch", "crumble"],
    boss: { name: "The Sentinel", desc: "Hides its weak point until every plate is pressed.", color: "#d97706", accent: "#fef08a" },
  },
  {
    index: 8,
    name: "Cyber Dimension",
    tagline: "Holographic walls, shifting paths and glitch zones.",
    colors: { bg: ["#041417", "#06313a", "#0b4f5e"], wall: "#0e7490", wallEdge: "#22d3ee", floor: "#04161a", floorAlt: "#08242b", accent: "#22d3ee" },
    layouts: ["rooms", "arena", "braid"],
    enemies: ["shadow", "hunter", "laserguard", "stalker"],
    mechanics: ["shift", "laser", "conveyor"],
    boss: { name: "Glitch Master", desc: "Rewrites the maze paths and sends enemy copies.", color: "#06b6d4", accent: "#f0abfc" },
  },
  {
    index: 9,
    name: "The Final Labyrinth",
    tagline: "Every mechanic from every world, and the final guardian.",
    colors: { bg: ["#0c0410", "#240a2e", "#3f1150"], wall: "#7e22ce", wallEdge: "#f0abfc", floor: "#10061a", floorAlt: "#1b0b2a", accent: "#e879f9" },
    layouts: ["rings", "rooms", "grid", "braid", "arena"],
    enemies: ["patrol", "hunter", "stalker", "shadow", "laserguard"],
    mechanics: ["fire", "ice", "crumble", "dark", "portal", "conveyor", "laser", "switch", "shift"],
    boss: { name: "The Maze Architect", desc: "Controls the whole labyrinth and uses every trap in it.", color: "#a855f7", accent: "#fde047" },
  },
];

export function worldForLevel(level: number): number {
  return Math.max(0, Math.min(WORLD_COUNT - 1, Math.floor((Math.max(1, Math.min(CAMPAIGN_LEVELS, Math.round(level))) - 1) / LEVELS_PER_WORLD)));
}

export function levelInWorld(level: number): number {
  return ((Math.max(1, Math.min(CAMPAIGN_LEVELS, Math.round(level))) - 1) % LEVELS_PER_WORLD) + 1;
}

/* --------------------------------- scoring -------------------------------- */

export const SCORE = {
  orb: 100,
  coin: 50,
  key: 250,
  secret: 500,
  relic: 1000,
  chip: 400,
  pylon: 200,
  clear: 1000,
  perfect: 2500,
  speed: 1500,
  boss: 5000,
  mystery: 300,
  enemy: 300,
  survivePerSecond: 10,
};

export const COMBO_STEPS: [number, number][] = [
  [30, 5],
  [20, 4],
  [10, 3],
  [5, 2],
];

export function comboMultiplier(combo: number): number {
  for (const [need, mult] of COMBO_STEPS) {
    if (combo >= need) return mult;
  }
  return 1;
}

/* -------------------------------- upgrades -------------------------------- */

export type UpgradeId = "movement" | "dash" | "shield" | "scanner" | "magnet" | "pulse" | "energy";
export type UpgradeDef = { id: UpgradeId; name: string; desc: string; max: number; baseCost: number };

export const UPGRADES: UpgradeDef[] = [
  { id: "movement", name: "Momentum Core", desc: "+8% movement speed per level.", max: 3, baseCost: 50 },
  { id: "dash", name: "Dash Coil", desc: "-0.4s dash cooldown per level.", max: 3, baseCost: 50 },
  { id: "shield", name: "Aegis Cell", desc: "Shield pickups block one more hit per level.", max: 2, baseCost: 80 },
  { id: "scanner", name: "Scan Array", desc: "+0.7 cells of scan range per level. Finds hidden walls and relics.", max: 3, baseCost: 50 },
  { id: "magnet", name: "Magnet Field", desc: "+0.8 cells of collectible pull range per level.", max: 3, baseCost: 60 },
  { id: "pulse", name: "Pulse Amplifier", desc: "+0.5 cells of pulse radius and +0.4s of stun per level.", max: 3, baseCost: 60 },
  { id: "energy", name: "Power Cell", desc: "-8% cooldown for Dash, Pulse and Phase per level.", max: 3, baseCost: 70 },
];

export const UPGRADES_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<UpgradeId, UpgradeDef>;

/* ---------------------------------- skins --------------------------------- */

export type SkinDef = {
  id: string;
  name: string;
  desc: string;
  cost: number;
  needStars: number;
  body: string;
  trim: string;
  core: string;
  eye: string;
};

export const SKINS: SkinDef[] = [
  { id: "rex", name: "REX", desc: "The classic explorer robot.", cost: 0, needStars: 0, body: "#e2e8f0", trim: "#38bdf8", core: "#38bdf8", eye: "#0284c7" },
  { id: "ember", name: "EMBER", desc: "Hot orange plating.", cost: 120, needStars: 0, body: "#fdba74", trim: "#f97316", core: "#fb923c", eye: "#7c2d12" },
  { id: "mint", name: "MINT", desc: "Fresh green shell.", cost: 120, needStars: 0, body: "#86efac", trim: "#22c55e", core: "#4ade80", eye: "#14532d" },
  { id: "royal", name: "ROYAL", desc: "Deep violet armour.", cost: 200, needStars: 5, body: "#c4b5fd", trim: "#8b5cf6", core: "#a78bfa", eye: "#3b0764" },
  { id: "shadow", name: "SHADOW", desc: "Slate body with a bright violet core.", cost: 300, needStars: 15, body: "#64748b", trim: "#a855f7", core: "#c084fc", eye: "#f5f3ff" },
  { id: "gold", name: "GOLD", desc: "A golden trophy robot.", cost: 500, needStars: 30, body: "#fde68a", trim: "#f59e0b", core: "#fbbf24", eye: "#78350f" },
];

export const SKINS_BY_ID = Object.fromEntries(SKINS.map((s) => [s.id, s])) as Record<string, SkinDef>;

/* ------------------------------ achievements ------------------------------ */

export type AchievementDef = { id: string; name: string; desc: string };

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first-escape", name: "First Escape", desc: "Complete your first maze." },
  { id: "maze-master", name: "Maze Master", desc: "Earn 100 stars." },
  { id: "speed-demon", name: "Speed Demon", desc: "Clear 25 mazes under the target time." },
  { id: "treasure-hunter", name: "Treasure Hunter", desc: "Find 50 golden relics." },
  { id: "untouchable", name: "Untouchable", desc: "Clear 10 mazes without taking damage." },
  { id: "world-conqueror", name: "World Conqueror", desc: "Defeat all 10 world guardians." },
  { id: "perfect-runner", name: "Perfect Runner", desc: "Earn three stars on all 250 campaign mazes." },
];

export const ACHIEVEMENTS_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])) as Record<string, AchievementDef>;

/* -------------------------------- challenges ------------------------------ */

export type ChallengeMods = {
  noPowerups?: boolean;
  dark?: boolean;
  noDamage?: boolean;
  timeMul?: number;
  enemiesMul?: number;
  boss?: boolean;
};

export type ChallengeDef = {
  id: string;
  name: string;
  desc: string;
  world: number;
  seed: number;
  mods: ChallengeMods;
};

export const CHALLENGES: ChallengeDef[] = [
  { id: "quiet-runner", name: "Quiet Runner", desc: "Clear a maze without picking up a power-up.", world: 0, seed: 203001, mods: { noPowerups: true } },
  { id: "blackout", name: "Blackout", desc: "Clear a dark maze with only your scan light.", world: 4, seed: 203002, mods: { dark: true } },
  { id: "no-second-chances", name: "No Second Chances", desc: "One hit ends the run. Clear the maze without damage.", world: 2, seed: 203003, mods: { noDamage: true } },
  { id: "speed-trap", name: "Speed Trap", desc: "A large maze and a tight timer.", world: 6, seed: 203004, mods: { timeMul: 0.55, enemiesMul: 1.4 } },
  { id: "machine-rush", name: "Machine Rush", desc: "Belts, beams and extra guards.", world: 5, seed: 203005, mods: { enemiesMul: 1.7, timeMul: 0.8 } },
  { id: "guardian-trial", name: "Guardian Trial", desc: "Beat The Sentinel's arena with no power-ups.", world: 7, seed: 203006, mods: { boss: true, noPowerups: true } },
];

export const CHALLENGES_BY_ID = Object.fromEntries(CHALLENGES.map((c) => [c.id, c])) as Record<string, ChallengeDef>;

/* ------------------------------ level config ------------------------------ */

export type LevelConfig = {
  mode: ModeId;
  level: number;
  world: number;
  worldLevel: number;
  seed: number;
  layout: LayoutKind;
  cols: number;
  rows: number;
  mechanics: MechanicId[];
  enemyKinds: EnemyKind[];
  enemyCount: number;
  orbCount: number;
  coinCount: number;
  keyCount: number;
  switchCount: number;
  relic: boolean;
  chipCount: number;
  powerCount: number;
  mysteryBox: boolean;
  pylonsNeed: number;
  timeLimit: number;
  targetTime: number;
  boss: boolean;
  lives: number;
  dark: boolean;
  noPowerups: boolean;
  noDamage: boolean;
  timerUp: boolean;
  challengeId: string | null;
};

function mechSubset(all: MechanicId[], worldLevel: number, world: number): MechanicId[] {
  if (all.length === 0) return [];
  const out: MechanicId[] = [];
  // World 10 combines everything: each mechanic joins as the world level climbs.
  if (world === 9) {
    const step = Math.max(1, Math.floor(worldLevel / (all.length + 1)));
    const take = Math.min(all.length, 1 + Math.floor(worldLevel / step));
    out.push(...all.slice(0, take));
    return out;
  }
  all.forEach((id, index) => {
    if (worldLevel >= 3 + index * 6) out.push(id);
  });
  return out;
}

/** Deterministic campaign level setup. Level 1..250. */
export function levelConfig(level: number): LevelConfig {
  const lv = Math.max(1, Math.min(CAMPAIGN_LEVELS, Math.round(level)));
  const world = worldForLevel(lv);
  const wl = levelInWorld(lv);
  const def = WORLDS[world];
  const boss = wl === LEVELS_PER_WORLD;
  const sizeTier = lv <= 25 ? 0 : lv <= 120 ? 1 : 2;
  const cols = [15, 17, 19][sizeTier];
  const rows = [17, 19, 21][sizeTier];
  const layouts = def.layouts;
  const layout = boss ? (world % 2 === 0 ? "rings" : "arena") : layouts[(lv + world) % layouts.length];
  const mechanics: MechanicId[] = boss && world === 9 ? ["fire", "portal", "laser", "crumble"] : mechSubset(def.mechanics, wl, world);
  const enemyKinds = def.enemies.slice();
  const orbCount = boss ? 0 : Math.min(26, 8 + Math.floor(lv / 14));
  const coinCount = boss ? 4 : 4 + (wl % 5) + Math.min(4, world);
  const keyCount = boss ? 0 : wl % 10 === 0 ? 2 : wl % 4 === 0 ? 1 : 0;
  const switchCount = mechanics.includes("switch") ? 1 + (wl >= 18 ? 1 : 0) : 0;
  const relic = !boss;
  const chipCount = wl % 5 === 0 ? 2 : 1;
  const powerCount = boss ? 2 : Math.min(3, 1 + (wl >= 10 ? 1 : 0) + (world >= 5 ? 1 : 0));
  const mysteryBox = wl % 6 === 0;
  // The first two mazes have a single enemy; later mazes add more.
  const enemyCount = boss ? 1 : Math.min(9, (wl <= 2 ? 1 : 2) + Math.floor(wl / 6) + Math.floor(world * 0.5));
  const baseTime = Math.round(46 + cols * rows * 0.15 + orbCount * 1.5 + keyCount * 9 + switchCount * 8);
  const timeLimit = boss ? 150 : Math.max(45, Math.round(baseTime * (1.08 - world * 0.025)));
  const targetTime = Math.max(20, Math.round(timeLimit * (boss ? 0.62 : 0.55)));
  const seed = (Math.imul(lv + 7, 2654435761) ^ Math.imul(world + 3, 40503)) >>> 0 || 1;
  return {
    mode: "campaign",
    level: lv,
    world,
    worldLevel: wl,
    seed,
    layout,
    cols,
    rows,
    mechanics,
    enemyKinds,
    enemyCount,
    orbCount,
    coinCount,
    keyCount,
    switchCount,
    relic,
    chipCount,
    powerCount,
    mysteryBox,
    pylonsNeed: 3,
    timeLimit,
    targetTime,
    boss,
    lives: 3,
    dark: mechanics.includes("dark") && world === 4 ? true : false,
    noPowerups: false,
    noDamage: false,
    timerUp: false,
    challengeId: null,
  };
}

export type ModeConfigOptions = {
  mode: ModeId;
  index?: number;
  level?: number;
  seed?: number;
  dailyDate?: string | null;
  challengeId?: string | null;
};

/** Builds the rules for any mode. Campaign levels come from levelConfig(). */
export function modeConfig(opts: ModeConfigOptions): LevelConfig {
  if (opts.mode === "campaign") return levelConfig(opts.level ?? 1);
  if (opts.mode === "challenge") {
    const def = CHALLENGES_BY_ID[opts.challengeId ?? ""] ?? CHALLENGES[0];
    const world = def.world;
    const base = levelConfig(world * LEVELS_PER_WORLD + Math.min(24, 6 + world));
    const all = WORLDS[world].mechanics;
    const boss = Boolean(def.mods.boss);
    const timeLimit = Math.max(30, Math.round(base.timeLimit * (def.mods.timeMul ?? 1) * (boss ? 1.1 : 0.85)));
    return {
      ...base,
      mode: "challenge",
      level: 1,
      world,
      worldLevel: boss ? 25 : base.worldLevel,
      seed: def.seed,
      layout: boss ? "arena" : base.layout,
      mechanics: boss ? (world === 9 ? all.slice(0, 4) : all) : mechSubset(all, 12, world),
      enemyKinds: WORLDS[world].enemies.slice(),
      enemyCount: boss ? 1 : Math.min(9, Math.round((3 + Math.floor(world * 0.5)) * (def.mods.enemiesMul ?? 1))),
      orbCount: boss ? 0 : 10 + world,
      coinCount: 5,
      keyCount: boss ? 0 : 1,
      switchCount: 0,
      relic: !boss,
      chipCount: 1,
      powerCount: def.mods.noPowerups ? 0 : 2,
      mysteryBox: false,
      timeLimit,
      targetTime: Math.max(15, Math.round(timeLimit * 0.55)),
      boss,
      lives: 3,
      dark: Boolean(def.mods.dark),
      noPowerups: Boolean(def.mods.noPowerups),
      noDamage: Boolean(def.mods.noDamage),
      timerUp: false,
      challengeId: def.id,
      pylonsNeed: 3,
    };
  }
  if (opts.mode === "time") {
    const cols = 19;
    const rows = 21;
    const orbCount = 14;
    const baseTime = 60;
    return {
      mode: "time",
      level: 1,
      world: 0,
      worldLevel: 1,
      seed: opts.seed ?? 77123,
      layout: "braid",
      cols,
      rows,
      mechanics: [],
      enemyKinds: ["patrol", "hunter"],
      enemyCount: 2,
      orbCount,
      coinCount: 6,
      keyCount: 0,
      switchCount: 0,
      relic: false,
      chipCount: 1,
      powerCount: 1,
      mysteryBox: false,
      pylonsNeed: 3,
      timeLimit: 0,
      targetTime: baseTime,
      boss: false,
      lives: 3,
      dark: false,
      noPowerups: false,
      noDamage: false,
      timerUp: true,
      challengeId: null,
    };
  }
  if (opts.mode === "survival") {
    return {
      mode: "survival",
      level: 1,
      world: Math.min(9, (opts.index ?? 1) % 10),
      worldLevel: 1,
      seed: opts.seed ?? 99173,
      layout: "arena",
      cols: 15,
      rows: 15,
      mechanics: [],
      enemyKinds: ["patrol", "hunter", "stalker"],
      enemyCount: 0,
      orbCount: 0,
      coinCount: 0,
      keyCount: 0,
      switchCount: 0,
      relic: false,
      chipCount: 0,
      powerCount: 0,
      mysteryBox: false,
      pylonsNeed: 0,
      timeLimit: 0,
      targetTime: 0,
      boss: false,
      lives: 3,
      dark: false,
      noPowerups: false,
      noDamage: false,
      timerUp: true,
      challengeId: null,
    };
  }
  if (opts.mode === "daily") {
    const seed = opts.seed ?? 1;
    const world = seed % WORLD_COUNT;
    const cols = 17;
    const rows = 19;
    const mechanics = mechSubset(WORLDS[world].mechanics, 9, world);
    const timeLimit = 120;
    return {
      mode: "daily",
      level: 1,
      world,
      worldLevel: 9,
      seed,
      layout: WORLDS[world].layouts[seed % WORLDS[world].layouts.length],
      cols,
      rows,
      mechanics,
      enemyKinds: WORLDS[world].enemies.slice(0, 3),
      enemyCount: 4,
      orbCount: 12,
      coinCount: 8,
      keyCount: 1,
      switchCount: 0,
      relic: true,
      chipCount: 2,
      powerCount: 3,
      mysteryBox: true,
      pylonsNeed: 0,
      timeLimit,
      targetTime: 70,
      boss: false,
      lives: 3,
      dark: mechanics.includes("dark"),
      noPowerups: false,
      noDamage: false,
      timerUp: false,
      challengeId: null,
    };
  }
  // classic and endless: procedural mazes that get harder with each escape
  const index = Math.max(1, Math.round(opts.index ?? 1));
  const endless = opts.mode === "endless";
  const world = (index - 1) % WORLD_COUNT;
  const wd = WORLDS[world];
  const tier = Math.min(2, Math.floor((index - 1) / (endless ? 4 : 5)));
  const cols = [15, 17, 19][tier];
  const rows = [17, 19, 21][tier];
  const loops = endless ? 1 + Math.floor(index / 3) : Math.floor(index / 2);
  const mechanics = mechSubset(wd.mechanics, endless ? 4 + loops * 2 : 5 + loops * 3, world);
  const orbCount = Math.min(30, (endless ? 10 : 9) + Math.floor(index * 0.8));
  const keyCount = endless ? (index >= 3 ? 1 : 0) : Math.min(2, Math.floor(index / 2));
  const switchCount = mechanics.includes("switch") ? 1 : 0;
  const enemyKinds = wd.enemies.slice(0, Math.min(wd.enemies.length, 1 + Math.floor(index / 2)));
  const enemyCount = Math.min(12, 2 + Math.floor(index * (endless ? 0.9 : 0.7)));
  const baseTime = Math.round(52 + cols * rows * 0.15 + orbCount * 1.5 + keyCount * 9);
  const timeLimit = Math.max(40, Math.round(baseTime * (endless ? 1.0 : 1.05 - Math.min(0.25, index * 0.015))));
  const seed =
    opts.seed ??
    ((Math.imul(index + 101, 2654435761) ^ Math.imul((endless ? 17 : 31) + index, 40503)) >>> 0 || 1);
  return {
    mode: opts.mode,
    level: index,
    world,
    worldLevel: Math.min(24, 2 + index),
    seed,
    layout: wd.layouts[index % wd.layouts.length],
    cols,
    rows,
    mechanics,
    enemyKinds,
    enemyCount,
    orbCount,
    coinCount: 5 + Math.min(6, index),
    keyCount,
    switchCount,
    relic: index % 2 === 1,
    chipCount: 1,
    powerCount: 2 + (index >= 4 ? 1 : 0),
    mysteryBox: index % 3 === 0,
    pylonsNeed: 0,
    timeLimit,
    targetTime: Math.max(20, Math.round(timeLimit * 0.55)),
    boss: false,
    lives: 3,
    dark: mechanics.includes("dark") && world === 4,
    noPowerups: false,
    noDamage: false,
    timerUp: false,
    challengeId: null,
  };
}

/** Boss rush arena for guardian index 0..9 (10 guardians). */
export function bossRushConfig(bossIndex: number): LevelConfig {
  const world = Math.max(0, Math.min(WORLD_COUNT - 1, Math.round(bossIndex)));
  const wd = WORLDS[world];
  return {
    mode: "bossrush",
    level: world + 1,
    world,
    worldLevel: 25,
    seed: 8800 + world,
    layout: world % 2 === 0 ? "rings" : "arena",
    cols: 15,
    rows: 17,
    mechanics: world === 9 ? ["fire", "portal", "laser"] : mechSubset(wd.mechanics, 12, world),
    enemyKinds: wd.enemies.slice(0, 2),
    enemyCount: 1,
    orbCount: 0,
    coinCount: 0,
    keyCount: 0,
    switchCount: 0,
    relic: false,
    chipCount: 0,
    powerCount: 2,
    mysteryBox: false,
    pylonsNeed: 3,
    timeLimit: 0,
    targetTime: 0,
    boss: true,
    lives: 3,
    dark: false,
    noPowerups: false,
    noDamage: false,
    timerUp: true,
    challengeId: null,
  };
}

/* --------------------------------- run state ------------------------------- */

export type Status = "ready" | "playing" | "paused" | "level-clear" | "game-over" | "victory";

export type ItemKind = "orb" | "coin" | "key" | "chip" | "relic" | "pylon" | "power" | "mystery";

export type ItemState = {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  cx: number;
  cy: number;
  r: number;
  power: PowerId | null;
  taken: boolean;
  hidden: boolean;
  bob: number;
};

export type EnemyState = {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  cx: number;
  cy: number;
  nx: number;
  ny: number;
  t: number;
  dir: number;
  speed: number;
  state: "patrol" | "alert" | "chase" | "search" | "recover" | "dash" | "rest" | "fade" | "warp";
  stateTimer: number;
  stun: number;
  alert: number;
  seed: number;
  lastKnown: number;
  alpha: number;
  phase: number;
  spawnIn: number;
  laserDir: number;
  laserTimer: number;
  laserLen: number;
  laserStage: number;
};

export type Beam = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  stage: "idle" | "warn" | "active";
  /** Seconds left in the current stage. */
  timer: number;
  /** Idle seconds between shots. */
  period: number;
  warn: number;
  active: number;
};

export type BossState = {
  world: number;
  name: string;
  x: number;
  y: number;
  cx: number;
  cy: number;
  radius: number;
  hp: number;
  maxHp: number;
  phase: number;
  shieldUp: boolean;
  shieldTimer: number;
  pylonsNeed: number;
  attackTimer: number;
  spawnTimer: number;
  hurtFlash: number;
  floatSeed: number;
  dying: number;
};

export type EffectTimers = {
  speed: number;
  freeze: number;
  scanner: number;
  magnet: number;
  phase: number;
  invuln: number;
};

export type PlayerState = {
  x: number;
  y: number;
  r: number;
  cx: number;
  cy: number;
  nx: number;
  ny: number;
  t: number;
  dir: number;
  moving: boolean;
  bufferDir: number;
  bufferTimer: number;
  sliding: boolean;
  dashTimer: number;
  invuln: number;
  hitFlash: number;
  portalCooldown: number;
  trail: { x: number; y: number; life: number }[];
};

export type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string };
export type FloatText = { x: number; y: number; text: string; color: string; life: number; max: number };

export type RunState = {
  mode: ModeId;
  status: Status;
  time: number;
  timeLeft: number;
  timerUp: boolean;
  elapsed: number;
  score: number;
  lives: number;
  maxLives: number;
  combo: number;
  comboTimer: number;
  multiplier: number;
  seed: number;
  level: number;
  world: number;
  worldLevel: number;
  mazeIndex: number;
  challengeId: string | null;
  dailyDate: string | null;
  cfg: LevelConfig;
  up: Record<UpgradeId, number>;
  maze: Maze;
  player: PlayerState;
  items: ItemState[];
  enemies: EnemyState[];
  boss: BossState | null;
  beams: Beam[];
  effects: EffectTimers;
  cooldowns: { dash: number; pulse: number; phase: number };
  cooldownMax: { dash: number; pulse: number; phase: number };
  shieldCharges: number;
  shieldCap: number;
  orbs: number;
  orbsNeed: number;
  coinsTaken: number;
  coinsTotal: number;
  keys: number;
  keysNeed: number;
  switchesOn: number;
  switchesNeed: number;
  relicFound: boolean;
  relicTotal: number;
  pylonsOn: number;
  exitOpen: boolean;
  damageTaken: number;
  crumbleTimers: Map<number, number>;
  revealed: Set<number>;
  switchCells: number[];
  switchDone: boolean[];
  shiftPhase: number;
  shiftTimer: number;
  particles: Particle[];
  texts: FloatText[];
  announce: { title: string; sub: string; until: number } | null;
  sfx: string[];
  shake: number;
  hint: string;
  hintTimer: number;
  creditsEarned: number;
  defeatedBosses: number[];
  nextId: number;
  lastClear: HudClear | null;
  rngState: number;
  survivalWave: number;
  survivalSpawn: number;
  survivalPowerTimer: number;
  clearedMazes: number;
  bossRushIndex: number;
  failReason: string;
  tickAcc: number;
};

/** Short sentences that tell the player what to do next. */
export function goalText(g: RunState): string {
  if (g.cfg.mode === "survival") return `Survive · Wave ${g.survivalWave} · Time ${g.elapsed.toFixed(1)}s`;
  if (g.boss) {
    if (g.boss.shieldUp) return `Break ${g.boss.pylonsNeed} pylons (${g.pylonsOn}/${g.boss.pylonsNeed}), then hit ${g.boss.name}`;
    return `Shield down! Touch ${g.boss.name} now`;
  }
  const parts: string[] = [];
  if (g.orbsNeed > 0) parts.push(`Orbs ${g.orbs}/${g.orbsNeed}`);
  if (g.keysNeed > 0) parts.push(`Keys ${g.keys}/${g.keysNeed}`);
  if (g.switchesNeed > 0) parts.push(`Plates ${g.switchesOn}/${g.switchesNeed}`);
  if (parts.length === 0) return g.exitOpen ? "Reach the exit" : "Find the exit";
  return g.exitOpen ? `Exit open! ${parts.join(" · ")}` : `${parts.join(" · ")} · Exit locked`;
}

/** Full goal sentence for the ready overlay. */
export function goalSentence(g: RunState): string {
  if (g.cfg.mode === "survival") return "Stay alive as long as you can. Enemy waves arrive faster over time.";
  if (g.boss) return `Collect ${g.boss.pylonsNeed} energy pylons to drop the guardian shield. Touch the guardian while the shield is down. Do this 3 times.`;
  const parts: string[] = [];
  if (g.orbsNeed > 0) parts.push(`collect all ${g.orbsNeed} energy orbs`);
  if (g.keysNeed > 0) parts.push(`find ${g.keysNeed} key${g.keysNeed > 1 ? "s" : ""}`);
  if (g.switchesNeed > 0) parts.push(`press ${g.switchesNeed} pressure plate${g.switchesNeed > 1 ? "s" : ""}`);
  parts.push("reach the exit");
  return `To escape: ${parts.join(", ")}.`;
}

export type HudBoss = {
  name: string;
  hp: number;
  maxHp: number;
  phase: number;
  shieldUp: boolean;
  shieldTimer: number;
  pylons: number;
  pylonsNeed: number;
  dying: boolean;
};

export type HudClear = {
  level: number;
  cleared: boolean;
  time: number;
  targetTime: number;
  stars: number;
  base: number;
  collectBonus: number;
  perfect: number;
  speedBonus: number;
  bossBonus: number;
  total: number;
  coins: number;
  nextLevel: number | null;
  nextMaze: number | null;
  bossName: string | null;
  reason: string;
};

export type HudState = {
  status: Status;
  mode: ModeId;
  level: number;
  worldIndex: number;
  worldName: string;
  worldLevel: number;
  layout: LayoutKind;
  mazeIndex: number;
  bossRushIndex: number;
  score: number;
  lives: number;
  maxLives: number;
  multiplier: number;
  combo: number;
  comboTimer: number;
  timeLeft: number;
  elapsed: number;
  timerUp: boolean;
  timeLimit: number;
  targetTime: number;
  goal: string;
  goalLong: string;
  orbs: number;
  orbsNeed: number;
  coinsTaken: number;
  coinsTotal: number;
  keys: number;
  keysNeed: number;
  switchesOn: number;
  switchesNeed: number;
  relicTotal: number;
  relicFound: boolean;
  pylonsOn: number;
  exitOpen: boolean;
  boss: HudBoss | null;
  cooldowns: { dash: number; pulse: number; phase: number };
  cooldownMax: { dash: number; pulse: number; phase: number };
  shieldCharges: number;
  shieldCap: number;
  effects: { id: string; name: string; remaining: number; color: string }[];
  mechanics: MechanicId[];
  challengeId: string | null;
  challengeName: string;
  dailyDate: string | null;
  dark: boolean;
  noPowerups: boolean;
  noDamage: boolean;
  damageTaken: number;
  defeatedBosses: number;
  survivalWave: number;
  clearedMazes: number;
  failReason: string;
  lastClear: HudClear | null;
  upgrades: Record<UpgradeId, number>;
};
