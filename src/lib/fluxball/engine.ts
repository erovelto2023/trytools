/**
 * Fluxball 2030 — pinball rules and physics.
 *
 * Pure TypeScript with no local imports, so the Node test runner can load it
 * directly with --experimental-strip-types. The table uses fixed 240 Hz
 * substeps, swept capsule collision for flippers and circle collision for
 * bumpers, drop targets and the core target.
 */

export const PLAY_W = 400;
export const PLAY_H = 700;
export const VIEW_W = 404;
export const VIEW_H = 716;
export const FIXED_DT = 1 / 240;
export const GRAVITY = 820;
export const BALL_R = 8.5;
export const MAX_BALL_SPEED = 1500;
export const FLIPPER_LENGTH = 58;
export const FLIPPER_RADIUS = 6.5;
export const BUMPER_R = 16;
export const TARGET_R = 8.5;
export const CORE_R = 12;
export const SPINNER_R = 15;
export const ORBIT_R = 20;
export const FLIP_REST = 0.5;
export const FLIP_UP = -0.5;
export const FLIP_SPEED = 26;
export const LANE_X = 373;
export const LANE_TOP = 128;
export const TIME_ATTACK_SECONDS = 90;

export type Point = { x: number; y: number };
export type TableId =
  | "cyber-city"
  | "galaxy-wars"
  | "inferno"
  | "deep-blue"
  | "haunted-house"
  | "machine-world"
  | "endless"
  | "custom";
export type ModeId = "classic" | "mayhem" | "time" | "bossrush" | "daily" | "endless";
export type TableSpecial = "kickback" | "double-ramp" | "hot-bumpers" | "shore-save" | "high-jackpot" | "flux-boost";
export type BallTypeId = "chrome" | "plasma" | "fireball" | "lightning" | "gold";
export type PowerId =
  | "multiball"
  | "ballsave"
  | "scoreboost"
  | "superflippers"
  | "magnet"
  | "slowtime"
  | "megabumper"
  | "jackpotrush"
  | "shield"
  | "targetlock"
  | "extraball"
  | "chaos";
export type MissionKind = "targets" | "bumpers" | "orbit" | "spinner" | "jackpot";

export type MissionDef = {
  kind: MissionKind;
  goal: number;
  title: string;
  detail: string;
};

export type TablePalette = {
  top: string;
  bottom: string;
  glow: string;
  wall: string;
  accent: string;
  bumper: string;
  flipper: string;
  target: string;
  orb: string;
  core: string;
};

export type TableDef = {
  id: TableId;
  name: string;
  tagline: string;
  feature: string;
  boss: string;
  special?: TableSpecial;
  palette: TablePalette;
  bumpers: Point[];
  targets: Point[];
  spinner: Point;
  orbits: [Point, Point];
  core: Point;
  missions: MissionDef[];
};

export type BallTypeDef = {
  id: BallTypeId;
  name: string;
  cost: number;
  blurb: string;
  multiplier: number;
};

export type ModeDef = {
  id: ModeId;
  name: string;
  short: string;
  blurb: string;
};

export type PowerDef = {
  id: PowerId;
  name: string;
  blurb: string;
  color: string;
  time: number;
};

export type EventDef = {
  id: string;
  name: string;
  desc: string;
  scoreMult?: number;
  bumperMult?: number;
  jackpotMult?: number;
  gravityMult?: number;
  fluxMult?: number;
  fluxStart?: number;
};

const mission = (kind: MissionKind, goal: number, title: string, detail: string): MissionDef => ({
  kind,
  goal,
  title,
  detail,
});

export const TABLES: TableDef[] = [
  {
    id: "cyber-city",
    name: "Cyber City",
    tagline: "Neon towers and a hacker grid.",
    feature: "High-speed ramps, digital targets and a left kickback.",
    boss: "THE TITAN",
    special: "kickback",
    palette: {
      top: "#061427",
      bottom: "#0c1d38",
      glow: "#22d3ee",
      wall: "#3ee9ff",
      accent: "#ff4fd8",
      bumper: "#22d3ee",
      flipper: "#f472b6",
      target: "#a78bfa",
      orb: "#facc15",
      core: "#fbbf24",
    },
    bumpers: [
      { x: 132, y: 205 },
      { x: 238, y: 205 },
      { x: 185, y: 158 },
    ],
    targets: [
      { x: 92, y: 272 },
      { x: 150, y: 304 },
      { x: 220, y: 304 },
      { x: 278, y: 272 },
    ],
    spinner: { x: 185, y: 356 },
    orbits: [
      { x: 285, y: 72 },
      { x: 94, y: 108 },
    ],
    core: { x: 185, y: 88 },
    missions: [
      mission("targets", 6, "Hack the Network", "Drop six network targets."),
      mission("orbit", 3, "High-Speed Chase", "Finish three loops or ramps."),
      mission("bumpers", 6, "Power Grid", "Charge the energy bumpers six times."),
      mission("jackpot", 1, "Final Protocol", "Hit the gold core for the jackpot."),
    ],
  },
  {
    id: "galaxy-wars",
    name: "Galaxy Wars",
    tagline: "Planet bumpers and space portals.",
    feature: "Asteroid targets and a deep-space ramp that pays double.",
    boss: "SPACE DESTROYER",
    special: "double-ramp",
    palette: {
      top: "#090a26",
      bottom: "#150b31",
      glow: "#818cf8",
      wall: "#a5a0ff",
      accent: "#f472b6",
      bumper: "#60a5fa",
      flipper: "#c084fc",
      target: "#34d399",
      orb: "#fbbf24",
      core: "#fde047",
    },
    bumpers: [
      { x: 128, y: 200 },
      { x: 242, y: 200 },
      { x: 185, y: 150 },
    ],
    targets: [
      { x: 88, y: 282 },
      { x: 146, y: 250 },
      { x: 224, y: 250 },
      { x: 282, y: 282 },
    ],
    spinner: { x: 180, y: 356 },
    orbits: [
      { x: 285, y: 72 },
      { x: 94, y: 108 },
    ],
    core: { x: 185, y: 88 },
    missions: [
      mission("targets", 6, "Asteroid Sweep", "Break six asteroid targets."),
      mission("bumpers", 6, "Planet Alignment", "Hit the planet bumpers six times."),
      mission("spinner", 8, "Star Scanner", "Turn the scanner wheel eight times."),
      mission("orbit", 3, "Space Portal", "Complete three ramps or loops."),
    ],
  },
  {
    id: "inferno",
    name: "Inferno",
    tagline: "Lava channels and fire bumpers.",
    feature: "Explosive targets and hot bumpers that pay 50% more.",
    boss: "FIRE DRAGON",
    special: "hot-bumpers",
    palette: {
      top: "#2a0905",
      bottom: "#4b1207",
      glow: "#fb923c",
      wall: "#ff7a33",
      accent: "#facc15",
      bumper: "#ef4444",
      flipper: "#fb923c",
      target: "#f97316",
      orb: "#fde047",
      core: "#facc15",
    },
    bumpers: [
      { x: 140, y: 190 },
      { x: 230, y: 190 },
      { x: 185, y: 236 },
    ],
    targets: [
      { x: 86, y: 300 },
      { x: 140, y: 294 },
      { x: 230, y: 294 },
      { x: 284, y: 300 },
    ],
    spinner: { x: 190, y: 356 },
    orbits: [
      { x: 285, y: 72 },
      { x: 94, y: 108 },
    ],
    core: { x: 185, y: 88 },
    missions: [
      mission("targets", 6, "Cool the Cores", "Hit six fire targets."),
      mission("bumpers", 6, "Firestorm", "Hit the fire bumpers six times."),
      mission("spinner", 8, "Lava Flow", "Spin the lava wheel eight times."),
      mission("jackpot", 1, "Volcano Jackpot", "Hit the gold core for the jackpot."),
    ],
  },
  {
    id: "deep-blue",
    name: "Deep Blue",
    tagline: "Underwater tunnels and jellyfish bumpers.",
    feature: "Hidden treasure, a sunken ramp and a shore save on every launch.",
    boss: "THE PHANTOM",
    special: "shore-save",
    palette: {
      top: "#031c2b",
      bottom: "#062e41",
      glow: "#2dd4bf",
      wall: "#5eead4",
      accent: "#38bdf8",
      bumper: "#22d3ee",
      flipper: "#34d399",
      target: "#93c5fd",
      orb: "#fde68a",
      core: "#fbbf24",
    },
    bumpers: [
      { x: 122, y: 195 },
      { x: 248, y: 195 },
      { x: 185, y: 162 },
    ],
    targets: [
      { x: 92, y: 256 },
      { x: 150, y: 292 },
      { x: 220, y: 292 },
      { x: 278, y: 256 },
    ],
    spinner: { x: 185, y: 360 },
    orbits: [
      { x: 282, y: 70 },
      { x: 92, y: 110 },
    ],
    core: { x: 185, y: 86 },
    missions: [
      mission("targets", 6, "Treasure Hunt", "Open six treasure targets."),
      mission("orbit", 3, "Underwater Tunnel", "Finish three tunnels or ramps."),
      mission("bumpers", 6, "Jellyfish Bounce", "Bounce off the jellyfish six times."),
      mission("spinner", 8, "Tide Wheel", "Spin the tide wheel eight times."),
    ],
  },
  {
    id: "haunted-house",
    name: "Haunted House",
    tagline: "Ghost targets and hidden passages.",
    feature: "Haunted bumpers and a 32,500-point mystery jackpot.",
    boss: "THE PHANTOM",
    special: "high-jackpot",
    palette: {
      top: "#120a22",
      bottom: "#1f1436",
      glow: "#a855f7",
      wall: "#c084fc",
      accent: "#f43f5e",
      bumper: "#8b5cf6",
      flipper: "#f472b6",
      target: "#fca5a5",
      orb: "#fcd34d",
      core: "#fde047",
    },
    bumpers: [
      { x: 136, y: 212 },
      { x: 234, y: 212 },
      { x: 185, y: 160 },
    ],
    targets: [
      { x: 96, y: 280 },
      { x: 144, y: 312 },
      { x: 226, y: 312 },
      { x: 274, y: 280 },
    ],
    spinner: { x: 185, y: 356 },
    orbits: [
      { x: 285, y: 72 },
      { x: 94, y: 108 },
    ],
    core: { x: 185, y: 88 },
    missions: [
      mission("targets", 6, "Ghost Lights", "Hit six ghost targets."),
      mission("spinner", 8, "Séance Wheel", "Spin the spirit wheel eight times."),
      mission("bumpers", 6, "Haunted Bells", "Ring the haunted bumpers six times."),
      mission("jackpot", 1, "Mystery Jackpot", "Hit the gold core for the jackpot."),
    ],
  },
  {
    id: "machine-world",
    name: "Machine World",
    tagline: "Moving gears and magnetic arms.",
    feature: "Gear bumpers and a Flux core that charges 25% faster.",
    boss: "THE OVERLORD",
    special: "flux-boost",
    palette: {
      top: "#111827",
      bottom: "#1f2937",
      glow: "#f59e0b",
      wall: "#fbbf24",
      accent: "#38bdf8",
      bumper: "#f97316",
      flipper: "#facc15",
      target: "#60a5fa",
      orb: "#f87171",
      core: "#fde047",
    },
    bumpers: [
      { x: 126, y: 200 },
      { x: 244, y: 200 },
      { x: 185, y: 152 },
    ],
    targets: [
      { x: 90, y: 270 },
      { x: 152, y: 302 },
      { x: 218, y: 302 },
      { x: 280, y: 270 },
    ],
    spinner: { x: 190, y: 356 },
    orbits: [
      { x: 285, y: 72 },
      { x: 94, y: 108 },
    ],
    core: { x: 185, y: 86 },
    missions: [
      mission("targets", 6, "Gear Shift", "Hit six machine targets."),
      mission("orbit", 3, "Assembly Line", "Finish three ramps or loops."),
      mission("bumpers", 6, "Magnet Field", "Hit the machine bumpers six times."),
      mission("spinner", 8, "Rotor Spin", "Spin the rotor wheel eight times."),
    ],
  },
];

export const BOSS_ORDER = [
  "THE TITAN",
  "SPACE DESTROYER",
  "FIRE DRAGON",
  "THE PHANTOM",
  "THE OVERLORD",
];

export const SPECIAL_INFO: Record<TableSpecial, { name: string; blurb: string }> = {
  kickback: { name: "Kickback", blurb: "The left drain kicks the ball back once per ball." },
  "double-ramp": { name: "2× Ramp", blurb: "The ramp orbit pays 5,000 instead of 2,500." },
  "hot-bumpers": { name: "Hot Bumpers", blurb: "Pop bumpers pay 150 instead of 100." },
  "shore-save": { name: "Shore Save", blurb: "Each launch gives 6 seconds of ball save." },
  "high-jackpot": { name: "High Jackpot", blurb: "The core jackpot pays 32,500 instead of 25,000." },
  "flux-boost": { name: "Flux Boost", blurb: "All Flux gains rise by 25%." },
};

export const BALL_TYPES: BallTypeDef[] = [
  { id: "chrome", name: "Chrome Ball", cost: 0, blurb: "Classic steel. Clean physics and clean scoring.", multiplier: 1 },
  { id: "plasma", name: "Plasma Ball", cost: 200, blurb: "Bumper hits score 50% more.", multiplier: 1 },
  { id: "fireball", name: "Fireball Ball", cost: 400, blurb: "Drop targets burst for 300 extra points.", multiplier: 1 },
  { id: "lightning", name: "Lightning Ball", cost: 600, blurb: "Target hits build two extra combo steps.", multiplier: 1 },
  { id: "gold", name: "Gold Ball", cost: 800, blurb: "All scores rise by 25%.", multiplier: 1.25 },
];

export const MODES: ModeDef[] = [
  { id: "classic", name: "Classic Pinball", short: "Classic", blurb: "Three balls. Finish missions, beat the boss and chase the jackpot." },
  { id: "mayhem", name: "Multiball Mayhem", short: "Mayhem", blurb: "Start with a full Flux meter. Trigger multiball and keep the table busy." },
  { id: "time", name: "Time Attack", short: "Time", blurb: "Ninety seconds. Balls come back until the clock reaches zero." },
  { id: "bossrush", name: "Boss Rush", short: "Boss Rush", blurb: "Bosses from every table step in one after another." },
  { id: "daily", name: "Daily Challenge", short: "Daily", blurb: "One shared event and rule change for every player on the date." },
  { id: "endless", name: "Endless Flux", short: "Endless", blurb: "Random fair tables each round. Clear a table and its boss to roll the next one." },
];

export const POWER_ORDER: PowerId[] = [
  "multiball",
  "scoreboost",
  "superflippers",
  "magnet",
  "megabumper",
  "ballsave",
  "slowtime",
  "jackpotrush",
  "targetlock",
  "extraball",
  "shield",
  "chaos",
];

export const POWER_INFO: Record<PowerId, PowerDef> = {
  multiball: { id: "multiball", name: "Multiball", blurb: "Add two more balls to the table.", color: "#38bdf8", time: 0 },
  scoreboost: { id: "scoreboost", name: "Score Boost", blurb: "Double all points for 12 seconds.", color: "#facc15", time: 12 },
  superflippers: { id: "superflippers", name: "Super Flippers", blurb: "Flippers move faster and hit harder for 12 seconds.", color: "#f472b6", time: 12 },
  magnet: { id: "magnet", name: "Magnet Mode", blurb: "Bumpers pull the ball toward them for 8 seconds.", color: "#a78bfa", time: 8 },
  megabumper: { id: "megabumper", name: "Mega Bumper", blurb: "Bumpers score double and kick harder for 12 seconds.", color: "#fb923c", time: 12 },
  ballsave: { id: "ballsave", name: "Ball Save", blurb: "Save the next drained ball.", color: "#34d399", time: 8 },
  slowtime: { id: "slowtime", name: "Slow Time", blurb: "The ball moves slower for 8 seconds.", color: "#60a5fa", time: 8 },
  jackpotrush: { id: "jackpotrush", name: "Jackpot Rush", blurb: "Jackpots pay double for 12 seconds.", color: "#fde047", time: 12 },
  targetlock: { id: "targetlock", name: "Target Lock", blurb: "Drop targets score double for 12 seconds.", color: "#c084fc", time: 12 },
  extraball: { id: "extraball", name: "Extra Ball", blurb: "Add one ball to your reserve.", color: "#fb7185", time: 0 },
  shield: { id: "shield", name: "Energy Shield", blurb: "Block the next drain from any ball.", color: "#2dd4bf", time: 0 },
  chaos: { id: "chaos", name: "Chaos Mode", blurb: "All points double and bumpers go wild for 8 seconds.", color: "#f97316", time: 8 },
};

export const EVENTS: EventDef[] = [
  { id: "electric-storm", name: "ELECTRIC STORM", desc: "Bumpers score 50% more.", bumperMult: 1.5 },
  { id: "jackpot-rain", name: "JACKPOT RAIN", desc: "Jackpots pay 50% more.", jackpotMult: 1.5 },
  { id: "gravity-shift", name: "GRAVITY SHIFT", desc: "Stronger gravity. All scores rise 25%.", gravityMult: 1.12, scoreMult: 1.25 },
  { id: "bonus-round", name: "BONUS ROUND", desc: "All scores rise 30%.", scoreMult: 1.3 },
  { id: "multiball-chaos", name: "MULTIBALL CHAOS", desc: "Start with a full Flux meter.", fluxStart: 100 },
  { id: "magnetic-surge", name: "MAGNETIC SURGE", desc: "Bumper hits charge Flux twice as fast.", fluxMult: 2 },
];

export type FlipperSide = "left" | "right";

export type Segment = {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  rest: number;
  kind: "wall" | "sling" | "gate";
  side?: FlipperSide;
};

export type Geometry = {
  segments: Segment[];
  gates: Segment[];
};

export type FlipperDef = {
  pivot: Point;
  rest: number;
  up: number;
  length: number;
  radius: number;
};

export const FLIPPER_DEFS: [FlipperDef, FlipperDef] = [
  { pivot: { x: 114, y: 622 }, rest: FLIP_REST, up: FLIP_UP, length: FLIPPER_LENGTH, radius: FLIPPER_RADIUS },
  { pivot: { x: 256, y: 622 }, rest: Math.PI - FLIP_REST, up: Math.PI + FLIP_REST, length: FLIPPER_LENGTH, radius: FLIPPER_RADIUS },
];

export type BallState = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  inLane: boolean;
  awaiting: boolean;
  stuck: number;
  trail: Point[];
};

export type FlipperState = {
  angle: number;
  omega: number;
  active: boolean;
};

export type BumperState = {
  x: number;
  y: number;
  r: number;
  cooldown: number;
  pulse: number;
};

export type TargetState = {
  x: number;
  y: number;
  down: boolean;
  cooldown: number;
};

export type MissionState = {
  kind: MissionKind;
  title: string;
  detail: string;
  goal: number;
  progress: number;
  done: boolean;
};

export type EffectState = {
  id: PowerId;
  time: number;
  max: number;
};

export type FxState = {
  id: number;
  kind: "text" | "ring" | "spark";
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  text?: string;
  color: string;
  size: number;
};

export type BossState = {
  name: string;
  hp: number;
  maxHp: number;
  index: number;
  active: boolean;
  defeated: number;
};

export type RunEvent = EventDef | null;

export type RunStats = {
  bumperHits: number;
  targetHits: number;
  ramps: number;
  loops: number;
  spins: number;
  jackpots: number;
  bosses: number;
  maxCombo: number;
  nudges: number;
};

export type RunState = {
  tableId: TableId;
  table: TableDef;
  mode: ModeId;
  ballTypeId: BallTypeId;
  ballType: BallTypeDef;
  status: "ready" | "playing" | "paused" | "over";
  round: number;
  endlessSeed: number;
  kickbackReady: boolean;
  score: number;
  ballsLeft: number;
  combo: number;
  comboTimer: number;
  flux: number;
  nextPower: number;
  effects: EffectState[];
  saveTimer: number;
  shields: number;
  mastered: boolean;
  jackpotCooldown: number;
  missions: MissionState[];
  boss: BossState;
  balls: BallState[];
  flippers: [FlipperState, FlipperState];
  bumpers: BumperState[];
  targets: TargetState[];
  bankReset: number;
  spinner: {
    x: number;
    y: number;
    angle: number;
    speed: number;
    timer: number;
    ticks: number;
    tickTimer: number;
    cooldown: number;
  };
  orbitCooldown: [number, number];
  coreCooldown: number;
  slingCooldown: [number, number];
  plungerCharge: number;
  plungerHeld: boolean;
  tilt: number;
  tiltLock: number;
  nudgeCooldown: number;
  timeLeft: number;
  event: RunEvent;
  acc: number;
  elapsed: number;
  stats: RunStats;
  fx: FxState[];
  nextFxId: number;
  nextBallId: number;
  geometry: Geometry;
  rngState: number;
  sounds: string[];
};

export type HudEffect = { id: PowerId; name: string; time: number; max: number; color: string };

export type HudState = {
  tableId: TableId;
  tableName: string;
  tableTagline: string;
  tableFeature: string;
  tableBoss: string;
  tableSpecial: TableSpecial | null;
  round: number;
  mode: ModeId;
  status: RunState["status"];
  score: number;
  ballsLeft: number;
  ballsInPlay: number;
  multiplier: number;
  combo: number;
  flux: number;
  nextPower: PowerId;
  nextPowerName: string;
  nextPowerBlurb: string;
  fluxReady: boolean;
  effects: HudEffect[];
  saveTimer: number;
  shields: number;
  mastered: boolean;
  boss: BossState;
  activeMission: { title: string; detail: string; progress: number; goal: number } | null;
  missionsDone: number;
  missionTotal: number;
  jackpotValue: number;
  jackpotLabel: string;
  timeLeft: number;
  elapsed: number;
  tilt: number;
  tiltLock: number;
  awaitingLaunch: boolean;
  plungerCharge: number;
  eventName: string;
  eventDesc: string;
  ballTypeName: string;
  stats: RunStats;
};

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

export function formatScore(value: number): string {
  const safe = Math.max(0, Math.round(value));
  return String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function creditsEarned(score: number): number {
  return Math.floor(Math.max(0, score) / 500);
}

export function todayString(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function hashText(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function tableById(id: string): TableDef | null {
  return TABLES.find((table) => table.id === id) ?? null;
}

export function ballTypeById(id: string): BallTypeDef | null {
  return BALL_TYPES.find((ball) => ball.id === id) ?? null;
}

export function modeById(id: string): ModeDef | null {
  return MODES.find((mode) => mode.id === id) ?? null;
}

export function eventForDate(date: string): EventDef {
  const index = hashText(`fluxball-daily:${date}`) % EVENTS.length;
  return EVENTS[index];
}

export function dailyTableForDate(date: string): TableDef {
  return TABLES[hashText(`fluxball-table:${date}`) % TABLES.length];
}

/* ------------------------------------------------------------------ */
/* Endless Flux procedural tables                                      */
/* ------------------------------------------------------------------ */

type Formation = { name: string; points: [number, number][] };

const PALETTE_POOL: TablePalette[] = TABLES.map((t) => t.palette);

const ENDLESS_PREFIXES = ["Neon", "Chrome", "Nova", "Lunar", "Solar", "Vapor", "Quantum", "Turbo"];
const ENDLESS_SUFFIXES = ["Circuit", "Drift", "Nebula", "Rift", "Orbit", "Arena", "Spire", "Vault"];

// Every template keeps an open lane around each part so the ball can reach it.
const BUMPER_FORMATIONS: Formation[] = [
  { name: "Triangle", points: [[132, 205], [238, 205], [185, 158]] },
  { name: "Arch", points: [[126, 168], [244, 168], [185, 206]] },
  { name: "Wide arch", points: [[108, 188], [262, 188], [185, 152]] },
  { name: "Staggered", points: [[124, 154], [185, 204], [246, 154]] },
];

const TARGET_FORMATIONS: Formation[] = [
  { name: "Arc bank", points: [[92, 272], [150, 304], [220, 304], [278, 272]] },
  { name: "Flat row", points: [[86, 286], [152, 286], [218, 286], [284, 286]] },
  { name: "Diamond bank", points: [[185, 250], [122, 286], [248, 286], [185, 322]] },
  { name: "Steps", points: [[84, 270], [146, 296], [216, 312], [286, 274]] },
];

const SPINNER_SPOTS = [
  { name: "center", x: 185, y: 356 },
  { name: "left", x: 66, y: 356 },
  { name: "right", x: 304, y: 356 },
  { name: "low", x: 185, y: 388 },
];

const ENDLESS_MISSIONS: MissionDef[] = [
  mission("targets", 6, "Break the Bank", "Drop six targets on this table."),
  mission("bumpers", 6, "Power Surge", "Hit the pop bumpers six times."),
  mission("orbit", 3, "Loop Line", "Finish three loops or ramps."),
  mission("jackpot", 1, "Core Strike", "Hit the gold core for a jackpot."),
];

function makeRng(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

type LayoutPart = { kind: string; x: number; y: number; r: number };

/** Proves that every part sits in the open playfield, leaves ball-width gaps and is reachable from the launch lane. */
export function tableLayoutIssues(table: TableDef): string[] {
  const issues: string[] = [];
  const solids: LayoutPart[] = [
    ...table.bumpers.map((p, i) => ({ kind: `bumper ${i + 1}`, x: p.x, y: p.y, r: BUMPER_R })),
    ...table.targets.map((p, i) => ({ kind: `target ${i + 1}`, x: p.x, y: p.y, r: TARGET_R })),
    { kind: "core", x: table.core.x, y: table.core.y, r: CORE_R },
  ];
  const spinner: LayoutPart = { kind: "spinner", x: table.spinner.x, y: table.spinner.y, r: SPINNER_R };
  if (table.bumpers.length !== 3) issues.push("needs three bumpers");
  if (table.targets.length !== 4) issues.push("needs four targets");
  if (table.missions.length !== 4) issues.push("needs four missions");

  // Keep clear of the outer walls, the launch lane wall and the slingshots.
  for (const p of [...solids, spinner]) {
    if (p.x - p.r < 40 || p.x + p.r > 330 || p.y - p.r < 70 || p.y + p.r > 440) {
      issues.push(`${p.kind} is outside the open playfield`);
    }
  }
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const a = solids[i];
      const b = solids[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r < BALL_R * 2 + 4) {
        issues.push(`${a.kind} and ${b.kind} block the ball`);
      }
    }
  }
  for (const p of solids) {
    if (Math.hypot(spinner.x - p.x, spinner.y - p.y) < spinner.r + p.r + 2) {
      issues.push(`spinner overlaps ${p.kind}`);
    }
  }

  // Grid flood fill from the top of the playfield near the launch lane exit.
  const cell = 8;
  const x0 = 24;
  const y0 = 48;
  const cols = 40;
  const rows = 50;
  const blocked = (x: number, y: number): boolean =>
    solids.some((s) => Math.hypot(x - s.x, y - s.y) < s.r + BALL_R + 1.5);
  const seen = new Uint8Array(cols * rows);
  const queue = [5 * cols + 39]; // (336, 88), just past the lane exit
  seen[queue[0]] = 1;
  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head];
    const ix = idx % cols;
    const iy = Math.floor(idx / cols);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = ix + dx;
      const ny = iy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const nidx = ny * cols + nx;
      if (seen[nidx] || blocked(x0 + nx * cell, y0 + ny * cell)) continue;
      seen[nidx] = 1;
      queue.push(nidx);
    }
  }
  for (const p of [...solids, spinner]) {
    let reachable = false;
    for (let idx = 0; idx < seen.length && !reachable; idx++) {
      if (!seen[idx]) continue;
      const x = x0 + (idx % cols) * cell;
      const y = y0 + Math.floor(idx / cols) * cell;
      if (Math.hypot(x - p.x, y - p.y) <= p.r + BALL_R + 20) reachable = true;
    }
    if (!reachable) issues.push(`${p.kind} is not reachable`);
  }
  return issues;
}

export function generateEndlessTable(seedInput: number, roundInput = 1): TableDef {
  const seed = (Number.isFinite(seedInput) ? Math.abs(Math.floor(seedInput)) : 1) >>> 0 || 1;
  const round = Math.max(1, Math.floor(Number.isFinite(roundInput) ? roundInput : 1));
  const rand = makeRng(hashText(`fluxball-endless:${seed}:${round}`) || 1);
  const pick = <T>(list: T[]): T => list[Math.floor(rand() * list.length) % list.length];
  const jitter = (p: [number, number], jx: number, jy: number): Point => ({
    x: p[0] + (rand() * 2 - 1) * jx,
    y: p[1] + (rand() * 2 - 1) * jy,
  });
  for (let attempt = 0; attempt < 40; attempt++) {
    const bumperFormation = pick(BUMPER_FORMATIONS);
    const targetFormation = pick(TARGET_FORMATIONS);
    const spinnerSpot = pick(SPINNER_SPOTS);
    const table: TableDef = {
      id: "endless",
      name: `${pick(ENDLESS_PREFIXES)} ${pick(ENDLESS_SUFFIXES)}`,
      tagline: `Endless Flux round ${round}. Fresh layout, same steel ball.`,
      feature: `${bumperFormation.name} bumpers, ${targetFormation.name.toLowerCase()} targets and a ${spinnerSpot.name} spinner.`,
      boss: pick(BOSS_ORDER),
      palette: pick(PALETTE_POOL),
      bumpers: bumperFormation.points.map((p) => jitter(p, 5, 4)),
      targets: targetFormation.points.map((p) => jitter(p, 5, 4)),
      spinner: { x: spinnerSpot.x + (rand() * 2 - 1) * 4, y: spinnerSpot.y + (rand() * 2 - 1) * 4 },
      orbits: [
        { x: 285, y: 72 },
        { x: 94, y: 108 },
      ],
      core: { x: 185 + (rand() * 2 - 1) * 14, y: 86 },
      missions: ENDLESS_MISSIONS.map((m) => ({ ...m })),
    };
    if (tableLayoutIssues(table).length === 0) return table;
  }
  const seedName = (seed + round) % (ENDLESS_PREFIXES.length * ENDLESS_SUFFIXES.length);
  return {
    ...TABLES[0],
    id: "endless",
    name: `${ENDLESS_PREFIXES[Math.floor(seedName / ENDLESS_SUFFIXES.length)]} ${ENDLESS_SUFFIXES[seedName % ENDLESS_SUFFIXES.length]}`,
    tagline: `Endless Flux round ${round}. Fresh layout, same steel ball.`,
    feature: "Safe practice layout with a center spinner.",
    boss: BOSS_ORDER[(seed + round) % BOSS_ORDER.length],
    palette: PALETTE_POOL[(seed + round) % PALETTE_POOL.length],
    missions: ENDLESS_MISSIONS.map((m) => ({ ...m })),
  };
}

function sfx(g: RunState, name: string): void {
  if (g.sounds.length < 48) g.sounds.push(name);
}

function nextRandom(g: RunState): number {
  g.rngState = (Math.imul(g.rngState, 1664525) + 1013904223) >>> 0;
  return g.rngState / 4294967296;
}

function addFxText(g: RunState, x: number, y: number, text: string, color: string, size = 15): void {
  g.fx.push({
    id: g.nextFxId++,
    kind: "text",
    x: clamp(x, 46, PLAY_W - 46),
    y: clamp(y, 30, PLAY_H - 20),
    vx: 0,
    vy: -40,
    life: 0.95,
    max: 0.95,
    text,
    color,
    size,
  });
  if (g.fx.length > 120) g.fx.splice(0, g.fx.length - 120);
}

function addFxRing(g: RunState, x: number, y: number, color: string, size = 26): void {
  g.fx.push({
    id: g.nextFxId++,
    kind: "ring",
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.38,
    max: 0.38,
    color,
    size,
  });
  if (g.fx.length > 120) g.fx.splice(0, g.fx.length - 120);
}

function addFxSparks(g: RunState, x: number, y: number, color: string, count = 6): void {
  for (let i = 0; i < count; i++) {
    const angle = nextRandom(g) * Math.PI * 2;
    const speed = 90 + nextRandom(g) * 190;
    g.fx.push({
      id: g.nextFxId++,
      kind: "spark",
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.44,
      max: 0.44,
      color,
      size: 2.1 + nextRandom(g) * 1.6,
    });
  }
  if (g.fx.length > 150) g.fx.splice(0, g.fx.length - 150);
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

function arcSegments(
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
  steps: number,
  rest: number
): Segment[] {
  const list: Segment[] = [];
  let prev = { x: cx + Math.cos(a0) * r, y: cy + Math.sin(a0) * r };
  for (let i = 1; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const next = { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    list.push({ ax: prev.x, ay: prev.y, bx: next.x, by: next.y, rest, kind: "wall" });
    prev = next;
  }
  return list;
}

export function tableGeometry(): Geometry {
  const rest = 0.62;
  const segments: Segment[] = [];
  const add = (ax: number, ay: number, bx: number, by: number, segRest = rest, kind: Segment["kind"] = "wall", side?: FlipperSide) => {
    segments.push({ ax, ay, bx, by, rest: segRest, kind, side });
  };

  // Outer frame with rounded top corners.
  add(14, 76, 14, 596);
  segments.push(...arcSegments(60, 76, 46, Math.PI, Math.PI * 1.5, 6, rest));
  add(60, 30, 344, 30);
  segments.push(...arcSegments(344, 76, 46, Math.PI * 1.5, Math.PI * 2, 6, rest));
  add(390, 76, 390, 672);

  // Launch lane floor, inner wall and drain slopes.
  add(352, 672, 394, 672);
  add(356, LANE_TOP, 356, 672);
  add(14, 596, 110, 628);
  add(356, 596, 260, 628);

  // Slingshots above the flippers.
  add(34, 512, 90, 562, 0.9, "sling", "left");
  add(90, 562, 34, 584);
  add(34, 584, 34, 512);
  add(336, 512, 280, 562, 0.9, "sling", "right");
  add(280, 562, 336, 584);
  add(336, 584, 336, 512);

  // Launch lane one-way gate: blocks a ball that falls back down the lane.
  const gates: Segment[] = [{ ax: 356, ay: LANE_TOP, bx: 390, by: LANE_TOP + 12, rest: 0.35, kind: "gate" }];
  return { segments, gates };
}

/* ------------------------------------------------------------------ */
/* Run creation and controls                                           */
/* ------------------------------------------------------------------ */

export function createRun(opts: {
  tableId?: string;
  mode?: string;
  ballTypeId?: string;
  date?: string;
  seed?: number;
  round?: number;
  custom?: CustomChoice;
}): RunState {
  const modeId: ModeId = modeById(opts.mode ?? "")?.id ?? "classic";
  const date = opts.date ?? todayString();
  const round = modeId === "endless" ? Math.max(1, Math.floor(Number.isFinite(opts.round) ? (opts.round as number) : 1)) : 1;
  const endlessSeed =
    modeId === "endless"
      ? (opts.seed !== undefined && Number.isFinite(opts.seed)
          ? (Math.abs(Math.floor(opts.seed)) >>> 0) || 1
          : (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1)
      : 0;
  const table =
    modeId === "daily"
      ? dailyTableForDate(date)
      : modeId === "endless"
        ? generateEndlessTable(endlessSeed, round)
        : opts.custom
          ? buildCustomTable(opts.custom)
          : tableById(opts.tableId ?? "") ?? TABLES[0];
  const ballType = ballTypeById(opts.ballTypeId ?? "") ?? BALL_TYPES[0];
  const event = modeId === "daily" ? eventForDate(date) : null;
  const geometry = tableGeometry();
  const flippers: [FlipperState, FlipperState] = [
    { angle: FLIPPER_DEFS[0].rest, omega: 0, active: false },
    { angle: FLIPPER_DEFS[1].rest, omega: 0, active: false },
  ];
  const bossActive = modeId === "bossrush";
  const boss: BossState = {
    name: bossActive ? BOSS_ORDER[0] : table.boss,
    hp: bossActive ? 8 : 6,
    maxHp: bossActive ? 8 : 6,
    index: bossActive ? 0 : Math.max(0, BOSS_ORDER.indexOf(table.boss)),
    active: bossActive,
    defeated: 0,
  };
  const flux = modeId === "mayhem" ? 100 : event?.fluxStart ?? 0;
  const rngState = hashText(`${table.id}:${modeId}:${date}`) || 1;

  return {
    tableId: table.id,
    table,
    mode: modeId,
    ballTypeId: ballType.id,
    ballType,
    status: "ready",
    round,
    endlessSeed,
    kickbackReady: true,
    score: 0,
    ballsLeft: modeId === "time" ? 0 : 3,
    combo: 0,
    comboTimer: 0,
    flux,
    nextPower: 0,
    effects: [],
    saveTimer: 0,
    shields: 0,
    mastered: false,
    jackpotCooldown: 0,
    missions: table.missions.map((m) => ({
      kind: m.kind,
      title: m.title,
      detail: m.detail,
      goal: m.goal,
      progress: 0,
      done: false,
    })),
    boss,
    balls: [],
    flippers,
    bumpers: table.bumpers.map((p) => ({ x: p.x, y: p.y, r: BUMPER_R, cooldown: 0, pulse: 0 })),
    targets: table.targets.map((p) => ({ x: p.x, y: p.y, down: false, cooldown: 0 })),
    bankReset: 0,
    spinner: {
      x: table.spinner.x,
      y: table.spinner.y,
      angle: 0,
      speed: 0,
      timer: 0,
      ticks: 0,
      tickTimer: 0,
      cooldown: 0,
    },
    orbitCooldown: [0, 0],
    coreCooldown: 0,
    slingCooldown: [0, 0],
    plungerCharge: 0,
    plungerHeld: false,
    tilt: 0,
    tiltLock: 0,
    nudgeCooldown: 0,
    timeLeft: modeId === "time" ? TIME_ATTACK_SECONDS : 0,
    event,
    acc: 0,
    elapsed: 0,
    stats: {
      bumperHits: 0,
      targetHits: 0,
      ramps: 0,
      loops: 0,
      spins: 0,
      jackpots: 0,
      bosses: 0,
      maxCombo: 0,
      nudges: 0,
    },
    fx: [],
    nextFxId: 1,
    nextBallId: 1,
    geometry,
    rngState,
    sounds: [],
  };
}

function newBall(g: RunState, x: number, y: number, vx: number, vy: number, awaiting = false): BallState {
  return {
    id: g.nextBallId++,
    x,
    y,
    vx,
    vy,
    inLane: awaiting,
    awaiting,
    stuck: 0,
    trail: [],
  };
}

function spawnAwaitingBall(g: RunState): void {
  g.balls = [newBall(g, LANE_X, 662, 0, 0, true)];
  g.kickbackReady = true;
  g.plungerCharge = 0;
  g.plungerHeld = false;
}

export function beginRun(g: RunState): RunState {
  if (g.status === "over") return g;
  g.status = "playing";
  if (g.balls.length === 0) spawnAwaitingBall(g);
  sfx(g, "start");
  return g;
}

export function pauseRun(g: RunState): void {
  if (g.status === "playing") {
    g.status = "paused";
    g.plungerHeld = false;
    g.flippers[0].active = false;
    g.flippers[1].active = false;
  }
}

export function resumeRun(g: RunState): void {
  if (g.status === "paused") {
    g.status = "playing";
    g.acc = 0;
  }
}

export function setPlunger(g: RunState, held: boolean): void {
  if (g.status !== "playing") return;
  const ball = g.balls.find((b) => b.awaiting);
  if (held) {
    if (ball) g.plungerHeld = true;
    return;
  }
  if (!g.plungerHeld) return;
  g.plungerHeld = false;
  if (!ball) return;
  const power = g.plungerCharge;
  g.plungerCharge = 0;
  ball.awaiting = false;
  ball.inLane = true;
  ball.vx = 0;
  ball.vy = -(1150 + 260 * power);
  if (g.table.special === "shore-save") g.saveTimer = Math.max(g.saveTimer, 6);
  sfx(g, "launch");
  addFxRing(g, LANE_X, 662, g.table.palette.accent, 14);
}

export function cancelPlunger(g: RunState): void {
  g.plungerHeld = false;
  g.plungerCharge = 0;
}

export function pressFlipper(g: RunState, side: FlipperSide, down: boolean): void {
  if (g.status !== "playing") return;
  const index = side === "left" ? 0 : 1;
  if (down && g.tiltLock > 0) return;
  if (down && !g.flippers[index].active) sfx(g, "flip");
  g.flippers[index].active = down;
}

export function nudge(g: RunState, dir: -1 | 1): boolean {
  if (g.status !== "playing" || g.tiltLock > 0 || g.nudgeCooldown > 0) return false;
  if (g.balls.every((b) => b.awaiting)) return false;
  g.nudgeCooldown = 0.32;
  g.stats.nudges++;
  for (const b of g.balls) {
    if (b.awaiting) continue;
    b.vx += dir * 95;
    b.vy -= 30;
  }
  const wasWarned = g.tilt >= 66;
  g.tilt = Math.min(100, g.tilt + 36);
  sfx(g, "nudge");
  if (g.tilt >= 100) {
    g.tiltLock = 1.6;
    g.flippers[0].active = false;
    g.flippers[1].active = false;
    sfx(g, "tilt");
    addFxText(g, 185, 380, "TILT!", "#ff5470", 22);
  } else if (g.tilt >= 66 && !wasWarned) {
    addFxText(g, 185, 410, "TILT WARNING", "#fbbf24", 14);
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Scoring, missions, powers                                           */
/* ------------------------------------------------------------------ */

function hasEffect(g: RunState, id: PowerId): boolean {
  return g.effects.some((effect) => effect.id === id);
}

function addEffect(g: RunState, id: PowerId, time: number): void {
  const existing = g.effects.find((effect) => effect.id === id);
  if (existing) {
    existing.time = Math.max(existing.time, time);
    existing.max = Math.max(existing.max, time);
  } else {
    g.effects.push({ id, time, max: time });
  }
}

function addFlux(g: RunState, amount: number): void {
  if (amount <= 0) return;
  const boost = (g.event?.fluxMult ?? 1) * (g.table.special === "flux-boost" ? 1.25 : 1);
  g.flux = clamp(g.flux + amount * boost, 0, 100);
}

function comboMult(g: RunState): number {
  return Math.min(8, 1 + Math.floor(g.combo / 4));
}

function scoreMult(g: RunState): number {
  let mult = comboMult(g);
  if (hasEffect(g, "scoreboost")) mult *= 2;
  if (hasEffect(g, "chaos")) mult *= 2;
  if (g.event?.scoreMult) mult *= g.event.scoreMult;
  mult *= g.ballType.multiplier;
  return mult;
}

function jackpotFactor(g: RunState): number {
  let factor = hasEffect(g, "jackpotrush") ? 2 : 1;
  if (g.event?.jackpotMult) factor *= g.event.jackpotMult;
  return factor;
}

function addCombo(g: RunState, amount = 1): void {
  g.combo += amount;
  g.comboTimer = 3;
  if (g.combo > g.stats.maxCombo) g.stats.maxCombo = g.combo;
}

function award(g: RunState, base: number, x: number, y: number, opts: { color?: string; flux?: number; combo?: boolean } = {}): number {
  const points = Math.round(base * scoreMult(g));
  g.score += points;
  addFxText(g, x, y, `+${formatScore(points)}`, opts.color ?? "#ffffff", 14);
  if (opts.combo !== false) addCombo(g, 1);
  if (opts.flux) addFlux(g, opts.flux);
  return points;
}

function allMissionsDone(g: RunState): boolean {
  return g.missions.every((m) => m.done);
}

function progressMission(g: RunState, kind: MissionKind, amount = 1): void {
  for (const m of g.missions) {
    if (m.done || m.kind !== kind) continue;
    m.progress = Math.min(m.goal, m.progress + amount);
    if (m.progress >= m.goal) {
      m.done = true;
      addCombo(g, 2);
      const points = award(g, 5000, 185, 320, { color: g.table.palette.orb, flux: 12, combo: false });
      addFxText(g, 185, 296, `MISSION: ${m.title.toUpperCase()}`, g.table.palette.orb, 13);
      void points;
      sfx(g, "mission");
      if (allMissionsDone(g) && !g.boss.active && !g.mastered) {
        activateBoss(g);
      }
    }
  }
}

function activateBoss(g: RunState): void {
  g.boss.active = true;
  g.boss.maxHp = g.mode === "bossrush" ? 8 + g.boss.defeated * 2 : 6;
  g.boss.hp = g.boss.maxHp;
  sfx(g, "boss");
  addFxText(g, 185, 180, `BOSS: ${g.boss.name}`, "#ff6b8b", 17);
  addFxRing(g, g.table.core.x, g.table.core.y, "#ff6b8b", 46);
  addFxSparks(g, g.table.core.x, g.table.core.y, "#ff6b8b", 14);
}

function advanceEndlessRound(g: RunState): void {
  g.round += 1;
  const table = generateEndlessTable(g.endlessSeed, g.round);
  g.table = table;
  g.tableId = table.id;
  g.geometry = tableGeometry();
  g.bumpers = table.bumpers.map((p) => ({ x: p.x, y: p.y, r: BUMPER_R, cooldown: 0, pulse: 0 }));
  g.targets = table.targets.map((p) => ({ x: p.x, y: p.y, down: false, cooldown: 0 }));
  g.spinner = {
    x: table.spinner.x,
    y: table.spinner.y,
    angle: 0,
    speed: 0,
    timer: 0,
    ticks: 0,
    tickTimer: 0,
    cooldown: 0,
  };
  g.missions = table.missions.map((m) => ({
    kind: m.kind,
    title: m.title,
    detail: m.detail,
    goal: m.goal,
    progress: 0,
    done: false,
  }));
  g.boss = {
    name: table.boss,
    hp: 6,
    maxHp: 6,
    index: Math.max(0, BOSS_ORDER.indexOf(table.boss)),
    active: false,
    defeated: 0,
  };
  g.mastered = false;
  g.combo = 0;
  g.comboTimer = 0;
  g.bankReset = 0;
  g.orbitCooldown = [0, 0];
  g.slingCooldown = [0, 0];
  g.coreCooldown = 0;
  g.jackpotCooldown = 0;
  g.tilt = 0;
  g.tiltLock = 0;
  g.nudgeCooldown = 0;
  g.acc = 0;
  spawnAwaitingBall(g);
  addFxText(g, 185, 300, `ROUND ${g.round}`, table.palette.accent, 22);
  addFxText(g, 185, 332, table.name.toUpperCase(), table.palette.orb, 15);
  addFxRing(g, 185, 250, table.palette.accent, 58);
  sfx(g, "mission");
  sfx(g, "start");
}

function defeatBoss(g: RunState): void {
  g.boss.defeated += 1;
  g.stats.bosses += 1;
  addFxSparks(g, g.table.core.x, g.table.core.y, "#ffd166", 20);
  addFxRing(g, g.table.core.x, g.table.core.y, "#ffd166", 54);
  sfx(g, "bossdown");
  const points = Math.round(250000 * jackpotFactor(g) * scoreMult(g));
  g.score += points;
  addFxText(g, 185, 150, `BOSS DEFEATED +${formatScore(points)}`, "#ffd166", 18);
  addCombo(g, 3);
  addFlux(g, 25);
  g.jackpotCooldown = 1.2;
  if (g.mode === "bossrush") {
    g.boss.index = (g.boss.index + 1) % BOSS_ORDER.length;
    g.boss.name = BOSS_ORDER[g.boss.index];
    g.boss.maxHp = 8 + g.boss.defeated * 2;
    g.boss.hp = g.boss.maxHp;
    g.boss.active = true;
    addFxText(g, 185, 200, `NEXT BOSS: ${g.boss.name}`, "#ff6b8b", 15);
    sfx(g, "boss");
  } else if (g.mode === "endless") {
    advanceEndlessRound(g);
  } else {
    g.boss.active = false;
    g.mastered = true;
    addFxText(g, 185, 204, "TABLE MASTERED - SUPER JACKPOT LIVE", "#fde047", 14);
  }
}

function spawnMultiball(g: RunState): void {
  const awaiting = g.balls.find((b) => b.awaiting);
  if (awaiting) {
    awaiting.awaiting = false;
    awaiting.inLane = true;
    awaiting.vx = 0;
    awaiting.vy = -1250;
    g.plungerCharge = 0;
    g.plungerHeld = false;
  }
  const spots = [
    { x: 150, y: 468 },
    { x: 222, y: 468 },
  ];
  for (const spot of spots) {
    const ball = newBall(g, spot.x, spot.y, (nextRandom(g) - 0.5) * 220, -420 - nextRandom(g) * 120);
    g.balls.push(ball);
    addFxRing(g, spot.x, spot.y, "#38bdf8", 24);
  }
}

function triggerPower(g: RunState, id: PowerId): void {
  const info = POWER_INFO[id];
  sfx(g, "power");
  addFxText(g, 185, 430, info.name.toUpperCase(), info.color, 19);
  addFxRing(g, 185, 430, info.color, 46);
  switch (id) {
    case "multiball":
      spawnMultiball(g);
      break;
    case "ballsave":
      g.saveTimer = Math.max(g.saveTimer, 8);
      break;
    case "scoreboost":
      addEffect(g, "scoreboost", info.time);
      break;
    case "superflippers":
      addEffect(g, "superflippers", info.time);
      break;
    case "magnet":
      addEffect(g, "magnet", info.time);
      break;
    case "slowtime":
      addEffect(g, "slowtime", info.time);
      break;
    case "megabumper":
      addEffect(g, "megabumper", info.time);
      break;
    case "jackpotrush":
      addEffect(g, "jackpotrush", info.time);
      break;
    case "targetlock":
      addEffect(g, "targetlock", info.time);
      break;
    case "extraball":
      g.ballsLeft += 1;
      break;
    case "shield":
      g.shields = Math.min(2, g.shields + 1);
      break;
    case "chaos":
      addEffect(g, "chaos", info.time);
      break;
  }
}

export function activateFlux(g: RunState): boolean {
  if (g.status !== "playing" || g.flux < 100) return false;
  g.flux = 0;
  const id = POWER_ORDER[g.nextPower % POWER_ORDER.length];
  g.nextPower = (g.nextPower + 1) % POWER_ORDER.length;
  triggerPower(g, id);
  return true;
}

/* ------------------------------------------------------------------ */
/* Hit handlers                                                        */
/* ------------------------------------------------------------------ */

function hitBumper(g: RunState, index: number): void {
  const bumper = g.bumpers[index];
  if (bumper.cooldown > 0) return;
  bumper.cooldown = 0.14;
  bumper.pulse = 1;
  g.stats.bumperHits++;
  const mega = hasEffect(g, "megabumper") || hasEffect(g, "chaos");
  let base = g.table.special === "hot-bumpers" ? 150 : 100;
  if (g.event?.bumperMult) base *= g.event.bumperMult;
  if (mega) base *= 2;
  if (g.ballTypeId === "plasma") base *= 1.5;
  award(g, base, bumper.x, bumper.y - 28, { color: g.table.palette.bumper, flux: 4 });
  sfx(g, "bumper");
  addFxRing(g, bumper.x, bumper.y, g.table.palette.bumper, 30);
  addFxSparks(g, bumper.x, bumper.y, g.table.palette.bumper, 5);
  progressMission(g, "bumpers", 1);
}

function bankCleared(g: RunState): boolean {
  return g.targets.length > 0 && g.targets.every((t) => t.down);
}

function hitTarget(g: RunState, index: number): void {
  const target = g.targets[index];
  if (target.cooldown > 0) return;
  target.cooldown = 0.18;
  if (target.down) return;
  target.down = true;
  g.stats.targetHits++;
  let base = 500;
  if (hasEffect(g, "targetlock") || hasEffect(g, "chaos")) base *= 2;
  award(g, base, target.x, target.y - 24, { color: g.table.palette.target, flux: 5 });
  if (g.ballTypeId === "lightning") addCombo(g, 2);
  if (g.ballTypeId === "fireball") {
    award(g, 300, target.x, target.y - 42, { color: "#fb923c", combo: false });
    addFxRing(g, target.x, target.y, "#fb923c", 26);
    addFxSparks(g, target.x, target.y, "#fb923c", 8);
  }
  sfx(g, "target");
  addFxSparks(g, target.x, target.y, g.table.palette.target, 4);
  progressMission(g, "targets", 1);
  if (bankCleared(g) && g.bankReset <= 0) {
    g.bankReset = 1.15;
    addCombo(g, 2);
    award(g, 5000, 185, 300, { color: g.table.palette.accent, flux: 12, combo: false });
    addFxText(g, 185, 276, "BANK CLEAR", g.table.palette.accent, 16);
    addFxRing(g, 185, 300, g.table.palette.accent, 44);
    sfx(g, "bank");
  }
}

function hitCore(g: RunState): void {
  const core = g.table.core;
  if (g.coreCooldown > 0) return;
  g.coreCooldown = 0.6;
  if (g.boss.active) {
    g.boss.hp = Math.max(0, g.boss.hp - 1);
    award(g, 2500, core.x, core.y - 32, { color: "#ff8fa3", flux: 4 });
    addFxRing(g, core.x, core.y, "#ff6b8b", 32);
    addFxSparks(g, core.x, core.y, "#ff8fa3", 8);
    sfx(g, "bosshit");
    addFxText(g, core.x, core.y - 46, `BOSS ${g.boss.hp}/${g.boss.maxHp}`, "#ff8fa3", 13);
    progressMission(g, "jackpot", 1);
    if (g.boss.hp <= 0) defeatBoss(g);
    return;
  }
  if (g.jackpotCooldown > 0) return;
  if (g.mastered) {
    g.jackpotCooldown = 7;
    g.stats.jackpots++;
    addCombo(g, 2);
    award(g, jackpotBase(g) * jackpotFactor(g), core.x, core.y - 34, { color: "#fde047", flux: 12, combo: false });
    addFxText(g, core.x, core.y - 52, "SUPER JACKPOT", "#fde047", 17);
    addFxRing(g, core.x, core.y, "#fde047", 50);
    addFxSparks(g, core.x, core.y, "#fde047", 18);
    sfx(g, "super");
    progressMission(g, "jackpot", 1);
  } else {
    g.jackpotCooldown = 4;
    g.stats.jackpots++;
    addCombo(g, 2);
    award(g, jackpotBase(g) * jackpotFactor(g), core.x, core.y - 34, { color: "#fde047", flux: 8, combo: false });
    addFxText(g, core.x, core.y - 52, "JACKPOT", "#fde047", 17);
    addFxRing(g, core.x, core.y, "#fde047", 44);
    addFxSparks(g, core.x, core.y, "#fde047", 14);
    sfx(g, "jackpot");
    progressMission(g, "jackpot", 1);
  }
}

function hitOrbit(g: RunState, index: number): void {
  if (g.orbitCooldown[index] > 0) return;
  g.orbitCooldown[index] = 1.6;
  const orbit = g.table.orbits[index];
  const isLoop = index === 0;
  if (isLoop) g.stats.loops++;
  else g.stats.ramps++;
  const base = isLoop ? 3000 : g.table.special === "double-ramp" ? 5000 : 2500;
  award(g, base, orbit.x, orbit.y + 28, { color: g.table.palette.orb, flux: 3 });
  addFxText(g, orbit.x, orbit.y + 46, isLoop ? "LOOP" : "RAMP", g.table.palette.orb, 12);
  addFxRing(g, orbit.x, orbit.y, g.table.palette.orb, 30);
  sfx(g, "orbit");
  progressMission(g, "orbit", 1);
}

function triggerSpinner(g: RunState): void {
  const spinner = g.spinner;
  if (spinner.cooldown > 0) return;
  spinner.cooldown = 1.4;
  spinner.ticks = 6;
  spinner.tickTimer = 0;
  spinner.timer = 0.9;
  spinner.speed = 22;
  addCombo(g, 1);
  sfx(g, "spin");
}

/* ------------------------------------------------------------------ */
/* Physics                                                             */
/* ------------------------------------------------------------------ */

function collideSegment(b: BallState, s: Segment): { nx: number; ny: number; hit: boolean } {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((b.x - s.ax) * dx + (b.y - s.ay) * dy) / len2;
  t = clamp(t, 0, 1);
  const cx = s.ax + dx * t;
  const cy = s.ay + dy * t;
  let nx = b.x - cx;
  let ny = b.y - cy;
  let d = Math.hypot(nx, ny);
  if (d >= BALL_R) return { nx: 0, ny: 0, hit: false };
  if (d < 0.0001) {
    nx = 0;
    ny = -1;
    d = 1;
  } else {
    nx /= d;
    ny /= d;
  }
  b.x = cx + nx * BALL_R;
  b.y = cy + ny * BALL_R;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    let rest = s.rest;
    if (-vn < 28) rest = Math.min(rest, 0.12);
    const impulse = -(1 + rest) * vn;
    b.vx += impulse * nx;
    b.vy += impulse * ny;
    if (s.kind === "sling") {
      b.vx += nx * 320;
      b.vy += ny * 320;
    }
  }
  return { nx, ny, hit: true };
}

function collideFlipper(g: RunState, b: BallState, index: 0 | 1, boost: number): boolean {
  const def = FLIPPER_DEFS[index];
  const flipper = g.flippers[index];
  const cos = Math.cos(flipper.angle);
  const sin = Math.sin(flipper.angle);
  const tipX = def.pivot.x + cos * def.length;
  const tipY = def.pivot.y + sin * def.length;
  const dx = tipX - def.pivot.x;
  const dy = tipY - def.pivot.y;
  const len2 = dx * dx + dy * dy;
  let t = ((b.x - def.pivot.x) * dx + (b.y - def.pivot.y) * dy) / len2;
  t = clamp(t, 0, 1);
  const px = def.pivot.x + dx * t;
  const py = def.pivot.y + dy * t;
  let nx = b.x - px;
  let ny = b.y - py;
  let d = Math.hypot(nx, ny);
  const minDist = BALL_R + def.radius;
  if (d >= minDist) return false;
  if (d < 0.0001) {
    nx = 0;
    ny = -1;
    d = 1;
  } else {
    nx /= d;
    ny /= d;
  }
  b.x = px + nx * minDist;
  b.y = py + ny * minDist;
  const rx = px - def.pivot.x;
  const ry = py - def.pivot.y;
  const pvx = -flipper.omega * ry;
  const pvy = flipper.omega * rx;
  const rvx = b.vx - pvx;
  const rvy = b.vy - pvy;
  const vn = rvx * nx + rvy * ny;
  const live = flipper.active && g.tiltLock <= 0;
  if (vn < 0) {
    const e = live ? 0.32 : 0.12;
    const impulse = -(1 + e) * vn;
    b.vx += impulse * nx;
    b.vy += impulse * ny;
    if (live) {
      b.vx += nx * boost;
      b.vy += ny * boost;
    }
  }
  return true;
}

function capSpeed(b: BallState): void {
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > MAX_BALL_SPEED) {
    const k = MAX_BALL_SPEED / speed;
    b.vx *= k;
    b.vy *= k;
  }
}

function handleDrain(g: RunState, ball: BallState): void {
  const index = g.balls.indexOf(ball);
  if (index >= 0) g.balls.splice(index, 1);
  sfx(g, "drain");
  addFxText(g, 185, 676, "DRAIN", "#ff6b8b", 14);
  if (g.balls.length > 0) return;
  if (g.mode === "time") {
    if (g.timeLeft > 0) {
      spawnAwaitingBall(g);
      addFxText(g, 185, 420, "TIME ATTACK - NEW BALL", "#7dd3fc", 14);
    }
    return;
  }
  if (g.saveTimer > 0) {
    g.saveTimer = 0;
    spawnAwaitingBall(g);
    addFxText(g, 185, 420, "BALL SAVED", "#7dd3fc", 17);
    addFxRing(g, 185, 420, "#7dd3fc", 42);
    sfx(g, "save");
    return;
  }
  if (g.shields > 0) {
    g.shields -= 1;
    spawnAwaitingBall(g);
    addFxText(g, 185, 420, "ENERGY SHIELD", "#2dd4bf", 17);
    addFxRing(g, 185, 420, "#2dd4bf", 42);
    sfx(g, "save");
    return;
  }
  g.ballsLeft -= 1;
  if (g.ballsLeft <= 0) {
    g.ballsLeft = 0;
    g.status = "over";
    g.plungerHeld = false;
    g.plungerCharge = 0;
    sfx(g, "gameover");
    addFxText(g, 185, 360, "GAME OVER", "#ffffff", 22);
    return;
  }
  spawnAwaitingBall(g);
}

function stepPhysics(g: RunState, dt: number): void {
  g.elapsed += dt;

  // Timers.
  if (g.mode === "time") {
    g.timeLeft = Math.max(0, g.timeLeft - dt);
    if (g.timeLeft <= 0) {
      g.status = "over";
      g.plungerHeld = false;
      g.flippers[0].active = false;
      g.flippers[1].active = false;
      sfx(g, "gameover");
      addFxText(g, 185, 360, "TIME UP", "#ffffff", 22);
      return;
    }
  }
  if (g.comboTimer > 0) {
    g.comboTimer = Math.max(0, g.comboTimer - dt);
    if (g.comboTimer === 0) g.combo = 0;
  }
  g.tilt = Math.max(0, g.tilt - 26 * dt);
  if (g.tiltLock > 0) {
    g.tiltLock = Math.max(0, g.tiltLock - dt);
    if (g.tiltLock === 0) g.tilt = 0;
  }
  g.nudgeCooldown = Math.max(0, g.nudgeCooldown - dt);
  g.coreCooldown = Math.max(0, g.coreCooldown - dt);
  g.jackpotCooldown = Math.max(0, g.jackpotCooldown - dt);
  g.orbitCooldown[0] = Math.max(0, g.orbitCooldown[0] - dt);
  g.orbitCooldown[1] = Math.max(0, g.orbitCooldown[1] - dt);
  g.slingCooldown[0] = Math.max(0, g.slingCooldown[0] - dt);
  g.slingCooldown[1] = Math.max(0, g.slingCooldown[1] - dt);
  for (const effect of g.effects) effect.time = Math.max(0, effect.time - dt);
  if (g.effects.some((effect) => effect.time <= 0)) {
    g.effects = g.effects.filter((effect) => effect.time > 0);
  }
  if (g.saveTimer > 0) g.saveTimer = Math.max(0, g.saveTimer - dt);
  for (const bumper of g.bumpers) {
    bumper.cooldown = Math.max(0, bumper.cooldown - dt);
    bumper.pulse = Math.max(0, bumper.pulse - dt * 3.2);
  }
  for (const target of g.targets) target.cooldown = Math.max(0, target.cooldown - dt);
  if (g.bankReset > 0) {
    g.bankReset = Math.max(0, g.bankReset - dt);
    if (g.bankReset === 0) {
      for (const target of g.targets) {
        target.down = false;
        target.cooldown = 0.25;
      }
    }
  }
  const spinner = g.spinner;
  spinner.cooldown = Math.max(0, spinner.cooldown - dt);
  if (spinner.timer > 0) {
    spinner.timer = Math.max(0, spinner.timer - dt);
    spinner.angle += spinner.speed * dt;
    spinner.tickTimer -= dt;
    while (spinner.tickTimer <= 0 && spinner.ticks > 0) {
      spinner.tickTimer += 0.15;
      spinner.ticks--;
      g.stats.spins++;
      award(g, 250, spinner.x, spinner.y - 24, { color: g.table.palette.orb, flux: 1, combo: false });
      addFxRing(g, spinner.x, spinner.y, g.table.palette.orb, 20);
      progressMission(g, "spinner", 1);
      sfx(g, "spin");
    }
    if (spinner.timer <= 0) {
      spinner.ticks = 0;
      spinner.speed = 0;
    }
  }

  // Plunger charge.
  if (g.plungerHeld && g.balls.some((b) => b.awaiting)) {
    g.plungerCharge = Math.min(1, g.plungerCharge + dt / 0.9);
  }

  // Flippers.
  const superFlip = hasEffect(g, "superflippers") || hasEffect(g, "chaos");
  const maxFlipSpeed = FLIP_SPEED + (superFlip ? 8 : 0);
  const flipBoost = superFlip ? 125 : 90;
  for (let i = 0; i < 2; i++) {
    const def = FLIPPER_DEFS[i];
    const flipper = g.flippers[i];
    const live = flipper.active && g.tiltLock <= 0;
    const target = live ? def.up : def.rest;
    const maxStep = maxFlipSpeed * dt;
    const delta = clamp(target - flipper.angle, -maxStep, maxStep);
    flipper.omega = delta / dt;
    flipper.angle += delta;
  }

  // FX update.
  for (const fx of g.fx) {
    fx.life -= dt;
    fx.x += fx.vx * dt;
    fx.y += fx.vy * dt;
    if (fx.kind === "spark") fx.vy += 280 * dt;
  }
  if (g.fx.some((fx) => fx.life <= 0)) g.fx = g.fx.filter((fx) => fx.life > 0);

  const slow = hasEffect(g, "slowtime") ? 0.62 : 1;
  const simDt = dt * slow;
  const gravity = GRAVITY * (g.event?.gravityMult ?? 1);
  const magnet = hasEffect(g, "magnet");

  for (const b of [...g.balls]) {
    if (!g.balls.includes(b)) continue;
    if (b.awaiting) {
      // Rest on the plunger. Gravity still settles it on the lane floor.
      b.vy += gravity * simDt;
      b.y += b.vy * simDt;
      for (const s of g.geometry.segments) {
        collideSegment(b, s);
      }
      capSpeed(b);
      continue;
    }

    if (magnet) {
      let best: BumperState | null = null;
      let bestDist = Infinity;
      for (const bumper of g.bumpers) {
        const d = Math.hypot(bumper.x - b.x, bumper.y - b.y);
        if (d < bestDist) {
          bestDist = d;
          best = bumper;
        }
      }
      if (best && bestDist > 1) {
        const pull = 300 * simDt;
        b.vx += ((best.x - b.x) / bestDist) * pull;
        b.vy += ((best.y - b.y) / bestDist) * pull;
      }
    }

    b.vy += gravity * simDt;
    b.x += b.vx * simDt;
    b.y += b.vy * simDt;

    // Ball left the launch lane into the playfield.
    if (b.inLane && (b.x < 344 || (b.y < LANE_TOP - 6 && b.x < 356))) {
      b.inLane = false;
    }

    // Walls and gates (two passes handle corners).
    for (let pass = 0; pass < 2; pass++) {
      for (const s of g.geometry.segments) {
        const result = collideSegment(b, s);
        if (result.hit && s.kind === "sling" && s.side) {
          const sideIndex = s.side === "left" ? 0 : 1;
          if (g.slingCooldown[sideIndex] <= 0) {
            g.slingCooldown[sideIndex] = 0.2;
            award(g, 50, (s.ax + s.bx) / 2, (s.ay + s.by) / 2, {
              color: g.table.palette.accent,
              flux: 1,
              combo: false,
            });
            addFxSparks(g, b.x - result.nx * BALL_R, b.y - result.ny * BALL_R, g.table.palette.accent, 4);
            sfx(g, "sling");
          }
        }
      }
      if (b.vy > 25) {
        for (const gate of g.geometry.gates) {
          collideSegment(b, gate);
        }
      }
      // Keep strays inside the outer frame.
      b.x = clamp(b.x, BALL_R, PLAY_W - BALL_R);
    }

    // Slingshot flash timers are shared with scoring cooldowns above.

    // Bumpers.
    for (let i = 0; i < g.bumpers.length; i++) {
      const bumper = g.bumpers[i];
      const dx = b.x - bumper.x;
      const dy = b.y - bumper.y;
      let d = Math.hypot(dx, dy);
      const minDist = BALL_R + bumper.r;
      if (d >= minDist) continue;
      let nx = dx;
      let ny = dy;
      if (d < 0.0001) {
        nx = 0;
        ny = -1;
        d = 1;
      } else {
        nx /= d;
        ny /= d;
      }
      b.x = bumper.x + nx * minDist;
      b.y = bumper.y + ny * minDist;
      const vn = b.vx * nx + b.vy * ny;
      const mega = hasEffect(g, "megabumper") || hasEffect(g, "chaos");
      if (bumper.cooldown <= 0) {
        if (vn < 0) {
          b.vx -= 1.15 * vn * nx;
          b.vy -= 1.15 * vn * ny;
        }
        const kick = 400 * (mega ? 1.35 : 1) * (g.ballTypeId === "plasma" ? 1.08 : 1);
        b.vx += nx * kick;
        b.vy += ny * kick;
        hitBumper(g, i);
      } else if (vn < 0) {
        b.vx -= 1.2 * vn * nx;
        b.vy -= 1.2 * vn * ny;
      }
    }

    // Drop targets.
    for (let i = 0; i < g.targets.length; i++) {
      const target = g.targets[i];
      const dx = b.x - target.x;
      const dy = b.y - target.y;
      let d = Math.hypot(dx, dy);
      const minDist = BALL_R + TARGET_R;
      if (d >= minDist) continue;
      let nx = dx;
      let ny = dy;
      if (d < 0.0001) {
        nx = 0;
        ny = -1;
        d = 1;
      } else {
        nx /= d;
        ny /= d;
      }
      b.x = target.x + nx * minDist;
      b.y = target.y + ny * minDist;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const e = target.down ? 0.6 : 0.72;
        b.vx -= (1 + e) * vn * nx;
        b.vy -= (1 + e) * vn * ny;
      }
      hitTarget(g, i);
    }

    // Core target.
    {
      const core = g.table.core;
      const dx = b.x - core.x;
      const dy = b.y - core.y;
      let d = Math.hypot(dx, dy);
      const minDist = BALL_R + CORE_R;
      if (d < minDist) {
        let nx = dx;
        let ny = dy;
        if (d < 0.0001) {
          nx = 0;
          ny = -1;
          d = 1;
        } else {
          nx /= d;
          ny /= d;
        }
        b.x = core.x + nx * minDist;
        b.y = core.y + ny * minDist;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.75 * vn * nx;
          b.vy -= 1.75 * vn * ny;
        }
        hitCore(g);
      }
    }

    // Flippers.
    collideFlipper(g, b, 0, flipBoost);
    collideFlipper(g, b, 1, flipBoost);

    // Orbit sensors (non-solid).
    for (let i = 0; i < 2; i++) {
      const orbit = g.table.orbits[i];
      if (Math.hypot(b.x - orbit.x, b.y - orbit.y) < ORBIT_R + 2) hitOrbit(g, i);
    }

    // Spinner sensor (non-solid).
    if (Math.hypot(b.x - g.spinner.x, b.y - g.spinner.y) < SPINNER_R) triggerSpinner(g);

    capSpeed(b);

    // Trail.
    const last = b.trail[b.trail.length - 1];
    if (!last || Math.hypot(b.x - last.x, b.y - last.y) > 7) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 10) b.trail.shift();
    }

    // Stuck recovery.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 22) {
      b.stuck += dt;
      if (b.stuck > 3.5) {
        b.stuck = 0;
        const dir = nextRandom(g) < 0.5 ? -1 : 1;
        b.vx += dir * 70;
        b.vy -= 180;
        addFxRing(g, b.x, b.y, "#ffffff", 18);
      }
    } else {
      b.stuck = 0;
    }

    // Safety: never let a ball leave the table from numerical trouble.
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.vx) || !Number.isFinite(b.vy)) {
      b.x = LANE_X;
      b.y = 662;
      b.vx = 0;
      b.vy = 0;
      b.awaiting = true;
      b.inLane = true;
    }

    if (g.table.special === "kickback" && g.kickbackReady && b.y > 646 && b.x < 124 && b.vy > 0) {
      g.kickbackReady = false;
      b.vy = -980;
      b.vx = Math.max(b.vx, 150);
      sfx(g, "sling");
      addFxText(g, b.x, b.y - 24, "KICKBACK", g.table.palette.accent, 14);
      addFxRing(g, b.x, b.y, g.table.palette.accent, 28);
    }

    if (b.y > PLAY_H + 30) {
      handleDrain(g, b);
      if (g.status === "over") break;
    }
  }
}

export function updateRun(g: RunState, dt: number): void {
  if (g.status !== "playing") return;
  g.acc += clamp(dt, 0, 0.1);
  let steps = 0;
  while (g.acc >= FIXED_DT && steps < 24) {
    stepPhysics(g, FIXED_DT);
    g.acc -= FIXED_DT;
    steps++;
    if (g.status !== "playing") break;
  }
  if (steps >= 24) g.acc = 0;
}

/* ------------------------------------------------------------------ */
/* HUD snapshot                                                        */
/* ------------------------------------------------------------------ */

export function jackpotBase(g: RunState): number {
  if (g.boss.active) return 2500;
  if (g.mastered) return 100000;
  if (g.table.special === "high-jackpot") return 32500;
  return 25000;
}

export function snapshotHud(g: RunState): HudState {
  const active = g.missions.find((m) => !m.done) ?? null;
  const nextPower = POWER_ORDER[g.nextPower % POWER_ORDER.length];
  const nextInfo = POWER_INFO[nextPower];
  const effects: HudEffect[] = g.effects.map((effect) => ({
    id: effect.id,
    name: POWER_INFO[effect.id].name,
    time: effect.time,
    max: effect.max,
    color: POWER_INFO[effect.id].color,
  }));
  const jackpotLabel = g.boss.active ? "BOSS CORE" : g.mastered ? "SUPER JACKPOT" : "JACKPOT";
  return {
    tableId: g.tableId,
    tableName: g.table.name,
    tableTagline: g.table.tagline,
    tableFeature: g.table.feature,
    tableBoss: g.table.boss,
    tableSpecial: g.table.special ?? null,
    round: g.round,
    mode: g.mode,
    status: g.status,
    score: g.score,
    ballsLeft: g.ballsLeft,
    ballsInPlay: g.balls.length,
    multiplier: scoreMult(g),
    combo: g.combo,
    flux: g.flux,
    nextPower,
    nextPowerName: nextInfo.name,
    nextPowerBlurb: nextInfo.blurb,
    fluxReady: g.flux >= 100,
    effects,
    saveTimer: g.saveTimer,
    shields: g.shields,
    mastered: g.mastered,
    boss: { ...g.boss },
    activeMission: active
      ? { title: active.title, detail: active.detail, progress: active.progress, goal: active.goal }
      : null,
    missionsDone: g.missions.filter((m) => m.done).length,
    missionTotal: g.missions.length,
    jackpotValue: Math.round(jackpotBase(g) * jackpotFactor(g) * scoreMult(g)),
    jackpotLabel,
    timeLeft: g.timeLeft,
    elapsed: g.elapsed,
    tilt: g.tilt,
    tiltLock: g.tiltLock,
    awaitingLaunch: g.balls.some((b) => b.awaiting),
    plungerCharge: g.plungerCharge,
    eventName: g.event?.name ?? "",
    eventDesc: g.event?.desc ?? "",
    ballTypeName: g.ballType.name,
    stats: { ...g.stats },
  };
}

export function drainSounds(g: RunState): string[] {
  if (g.sounds.length === 0) return [];
  const list = g.sounds.slice();
  g.sounds.length = 0;
  return list;
}

export function shareResultText(g: RunState): string {
  const mode = modeById(g.mode)?.name ?? g.mode;
  const bestMult = Math.min(8, 1 + Math.floor(g.stats.maxCombo / 4));
  const roundText = g.mode === "endless" ? ` - Round ${g.round}` : "";
  return `Fluxball 2030 - ${g.table.name}${roundText} - ${mode}: ${formatScore(g.score)} points, ${g.missions.filter((m) => m.done).length}/${g.missions.length} missions, best multiplier x${bestMult}.`;
}

/* ------------------------------------------------------------------ */
/* Mastery, resume saves and custom tables                             */
/* ------------------------------------------------------------------ */

export type MasteryId = "boss" | "combo" | "score";

export const MASTERY_GOALS: { id: MasteryId; name: string; blurb: string }[] = [
  { id: "boss", name: "Boss Slayer", blurb: "Defeat the table boss." },
  { id: "combo", name: "Combo Master", blurb: "Reach a 12-hit combo." },
  { id: "score", name: "High Scorer", blurb: "Score 250,000 on this table." },
];

/** Table mastery goals earned by the finished run. Fixed tables only. */
export function masteryEarned(g: RunState): MasteryId[] {
  if (g.tableId === "endless" || g.tableId === "custom") return [];
  const earned: MasteryId[] = [];
  if (g.stats.bosses >= 1) earned.push("boss");
  if (g.stats.maxCombo >= 12) earned.push("combo");
  if (g.score >= 250000) earned.push("score");
  return earned;
}

/** Saves an Endless Flux run as text so a reload can restore it. */
export function encodeRun(g: RunState): string {
  return JSON.stringify({ v: 1, state: { ...g, sounds: [] } });
}

/** Restores a saved Endless Flux run in the paused state. Returns null for bad data. */
export function decodeRun(raw: string): RunState | null {
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; state?: Partial<RunState> } | null;
    const s = parsed?.state;
    if (!parsed || parsed.v !== 1 || !s) return null;
    if (s.mode !== "endless" || (s.status !== "playing" && s.status !== "paused")) return null;
    if (!s.table || s.table.id !== "endless" || !Array.isArray(s.balls) || !Array.isArray(s.missions)) return null;
    if (!Array.isArray(s.bumpers) || !Array.isArray(s.targets) || !s.spinner || !s.boss || !s.flippers) return null;
    if (typeof s.endlessSeed !== "number" || typeof s.round !== "number" || typeof s.score !== "number") return null;
    if (!Number.isFinite(s.endlessSeed) || !Number.isFinite(s.round) || !Number.isFinite(s.score)) return null;
    return {
      ...(s as RunState),
      status: "paused",
      sounds: [],
      acc: 0,
      plungerHeld: false,
      flippers: [
        { angle: s.flippers[0].angle, omega: 0, active: false },
        { angle: s.flippers[1].angle, omega: 0, active: false },
      ],
      geometry: tableGeometry(),
    };
  } catch {
    return null;
  }
}

export type CustomChoice = { name: string; bumper: number; target: number; spinner: number; palette: number };

export const CUSTOM_OPTIONS = {
  bumpers: BUMPER_FORMATIONS.map((f) => f.name),
  targets: TARGET_FORMATIONS.map((f) => f.name),
  spinners: SPINNER_SPOTS.map((s) => s.name),
  palettes: TABLES.map((t) => t.name),
};

export function normalizeCustomChoice(input: Partial<CustomChoice>): CustomChoice {
  const pick = (value: unknown, max: number): number => {
    const n = Number.isFinite(value) ? Math.floor(Number(value)) : 0;
    return clamp(n, 0, max - 1);
  };
  const name = (typeof input.name === "string" ? input.name : "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 24);
  return {
    name: name || "Custom Table",
    bumper: pick(input.bumper, BUMPER_FORMATIONS.length),
    target: pick(input.target, TARGET_FORMATIONS.length),
    spinner: pick(input.spinner, SPINNER_SPOTS.length),
    palette: pick(input.palette, PALETTE_POOL.length),
  };
}

export function buildCustomTable(input: Partial<CustomChoice>): TableDef {
  const choice = normalizeCustomChoice(input);
  const bumperFormation = BUMPER_FORMATIONS[choice.bumper];
  const targetFormation = TARGET_FORMATIONS[choice.target];
  const spinnerSpot = SPINNER_SPOTS[choice.spinner];
  return {
    id: "custom",
    name: choice.name,
    tagline: "Your own table layout.",
    feature: `${bumperFormation.name} bumpers, ${targetFormation.name.toLowerCase()} targets and a ${spinnerSpot.name} spinner.`,
    boss: BOSS_ORDER[choice.palette % BOSS_ORDER.length],
    palette: PALETTE_POOL[choice.palette],
    bumpers: bumperFormation.points.map((p) => ({ x: p[0], y: p[1] })),
    targets: targetFormation.points.map((p) => ({ x: p[0], y: p[1] })),
    spinner: { x: spinnerSpot.x, y: spinnerSpot.y },
    orbits: [
      { x: 285, y: 72 },
      { x: 94, y: 108 },
    ],
    core: { x: 185, y: 86 },
    missions: ENDLESS_MISSIONS.map((m) => ({ ...m })),
  };
}

/** Layout problems for a custom table choice. An empty list means it can be played. */
export function customTableIssues(input: Partial<CustomChoice>): string[] {
  return tableLayoutIssues(buildCustomTable(input));
}

export function encodeCustomChoice(input: Partial<CustomChoice>): string {
  const choice = normalizeCustomChoice(input);
  return `FB1-${choice.bumper}-${choice.target}-${choice.spinner}-${choice.palette}-${encodeURIComponent(choice.name)}`;
}

export function decodeCustomChoice(code: string): CustomChoice | null {
  const match = /^FB1-(\d+)-(\d+)-(\d+)-(\d+)-(.{1,120})$/.exec(code.trim());
  if (!match) return null;
  const bumper = Number(match[1]);
  const target = Number(match[2]);
  const spinner = Number(match[3]);
  const palette = Number(match[4]);
  if (bumper >= BUMPER_FORMATIONS.length || target >= TARGET_FORMATIONS.length) return null;
  if (spinner >= SPINNER_SPOTS.length || palette >= PALETTE_POOL.length) return null;
  let name = "";
  try {
    name = decodeURIComponent(match[5]);
  } catch {
    return null;
  }
  const choice = normalizeCustomChoice({ name, bumper, target, spinner, palette });
  if (name.trim().length === 0) return null;
  return choice;
}
