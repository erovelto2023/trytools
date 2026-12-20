/**
 * Federation Quest — game data: tile types, physics, the 4 galaxies and their
 * 12 levels, the 12 level themes, level design specs, enemies, weapons,
 * bosses and pickups. The level maps live in levels.ts; rules and physics live
 * in engine.ts.
 */

export const VIEW_W = 832;
export const VIEW_H = 544;
export const TILE = 32;
export const ROWS = 17;
export const GROUND_ROW = 15;

/** 4 galaxies x 3 levels = 12 levels. */
export const WORLD_COUNT = 4;
export const LEVELS_PER_WORLD = 3;
export const PLANET_LEVELS = WORLD_COUNT * LEVELS_PER_WORLD;
/** Level 12 is the final showdown against the Galactic Overlord. */
export const FINALE_LEVEL = 12;
export const LEVEL_COUNT = FINALE_LEVEL;
export const MAX_LIVES = 3;
export const MAX_LIVES_CAP = 5;
/** Every level gives up to 3 stars. */
export const TOTAL_STARS = PLANET_LEVELS * 3;

export const GAME_TITLE = "Federation Quest";
export const HERO_NAME = "Nova";
export const DEVICE_NAME = "Nova Lance";
export const VILLAIN_NAME = "the Galactic Overlord";

/** Tile ids in the level grid. ROCK is a solid alien floating rock. */
export const T = {
  EMPTY: 0,
  GROUND: 1,
  PLATFORM: 2,
  BLOCK: 3,
  SPIKE: 4,
  ROCK: 5,
} as const;

export type TileId = (typeof T)[keyof typeof T];

export function isSolid(tile: number): boolean {
  return tile === T.GROUND || tile === T.BLOCK || tile === T.ROCK;
}

export function isSupport(tile: number): boolean {
  return isSolid(tile) || tile === T.PLATFORM;
}

/**
 * Movement values in pixels and seconds. A full jump clears about 3.5 tiles.
 * Press Jump again in the air and hold it to fly with the suit jets while the
 * jet fuel lasts. The jets climb higher than any jump. Fuel refills on the
 * ground.
 */
export const PHYS = {
  gravity: 2150,
  maxFall: 920,
  runSpeed: 276,
  runAccel: 2200,
  airAccel: 1500,
  friction: 2600,
  jumpVel: -700,
  jumpCut: 250,
  coyote: 0.09,
  buffer: 0.12,
  stompBounce: -450,
  hurtKnock: 230,
  jetThrust: 4600,
  jetMaxRise: 340,
  jetFuelMax: 1.3,
  jetFuelRefill: 0.9,
} as const;

export const PLAYER = { w: 24, h: 32 } as const;

export const SHOT = {
  speed: 560,
  cooldown: 0.24,
  life: 0.85,
  w: 14,
  h: 6,
  score: 150,
} as const;

export const ENEMY_SPEED = {
  crawler: 50,
  spiky: 62,
  hopperHop: 144,
  hopperJump: -520,
  turret: 140,
  chargerWalk: 46,
  chargerRush: 285,
} as const;

export const SCORE = {
  shard: 100,
  core: 750,
  shield: 300,
  pickup: 150,
  stomp: 200,
  zap: SHOT.score,
  asteroid: 60,
  asteroidSmall: 120,
  rift: 500,
  bossHit: 10,
  boss: 2000,
  intercept: 25,
  nova: 45,
  clear: 1000,
  timeBonus: 10,
  shardBonus: 10,
} as const;

/* ---------------------------------- enemies --------------------------------- */

export type EnemyKind = "crawler" | "hopper" | "flyer" | "spiky" | "turret" | "charger";

export type EnemyDef = { kind: EnemyKind; name: string; desc: string };

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  crawler: {
    kind: "crawler",
    name: "Crawler",
    desc: "A slow patrolling drone. Stomp it or hit it with one bolt.",
  },
  hopper: {
    kind: "hopper",
    name: "Hopper",
    desc: "Leaps toward Nova when it is close. Jump on its head or shoot it.",
  },
  flyer: {
    kind: "flyer",
    name: "Drone",
    desc: "Hovers in a swaying path and ignores the ground. Shoot it from below.",
  },
  spiky: {
    kind: "spiky",
    name: "Spike Mine",
    desc: "Covered in sharp points. Do not stomp it. Shoot it or jump over it.",
  },
  turret: {
    kind: "turret",
    name: "Cannon Turret",
    desc: "Stays put and fires slow plasma orbs. Shoot it, or shoot the orbs down.",
  },
  charger: {
    kind: "charger",
    name: "Kamikaze Ship",
    desc: "Rushes straight at Nova when it gets close. Shoot it before it reaches you.",
  },
};

/* ---------------------------------- bosses ---------------------------------- */

export type BossKind =
  | "command"
  | "drill"
  | "guardian"
  | "inferno"
  | "magma"
  | "reactor"
  | "hive"
  | "crystal"
  | "commander"
  | "armada"
  | "fortress"
  | "overlord";

export type BossProfile = {
  kind: BossKind;
  /** Body size in pixels. */
  w: number;
  h: number;
  /** Seconds between shots. Later phases use faster values. */
  intervals: number[];
  /** Shots in one burst. */
  burst: number;
  /** Orb speed in pixels per second. */
  orbSpeed: number;
  /** Short line shown when the boss enters the fight. */
  taunt: string;
};

export const BOSSES: Record<BossKind, BossProfile> = {
  command: { kind: "command", w: 168, h: 132, intervals: [1.5, 1.0], burst: 1, orbSpeed: 150, taunt: "Frontier Command Ship opens its cannons." },
  drill: { kind: "drill", w: 150, h: 142, intervals: [1.45, 1.0], burst: 1, orbSpeed: 156, taunt: "The Rock Breaker revs its drill." },
  guardian: { kind: "guardian", w: 140, h: 150, intervals: [1.4, 0.95], burst: 1, orbSpeed: 160, taunt: "Station Guardian wakes up." },
  inferno: { kind: "inferno", w: 176, h: 128, intervals: [1.35, 0.9], burst: 1, orbSpeed: 160, taunt: "Inferno Destroyer charges its plasma." },
  magma: { kind: "magma", w: 184, h: 148, intervals: [1.35, 0.9], burst: 1, orbSpeed: 164, taunt: "The Magma Beast rises from the lava." },
  reactor: { kind: "reactor", w: 152, h: 158, intervals: [1.3, 0.88], burst: 1, orbSpeed: 166, taunt: "The Reactor Titan powers up." },
  hive: { kind: "hive", w: 190, h: 140, intervals: [1.3, 0.86], burst: 1, orbSpeed: 166, taunt: "The Hive Mother screeches." },
  crystal: { kind: "crystal", w: 160, h: 152, intervals: [1.28, 0.84], burst: 1, orbSpeed: 168, taunt: "The Crystal Overlord splits its facets." },
  commander: { kind: "commander", w: 164, h: 158, intervals: [1.24, 0.8], burst: 1, orbSpeed: 170, taunt: "The Hive Commander takes the field." },
  armada: { kind: "armada", w: 200, h: 146, intervals: [1.22, 0.78], burst: 1, orbSpeed: 172, taunt: "Armada Commander orders a full broadside." },
  fortress: { kind: "fortress", w: 172, h: 170, intervals: [1.2, 0.76], burst: 1, orbSpeed: 174, taunt: "Fortress Guardian locks its cannons." },
  overlord: { kind: "overlord", w: 210, h: 176, intervals: [1.24, 0.94, 0.72], burst: 1, orbSpeed: 164, taunt: "The Galactic Overlord descends." },
};

/* ---------------------------------- beams ----------------------------------- */

/** Timed energy columns that hurt while they are lit. */
export type BeamKind = "laser" | "fire" | "acid" | "plasma" | "electric";

export const BEAM_STYLE: Record<BeamKind, { core: string; glow: string; hit: string }> = {
  laser: { core: "#fecaca", glow: "#f43f5e", hit: "Hit by a security laser" },
  fire: { core: "#fde68a", glow: "#f97316", hit: "Burned by a fire geyser" },
  acid: { core: "#d9f99d", glow: "#84cc16", hit: "Hit by acid spray" },
  plasma: { core: "#e0f2fe", glow: "#818cf8", hit: "Hit by a plasma arc" },
  electric: { core: "#cffafe", glow: "#22d3ee", hit: "Hit by an electric barrier" },
};

/* --------------------------------- weapons ---------------------------------- */

export type WeaponKind = "laser" | "spread" | "plasma";

export type WeaponDef = {
  kind: WeaponKind;
  name: string;
  desc: string;
  cooldown: number;
  /** Damage to a boss. Regular enemies always fall to one hit. */
  dmg: number;
  speed: number;
  /** Number of bolts per shot. */
  count: number;
  /** Bolt size. */
  w: number;
  h: number;
  /** Angle spread in radians. */
  angle: number;
};

export const WEAPONS: Record<WeaponKind, WeaponDef> = {
  laser: {
    kind: "laser",
    name: "Standard Laser",
    desc: "Rapid-fire energy shots.",
    cooldown: SHOT.cooldown,
    dmg: 10,
    speed: SHOT.speed,
    count: 1,
    w: SHOT.w,
    h: SHOT.h,
    angle: 0,
  },
  spread: {
    kind: "spread",
    name: "Spread Shot",
    desc: "Fires three bolts in a fan. Hits bosses with all three.",
    cooldown: 0.3,
    dmg: 9,
    speed: 540,
    count: 3,
    w: 12,
    h: 6,
    angle: 0.2,
  },
  plasma: {
    kind: "plasma",
    name: "Plasma Cannon",
    desc: "Slow, heavy orbs that hit bosses hard.",
    cooldown: 0.36,
    dmg: 26,
    speed: 460,
    count: 1,
    w: 36,
    h: 12,
    angle: 0,
  },
};

/* --------------------------------- pickups ---------------------------------- */

export type PickupKind = "shield" | "spread" | "plasma" | "life" | "nova";

export const PICKUPS: Record<PickupKind, { name: string; desc: string }> = {
  shield: { name: "Shield", desc: "Blocks one hit, then breaks." },
  spread: { name: "Spread Shot", desc: "Replaces the laser with a three-bolt fan." },
  plasma: { name: "Plasma Cannon", desc: "Replaces the laser with heavy plasma orbs." },
  life: { name: "Extra Life", desc: "Adds one life, up to five." },
  nova: { name: "Nova Bomb", desc: "Blasts every enemy in view and damages the boss." },
};

/* ---------------------------------- themes ---------------------------------- */

export type BiomeKind =
  | "space"
  | "asteroid"
  | "station"
  | "nebula"
  | "lava"
  | "forge"
  | "organic"
  | "crystal"
  | "hive"
  | "armada"
  | "fortress"
  | "overlord"
  | "rift";

export type AmbientKind = "leaf" | "snow" | "ember" | "rain" | "spark" | "bubble" | "mote" | "ray" | "spore" | "prism" | "star";

export type PatternKind =
  | "flat"
  | "gap"
  | "hill"
  | "spikes"
  | "ruins"
  | "ridge"
  | "islands"
  | "gallery"
  | "floaters"
  | "tunnel"
  | "beamGate";

export type LayoutDef = {
  /** Extra columns for this galaxy; levels add a few more per index. */
  baseCols: number;
  /** Largest pit in tiles. Never more than 4. */
  gapMax: number;
  /** How often each segment pattern is picked. */
  weights: Record<PatternKind, number>;
  /** How many enemies each pattern may add (before level scaling). */
  enemyChance: number;
};

export type ThemeDef = {
  id: number;
  name: string;
  biome: BiomeKind;
  ambient: AmbientKind;
  starAlpha: number;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sun: string;
  sunGlow: string;
  far: string;
  far2: string;
  near: string;
  near2: string;
  ground: string;
  groundTop: string;
  groundDark: string;
  groundEdge: string;
  block: string;
  blockTop: string;
  blockDark: string;
  plat: string;
  platTop: string;
  accent: string;
  accent2: string;
  danger: string;
  glow: string;
};

export type LeaderDef = {
  name: string;
  title: string;
  greeting: string;
  offer: string;
  reply: string;
};

export type ComponentDef = {
  name: string;
  desc: string;
};

export type WorldDef = ThemeDef & {
  /** 0..3 */
  world: number;
  tagline: string;
  leader: LeaderDef;
  component: ComponentDef;
  layout: LayoutDef;
};

type ThemeSeed = {
  name: string;
  biome: BiomeKind;
  ambient: AmbientKind;
  starAlpha: number;
  sky: [string, string, string];
  sun: [string, string];
  far: [string, string];
  near: [string, string];
  ground: [string, string, string, string];
  block: [string, string, string];
  plat: [string, string];
  accent: [string, string];
  danger: string;
  glow: string;
};

function theme(id: number, s: ThemeSeed): ThemeDef {
  return {
    id,
    name: s.name,
    biome: s.biome,
    ambient: s.ambient,
    starAlpha: s.starAlpha,
    skyTop: s.sky[0],
    skyMid: s.sky[1],
    skyBottom: s.sky[2],
    sun: s.sun[0],
    sunGlow: s.sun[1],
    far: s.far[0],
    far2: s.far[1],
    near: s.near[0],
    near2: s.near[1],
    ground: s.ground[0],
    groundTop: s.ground[1],
    groundDark: s.ground[2],
    groundEdge: s.ground[3],
    block: s.block[0],
    blockTop: s.block[1],
    blockDark: s.block[2],
    plat: s.plat[0],
    platTop: s.plat[1],
    accent: s.accent[0],
    accent2: s.accent[1],
    danger: s.danger,
    glow: s.glow,
  };
}

/** One theme per level, so every level looks like its own place. */
export const LEVEL_THEMES: ThemeDef[] = [
  theme(1, {
    name: "Open Space",
    biome: "space",
    ambient: "star",
    starAlpha: 0.9,
    sky: ["#050a24", "#17255e", "#3b2a8c"],
    sun: ["#e0e7ff", "#818cf8"],
    far: ["#1a2450", "#2a3670"],
    near: ["#101a3c", "#0a1028"],
    ground: ["#3a4470", "#93c5fd", "#232a4d", "#dbeafe"],
    block: ["#5a6699", "#c7d2fe", "#3b4570"],
    plat: ["#60a5fa", "#dbeafe"],
    accent: ["#fde047", "#fb7185"],
    danger: "#fb7185",
    glow: "#93c5fd",
  }),
  theme(2, {
    name: "Asteroid Graveyard",
    biome: "asteroid",
    ambient: "mote",
    starAlpha: 0.7,
    sky: ["#0b0d14", "#2a2d3a", "#54506a"],
    sun: ["#f5f0e1", "#fcd34d"],
    far: ["#24252f", "#3a3a48"],
    near: ["#181a22", "#0e1016"],
    ground: ["#5b5148", "#d6c3a1", "#3a332d", "#f1e3c8"],
    block: ["#6f6357", "#e2d3b8", "#4a4038"],
    plat: ["#a8987c", "#efe3cc"],
    accent: ["#fbbf24", "#fdba74"],
    danger: "#fb7185",
    glow: "#fcd34d",
  }),
  theme(3, {
    name: "Abandoned Station",
    biome: "station",
    ambient: "spark",
    starAlpha: 0.55,
    sky: ["#041018", "#0e2a33", "#1d4a52"],
    sun: ["#fef9c3", "#fbbf24"],
    far: ["#123039", "#1a4049"],
    near: ["#0a1f26", "#061318"],
    ground: ["#3a4a52", "#94a3b8", "#27343a", "#e2e8f0"],
    block: ["#64748b", "#cbd5e1", "#475569"],
    plat: ["#38bdf8", "#e0f2fe"],
    accent: ["#fbbf24", "#38bdf8"],
    danger: "#fb7185",
    glow: "#67e8f9",
  }),
  theme(4, {
    name: "Burning Nebula",
    biome: "nebula",
    ambient: "ember",
    starAlpha: 0.35,
    sky: ["#1c0508", "#5c1118", "#b91c1c"],
    sun: ["#fecaca", "#fb923c"],
    far: ["#4a1216", "#6b1a1a"],
    near: ["#2a0a0c", "#160506"],
    ground: ["#3d1a17", "#f97316", "#26110f", "#fdba74"],
    block: ["#5b2a24", "#fb923c", "#3a1a16"],
    plat: ["#f97316", "#fed7aa"],
    accent: ["#fde047", "#fb7185"],
    danger: "#fde047",
    glow: "#fb923c",
  }),
  theme(5, {
    name: "Planet Voltar",
    biome: "lava",
    ambient: "ember",
    starAlpha: 0.25,
    sky: ["#1a0a06", "#5a1c0c", "#d9480f"],
    sun: ["#fef08a", "#f97316"],
    far: ["#43170c", "#662210"],
    near: ["#2a0f08", "#160604"],
    ground: ["#3a2220", "#fb923c", "#241514", "#fdba74"],
    block: ["#5b3530", "#f97316", "#3a201d"],
    plat: ["#f97316", "#fed7aa"],
    accent: ["#fde047", "#f87171"],
    danger: "#fde047",
    glow: "#fb923c",
  }),
  theme(6, {
    name: "Energy Refinery",
    biome: "forge",
    ambient: "spark",
    starAlpha: 0.2,
    sky: ["#0d0f14", "#2b2418", "#6b4a12"],
    sun: ["#fef3c7", "#f59e0b"],
    far: ["#3a2f1c", "#54421f"],
    near: ["#1f1a12", "#110e09"],
    ground: ["#4a443a", "#f59e0b", "#2d2920", "#fcd34d"],
    block: ["#7c6a58", "#fbbf24", "#4a3e33"],
    plat: ["#22d3ee", "#cffafe"],
    accent: ["#fbbf24", "#22d3ee"],
    danger: "#fb7185",
    glow: "#f59e0b",
  }),
  theme(7, {
    name: "Living Planet",
    biome: "organic",
    ambient: "spore",
    starAlpha: 0.4,
    sky: ["#04140e", "#0f4030", "#1e7a55"],
    sun: ["#f5d0fe", "#4ade80"],
    far: ["#0f3a2c", "#16503c"],
    near: ["#0a2a20", "#051510"],
    ground: ["#3d2e4f", "#4ade80", "#2a1c3d", "#bbf7d0"],
    block: ["#5b3f80", "#f0abfc", "#3d2a59"],
    plat: ["#e879f9", "#fae8ff"],
    accent: ["#5eead4", "#f0abfc"],
    danger: "#fb7185",
    glow: "#5eead4",
  }),
  theme(8, {
    name: "Crystal Dimension",
    biome: "crystal",
    ambient: "prism",
    starAlpha: 0.8,
    sky: ["#0b0620", "#2a1258", "#6d28d9"],
    sun: ["#ffffff", "#a5f3fc"],
    far: ["#241a5c", "#3a2a8f"],
    near: ["#170f3d", "#0b0722"],
    ground: ["#3b3a78", "#c4b5fd", "#242353", "#ede9fe"],
    block: ["#6b4fc4", "#f0abfc", "#45328f"],
    plat: ["#f472b6", "#fce7f3"],
    accent: ["#67e8f9", "#f0abfc"],
    danger: "#f43f5e",
    glow: "#a5f3fc",
  }),
  theme(9, {
    name: "Alien Hive",
    biome: "hive",
    ambient: "spore",
    starAlpha: 0.15,
    sky: ["#150a08", "#3a1a12", "#6b2f1a"],
    sun: ["#fef3c7", "#a3e635"],
    far: ["#3a1c14", "#55281a"],
    near: ["#231009", "#120705"],
    ground: ["#3f2a22", "#f59e0b", "#2a1812", "#fde68a"],
    block: ["#6b4632", "#fbbf24", "#4a2f22"],
    plat: ["#a3e635", "#ecfccb"],
    accent: ["#a3e635", "#fbbf24"],
    danger: "#fb7185",
    glow: "#a3e635",
  }),
  theme(10, {
    name: "Armada Battle",
    biome: "armada",
    ambient: "star",
    starAlpha: 0.85,
    sky: ["#03061a", "#0e1c44", "#253c7a"],
    sun: ["#fef3c7", "#fbbf24"],
    far: ["#14224e", "#1f336b"],
    near: ["#0b1738", "#060d22"],
    ground: ["#2c3a63", "#7dd3fc", "#1a2440", "#e0f2fe"],
    block: ["#4a5a8c", "#bae6fd", "#2f3c63"],
    plat: ["#38bdf8", "#e0f2fe"],
    accent: ["#fbbf24", "#fb7185"],
    danger: "#fb7185",
    glow: "#7dd3fc",
  }),
  theme(11, {
    name: "Death Fortress",
    biome: "fortress",
    ambient: "spark",
    starAlpha: 0.3,
    sky: ["#0b0810", "#2a1420", "#4c1d24"],
    sun: ["#fecaca", "#ef4444"],
    far: ["#2c1620", "#421c28"],
    near: ["#180c12", "#0b0508"],
    ground: ["#3b3a42", "#f87171", "#25242a", "#fecaca"],
    block: ["#5c5a66", "#fca5a5", "#3d3b44"],
    plat: ["#ef4444", "#fecaca"],
    accent: ["#ef4444", "#fbbf24"],
    danger: "#ef4444",
    glow: "#fca5a5",
  }),
  theme(12, {
    name: "Overlord Mothership",
    biome: "overlord",
    ambient: "mote",
    starAlpha: 0.75,
    sky: ["#05030f", "#1c0b36", "#4a1d96"],
    sun: ["#f5d0fe", "#c084fc"],
    far: ["#1e1040", "#2e1a60"],
    near: ["#120a28", "#080414"],
    ground: ["#352a55", "#a78bfa", "#20183a", "#e9d5ff"],
    block: ["#54408a", "#d8b4fe", "#382a5e"],
    plat: ["#c084fc", "#f3e8ff"],
    accent: ["#fde047", "#f43f5e"],
    danger: "#f43f5e",
    glow: "#c084fc",
  }),
];

/** A space rift sub-level uses this sky, tinted with the level's light colours. */
export const RIFT_THEME: ThemeDef = theme(13, {
  name: "Space Rift",
  biome: "rift",
  ambient: "mote",
  starAlpha: 0.95,
  sky: ["#08041c", "#2a1157", "#5b2a9c"],
  sun: ["#f5d0fe", "#a855f7"],
  far: ["#22104a", "#34186a"],
  near: ["#1a0b38", "#0e0622"],
  ground: ["#3a2f63", "#67e8f9", "#251d45", "#cffafe"],
  block: ["#5b4a94", "#c4b5fd", "#3a2d66"],
  plat: ["#c084fc", "#f3e8ff"],
  accent: ["#e879f9", "#67e8f9"],
  danger: "#fb7185",
  glow: "#c084fc",
});

/* --------------------------------- galaxies --------------------------------- */

export const WORLDS: WorldDef[] = [
  {
    ...LEVEL_THEMES[0],
    id: 0,
    world: 0,
    name: "The Outer Frontier",
    tagline: "Deep space, stars, asteroid fields and abandoned stations.",
    leader: {
      name: "Captain Vega",
      title: "Frontier Commander",
      greeting: "Nova, you chased the invaders all the way out here. The Outer Frontier stands with Earth.",
      offer: "Take this Ion Drive. It came from the first cruiser you broke. It will carry the Nova Lance across any distance.",
      reply: "The frontier is open again. Fly on, and break their line in the Burning Nebula.",
    },
    component: { name: "Ion Drive", desc: "Carries the Nova Lance across any distance." },
    layout: {
      baseCols: 124,
      gapMax: 3,
      enemyChance: 0.45,
      weights: { flat: 4, gap: 3, hill: 2, spikes: 1, ruins: 2, ridge: 3, islands: 2, gallery: 3, floaters: 2, tunnel: 1, beamGate: 1 },
    },
  },
  {
    ...LEVEL_THEMES[3],
    id: 1,
    world: 1,
    name: "The Burning Nebula",
    tagline: "Red nebula clouds, volcanic planets, lava, fire and explosions.",
    leader: {
      name: "Chief Cinder",
      title: "Nebula Forge Master",
      greeting: "You flew through my nebula without melting. Good. My forge ships will join your fleet.",
      offer: "Here is the Heat Shield. It is forged in the heart of the nebula and nothing can burn it.",
      reply: "Take the heat with you. The Alien Dominion is stranger and darker than any fire.",
    },
    component: { name: "Heat Shield", desc: "Forged in a red nebula and unburned by any fire." },
    layout: {
      baseCols: 130,
      gapMax: 4,
      enemyChance: 0.55,
      weights: { flat: 3, gap: 3, hill: 3, spikes: 2, ruins: 3, ridge: 3, islands: 2, gallery: 2, floaters: 3, tunnel: 2, beamGate: 2 },
    },
  },
  {
    ...LEVEL_THEMES[6],
    id: 2,
    world: 2,
    name: "The Alien Dominion",
    tagline: "Strange living planets, crystal dimensions, organic hives and alien technology.",
    leader: {
      name: "Elder Mire",
      title: "Voice of the Hive",
      greeting: "The Dominion has lived here for a million years. You ended the Overlord's grip on us. We owe you our young.",
      offer: "Take the Bio-Relay. It joins every part of the Nova Lance into one living mind.",
      reply: "The Dominion is free. Now go and break the Galactic War for good.",
    },
    component: { name: "Bio-Relay", desc: "Joins every part of the Nova Lance in one living mind." },
    layout: {
      baseCols: 136,
      gapMax: 4,
      enemyChance: 0.65,
      weights: { flat: 2, gap: 3, hill: 3, spikes: 3, ruins: 3, ridge: 3, islands: 3, gallery: 3, floaters: 4, tunnel: 3, beamGate: 3 },
    },
  },
  {
    ...LEVEL_THEMES[11],
    id: 3,
    world: 3,
    name: "The Galactic War",
    tagline: "Elite fleets, massive warships, the Death Fortress and the final overlord.",
    leader: {
      name: "Admiral Helios",
      title: "Alliance Fleet Admiral",
      greeting: "Across four galaxies you never turned back. The fleet is yours to command, Nova.",
      offer: "Take the Solar Core. With all four parts joined, the Nova Lance is complete and Earth is safe.",
      reply: "The Overlord is gone. The galaxy is free. Go home a hero.",
    },
    component: { name: "Solar Core", desc: "Lights the Nova Lance with the fire of a captured star." },
    layout: {
      baseCols: 142,
      gapMax: 4,
      enemyChance: 0.8,
      weights: { flat: 2, gap: 3, hill: 3, spikes: 2, ruins: 2, ridge: 3, islands: 3, gallery: 3, floaters: 4, tunnel: 3, beamGate: 4 },
    },
  },
];

/* ------------------------------- level designs ------------------------------ */

/** One step of a level: a segment kind placed in order. */
export type SegmentKind = PatternKind;

export type LevelSpec = {
  /** Total width in tiles. */
  cols: number;
  /** Largest pit in this level. */
  gapMax: number;
  /** Ordered layout plan. The builder follows it from start to boss arena. */
  plan: SegmentKind[];
  /** Enemy kinds that appear in this level. */
  pool: EnemyKind[];
  enemyChance: number;
  /** Falling asteroid rate: 1 is the standard rain, 0 is none. */
  asteroidRate: number;
  /** Timed energy column used in beamGate segments. */
  beam: BeamKind | null;
  beamOn: number;
  beamPeriod: number;
  /** Extra pickups spread along the level. */
  pickups: PickupKind[];
  boss: { kind: BossKind; name: string; hp: number };
  /** 1 = ground warp, 2 = ground warp and a high warp. */
  warps: 1 | 2;
};

export const LEVEL_SPECS: LevelSpec[] = [
  {
    cols: 150,
    gapMax: 3,
    plan: ["flat", "gallery", "gap", "flat", "islands", "gallery", "gap", "ridge", "flat", "gap", "gallery"],
    pool: ["crawler", "flyer", "charger", "turret"],
    enemyChance: 0.5,
    asteroidRate: 0.6,
    beam: null,
    beamOn: 0,
    beamPeriod: 0,
    pickups: ["spread", "shield", "life"],
    boss: { kind: "command", name: "Frontier Command Ship", hp: 130 },
    warps: 1,
  },
  {
    cols: 156,
    gapMax: 3,
    plan: ["floaters", "gap", "ridge", "floaters", "islands", "ridge", "gap", "floaters", "gap", "gallery", "ridge", "flat"],
    pool: ["flyer", "crawler", "turret", "charger"],
    enemyChance: 0.55,
    asteroidRate: 1.0,
    beam: null,
    beamOn: 0,
    beamPeriod: 0,
    pickups: ["plasma", "shield", "shield"],
    boss: { kind: "drill", name: "The Rock Breaker", hp: 150 },
    warps: 1,
  },
  {
    cols: 162,
    gapMax: 3,
    plan: ["tunnel", "beamGate", "gap", "ruins", "tunnel", "beamGate", "ridge", "ruins", "gallery", "beamGate", "tunnel", "flat"],
    pool: ["crawler", "turret", "flyer", "charger"],
    enemyChance: 0.58,
    asteroidRate: 0.2,
    beam: "laser",
    beamOn: 0.95,
    beamPeriod: 2.3,
    pickups: ["spread", "shield", "life"],
    boss: { kind: "guardian", name: "Station Guardian", hp: 165 },
    warps: 1,
  },
  {
    cols: 158,
    gapMax: 3,
    plan: ["flat", "gallery", "gap", "floaters", "tunnel", "ridge", "gap", "gallery", "beamGate", "islands", "gap", "flat"],
    pool: ["crawler", "flyer", "turret", "charger"],
    enemyChance: 0.62,
    asteroidRate: 1.05,
    beam: "fire",
    beamOn: 0.9,
    beamPeriod: 2.2,
    pickups: ["plasma", "shield", "shield", "life"],
    boss: { kind: "inferno", name: "Inferno Destroyer", hp: 180 },
    warps: 1,
  },
  {
    cols: 164,
    gapMax: 4,
    plan: ["hill", "beamGate", "hill", "ridge", "gallery", "beamGate", "hill", "tunnel", "gap", "ridge", "floaters", "gallery"],
    pool: ["crawler", "flyer", "hopper", "turret"],
    enemyChance: 0.66,
    asteroidRate: 0.85,
    beam: "fire",
    beamOn: 0.95,
    beamPeriod: 2.2,
    pickups: ["spread", "shield", "life"],
    boss: { kind: "magma", name: "The Magma Beast", hp: 195 },
    warps: 2,
  },
  {
    cols: 168,
    gapMax: 3,
    plan: ["tunnel", "ruins", "beamGate", "ruins", "gap", "tunnel", "beamGate", "ruins", "gallery", "beamGate", "tunnel", "ridge", "flat"],
    pool: ["crawler", "turret", "charger", "hopper"],
    enemyChance: 0.7,
    asteroidRate: 0.15,
    beam: "electric",
    beamOn: 0.9,
    beamPeriod: 2.0,
    pickups: ["plasma", "shield", "shield", "life"],
    boss: { kind: "reactor", name: "The Reactor Titan", hp: 210 },
    warps: 2,
  },
  {
    cols: 170,
    gapMax: 4,
    plan: ["flat", "floaters", "beamGate", "gallery", "islands", "beamGate", "hill", "tunnel", "floaters", "gap", "hill", "gallery"],
    pool: ["flyer", "turret", "hopper", "crawler"],
    enemyChance: 0.72,
    asteroidRate: 0.35,
    beam: "acid",
    beamOn: 0.95,
    beamPeriod: 2.1,
    pickups: ["spread", "shield", "life", "nova"],
    boss: { kind: "hive", name: "The Hive Mother", hp: 230 },
    warps: 2,
  },
  {
    cols: 172,
    gapMax: 4,
    plan: ["floaters", "gallery", "beamGate", "islands", "gap", "floaters", "beamGate", "ridge", "gallery", "floaters", "gap", "beamGate"],
    pool: ["flyer", "charger", "turret", "hopper"],
    enemyChance: 0.74,
    asteroidRate: 0.3,
    beam: "laser",
    beamOn: 0.95,
    beamPeriod: 1.9,
    pickups: ["plasma", "shield", "life"],
    boss: { kind: "crystal", name: "The Crystal Overlord", hp: 250 },
    warps: 2,
  },
  {
    cols: 178,
    gapMax: 4,
    plan: ["tunnel", "gap", "spikes", "tunnel", "beamGate", "islands", "tunnel", "spikes", "ridge", "beamGate", "floaters", "tunnel"],
    pool: ["crawler", "hopper", "flyer", "turret", "charger"],
    enemyChance: 0.78,
    asteroidRate: 0.25,
    beam: "acid",
    beamOn: 1.0,
    beamPeriod: 2.0,
    pickups: ["spread", "shield", "shield", "life", "nova"],
    boss: { kind: "commander", name: "The Hive Commander", hp: 275 },
    warps: 2,
  },
  {
    cols: 180,
    gapMax: 4,
    plan: ["gap", "gallery", "beamGate", "islands", "ridge", "gap", "gallery", "beamGate", "floaters", "islands", "gap", "ridge", "beamGate"],
    pool: ["flyer", "hopper", "turret", "charger"],
    enemyChance: 0.8,
    asteroidRate: 0.55,
    beam: "plasma",
    beamOn: 0.9,
    beamPeriod: 1.8,
    pickups: ["plasma", "shield", "life", "nova"],
    boss: { kind: "armada", name: "Armada Commander", hp: 300 },
    warps: 2,
  },
  {
    cols: 184,
    gapMax: 4,
    plan: ["tunnel", "beamGate", "ruins", "gap", "beamGate", "tunnel", "ruins", "beamGate", "gallery", "gap", "beamGate", "tunnel", "ridge"],
    pool: ["crawler", "hopper", "turret", "flyer", "charger"],
    enemyChance: 0.82,
    asteroidRate: 0.15,
    beam: "laser",
    beamOn: 1.0,
    beamPeriod: 1.7,
    pickups: ["spread", "shield", "shield", "life", "nova"],
    boss: { kind: "fortress", name: "Fortress Guardian", hp: 330 },
    warps: 2,
  },
  {
    cols: 192,
    gapMax: 4,
    plan: ["gap", "floaters", "beamGate", "gallery", "islands", "beamGate", "ridge", "tunnel", "floaters", "gap", "gallery", "beamGate", "tunnel"],
    pool: ["crawler", "hopper", "flyer", "spiky", "turret", "charger"],
    enemyChance: 0.85,
    asteroidRate: 0.65,
    beam: "plasma",
    beamOn: 0.95,
    beamPeriod: 1.7,
    pickups: ["plasma", "shield", "spread", "life", "nova"],
    boss: { kind: "overlord", name: "The Galactic Overlord", hp: 380 },
    warps: 2,
  },
];

export type LevelMeta = {
  id: number;
  /** 0..3 */
  world: number;
  /** 1..3 in the galaxy. */
  index: number;
  name: string;
  /** The place, in a few words. */
  env: string;
  /** True on the last level of each galaxy: the galaxy commander thanks Nova and gives a part. */
  leader: boolean;
  /** True only on level 12. */
  finale: boolean;
  parTime: number;
  timeLimit: number;
  about: string;
  /** Boss name from the design. */
  boss: string;
  /** Enemy names shown in the guide, taken from the design. */
  enemies: string[];
  /** Hazard names shown in the guide, taken from the design. */
  hazards: string[];
  /** The numbered layout steps from the design. */
  steps: string[];
};

type DesignRow = {
  name: string;
  env: string;
  about: string;
  enemies: string[];
  hazards: string[];
  steps: string[];
};

/** Level names and design notes from the Space Defender campaign design. */
const DESIGN: DesignRow[] = [
  {
    name: "First Contact",
    env: "Open deep space with blue and purple starfields",
    about: "Open starfield, scout ships, waves of fighters, floating asteroids and a large enemy cruiser.",
    enemies: ["Scout Fighter", "Drone", "Kamikaze Ship", "Heavy Cruiser"],
    hazards: ["Floating asteroids", "Falling rocks"],
    steps: [
      "Start in an open starfield with few obstacles.",
      "Small enemy scout ships enter from the right.",
      "Waves of three enemy fighters attack.",
      "Floating asteroids start to fall.",
      "A large enemy cruiser guards the Frontier Command Ship.",
    ],
  },
  {
    name: "The Asteroid Graveyard",
    env: "Dense asteroid field",
    about: "Dense rocks, narrow gaps, falling rocks that move toward Nova, explosive rocks and a giant drilling ship.",
    enemies: ["Asteroid Drone", "Rock Crawler", "Mining Ship", "Explosive Kamikaze Fighter"],
    hazards: ["Meteor shower", "Rotating space rocks", "Exploding space rocks"],
    steps: [
      "Small asteroids float across the screen.",
      "Narrow gaps open between large rocks.",
      "Asteroids begin to move toward Nova.",
      "Explosive asteroids appear.",
      "A giant rotating asteroid blocks the route.",
      "Enemy ships attack from behind the rock formations.",
    ],
  },
  {
    name: "Abandoned Station",
    env: "Abandoned space station with damaged corridors and glowing machinery",
    about: "Docking bays, narrow corridors, security lasers, defense turrets, energy doors and the reactor room.",
    enemies: ["Security Drone", "Laser Turret", "Repair Bot", "Armored Defense Ship"],
    hazards: ["Security lasers", "Electric barriers", "Falling debris"],
    steps: [
      "Fly through the outer docking area.",
      "Navigate narrow station corridors.",
      "Avoid the security lasers.",
      "Fight the automated defense turrets.",
      "Pass the glowing energy doors.",
      "Enter the central reactor room.",
    ],
  },
  {
    name: "Inferno Passage",
    env: "Dangerous red nebula filled with burning debris",
    about: "Red nebula glow, meteor showers, fireballs, flame fighters, a volcanic rock tunnel and a burning ship.",
    enemies: ["Flame Fighter", "Fire Drone", "Meteor Bomber", "Plasma Ship"],
    hazards: ["Fire geysers", "Exploding meteors", "Burning debris"],
    steps: [
      "Enter a red glowing nebula.",
      "Navigate through meteor showers.",
      "Dodge fire and explosive debris.",
      "Fight the flame-powered fighters.",
      "Fly through a narrow volcanic rock tunnel.",
      "Escape the burning debris field.",
    ],
  },
  {
    name: "Planet Voltar",
    env: "Volcanic alien planet above a lava-filled landscape",
    about: "Lava plains, underground bases, fire geysers, volcanic hills, weapon towers and a lava cavern.",
    enemies: ["Volcanic Fighter", "Lava Drone", "Fire Spider", "Heavy Ground Cannon"],
    hazards: ["Lava eruptions", "Falling volcanic rocks", "Fire geysers"],
    steps: [
      "Begin above a lava-filled landscape.",
      "Enemy fighters launch from underground bases.",
      "Lava geysers erupt into the flight path.",
      "Fly between volcanic mountain formations.",
      "Destroy the enemy weapon towers.",
      "Enter the underground lava cavern.",
    ],
  },
  {
    name: "The Energy Refinery",
    env: "Massive industrial space refinery",
    about: "Docking tunnel, giant energy pipes, mechanical arms, energy generators, spinning machinery and the power core.",
    enemies: ["Industrial Drone", "Defense Turret", "Heavy Mech Fighter", "Energy Guardian"],
    hazards: ["Electric fields", "Laser grids", "Energy explosions"],
    steps: [
      "Enter the refinery through the docking tunnel.",
      "Fly between giant energy pipes.",
      "Dodge the moving mechanical arms.",
      "Destroy the energy generators.",
      "Navigate the spinning machinery chamber.",
      "Enter the central power core.",
    ],
  },
  {
    name: "The Living Planet",
    env: "Alien world with giant living structures",
    about: "Floating organic particles, giant alien plants, tentacles, flying creatures, an organic tunnel and a nest.",
    enemies: ["Alien Flyer", "Spore Shooter", "Tentacle Creature", "Acid Spitter"],
    hazards: ["Acid sprays", "Exploding spores", "Organic walls"],
    steps: [
      "Enter an atmosphere full of floating organic particles.",
      "Navigate through giant alien plants.",
      "Avoid tentacles that reach into the path.",
      "Fight the flying alien creatures.",
      "Fly through a giant organic tunnel.",
      "Destroy the alien nest before the Hive Mother.",
    ],
  },
  {
    name: "The Crystal Dimension",
    env: "Mysterious dimension filled with giant glowing crystals",
    about: "Purple energy, floating crystal formations, reflected laser beams, crystal ships, unstable portals and the crystal chamber.",
    enemies: ["Crystal Fighter", "Energy Drone", "Prism Ship", "Dimension Guardian"],
    hazards: ["Reflected laser beams", "Energy walls", "Floating crystal spikes"],
    steps: [
      "Enter the purple crystal dimension.",
      "Navigate through floating crystal formations.",
      "Avoid the reflected laser beams.",
      "Fight the crystal-powered ships.",
      "Pass the unstable energy gates.",
      "Reach the central crystal chamber.",
    ],
  },
  {
    name: "The Alien Hive",
    env: "Interior of a gigantic alien hive ship",
    about: "A damaged outer shell, winding organic tunnels, egg chambers, big alien creatures, a collapsing corridor and the hive core.",
    enemies: ["Hive Crawler", "Alien Guardian", "Flying Parasite", "Hive Defender", "Elite Alien Fighter"],
    hazards: ["Acid pools", "Egg pods", "Organic walls"],
    steps: [
      "Enter through the damaged outer shell.",
      "Navigate winding organic tunnels.",
      "Destroy the alien egg chambers.",
      "Fight increasingly large alien creatures.",
      "Escape the collapsing hive corridor.",
      "Enter the central hive chamber.",
    ],
  },
  {
    name: "Battle of the Armada",
    env: "Massive intergalactic battlefield",
    about: "An active space battle, fighter formations, battleship lasers, exploding wreckage and an enemy command cruiser.",
    enemies: ["Elite Fighter", "Bomber Ship", "Missile Cruiser", "Heavy Battleship"],
    hazards: ["Plasma arcs", "Missile fire", "Moving debris"],
    steps: [
      "Enter an active space battle.",
      "Fly between friendly and enemy ships.",
      "Destroy the enemy fighter formations.",
      "Dodge the giant battleship laser attacks.",
      "Navigate the exploding wreckage.",
      "Destroy the enemy command cruiser.",
    ],
  },
  {
    name: "The Death Fortress",
    env: "Enormous enemy fortress",
    about: "Defensive fire, shield generators, a docking tunnel, laser corridors, power generators and the main reactor.",
    enemies: ["Elite Defense Drone", "Heavy Mech", "Laser Guardian", "Fortress Interceptor", "Elite Command Ship"],
    hazards: ["Laser walls", "Reactor waves", "Exploding machinery"],
    steps: [
      "Approach the fortress through defensive fire.",
      "Destroy the exterior shield generators.",
      "Enter the fortress through the docking tunnel.",
      "Navigate the defensive laser corridors.",
      "Destroy the internal power generators.",
      "Fly through the main reactor chamber.",
    ],
  },
  {
    name: "Final Showdown",
    env: "The Overlord's homeworld and command mothership",
    about: "The enemy fleet, outer defense platforms, an energy storm, the mothership, elite formations and the Galactic Overlord.",
    enemies: ["Elite Alien Fighter", "Super Drone", "Heavy Plasma Ship", "Alien Guardian", "Overlord Defender"],
    hazards: ["Plasma arcs", "Energy storm", "Falling debris"],
    steps: [
      "Fly through the massive enemy fleet.",
      "Destroy the outer defense platforms.",
      "Navigate the dangerous energy storm.",
      "Enter the alien mothership.",
      "Fight through the elite formations.",
      "Break the last shield and enter the final boss chamber.",
    ],
  },
];

export const LEVELS: LevelMeta[] = [];

for (let wi = 0; wi < WORLD_COUNT; wi++) {
  for (let li = 0; li < LEVELS_PER_WORLD; li++) {
    const id = wi * LEVELS_PER_WORLD + li + 1;
    const row = DESIGN[id - 1];
    const wd = WORLDS[wi];
    const spec = LEVEL_SPECS[id - 1];
    LEVELS.push({
      id,
      world: wi,
      index: li + 1,
      name: row.name,
      env: row.env,
      leader: li + 1 === LEVELS_PER_WORLD,
      finale: id === FINALE_LEVEL,
      parTime: 44 + wi * 3 + li * 3,
      timeLimit: 180 + wi * 8 + li * 4,
      about: row.about,
      boss: spec.boss.name,
      enemies: row.enemies,
      hazards: row.hazards,
      steps: row.steps,
    });
  }
}

export const LEVELS_BY_ID = Object.fromEntries(LEVELS.map((l) => [l.id, l])) as Record<number, LevelMeta>;

export function isFinaleLevel(id: number): boolean {
  return id === FINALE_LEVEL;
}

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

export function themeForMeta(meta: LevelMeta): ThemeDef {
  return LEVEL_THEMES[meta.id - 1] ?? LEVEL_THEMES[0];
}

export function themeForLevel(id: number): ThemeDef {
  return themeForMeta(levelMeta(id));
}

export function leaderForLevel(id: number): LeaderDef | null {
  const m = levelMeta(id);
  return m.leader ? WORLDS[m.world]?.leader ?? null : null;
}

export function componentForLevel(id: number): ComponentDef | null {
  const m = levelMeta(id);
  return m.leader ? WORLDS[m.world]?.component ?? null : null;
}

export function emptyComponents(): boolean[] {
  return new Array<boolean>(WORLD_COUNT).fill(false);
}
