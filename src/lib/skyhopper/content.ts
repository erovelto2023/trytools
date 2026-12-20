/**
 * Skyhopper 2030 — game data: tile types, physics, worlds, enemies, skins,
 * achievements, modes and level rules. The level maps live in levels.ts.
 */

export const VIEW_W = 832;
export const VIEW_H = 544;
export const TILE = 32;
export const ROWS = 17;
export const GROUND_ROW = 15;
/** 8 worlds x 5 stages = 40 standard levels (each world ends with a boss). */
export const STANDARD_LEVELS = 40;
/** Stage 41 is the Final Castle, unlocked after world 8. */
export const CASTLE_LEVEL = 41;
/** 8 hidden bonus rooms, stages 42..49 (one per world). */
export const BONUS_LEVEL_START = 42;
export const BONUS_LEVEL_COUNT = 8;
/** All stage ids: 1..49. */
export const LEVEL_COUNT = CASTLE_LEVEL + BONUS_LEVEL_COUNT;
export const LEVELS_PER_WORLD = 5;
export const WORLD_COUNT = 8;
export const MAX_LIVES = 3;
/** 40 standard levels + the Final Castle, 3 stars each. Bonus rooms give no stars. */
export const TOTAL_STARS = (STANDARD_LEVELS + 1) * 3;

export function isBonusLevel(id: number): boolean {
  return id >= BONUS_LEVEL_START && id < BONUS_LEVEL_START + BONUS_LEVEL_COUNT;
}

export function isCastleLevel(id: number): boolean {
  return id === CASTLE_LEVEL;
}

/** Levels that count for stars, clearing and the Sky Champion achievement. */
export function isScoredLevel(id: number): boolean {
  return id >= 1 && id <= CASTLE_LEVEL;
}

/** Tile ids in the level grid. */
export const T = {
  EMPTY: 0,
  GROUND: 1,
  BRICK: 2,
  QCOIN: 3,
  QPOWER: 4,
  USED: 5,
  STONE: 6,
  PIPE_TL: 7,
  PIPE_TR: 8,
  PIPE_BL: 9,
  PIPE_BR: 10,
  PLATFORM: 11,
  SPIKES: 12,
} as const;

export type TileId = (typeof T)[keyof typeof T];

const SOLID_TILES: boolean[] = [];
for (const id of [T.GROUND, T.BRICK, T.QCOIN, T.QPOWER, T.USED, T.STONE, T.PIPE_TL, T.PIPE_TR, T.PIPE_BL, T.PIPE_BR]) {
  SOLID_TILES[id] = true;
}
export function isSolid(tile: number): boolean {
  return SOLID_TILES[tile] === true;
}

/** Movement values in pixels and seconds. Tuned for a quick, forgiving jump. */
export const PHYS = {
  gravity: 2150,
  maxFall: 920,
  runSpeed: 268,
  runAccel: 2000,
  airAccel: 1350,
  friction: 2500,
  jumpVel: -680,
  jumpCut: 230,
  coyote: 0.09,
  buffer: 0.12,
  stompBounce: -440,
  stompHold: -590,
  bossBounce: -480,
  bossBounceHold: -600,
  hurtKnock: 230,
};

export const PLAYER_SMALL = { w: 22, h: 28 };
export const PLAYER_BIG = { w: 24, h: 44 };

export const SCORE = {
  coin: 100,
  bigCoin: 500,
  stomp: 200,
  brick: 50,
  berry: 1000,
  checkpoint: 0,
  bossHit: 1500,
  bossDown: 5000,
  clear: 1000,
  timeBonus: 10,
  coinBonus: 10,
  /** Coins needed for one extra life. */
  extraLifeAt: 100,
  /** Points for an extra life heart when Pip already has the most lives. */
  life: 1000,
} as const;

/** Gems Pip can collect in the stages. Each one is worth points. */
export const GEMS = {
  diamond: { name: "Diamond", score: 500, color: "#67e8f9" },
  ruby: { name: "Ruby", score: 300, color: "#fb7185" },
  emerald: { name: "Emerald", score: 200, color: "#4ade80" },
} as const;

export type GemKind = keyof typeof GEMS;

export const ENEMY_SPEED = {
  walker: 52,
  spiky: 62,
  berry: 86,
  hopperJump: -510,
  hopperHop: 140,
} as const;

/* ---------------------------------- modes --------------------------------- */

export type ModeId = "campaign" | "time";

export type ModeDef = { id: ModeId; name: string; short: string; desc: string };

export const MODES: ModeDef[] = [
  {
    id: "campaign",
    name: "Adventure",
    short: "Adventure",
    desc: "40 hand-built levels across 8 worlds, 8 bosses, 8 hidden bonus rooms and the Final Castle.",
  },
  {
    id: "time",
    name: "Time Attack",
    short: "Time",
    desc: "Replay any unlocked level against the clock. Your best time is saved for each level.",
  },
];

export const MODES_BY_ID = Object.fromEntries(MODES.map((m) => [m.id, m])) as Record<ModeId, ModeDef>;

/* ------------------------------- difficulty ------------------------------- */

export type DifficultyId = "normal" | "easy";

export type DifficultyDef = { id: DifficultyId; name: string; lives: number; timeMul: number };

export const DIFFICULTIES: DifficultyDef[] = [
  { id: "normal", name: "Normal", lives: MAX_LIVES, timeMul: 1 },
  { id: "easy", name: "Easy", lives: 5, timeMul: 1.5 },
];

export const DIFFICULTIES_BY_ID = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d])) as Record<DifficultyId, DifficultyDef>;

/* ---------------------------------- worlds -------------------------------- */

export type AmbientKind = "petal" | "sand" | "snow" | "star" | "bubble" | "ember";

export type WorldDef = {
  id: number;
  name: string;
  tagline: string;
  hills: "round" | "mesa" | "peak" | "city";
  ambient: AmbientKind;
  bossName: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sun: string;
  sunGlow: string;
  cloud: string;
  far: string;
  farLight: string;
  near: string;
  nearDark: string;
  grass: string;
  grassDark: string;
  earth: string;
  earthDark: string;
  earthLine: string;
  brick: string;
  brickLight: string;
  brickDark: string;
  stone: string;
  stoneLight: string;
  stoneDark: string;
  pipe: string;
  pipeLight: string;
  pipeDark: string;
  accent: string;
  accent2: string;
  hud: string;
};

export const WORLDS: WorldDef[] = [
  {
    id: 0,
    name: "Meadow March",
    tagline: "Green hills, warm sun and your first jumps.",
    hills: "round",
    ambient: "petal",
    bossName: "Bramble Brute",
    skyTop: "#3b9df5",
    skyMid: "#8fd3ff",
    skyBottom: "#e9f8ff",
    sun: "#fff4c2",
    sunGlow: "#ffe58a",
    cloud: "#ffffff",
    far: "#93d8b6",
    farLight: "#b9e8cd",
    near: "#56bb86",
    nearDark: "#3f9d70",
    grass: "#4fd16f",
    grassDark: "#2fa257",
    earth: "#bd7d4e",
    earthDark: "#965c37",
    earthLine: "#a66a42",
    brick: "#e5844f",
    brickLight: "#f6a775",
    brickDark: "#b75c35",
    stone: "#9aa9be",
    stoneLight: "#c6d1e0",
    stoneDark: "#6e7d94",
    pipe: "#2fbf71",
    pipeLight: "#86e8ab",
    pipeDark: "#158a52",
    accent: "#ffb703",
    accent2: "#ff5d73",
    hud: "15, 23, 42",
  },
  {
    id: 1,
    name: "Sunset Dunes",
    tagline: "Golden sand, tall mesas and a hotter pace.",
    hills: "mesa",
    ambient: "sand",
    bossName: "Dune Crusher",
    skyTop: "#4c2a7a",
    skyMid: "#d94f6d",
    skyBottom: "#ffc178",
    sun: "#ffe7a8",
    sunGlow: "#ffb066",
    cloud: "#ffd9c4",
    far: "#b25b76",
    farLight: "#da8d8f",
    near: "#8a3f63",
    nearDark: "#6a2d52",
    grass: "#f3c56b",
    grassDark: "#d39a48",
    earth: "#c37c45",
    earthDark: "#985a34",
    earthLine: "#a9683c",
    brick: "#db8d4b",
    brickLight: "#f2b374",
    brickDark: "#a76131",
    stone: "#8e7b92",
    stoneLight: "#bba8bd",
    stoneDark: "#66566b",
    pipe: "#e0603f",
    pipeLight: "#ffa07f",
    pipeDark: "#a63b28",
    accent: "#ffd166",
    accent2: "#ff7b54",
    hud: "30, 16, 48",
  },
  {
    id: 2,
    name: "Frost Peaks",
    tagline: "Cold air, high ledges and careful landings.",
    hills: "peak",
    ambient: "snow",
    bossName: "Frost Fang",
    skyTop: "#2c6ab3",
    skyMid: "#7fb7e8",
    skyBottom: "#e8f5ff",
    sun: "#f2f9ff",
    sunGlow: "#cfe8ff",
    cloud: "#ffffff",
    far: "#86add2",
    farLight: "#d3e6f8",
    near: "#4f7fb0",
    nearDark: "#37618d",
    grass: "#f5faff",
    grassDark: "#c6dcf1",
    earth: "#7090b6",
    earthDark: "#4d6b90",
    earthLine: "#5f80a6",
    brick: "#7fa3cc",
    brickLight: "#b1cbe8",
    brickDark: "#56779f",
    stone: "#9bb2cc",
    stoneLight: "#cbdcee",
    stoneDark: "#6d86a3",
    pipe: "#49a6d9",
    pipeLight: "#a3dcf7",
    pipeDark: "#2a77a8",
    accent: "#7dd3fc",
    accent2: "#f472b6",
    hud: "14, 34, 62",
  },
  {
    id: 3,
    name: "Neon Skyway",
    tagline: "Night lights, fast foes and a tower of pipes.",
    hills: "city",
    ambient: "star",
    bossName: "Neon Overlord",
    skyTop: "#090e24",
    skyMid: "#1b1f4b",
    skyBottom: "#3c1f66",
    sun: "#f6ebff",
    sunGlow: "#b18cff",
    cloud: "#3a3570",
    far: "#241b58",
    farLight: "#7f72e8",
    near: "#151238",
    nearDark: "#0b0924",
    grass: "#22d3ee",
    grassDark: "#0e7490",
    earth: "#20264e",
    earthDark: "#141837",
    earthLine: "#2c3363",
    brick: "#5b4bd6",
    brickLight: "#8d80f0",
    brickDark: "#3a2f9e",
    stone: "#3d4274",
    stoneLight: "#6f75b0",
    stoneDark: "#25284c",
    pipe: "#d946ef",
    pipeLight: "#f7a8ff",
    pipeDark: "#9a1fb4",
    accent: "#22d3ee",
    accent2: "#f472b6",
    hud: "8, 10, 30",
  },
  {
    id: 4,
    name: "Coral Cove",
    tagline: "Warm shallows, tide pools and long pier jumps.",
    hills: "round",
    ambient: "bubble",
    bossName: "Tide Terror",
    skyTop: "#0b5e8a",
    skyMid: "#2fa3c9",
    skyBottom: "#b8f0f2",
    sun: "#fff6d8",
    sunGlow: "#ffe9a8",
    cloud: "#e8fbff",
    far: "#4fb3c4",
    farLight: "#8fd9e2",
    near: "#2a7f9e",
    nearDark: "#1c5f7d",
    grass: "#ffd6a5",
    grassDark: "#e8a76f",
    earth: "#3c8aa3",
    earthDark: "#266a83",
    earthLine: "#33788f",
    brick: "#ff8f7a",
    brickLight: "#ffb9a6",
    brickDark: "#d1604c",
    stone: "#6fa9b8",
    stoneLight: "#a4d2dd",
    stoneDark: "#4a7f90",
    pipe: "#ff7f6e",
    pipeLight: "#ffc0b3",
    pipeDark: "#c05342",
    accent: "#7ff0e0",
    accent2: "#ffb3c1",
    hud: "5, 38, 58",
  },
  {
    id: 5,
    name: "Candy Clouds",
    tagline: "Pink frosting hills and platforms that float on air.",
    hills: "round",
    ambient: "petal",
    bossName: "Sugar Smasher",
    skyTop: "#6d4fc4",
    skyMid: "#e08ad9",
    skyBottom: "#ffe1f1",
    sun: "#fff7cf",
    sunGlow: "#ffd3ee",
    cloud: "#fff3fb",
    far: "#d9a0e0",
    farLight: "#f3c6f0",
    near: "#b06cc9",
    nearDark: "#8d4fae",
    grass: "#ff9ccc",
    grassDark: "#e36aab",
    earth: "#c67d5e",
    earthDark: "#9c5a3f",
    earthLine: "#b26c4e",
    brick: "#ff7fb2",
    brickLight: "#ffb3d1",
    brickDark: "#cf4b82",
    stone: "#b59cd6",
    stoneLight: "#dccbf0",
    stoneDark: "#8770ab",
    pipe: "#f25ca8",
    pipeLight: "#ffa8d3",
    pipeDark: "#b62d77",
    accent: "#ffe066",
    accent2: "#8be9fd",
    hud: "44, 26, 66",
  },
  {
    id: 6,
    name: "Thorn Keep",
    tagline: "Dim halls, hot embers and a climb to the keep roof.",
    hills: "mesa",
    ambient: "ember",
    bossName: "Thorn King",
    skyTop: "#2a1028",
    skyMid: "#6e2436",
    skyBottom: "#d0563c",
    sun: "#ffe0b0",
    sunGlow: "#ff8a4c",
    cloud: "#6b3a4a",
    far: "#5a2233",
    farLight: "#9a4550",
    near: "#3a1626",
    nearDark: "#260d1a",
    grass: "#7c5a58",
    grassDark: "#5c4142",
    earth: "#4a3038",
    earthDark: "#2f1d24",
    earthLine: "#3d262e",
    brick: "#9a5b4c",
    brickLight: "#c98a6f",
    brickDark: "#6d3a31",
    stone: "#6e6470",
    stoneLight: "#9d929c",
    stoneDark: "#4a404c",
    pipe: "#d9433e",
    pipeLight: "#ff8a7a",
    pipeDark: "#992520",
    accent: "#ffb347",
    accent2: "#ff5d5d",
    hud: "26, 10, 20",
  },
  {
    id: 7,
    name: "Galaxy Core",
    tagline: "Deep space, gold floors and the last boss.",
    hills: "city",
    ambient: "star",
    bossName: "Cosmic Emperor",
    skyTop: "#05030f",
    skyMid: "#1a1145",
    skyBottom: "#43257a",
    sun: "#fff1c9",
    sunGlow: "#ffcf6b",
    cloud: "#2c2458",
    far: "#1d1a4d",
    farLight: "#8b7ff0",
    near: "#120f33",
    nearDark: "#080620",
    grass: "#ffd166",
    grassDark: "#c9932e",
    earth: "#232058",
    earthDark: "#141236",
    earthLine: "#2f2c6a",
    brick: "#7a5cff",
    brickLight: "#b3a1ff",
    brickDark: "#4c35bd",
    stone: "#4a4a86",
    stoneLight: "#8080c2",
    stoneDark: "#2f2f5e",
    pipe: "#38bdf8",
    pipeLight: "#9be2ff",
    pipeDark: "#0b6fa8",
    accent: "#ffd166",
    accent2: "#ff7ae0",
    hud: "6, 5, 24",
  },
];

/* --------------------------------- enemies -------------------------------- */

export type EnemyKind = "walker" | "hopper" | "flyer" | "spiky" | "boss";

export type EnemyDef = { kind: EnemyKind; name: string; desc: string; color: string; accent: string };

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  walker: {
    kind: "walker",
    name: "Grumble",
    desc: "Walks a steady line and turns at walls and ledges. Jump on its head to knock it out.",
    color: "#8b5cf6",
    accent: "#f5f3ff",
  },
  hopper: {
    kind: "hopper",
    name: "Hoppo",
    desc: "Hops toward you when you come close. Jump on its head to knock it out.",
    color: "#f97316",
    accent: "#fff7ed",
  },
  flyer: {
    kind: "flyer",
    name: "Flitter",
    desc: "Flies in a swaying path and ignores the ground. Land on it from above.",
    color: "#0ea5e9",
    accent: "#f0f9ff",
  },
  spiky: {
    kind: "spiky",
    name: "Spikeback",
    desc: "Covered in spikes. Do not stomp it: jump over it or stay on the platforms.",
    color: "#dc2626",
    accent: "#fef2f2",
  },
  boss: {
    kind: "boss",
    name: "Boss",
    desc: "Big and angry. Stomp its head while it hops after you.",
    color: "#334155",
    accent: "#fbbf24",
  },
};

/* ---------------------------------- skins --------------------------------- */

export type SkinPalette = {
  cap: string;
  capDark: string;
  shirt: string;
  shirtDark: string;
  pants: string;
  pantsDark: string;
  scarf: string;
  accentDot: string;
  skin: string;
  skinDark: string;
  shoe: string;
};

export type SkinDef = { id: string; name: string; desc: string; needStars: number; colors: SkinPalette };

export const SKINS: SkinDef[] = [
  {
    id: "pip",
    name: "Pip",
    desc: "The classic look: teal cap, orange scarf and a big smile.",
    needStars: 0,
    colors: {
      cap: "#14b8a6",
      capDark: "#0d8a7d",
      shirt: "#fff7ed",
      shirtDark: "#e6d5bd",
      pants: "#2b3a67",
      pantsDark: "#1e2a4d",
      scarf: "#fb923c",
      accentDot: "#f97316",
      skin: "#f5c9a0",
      skinDark: "#d99c6e",
      shoe: "#5b3a29",
    },
  },
  {
    id: "ember",
    name: "Ember",
    desc: "Red cap and sunny scarf for players who like it warm.",
    needStars: 9,
    colors: {
      cap: "#ef4444",
      capDark: "#b91c1c",
      shirt: "#fff1e6",
      shirtDark: "#f0cdb5",
      pants: "#3b2a4a",
      pantsDark: "#281b34",
      scarf: "#fbbf24",
      accentDot: "#f59e0b",
      skin: "#f2bf93",
      skinDark: "#d19465",
      shoe: "#4a2c22",
    },
  },
  {
    id: "sunny",
    name: "Sunny",
    desc: "Amber cap, blue trousers and a rose scarf.",
    needStars: 21,
    colors: {
      cap: "#f59e0b",
      capDark: "#c2740a",
      shirt: "#fffbeb",
      shirtDark: "#f1dfb8",
      pants: "#1d4ed8",
      pantsDark: "#173aa5",
      scarf: "#f43f5e",
      accentDot: "#e11d48",
      skin: "#f7cfa8",
      skinDark: "#d6a273",
      shoe: "#7c3a1d",
    },
  },
  {
    id: "mint",
    name: "Mint",
    desc: "Fresh green and deep teal, with a lemon scarf.",
    needStars: 36,
    colors: {
      cap: "#34d399",
      capDark: "#0f9f6e",
      shirt: "#f0fdf4",
      shirtDark: "#c8e6d3",
      pants: "#0f766e",
      pantsDark: "#0b574f",
      scarf: "#fef08a",
      accentDot: "#facc15",
      skin: "#f2c6a0",
      skinDark: "#d09a72",
      shoe: "#3f3f46",
    },
  },
  {
    id: "midnight",
    name: "Midnight",
    desc: "Indigo cap and a bright cyan scarf for night owls.",
    needStars: 54,
    colors: {
      cap: "#818cf8",
      capDark: "#4f46e5",
      shirt: "#e0e7ff",
      shirtDark: "#b3bfe6",
      pants: "#1e1b4b",
      pantsDark: "#141136",
      scarf: "#22d3ee",
      accentDot: "#22d3ee",
      skin: "#e8b990",
      skinDark: "#c4926b",
      shoe: "#111827",
    },
  },
  {
    id: "royal",
    name: "Royal",
    desc: "Gold cap and violet trousers, for a true Sky Champion.",
    needStars: 78,
    colors: {
      cap: "#fbbf24",
      capDark: "#b8860b",
      shirt: "#fef3c7",
      shirtDark: "#e9cf94",
      pants: "#6d28d9",
      pantsDark: "#4c1d95",
      scarf: "#ec4899",
      accentDot: "#ec4899",
      skin: "#f3c9a2",
      skinDark: "#d39c70",
      shoe: "#78350f",
    },
  },
];

export const SKINS_BY_ID = Object.fromEntries(SKINS.map((s) => [s.id, s])) as Record<string, SkinDef>;
export const STARTER_SKIN = SKINS[0].id;

/* ------------------------------ achievements ------------------------------ */

export type AchievementDef = { id: string; name: string; desc: string };

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first-steps", name: "First Steps", desc: "Clear level 1." },
  { id: "boss-breaker", name: "Boss Breaker", desc: "Defeat any world boss." },
  { id: "clean-run", name: "Clean Run", desc: "Clear a level without taking a hit." },
  { id: "speed-runner", name: "Speed Runner", desc: "Clear a level under its par time." },
  { id: "star-collector", name: "Star Collector", desc: "Earn 62 stars in Adventure." },
  { id: "star-coin", name: "Star Coin", desc: "Collect a hidden Star Coin in any level." },
  { id: "star-coin-hunter", name: "Star Coin Hunter", desc: "Collect the Star Coin on 16 different levels." },
  { id: "bonus-hunter", name: "Bonus Hunter", desc: "Find all 8 hidden bonus rooms." },
  { id: "sky-champion", name: "Sky Champion", desc: "Clear all 40 levels and the Final Castle." },
];

export const ACHIEVEMENTS_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])) as Record<string, AchievementDef>;

/* ---------------------------------- levels -------------------------------- */

export type LevelMeta = {
  id: number;
  world: number;
  /** 1..5 inside a world. 0 for the Final Castle and the bonus rooms. */
  index: number;
  name: string;
  boss: boolean;
  bossName: string;
  parTime: number;
  timeLimit: number;
  about: string;
  /** True for a hidden bonus room (stages 42..49). */
  bonus: boolean;
  /** True for the Final Castle (stage 41). */
  castle: boolean;
};

function meta(
  id: number,
  name: string,
  parTime: number,
  about: string,
  opts: { boss?: boolean; timeLimit?: number; bonus?: boolean; castle?: boolean } = {}
): LevelMeta {
  const bonus = opts.bonus === true;
  const castle = opts.castle === true;
  const world = bonus ? id - BONUS_LEVEL_START : castle ? WORLD_COUNT - 1 : Math.floor((id - 1) / LEVELS_PER_WORLD);
  const index = bonus || castle ? 0 : ((id - 1) % LEVELS_PER_WORLD) + 1;
  const boss = opts.boss === true;
  return {
    id,
    world,
    index,
    name,
    boss,
    bossName: boss ? WORLDS[world].bossName : "",
    parTime,
    timeLimit: opts.timeLimit ?? (bonus ? 120 : castle ? 420 : boss ? 300 : 260),
    about,
    bonus,
    castle,
  };
}

export const LEVELS: LevelMeta[] = [
  // World 1: Meadow March
  meta(1, "First Hop", 45, "Learn to run, jump and stomp. Short gaps and a few coins."),
  meta(2, "Clover Run", 50, "More coins, more blocks and a berry to grow big."),
  meta(3, "Pipe Meadow", 55, "Pipes, ledges and flyers over the grass."),
  meta(4, "Treetop Way", 55, "Platforms in the trees. One pipe leads to a hidden bonus room."),
  meta(5, "Bramble Brute", 60, "World boss: stomp its head three times, then reach the flag.", { boss: true }),
  // World 2: Sunset Dunes
  meta(6, "Warm Sands", 50, "Wide dunes with spikes and hoppers in the sun."),
  meta(7, "Mesa Hop", 55, "Floating platforms over long drops."),
  meta(8, "Cactus Canyon", 60, "Bricks, flyers and a taller climb."),
  meta(9, "Scarab Ridge", 60, "A ridge of step blocks. A hidden pipe waits on top."),
  meta(10, "Dune Crusher", 65, "World boss: keep moving and strike from above.", { boss: true }),
  // World 3: Frost Peaks
  meta(11, "Snowdrift", 55, "A cool start with more enemies on every ledge."),
  meta(12, "Frozen Steps", 60, "Step up the high platforms and do not fall behind."),
  meta(13, "Glacier Gap", 65, "Long jumps, flyers and a gauntlet of pipes."),
  meta(14, "Icicle Run", 65, "A low roof and a line of platforms. One pipe hides a bonus room."),
  meta(15, "Frost Fang", 70, "World boss: faster hops and less room to rest.", { boss: true }),
  // World 4: Neon Skyway
  meta(16, "Neon Start", 55, "Lights on. Spikes, hoppers and tight platform work."),
  meta(17, "Sky Rails", 60, "High platforms over a neon skyline."),
  meta(18, "High Voltage", 65, "Hard jumps, spikes and many foes."),
  meta(19, "Laser Loop", 65, "A tunnel, a spike bridge and a hidden bonus pipe."),
  meta(20, "Neon Overlord", 75, "World boss: four hits to free the Skyway.", { boss: true }),
  // World 5: Coral Cove
  meta(21, "Shallows", 55, "Warm up on low piers and small tide gaps."),
  meta(22, "Tide Pools", 60, "Bounce across pool islands and spike beds."),
  meta(23, "Kelp Forest", 65, "Tall kelp towers and flying fish."),
  meta(24, "Sunken Arch", 65, "Swim-paths of stone and a hidden pipe under the arch."),
  meta(25, "Tide Terror", 70, "World boss: four hits to calm the cove.", { boss: true }),
  // World 6: Candy Clouds
  meta(26, "Marshmallow Mile", 55, "Soft hills and a first taste of the clouds."),
  meta(27, "Gumdrop Gaps", 60, "A line of floating drops in the sky."),
  meta(28, "Waffle Ridge", 65, "Step blocks up, then down, with foes on top."),
  meta(29, "Sprinkle Spire", 65, "A tall climb of blocks and a hidden bonus pipe."),
  meta(30, "Sugar Smasher", 70, "World boss: four hits to break the sweet spell.", { boss: true }),
  // World 7: Thorn Keep
  meta(31, "Drawbridge", 55, "A bridge over fire pits and a first keep guard."),
  meta(32, "Bramble Halls", 60, "Low halls, spike rows and long brick bridges."),
  meta(33, "Torch Tower", 65, "Climb the tower on step blocks and rails."),
  meta(34, "Echo Dungeon", 65, "Two caves and a hidden pipe in the dark."),
  meta(35, "Thorn King", 75, "World boss: five hits for the keep crown.", { boss: true }),
  // World 8: Galaxy Core
  meta(36, "Orbit Entry", 55, "Enter the core on a chain of small moons."),
  meta(37, "Meteor Field", 60, "Skip from rock to rock over deep space."),
  meta(38, "Warp Lanes", 65, "Three warp pipes to coin vaults, and rails over the lanes."),
  meta(39, "Star Forge", 65, "The last forge: tall blocks and a hidden pipe."),
  meta(40, "Cosmic Emperor", 80, "Last world boss: five hits to win the galaxy.", { boss: true }),
  // Stage 41: the Final Castle
  meta(41, "Final Castle", 100, "The last stage: a keep, a tunnel, a spike bridge and one long climb to the flag.", {
    castle: true,
    timeLimit: 420,
  }),
  // Hidden bonus rooms 42..49 (one per world)
  meta(42, "Clover Vault", 25, "A hidden meadow vault full of coins.", { bonus: true }),
  meta(43, "Sun Vault", 25, "A hidden dune vault full of coins.", { bonus: true }),
  meta(44, "Ice Vault", 25, "A hidden ice vault full of coins.", { bonus: true }),
  meta(45, "Neon Vault", 25, "A hidden neon vault full of coins.", { bonus: true }),
  meta(46, "Pearl Vault", 25, "A hidden cove vault full of coins.", { bonus: true }),
  meta(47, "Sweet Vault", 25, "A hidden candy vault full of coins.", { bonus: true }),
  meta(48, "Ember Vault", 25, "A hidden keep vault full of coins.", { bonus: true }),
  meta(49, "Nova Vault", 25, "A hidden space vault full of coins.", { bonus: true }),
];

export const LEVELS_BY_ID = Object.fromEntries(LEVELS.map((l) => [l.id, l])) as Record<number, LevelMeta>;

export function levelMeta(id: number): LevelMeta {
  const clamped = Math.max(1, Math.min(LEVEL_COUNT, Math.round(id)));
  return LEVELS_BY_ID[clamped] ?? LEVELS[0];
}

export function worldForLevel(id: number): number {
  return levelMeta(id).world;
}

export function levelInWorld(id: number): number {
  return levelMeta(id).index;
}
