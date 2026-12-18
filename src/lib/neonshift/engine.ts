/**
 * Neon Shift — The Maze Protocol.
 * Pure game rules: seeded maze generation, movement, enemy AI, powers, scoring,
 * modes, upgrades and save data. No browser code lives in this file, so every
 * rule can be tested with Node.
 */

export const COLS = 23;
export const ROWS = 21;
export const TILE = 32;
export const VIEW_W = COLS * TILE;
export const VIEW_H = ROWS * TILE;
export const TUNNEL_ROW = 9;
export const CAMPAIGN_LEVELS = 100;
export const BOSS_LEVELS_EVERY = 10;

export type Dir = "up" | "down" | "left" | "right";
export type Mode = "classic" | "endless" | "daily" | "time";
export type MazePattern = "classic" | "circle" | "cluster";
export type FruitKind = "cherry" | "strawberry" | "orange" | "apple" | "melon" | "grape";
export type Point = { x: number; y: number };
export type EnemyKind = "hunter" | "scanner" | "infector" | "phantom" | "roller" | "overlord";
export type PowerId =
  | "phase"
  | "freeze"
  | "magnet"
  | "dash"
  | "cloak"
  | "replicator"
  | "emp"
  | "rewind"
  | "overdrive";
export type Status = "ready" | "playing" | "paused" | "level-clear" | "game-over" | "victory";
export type UpgradeId = "speed" | "duration" | "magnet" | "shield" | "cooldown" | "bonus";
export type Upgrades = Record<UpgradeId, number>;

export type GameEvent = {
  id: "double" | "golden" | "swarm" | "redalert" | "rain";
  name: string;
  desc: string;
};

export type World = {
  index: number;
  name: string;
  theme: string;
  rule: string;
  wall: string;
  wallCore: string;
  dot: string;
  accent: string;
  bg: string;
  bg2: string;
};

export type Skin = {
  id: string;
  name: string;
  desc: string;
  cost: number;
  body: string;
  glow: string;
  trail: string;
};

export type UpgradeDef = {
  id: UpgradeId;
  name: string;
  desc: string;
  max: number;
  costs: number[];
};

export const DELTA: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const DIRS: Dir[] = ["up", "left", "down", "right"];

export const OPPOSITE: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export const WORLDS: World[] = [
  {
    index: 0,
    name: "Neon District",
    theme: "Retro futuristic city",
    rule: "No special rule. A clean maze to learn in.",
    wall: "#22d3ee",
    wallCore: "#cffafe",
    dot: "#67e8f9",
    accent: "#f472b6",
    bg: "#040716",
    bg2: "#0b1530",
  },
  {
    index: 1,
    name: "Cyber Core",
    theme: "Digital mainframe",
    rule: "Enemies move 6% faster.",
    wall: "#38bdf8",
    wallCore: "#e0f2fe",
    dot: "#7dd3fc",
    accent: "#818cf8",
    bg: "#05102a",
    bg2: "#0a1b3a",
  },
  {
    index: 2,
    name: "Toxic Grid",
    theme: "Corrupted laboratory",
    rule: "Infector corruption lasts longer and holds more zones.",
    wall: "#4ade80",
    wallCore: "#dcfce7",
    dot: "#86efac",
    accent: "#facc15",
    bg: "#03130b",
    bg2: "#0a1f12",
  },
  {
    index: 3,
    name: "Frost Sector",
    theme: "Frozen network",
    rule: "Icy floors make VEX 6% faster.",
    wall: "#7dd3fc",
    wallCore: "#f0f9ff",
    dot: "#bae6fd",
    accent: "#e879f9",
    bg: "#061421",
    bg2: "#0c2233",
  },
  {
    index: 4,
    name: "Shadow Network",
    theme: "Dark digital realm",
    rule: "Fog hides the maze away from VEX. Phantoms stay hidden longer.",
    wall: "#a78bfa",
    wallCore: "#ede9fe",
    dot: "#c4b5fd",
    accent: "#f472b6",
    bg: "#070515",
    bg2: "#140b2e",
  },
  {
    index: 5,
    name: "Quantum City",
    theme: "Distorted reality",
    rule: "Quantum gates warp VEX across the maze.",
    wall: "#2dd4bf",
    wallCore: "#ccfbf1",
    dot: "#5eead4",
    accent: "#f472b6",
    bg: "#050b1c",
    bg2: "#101a33",
  },
  {
    index: 6,
    name: "Bio Circuit",
    theme: "Living machine",
    rule: "Corruption spreads wider here, and one extra data core is hidden.",
    wall: "#86efac",
    wallCore: "#f0fdf4",
    dot: "#bbf7d0",
    accent: "#fbbf24",
    bg: "#07140c",
    bg2: "#112415",
  },
  {
    index: 7,
    name: "Machine Wasteland",
    theme: "Industrial ruins",
    rule: "An extra Roller patrols every sector.",
    wall: "#fb923c",
    wallCore: "#ffedd5",
    dot: "#fdba74",
    accent: "#f87171",
    bg: "#140c04",
    bg2: "#28170a",
  },
  {
    index: 8,
    name: "Zero Space",
    theme: "Abstract void",
    rule: "Low gravity speeds VEX up 10% and enemies up 6%.",
    wall: "#818cf8",
    wallCore: "#e0e7ff",
    dot: "#a5b4fc",
    accent: "#22d3ee",
    bg: "#03040f",
    bg2: "#0c0d28",
  },
  {
    index: 9,
    name: "The Null Zone",
    theme: "AI-controlled dimension",
    rule: "Enemies are 8% faster and bosses bring an extra Hunter.",
    wall: "#f87171",
    wallCore: "#fee2e2",
    dot: "#fca5a5",
    accent: "#fb7185",
    bg: "#12040b",
    bg2: "#260814",
  },
];

export const MODE_INFO: Record<Mode, { name: string; short: string; desc: string }> = {
  classic: {
    name: "Classic Run",
    short: "Classic",
    desc: "Clear 100 sectors across 10 worlds. A boss waits every 10th sector.",
  },
  endless: {
    name: "Infinite Shift",
    short: "Infinite",
    desc: "Random sectors forever. Every sector gets faster and adds new threats.",
  },
  daily: {
    name: "Daily Protocol",
    short: "Daily",
    desc: "One shared seeded sector for everyone today. Chase the daily best.",
  },
  time: {
    name: "Time Attack",
    short: "Time attack",
    desc: "Start with 100 seconds. Each sector you clear adds 30 seconds.",
  },
};

export const ENEMY_INFO: Record<EnemyKind, { name: string; desc: string; color: string }> = {
  hunter: { name: "Hunter", desc: "Chases you by the shortest path.", color: "#fb7185" },
  scanner: { name: "Scanner", desc: "Predicts where you are going and cuts you off.", color: "#f472b6" },
  infector: {
    name: "Infector",
    desc: "Leaves corruption on the floor. It slows you until you clear it.",
    color: "#a3e635",
  },
  phantom: { name: "Phantom", desc: "Fades out, then appears near key pickups.", color: "#a78bfa" },
  roller: { name: "Roller", desc: "Runs fast and turns at random in corridors.", color: "#fb923c" },
  overlord: {
    name: "Overlord",
    desc: "Boss. Collect its three disruption cores to break its shield.",
    color: "#ef4444",
  },
};

export const POWER_INFO: Record<PowerId, { name: string; desc: string; glyph: string; color: string }> = {
  phase: { name: "Phase Shift", desc: "Pass through walls for 5 seconds.", glyph: "PH", color: "#22d3ee" },
  freeze: { name: "Time Freeze", desc: "Slow all enemies for 6 seconds.", glyph: "FZ", color: "#93c5fd" },
  magnet: { name: "Magnetic Field", desc: "Pull in nearby shards for 7 seconds.", glyph: "MG", color: "#f472b6" },
  dash: {
    name: "Quantum Dash",
    desc: "Blink forward through corridors and collect along the way.",
    glyph: "QD",
    color: "#a78bfa",
  },
  cloak: { name: "Cloak", desc: "Enemies lose track of you for 6 seconds.", glyph: "CL", color: "#c4b5fd" },
  replicator: { name: "Replicator", desc: "Send out a decoy that pulls enemies away.", glyph: "RP", color: "#34d399" },
  emp: { name: "EMP Burst", desc: "Stun every enemy near you and score 200 each.", glyph: "EM", color: "#fbbf24" },
  rewind: { name: "Rewind", desc: "Jump back to where you were a moment ago.", glyph: "RW", color: "#60a5fa" },
  overdrive: { name: "Overdrive", desc: "A huge speed boost for 5 seconds.", glyph: "OD", color: "#fb923c" },
};

export const MAZE_PATTERNS: MazePattern[] = ["classic", "circle", "cluster"];

export const PATTERN_INFO: Record<MazePattern, { name: string; desc: string }> = {
  classic: { name: "Neon loops", desc: "Open flowing corridors with loops and shortcuts." },
  circle: { name: "Circle rings", desc: "Round rings and radial gates around a central arena." },
  cluster: { name: "Linked clusters", desc: "Small mazes joined by bridges to a central hub." },
};

export const FRUIT_ORDER: FruitKind[] = ["cherry", "strawberry", "orange", "apple", "melon", "grape"];

export const FRUIT_INFO: Record<FruitKind, { name: string; points: number; color: string }> = {
  cherry: { name: "Cherry", points: 100, color: "#f87171" },
  strawberry: { name: "Strawberry", points: 300, color: "#fb7185" },
  orange: { name: "Orange", points: 500, color: "#fb923c" },
  apple: { name: "Apple", points: 700, color: "#ef4444" },
  melon: { name: "Melon", points: 1000, color: "#4ade80" },
  grape: { name: "Grape", points: 1500, color: "#a78bfa" },
};

export const POWER_IDS: PowerId[] = [
  "phase",
  "freeze",
  "magnet",
  "dash",
  "cloak",
  "replicator",
  "emp",
  "rewind",
  "overdrive",
];

export const UPGRADE_LIST: UpgradeDef[] = [
  { id: "speed", name: "Speed core", desc: "VEX moves 4% faster per level.", max: 3, costs: [1, 2, 3] },
  {
    id: "duration",
    name: "Power loop",
    desc: "Power-ups last 15% longer per level.",
    max: 3,
    costs: [1, 2, 2],
  },
  {
    id: "magnet",
    name: "Magnet coil",
    desc: "Magnetic Field pulls shards from 1 tile farther per level.",
    max: 3,
    costs: [1, 2, 3],
  },
  { id: "shield", name: "Shield bank", desc: "Gain one extra shield slot per level.", max: 2, costs: [2, 3] },
  {
    id: "cooldown",
    name: "Dash servo",
    desc: "Dash recharges 12% faster per level.",
    max: 3,
    costs: [1, 2, 2],
  },
  {
    id: "bonus",
    name: "Bonus scanner",
    desc: "Data cores and artifacts score 25% more per level.",
    max: 3,
    costs: [1, 2, 3],
  },
];

export const SKINS: Skin[] = [
  {
    id: "classic",
    name: "VEX Prime",
    desc: "The original gold runner.",
    cost: 0,
    body: "#ffe066",
    glow: "#f59e0b",
    trail: "#38bdf8",
  },
  {
    id: "chrome",
    name: "Chrome VEX",
    desc: "Polished silver shell.",
    cost: 6,
    body: "#e2e8f0",
    glow: "#38bdf8",
    trail: "#bae6fd",
  },
  {
    id: "plasma",
    name: "Plasma VEX",
    desc: "Hot pink plasma core.",
    cost: 14,
    body: "#f472b6",
    glow: "#ec4899",
    trail: "#f9a8d4",
  },
  {
    id: "shadow",
    name: "Shadow VEX",
    desc: "Quiet violet stalker.",
    cost: 28,
    body: "#a78bfa",
    glow: "#7c3aed",
    trail: "#c4b5fd",
  },
  {
    id: "holo",
    name: "Holographic VEX",
    desc: "Mint light projection.",
    cost: 45,
    body: "#5eead4",
    glow: "#2dd4bf",
    trail: "#99f6e4",
  },
  {
    id: "retro",
    name: "Retro Arcade VEX",
    desc: "Old-school amber cabinet.",
    cost: 70,
    body: "#fbbf24",
    glow: "#ef4444",
    trail: "#fde68a",
  },
];

export type Progress = {
  credits: number;
  upgradePoints: number;
  upgrades: Upgrades;
  maxLevel: number;
  campaignCleared: boolean;
  skin: string;
  ownedSkins: string[];
  bestClassic: number;
  bestInfinite: number;
  bestTime: number;
  dailyDate: string;
  dailyBest: number;
};

export type RunStats = {
  shards: number;
  dataCores: number;
  enemiesStunned: number;
  shieldsLost: number;
  terminals: number;
  artifacts: number;
  levelDataCores: number;
  levelShieldsLost: number;
  fruits: number;
};

export type CustomBoard = {
  slug: string;
  name: string;
  /** COLS * ROWS characters, row by row: "1" is wall, "0" is floor. */
  walls: string;
  start: Point;
  terminal: Point;
  powerCores: Point[];
  boss: boolean;
  background: string;
  note: string;
};

export type BoardCheck = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  floorCount: number;
  shardCount: number;
};

export type Maze = {
  cols: number;
  rows: number;
  level: number;
  seed: number;
  worldIndex: number;
  pattern: MazePattern;
  boardSlug?: string;
  boardName?: string;
  walls: Uint8Array;
  tunnelRow: number;
  start: Point;
  base: Point;
  homes: Point[];
  shardCells: number[];
  totalShards: number;
  powerCores: Point[];
  dataCores: Point[];
  bossCores: Point[];
  powerUps: { id: PowerId; pos: Point }[];
  portals: { a: Point; b: Point }[];
  terminal: Point;
  artifactPos: Point;
  boss: boolean;
  event: GameEvent | null;
  roster: EnemyKind[];
};

export type Player = {
  x: number;
  y: number;
  dir: Dir | null;
  desiredDir: Dir | null;
};

export type Enemy = {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  dir: Dir;
  homeIndex: number;
  releaseAt: number;
  respawnAt: number;
  stunUntil: number;
  cloakUntil: number;
  nextCloakAt: number;
  bossNextSummonAt: number;
  lastCell: number;
};

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl: number;
  life: number;
  color: string;
  size: number;
};

export type Floater = { x: number; y: number; text: string; ttl: number; life: number; color: string };

export type Ring = { x: number; y: number; r: number; max: number; ttl: number; life: number; color: string };

export type LastClear = {
  level: number;
  base: number;
  perfect: boolean;
  perfectBonus: number;
  timeBonus: number;
  total: number;
  boss: boolean;
  campaign: boolean;
};

export type Reward = {
  level: number;
  credits: number;
  points: number;
  perfect: boolean;
  boss: boolean;
  artifact: boolean;
};

export type RunState = {
  mode: Mode;
  seed: number;
  level: number;
  dailyDate: string | null;
  status: Status;
  started: boolean;
  maze: Maze;
  board: CustomBoard | null;
  fruit: { kind: FruitKind; x: number; y: number; until: number } | null;
  fruitNextAt: number;
  fruitIndex: number;
  score: number;
  shields: number;
  maxShields: number;
  combo: number;
  multiplier: number;
  maxMultiplier: number;
  elapsed: number;
  levelTime: number;
  timeLeft: number;
  upgrades: Upgrades;
  skin: string;
  player: Player;
  enemies: Enemy[];
  nextEnemyId: number;
  shardsLeft: Set<number>;
  totalShards: number;
  coresEaten: boolean[];
  dataEaten: boolean[];
  bossCoresEaten: boolean[];
  bossShield: number;
  bossMaxShield: number;
  bossDefeated: boolean;
  bossDrones: number;
  pickupsTaken: boolean[];
  terminalUsed: boolean;
  onTerminal: boolean;
  portalCooldown: number;
  artifact: "hidden" | "active" | "taken";
  event: GameEvent | null;
  ability: PowerId | null;
  overcharge: number;
  overchargeChain: number;
  freeze: number;
  phase: number;
  phaseExit: boolean;
  magnet: number;
  cloak: number;
  overdrive: number;
  slow: number;
  invuln: number;
  dashCooldown: number;
  dashTime: number;
  decoy: { x: number; y: number; dir: Dir; until: number } | null;
  corruption: { x: number; y: number; ttl: number }[];
  history: { x: number; y: number; at: number }[];
  stats: RunStats;
  lastClear: LastClear | null;
  lastReward: Reward | null;
  message: string;
  messageUntil: number;
  rngState: number;
  particles: Particle[];
  floaters: Floater[];
  rings: Ring[];
  shake: number;
  flash: number;
  sfx: string[];
};

export type RunInput = {
  mode: Mode;
  seed?: number;
  level?: number;
  dailyDate?: string | null;
  upgrades?: Partial<Upgrades>;
  skin?: string;
  timeLeft?: number;
  board?: CustomBoard | null;
};

export type SavedRun = {
  v: 1;
  mode: Mode;
  seed: number;
  level: number;
  dailyDate: string | null;
  score: number;
  shields: number;
  maxShields: number;
  combo: number;
  maxMultiplier: number;
  elapsed: number;
  timeLeft: number;
  upgrades: Upgrades;
  skin: string;
  shardsLeft: number[];
  coresEaten: boolean[];
  dataEaten: boolean[];
  bossCoresEaten: boolean[];
  pickupsTaken: boolean[];
  bossShield: number;
  bossDefeated: boolean;
  bossDrones: number;
  artifact: "hidden" | "active" | "taken";
  terminalUsed: boolean;
  ability: PowerId | null;
  stats: RunStats;
  rngState: number;
  savedAt: number;
};

export type SharedLink = {
  mode: Mode;
  seed: number;
  level: number;
  dailyDate: string | null;
  board: string | null;
};

export type HudEffect = { id: string; label: string; remaining: number; max: number; color: string };

export type HudState = {
  status: Status;
  mode: Mode;
  seed: number;
  level: number;
  worldIndex: number;
  patternName: string;
  patternDesc: string;
  boardName: string | null;
  boardSlug: string | null;
  fruit: { kind: FruitKind; name: string; points: number; remaining: number } | null;
  worldName: string;
  worldRule: string;
  worldLevel: number;
  score: number;
  shields: number;
  maxShields: number;
  combo: number;
  multiplier: number;
  comboProgress: number;
  maxMultiplier: number;
  shardsLeft: number;
  totalShards: number;
  dataLeft: number;
  dataTotal: number;
  coresLeft: number;
  boss: boolean;
  bossShield: number;
  bossCoresLeft: number;
  bossDefeated: boolean;
  ability: PowerId | null;
  effects: HudEffect[];
  dashCooldown: number;
  dashReady: boolean;
  onTerminal: boolean;
  terminalUsed: boolean;
  timeLeft: number;
  elapsed: number;
  dailyDate: string | null;
  event: GameEvent | null;
  stats: RunStats;
  lastClear: LastClear | null;
  lastReward: Reward | null;
  artifact: "hidden" | "active" | "taken";
  message: string;
  skin: string;
  campaign: boolean;
};

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

export function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rand(g: RunState): number {
  g.rngState = (g.rngState + 0x6d2b79f5) >>> 0;
  let t = g.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function hashText(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Local date as YYYY-MM-DD. */
export function todayString(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dailySeed(date: string): number {
  return hashText(`neon-shift-daily:${date}`) || 1;
}

/** Daily sectors come from the date and never land on a boss level. */
export function dailyLevelFor(date: string): number {
  let level = 1 + (dailySeed(date) % 39);
  if (level % BOSS_LEVELS_EVERY === 0) level += 1;
  return level;
}

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function worldForLevel(level: number): number {
  return Math.floor((Math.max(1, level) - 1) / 10) % WORLDS.length;
}

export function worldLevelFor(level: number): number {
  return ((Math.max(1, level) - 1) % 10) + 1;
}

export function defaultUpgrades(): Upgrades {
  return { speed: 0, duration: 0, magnet: 0, shield: 0, cooldown: 0, bonus: 0 };
}

export function sanitizeUpgrades(raw: unknown): Upgrades {
  const out = defaultUpgrades();
  if (!raw || typeof raw !== "object") return out;
  const data = raw as Record<string, unknown>;
  for (const def of UPGRADE_LIST) {
    const value = Number(data[def.id]);
    out[def.id] = Number.isFinite(value) ? clamp(Math.floor(value), 0, def.max) : 0;
  }
  return out;
}

export function upgradeCost(id: UpgradeId, current: number): number | null {
  const def = UPGRADE_LIST.find((item) => item.id === id);
  if (!def || current >= def.max) return null;
  return def.costs[current] ?? null;
}

export function skinById(id: string | null | undefined): Skin {
  return SKINS.find((skin) => skin.id === id) ?? SKINS[0];
}

export function defaultProgress(): Progress {
  return {
    credits: 0,
    upgradePoints: 0,
    upgrades: defaultUpgrades(),
    maxLevel: 1,
    campaignCleared: false,
    skin: "classic",
    ownedSkins: ["classic"],
    bestClassic: 0,
    bestInfinite: 0,
    bestTime: 0,
    dailyDate: "",
    dailyBest: 0,
  };
}

export function sanitizeProgress(raw: unknown): Progress {
  const out = defaultProgress();
  if (!raw || typeof raw !== "object") return out;
  const data = raw as Record<string, unknown>;
  const int = (value: unknown, low = 0, high = Number.MAX_SAFE_INTEGER) => {
    const n = Number(value);
    return Number.isFinite(n) ? clamp(Math.floor(n), low, high) : low;
  };
  out.credits = int(data.credits);
  out.upgradePoints = int(data.upgradePoints);
  out.upgrades = sanitizeUpgrades(data.upgrades);
  out.maxLevel = int(data.maxLevel, 1, CAMPAIGN_LEVELS);
  out.campaignCleared = Boolean(data.campaignCleared);
  const owned = Array.isArray(data.ownedSkins) ? data.ownedSkins.map(String) : [];
  out.ownedSkins = Array.from(new Set(["classic", ...owned.filter((id) => SKINS.some((s) => s.id === id))]));
  out.skin = out.ownedSkins.includes(String(data.skin)) ? String(data.skin) : "classic";
  out.bestClassic = int(data.bestClassic);
  out.bestInfinite = int(data.bestInfinite);
  out.bestTime = int(data.bestTime);
  out.dailyDate = typeof data.dailyDate === "string" ? data.dailyDate : "";
  out.dailyBest = int(data.dailyBest);
  return out;
}

/* ------------------------------------------------------------------ */
/* Links and sharing                                                   */
/* ------------------------------------------------------------------ */

export function boardLink(
  baseUrl: string,
  seed: number,
  level: number,
  mode: Mode,
  dailyDate: string | null = null,
  boardSlug: string | null = null
): string {
  const url = new URL(baseUrl);
  url.search = "";
  url.hash = "";
  if (mode === "daily") {
    url.searchParams.set("mode", "daily");
    url.searchParams.set("date", dailyDate || todayString());
    return url.toString();
  }
  url.searchParams.set("seed", String((seed >>> 0) || 1));
  url.searchParams.set("level", String(Math.max(1, Math.floor(level))));
  if (mode === "endless") url.searchParams.set("mode", "endless");
  if (mode === "time") url.searchParams.set("mode", "time");
  if (boardSlug) url.searchParams.set("board", boardSlug);
  return url.toString();
}

export function parseSharedLink(search: string, now = new Date()): SharedLink | null {
  const params = new URLSearchParams(search);
  const modeParam = params.get("mode");
  if (modeParam === "daily") {
    const raw = params.get("date") || params.get("daily");
    const date = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : todayString(now);
    return { mode: "daily", seed: dailySeed(date), level: dailyLevelFor(date), dailyDate: date, board: null };
  }
  const rawBoard = params.get("board");
  const board = rawBoard && /^[a-z0-9-]{1,60}$/.test(rawBoard) ? rawBoard : null;
  const rawSeed = Number(params.get("seed"));
  if (board && (!Number.isFinite(rawSeed) || rawSeed <= 0)) {
    return { mode: "classic", seed: 1, level: 1, dailyDate: null, board };
  }
  if (!Number.isFinite(rawSeed) || rawSeed <= 0) return null;
  const rawLevel = Number(params.get("level"));
  const seed = (Math.floor(rawSeed) >>> 0) || 1;
  const mode: Mode = modeParam === "endless" ? "endless" : modeParam === "time" ? "time" : "classic";
  let level = Number.isFinite(rawLevel) ? Math.floor(rawLevel) : 1;
  level = mode === "classic" ? clamp(level, 1, CAMPAIGN_LEVELS) : Math.max(1, level);
  return { mode, seed, level, dailyDate: null, board: board && mode === "classic" ? board : null };
}

export function shareResultText(input: {
  mode: Mode;
  dailyDate: string | null;
  score: number;
  level: number;
  maxMultiplier: number;
  dataCores: number;
  url: string;
}): string {
  const title =
    input.mode === "daily" && input.dailyDate
      ? `Neon Shift Daily ${input.dailyDate}`
      : input.mode === "endless"
        ? "Neon Shift Infinite Shift"
        : input.mode === "time"
          ? "Neon Shift Time Attack"
          : "Neon Shift Classic";
  const where = input.mode === "daily" ? `sector ${input.level}` : `sector ${input.level}`;
  return `${title}: ${input.score} points, ${where}, best combo x${input.maxMultiplier.toFixed(1)}, ${input.dataCores} data cores. Can you beat me? ${input.url}`;
}

/* ------------------------------------------------------------------ */
/* Maze generation                                                     */
/* ------------------------------------------------------------------ */

const EVENT_POOL: GameEvent[] = [
  { id: "double", name: "DOUBLE ENERGY", desc: "All pickups and shards score 2x this sector." },
  { id: "golden", name: "GOLDEN WINDOW", desc: "A rare artifact appears after 8 seconds." },
  { id: "swarm", name: "HUNTER SWARM", desc: "One extra Hunter joins this sector." },
  { id: "redalert", name: "RED ALERT", desc: "All enemies move 10% faster this sector." },
  { id: "rain", name: "DATA RAIN", desc: "Three extra data cores are hidden this sector." },
];

function shuffle<T>(list: T[], rng: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const cellOf = (x: number, y: number): number => y * COLS + x;
const inHouse = (x: number, y: number): boolean => x >= 10 && x <= 12 && y >= 10 && y <= 12;

function normalizeCell(x: number, y: number): Point | null {
  if (y < 0 || y >= ROWS) return null;
  let nx = x;
  if (nx < 0 || nx >= COLS) {
    if (y !== TUNNEL_ROW) return null;
    nx = ((nx % COLS) + COLS) % COLS;
  }
  return { x: nx, y };
}

export function isFloor(maze: Maze, x: number, y: number): boolean {
  const cell = normalizeCell(x, y);
  if (!cell) return false;
  return maze.walls[cell.y * COLS + cell.x] === 0;
}

/** The open neighbor in one direction, or null for a wall or the edge. */
export function neighborCell(maze: Maze, x: number, y: number, dir: Dir): Point | null {
  const d = DELTA[dir];
  const cell = normalizeCell(x + d.x, y + d.y);
  if (!cell) return null;
  if (maze.walls[cell.y * COLS + cell.x] !== 0) return null;
  return cell;
}

function chooseSpread(
  pool: Point[],
  count: number,
  rng: () => number,
  anchors: Point[],
  taken: Set<number>
): Point[] {
  const chosen: Point[] = [];
  for (let n = 0; n < count; n++) {
    const shuffled = shuffle(pool.slice(), rng);
    let best: Point | null = null;
    let bestScore = -1;
    for (const point of shuffled) {
      const key = cellOf(point.x, point.y);
      if (taken.has(key)) continue;
      let near = Infinity;
      for (const anchor of anchors) {
        const dist = Math.abs(anchor.x - point.x) + Math.abs(anchor.y - point.y);
        if (dist < near) near = dist;
      }
      for (const anchor of chosen) {
        const dist = Math.abs(anchor.x - point.x) + Math.abs(anchor.y - point.y);
        if (dist < near) near = dist;
      }
      if (near > bestScore) {
        bestScore = near;
        best = point;
      }
    }
    if (!best) break;
    chosen.push(best);
    taken.add(cellOf(best.x, best.y));
  }
  return chosen;
}

function baseRoster(level: number, worldIndex: number, boss: boolean): EnemyKind[] {
  if (boss) {
    const list: EnemyKind[] = ["overlord", "hunter", "scanner"];
    if (worldIndex >= 2) list.push("roller");
    if (worldIndex >= 4) list.push("phantom");
    if (worldIndex === 9) list.push("hunter");
    return list.slice(0, 7);
  }
  let list: EnemyKind[];
  if (level <= 1) list = ["hunter"];
  else if (level === 2) list = ["hunter", "scanner"];
  else if (level === 3) list = ["hunter", "scanner", "roller"];
  else if (level === 4) list = ["hunter", "scanner", "roller", "infector"];
  else list = ["hunter", "scanner", "roller", "infector", "phantom"];
  if (worldIndex >= 7) list.push("roller");
  return list.slice(0, 6);
}

export function patternForLevel(level: number): MazePattern {
  const index = (Math.max(1, Math.floor(level)) - 1) % MAZE_PATTERNS.length;
  return MAZE_PATTERNS[index];
}

export function slugifyBoardName(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "board"
  );
}

function pointInBounds(p: Point): boolean {
  return (
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    p.x >= 0 &&
    p.x < COLS &&
    p.y >= 0 &&
    p.y < ROWS
  );
}

function wallsFromString(text: string): Uint8Array | null {
  if (typeof text !== "string" || text.length !== COLS * ROWS) return null;
  const walls = new Uint8Array(COLS * ROWS);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "0") walls[i] = 0;
    else if (ch === "1") walls[i] = 1;
    else return null;
  }
  return walls;
}

export function sanitizeBoard(raw: unknown): CustomBoard | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  const name = String(data.name ?? "").trim().slice(0, 80) || "Custom board";
  const rawSlug = String(data.slug ?? "").trim().toLowerCase();
  const slug = /^[a-z0-9-]{1,60}$/.test(rawSlug) ? rawSlug : slugifyBoardName(name);
  let text = typeof data.walls === "string" ? data.walls : "";
  if (text.length !== COLS * ROWS && Array.isArray(data.walls)) {
    text = (data.walls as unknown[])
      .slice(0, COLS * ROWS)
      .map((value) => (Number(value) === 0 ? "0" : "1"))
      .join("");
  }
  if (!wallsFromString(text)) return null;
  const readPoint = (value: unknown, fallback: Point): Point => {
    if (!value || typeof value !== "object") return { ...fallback };
    const record = value as Record<string, unknown>;
    const x = Number(record.x);
    const y = Number(record.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { ...fallback };
    return {
      x: clamp(Math.round(x), 0, COLS - 1),
      y: clamp(Math.round(y), 0, ROWS - 1),
    };
  };
  const start = readPoint(data.start, { x: 11, y: 17 });
  const terminal = readPoint(data.terminal, { x: 11, y: 1 });
  const powerCores: Point[] = [];
  if (Array.isArray(data.powerCores)) {
    for (const item of data.powerCores) {
      if (powerCores.length >= 4) break;
      const p = readPoint(item, start);
      if (p.x === start.x && p.y === start.y) continue;
      if (powerCores.some((q) => q.x === p.x && q.y === p.y)) continue;
      powerCores.push(p);
    }
  }
  return {
    slug,
    name,
    walls: text,
    start,
    terminal,
    powerCores,
    boss: Boolean(data.boss),
    background: typeof data.background === "string" ? data.background.slice(0, 600) : "",
    note: typeof data.note === "string" ? data.note.slice(0, 300) : "",
  };
}

/** Checks that a drawn or loaded board can be played. */
export function checkBoard(board: CustomBoard): BoardCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  const walls = wallsFromString(board.walls);
  if (!walls) {
    return {
      ok: false,
      errors: ["The board grid is damaged. Load it again or draw a new one."],
      warnings,
      floorCount: 0,
      shardCount: 0,
    };
  }
  const floorAt = (x: number, y: number): boolean =>
    x >= 0 && x < COLS && y >= 0 && y < ROWS && walls[y * COLS + x] === 0;
  if (!floorAt(board.start.x, board.start.y)) errors.push("Put the start on a floor tile.");
  if (!floorAt(board.terminal.x, board.terminal.y)) errors.push("Put the terminal on a floor tile.");
  if (board.start.x === board.terminal.x && board.start.y === board.terminal.y) {
    errors.push("The start and the terminal need different tiles.");
  }
  let floorCount = 0;
  for (let i = 0; i < walls.length; i++) if (walls[i] === 0) floorCount++;
  if (floorCount < 50) errors.push("Add more floor tiles. A board needs at least 50.");

  const seenCores = new Set<number>();
  for (const core of board.powerCores) {
    if (!floorAt(core.x, core.y)) {
      errors.push("Every power pellet must sit on a floor tile.");
      break;
    }
    const key = core.y * COLS + core.x;
    if (seenCores.has(key)) {
      errors.push("Two power pellets share a tile.");
      break;
    }
    seenCores.add(key);
    if (key === board.start.y * COLS + board.start.x) {
      errors.push("Move the power pellets off the start tile.");
      break;
    }
  }
  if (board.powerCores.length === 0) warnings.push("Add 2 to 4 power pellets for the arcade feel.");

  if (floorAt(board.start.x, board.start.y)) {
    const reached = new Uint8Array(COLS * ROWS);
    const queue: number[] = [board.start.y * COLS + board.start.x];
    reached[queue[0]] = 1;
    let head = 0;
    while (head < queue.length) {
      const key = queue[head++];
      const cx = key % COLS;
      const cy = Math.floor(key / COLS);
      const neighbors: [number, number][] = [
        [cx, cy - 1],
        [cx, cy + 1],
        [cx - 1, cy],
        [cx + 1, cy],
      ];
      if (cy === TUNNEL_ROW) {
        neighbors.push([(cx + COLS - 1) % COLS, cy], [(cx + 1) % COLS, cy]);
      }
      for (const [nx, ny] of neighbors) {
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
        const nk = ny * COLS + nx;
        if (reached[nk] || walls[nk] !== 0) continue;
        reached[nk] = 1;
        queue.push(nk);
      }
    }
    let count = 0;
    for (let i = 0; i < reached.length; i++) if (reached[i]) count++;
    if (count < floorCount) errors.push("Some floor tiles are cut off. Join every floor area to the start.");
  }

  const shardCount = Math.max(
    0,
    floorCount - 12 - board.powerCores.length - (board.boss ? 3 : 0)
  );
  if (shardCount < 30 && errors.length === 0) {
    errors.push("Add more open floor. The board needs at least 30 shard tiles.");
  }
  return { ok: errors.length === 0, errors, warnings, floorCount, shardCount };
}

function nearestOpenInWalls(
  walls: Uint8Array,
  x: number,
  y: number,
  avoid?: (c: number, r: number) => boolean
): Point {
  const sx = clamp(Math.round(x), 0, COLS - 1);
  const sy = clamp(Math.round(y), 0, ROWS - 1);
  for (let radius = 0; radius <= COLS + ROWS; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      const rest = radius - Math.abs(dy);
      const dxs = rest === 0 ? [0] : [-rest, rest];
      for (const dx of dxs) {
        const nx = sx + dx;
        const ny = sy + dy;
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
        if (walls[ny * COLS + nx] !== 0) continue;
        if (avoid && avoid(nx, ny)) continue;
        return { x: nx, y: ny };
      }
    }
  }
  return { x: sx, y: sy };
}

/** Joins every floor area to the floor area that holds the anchor cell. */
function connectComponents(walls: Uint8Array, anchorKey: number): void {
  for (let guard = 0; guard < 60; guard++) {
    const label = new Int16Array(COLS * ROWS).fill(-1);
    let nextLabel = 0;
    const cellsByLabel: number[][] = [];
    for (let key = 0; key < COLS * ROWS; key++) {
      if (walls[key] !== 0 || label[key] !== -1) continue;
      const labelId = nextLabel++;
      const list: number[] = [key];
      label[key] = labelId;
      let head = 0;
      while (head < list.length) {
        const cur = list[head++];
        const cx = cur % COLS;
        const cy = Math.floor(cur / COLS);
        const around: [number, number][] = [
          [cx, cy - 1],
          [cx, cy + 1],
          [cx - 1, cy],
          [cx + 1, cy],
        ];
        for (const [nx, ny] of around) {
          if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
          const nk = ny * COLS + nx;
          if (walls[nk] !== 0 || label[nk] !== -1) continue;
          label[nk] = labelId;
          list.push(nk);
        }
      }
      cellsByLabel.push(list);
    }
    const mainLabel = label[anchorKey];
    if (mainLabel < 0) return;
    let otherLabel = -1;
    for (let i = 0; i < nextLabel; i++) {
      if (i !== mainLabel && cellsByLabel[i].length > 0) {
        otherLabel = i;
        break;
      }
    }
    if (otherLabel < 0) return;
    const mainCells = cellsByLabel[mainLabel];
    const otherCells = cellsByLabel[otherLabel];
    let bestA = mainCells[0];
    let bestB = otherCells[0];
    let bestDist = Infinity;
    for (const a of otherCells) {
      const ax = a % COLS;
      const ay = Math.floor(a / COLS);
      for (const b of mainCells) {
        const bx = b % COLS;
        const by = Math.floor(b / COLS);
        const dist = Math.abs(ax - bx) + Math.abs(ay - by);
        if (dist < bestDist) {
          bestDist = dist;
          bestA = a;
          bestB = b;
        }
      }
    }
    const ax = bestA % COLS;
    const ay = Math.floor(bestA / COLS);
    const bx = bestB % COLS;
    const by = Math.floor(bestB / COLS);
    for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) walls[ay * COLS + x] = 0;
    for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) walls[y * COLS + bx] = 0;
  }
}

function buildClassicWalls(walls: Uint8Array, rng: () => number): Point {
  walls.fill(0);
  const inside = (c: number, r: number): boolean => c >= 0 && c < COLS && r >= 0 && r < ROWS;
  const isWall = (c: number, r: number): boolean => inside(c, r) && walls[r * COLS + c] === 1;

  // Outer frame with open tunnel ends.
  for (let c = 0; c < COLS; c++) {
    walls[c] = 1;
    walls[(ROWS - 1) * COLS + c] = 1;
  }
  for (let r = 0; r < ROWS; r++) {
    walls[r * COLS] = 1;
    walls[r * COLS + COLS - 1] = 1;
  }
  walls[TUNNEL_ROW * COLS] = 0;
  walls[TUNNEL_ROW * COLS + COLS - 1] = 0;

  const protectedCell = (c: number, r: number): boolean => {
    if (c < 2 || c > COLS - 3 || r < 2 || r > ROWS - 3) return true;
    if (r === TUNNEL_ROW) return true;
    if (c >= 9 && c <= 13 && r >= 9 && r <= 13) return true;
    // Keep a clear lane from the base to the start and along the start row.
    if (c >= 10 && c <= 12 && r >= 9 && r <= 18) return true;
    if (r === 17) return true;
    return false;
  };
  const addsBlock = (c: number, r: number): boolean => {
    for (let oy = -1; oy <= 0; oy++) {
      for (let ox = -1; ox <= 0; ox++) {
        let all = true;
        for (let dy = 0; dy <= 1 && all; dy++) {
          for (let dx = 0; dx <= 1; dx++) {
            const cc = c + ox + dx;
            const rr = r + oy + dy;
            const filled = (cc === c && rr === r) || isWall(cc, rr);
            if (!filled) {
              all = false;
              break;
            }
          }
        }
        if (all) return true;
      }
    }
    return false;
  };
  const canPlace = (c: number, r: number): boolean =>
    !protectedCell(c, r) && !isWall(c, r) && !addsBlock(c, r);

  // Flowing wall ribbons: short walks that turn often and never stack into blocks.
  const dirs: [number, number][] = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  let ribbons = 0;
  let attempts = 0;
  while (ribbons < 16 && attempts++ < 400) {
    let c = 2 + Math.floor(rng() * (COLS - 4));
    let r = 2 + Math.floor(rng() * (ROWS - 4));
    if (!canPlace(c, r)) continue;
    let dir = Math.floor(rng() * 4);
    const length = 6 + Math.floor(rng() * 9);
    let placed = 0;
    const placedCells: number[] = [];
    walls[r * COLS + c] = 1;
    placedCells.push(r * COLS + c);
    placed++;
    for (let i = 1; i < length; i++) {
      if (rng() < 0.45) dir = (dir + (rng() < 0.5 ? 1 : 3)) % 4;
      let [dx, dy] = dirs[dir];
      let nc = c + dx;
      let nr = r + dy;
      if (!canPlace(nc, nr)) {
        const alt = (dir + (rng() < 0.5 ? 1 : 3)) % 4;
        [dx, dy] = dirs[alt];
        nc = c + dx;
        nr = r + dy;
        if (!canPlace(nc, nr)) break;
        dir = alt;
      }
      c = nc;
      r = nr;
      walls[r * COLS + c] = 1;
      placedCells.push(r * COLS + c);
      placed++;
    }
    if (placed >= 5) {
      ribbons++;
    } else {
      // Remove tiny stubs so no lone wall dots are left behind.
      for (const key of placedCells) walls[key] = 0;
    }
  }

  // Keep the base room, the tunnel row and the start clear.
  for (let r = 10; r <= 12; r++) {
    for (let c = 10; c <= 12; c++) walls[r * COLS + c] = 0;
  }
  for (let c = 0; c < COLS; c++) {
    walls[TUNNEL_ROW * COLS + c] = 0;
    walls[17 * COLS + c] = 0;
  }
  const start: Point = { x: 11, y: 17 };
  walls[start.y * COLS + start.x] = 0;
  connectComponents(walls, cellOf(11, 11));
  return start;
}

function buildCircleWalls(walls: Uint8Array, rng: () => number): Point {
  const cx = 11;
  const cy = 10;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const rad = Math.hypot(c - cx, r - cy);
      const inside = rad <= 10.45;
      const ringWall = (rad >= 3.7 && rad <= 4.75) || (rad >= 6.8 && rad <= 7.85);
      walls[r * COLS + c] = inside && !ringWall ? 0 : 1;
    }
  }
  const carveRay = (angle: number, from: number, to: number) => {
    for (let t = from; t <= to; t += 0.3) {
      const x = Math.round(cx + Math.cos(angle) * t);
      const y = Math.round(cy + Math.sin(angle) * t);
      if (x >= 0 && x < COLS && y >= 0 && y < ROWS) walls[y * COLS + x] = 0;
    }
  };
  const offset = rng() * Math.PI * 2;
  for (let i = 0; i < 3; i++) carveRay(offset + (i * Math.PI * 2) / 3, 2.6, 5.6);
  for (let i = 0; i < 4; i++) carveRay(offset + Math.PI / 4 + (i * Math.PI) / 2, 5.8, 10.6);
  // Keep a gate near the tunnel row on each side so the warp connects to the inner rings.
  carveRay(Math.PI - 0.16, 5.8, 10.6);
  carveRay(-0.16, 5.8, 10.6);
  // Round central arena and base room.
  for (let r = 10; r <= 12; r++) {
    for (let c = 10; c <= 12; c++) walls[r * COLS + c] = 0;
  }
  // Tunnel stubs.
  walls[TUNNEL_ROW * COLS] = 0;
  walls[TUNNEL_ROW * COLS + COLS - 1] = 0;
  connectComponents(walls, cellOf(11, 11));
  const start = nearestOpenInWalls(walls, 11, 17, (c, r) => c >= 10 && c <= 12 && r >= 10 && r <= 12);
  return start;
}

function carveMiniMaze(
  walls: Uint8Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rng: () => number
): void {
  for (let r = y0; r <= y1; r++) {
    for (let c = x0; c <= x1; c++) walls[r * COLS + c] = 1;
  }
  const xs: number[] = [];
  const ys: number[] = [];
  for (let c = x0; c <= x1; c += 2) xs.push(c);
  for (let r = y0 + 1; r <= y1; r += 2) ys.push(r);
  if (xs.length === 0 || ys.length === 0) return;
  const indexOf = (ix: number, iy: number) => iy * xs.length + ix;
  const visited = new Uint8Array(xs.length * ys.length);
  const openNode = (ix: number, iy: number) => {
    walls[ys[iy] * COLS + xs[ix]] = 0;
  };
  const stack: [number, number][] = [[0, 0]];
  visited[indexOf(0, 0)] = 1;
  openNode(0, 0);
  const steps: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (stack.length > 0) {
    const [ix, iy] = stack[stack.length - 1];
    const options: [number, number][] = [];
    for (const [dx, dy] of steps) {
      const nx = ix + dx;
      const ny = iy + dy;
      if (nx < 0 || nx >= xs.length || ny < 0 || ny >= ys.length) continue;
      if (visited[indexOf(nx, ny)]) continue;
      options.push([nx, ny]);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [nx, ny] = options[Math.floor(rng() * options.length)];
    visited[indexOf(nx, ny)] = 1;
    openNode(nx, ny);
    walls[((ys[iy] + ys[ny]) / 2) * COLS + (xs[ix] + xs[nx]) / 2] = 0;
    stack.push([nx, ny]);
  }
  // Loops make the small maze less blocky.
  for (let iy = 0; iy < ys.length; iy++) {
    for (let ix = 0; ix < xs.length; ix++) {
      openNode(ix, iy);
      if (ix + 1 < xs.length && rng() < 0.5) {
        walls[ys[iy] * COLS + (xs[ix] + xs[ix + 1]) / 2] = 0;
      }
      if (iy + 1 < ys.length && rng() < 0.5) {
        walls[((ys[iy] + ys[iy + 1]) / 2) * COLS + xs[ix]] = 0;
      }
      // Small 2x2 plazas.
      if (ix + 1 < xs.length && iy + 1 < ys.length && rng() < 0.22) {
        const px0 = xs[ix];
        const py0 = ys[iy];
        if (px0 + 1 <= x1 && py0 + 1 <= y1) {
          walls[py0 * COLS + px0 + 1] = 0;
          walls[(py0 + 1) * COLS + px0] = 0;
          walls[(py0 + 1) * COLS + px0 + 1] = 0;
        }
      }
    }
  }
}

function buildClusterWalls(walls: Uint8Array, rng: () => number): Point {
  carveMiniMaze(walls, 1, 1, 9, 8, rng);
  carveMiniMaze(walls, 13, 1, 21, 8, rng);
  carveMiniMaze(walls, 1, 12, 9, 19, rng);
  carveMiniMaze(walls, 13, 12, 21, 19, rng);
  // Round central hub with the base room open.
  for (let r = 8; r <= 14; r++) {
    for (let c = 8; c <= 14; c++) {
      const dx = c - 11;
      const dy = r - 11;
      if (dx * dx + dy * dy <= 6.9) walls[r * COLS + c] = 0;
    }
  }
  for (let r = 10; r <= 12; r++) {
    for (let c = 10; c <= 12; c++) walls[r * COLS + c] = 0;
  }
  // Tunnel stubs on the left and right edges.
  walls[TUNNEL_ROW * COLS] = 0;
  walls[TUNNEL_ROW * COLS + COLS - 1] = 0;
  connectComponents(walls, cellOf(11, 11));
  const start = nearestOpenInWalls(walls, 11, 17, (c, r) => c >= 10 && c <= 12 && r >= 10 && r <= 12);
  return start;
}

function finishMaze(
  level: number,
  seed: number,
  mode: Mode,
  worldIndex: number,
  boss: boolean,
  walls: Uint8Array,
  start: Point,
  pattern: MazePattern,
  rng: () => number
): Maze {
  const safeLevel = Math.max(1, Math.floor(level));

  // Event for this board.
  let event: GameEvent | null = null;
  if (safeLevel >= 2 && !boss && rng() < 0.5) {
    event = EVENT_POOL[Math.floor(rng() * EVENT_POOL.length)];
  }

  // Floor cells that can hold something.
  const pool: Point[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (walls[r * COLS + c] !== 0) continue;
      if (inHouse(c, r)) continue;
      if (c === start.x && r === start.y) continue;
      if (c === 0 || c === COLS - 1) continue;
      pool.push({ x: c, y: r });
    }
  }
  const taken = new Set<number>([cellOf(start.x, start.y)]);
  const powerCores = chooseSpread(pool, 4, rng, [start], taken);
  const dataCount = 3 + (worldIndex === 6 ? 1 : 0) + (event?.id === "rain" ? 3 : 0);
  const dataCores = chooseSpread(pool, dataCount, rng, [start, ...powerCores], taken);
  const bossCores = boss ? chooseSpread(pool, 3, rng, [start, ...powerCores, ...dataCores], taken) : [];
  const portals: { a: Point; b: Point }[] = [];
  if (worldIndex === 5) {
    const gates = chooseSpread(pool, 4, rng, [start, ...powerCores, ...dataCores], taken);
    if (gates.length === 4) {
      portals.push({ a: gates[0], b: gates[3] });
      portals.push({ a: gates[1], b: gates[2] });
    }
  }
  const pickupCount = safeLevel >= 3 ? 3 : 2;
  const ids = shuffle(POWER_IDS.slice(), rng).slice(0, pickupCount);
  const powerUps: { id: PowerId; pos: Point }[] = [];
  for (const id of ids) {
    const free = pool.filter((p) => !taken.has(cellOf(p.x, p.y)));
    if (free.length === 0) break;
    const pick = free[Math.floor(rng() * free.length)];
    taken.add(cellOf(pick.x, pick.y));
    powerUps.push({ id, pos: pick });
  }
  const artifactPos = chooseSpread(pool, 1, rng, [start, ...powerCores, ...dataCores], taken)[0] ?? { ...start };
  // Terminal sits at a quiet dead end when one is free.
  const deadEnds = pool.filter((p) => {
    if (taken.has(cellOf(p.x, p.y))) return false;
    let exits = 0;
    for (const dir of DIRS) {
      const d = DELTA[dir];
      const nx = p.x + d.x;
      const ny = p.y + d.y;
      if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && walls[ny * COLS + nx] === 0) exits++;
    }
    return exits === 1;
  });
  let terminal: Point = artifactPos;
  if (deadEnds.length > 0) {
    const sorted = deadEnds.slice().sort((a, b) => {
      const da = Math.abs(a.x - start.x) + Math.abs(a.y - start.y);
      const db = Math.abs(b.x - start.x) + Math.abs(b.y - start.y);
      return db - da;
    });
    terminal = sorted[0];
  } else {
    const free = pool.filter((p) => !taken.has(cellOf(p.x, p.y)));
    if (free.length > 0) terminal = free[Math.floor(rng() * free.length)];
  }
  taken.add(cellOf(terminal.x, terminal.y));

  // Shards fill every other corridor tile.
  const blocked = new Set<number>(taken);
  for (let r = 10; r <= 12; r++) {
    for (let c = 10; c <= 12; c++) blocked.add(cellOf(c, r));
  }
  blocked.add(cellOf(start.x, start.y));
  const shardCells: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const key = cellOf(c, r);
      if (walls[key] !== 0) continue;
      if (blocked.has(key)) continue;
      shardCells.push(key);
    }
  }

  // Enemy roster for this sector.
  const roster = baseRoster(safeLevel, worldIndex, boss);
  if (event?.id === "swarm" && !boss && roster.length < 7) roster.push("hunter");

  const homes: Point[] = [
    { x: 11, y: 11 },
    { x: 10, y: 10 },
    { x: 12, y: 10 },
    { x: 10, y: 12 },
    { x: 12, y: 12 },
    { x: 11, y: 10 },
    { x: 10, y: 11 },
    { x: 12, y: 11 },
    { x: 11, y: 12 },
  ];

  return {
    cols: COLS,
    rows: ROWS,
    level: safeLevel,
    seed: seed >>> 0,
    worldIndex,
    pattern,
    walls,
    tunnelRow: TUNNEL_ROW,
    start,
    base: { x: 11, y: 11 },
    homes,
    shardCells,
    totalShards: shardCells.length,
    powerCores,
    dataCores,
    bossCores,
    powerUps,
    portals,
    terminal,
    artifactPos,
    boss,
    event,
    roster,
  };
}

export function generateMazeWithPattern(
  level: number,
  seed: number,
  mode: Mode = "classic",
  pattern: MazePattern = "classic"
): Maze {
  const safeLevel = Math.max(1, Math.floor(level));
  const worldIndex = worldForLevel(safeLevel);
  const boss = safeLevel % BOSS_LEVELS_EVERY === 0 && mode !== "time" && mode !== "daily";
  const rng = makeRng((seed ^ Math.imul(safeLevel, 0x9e3779b1)) >>> 0);
  const walls = new Uint8Array(COLS * ROWS).fill(1);
  let start: Point;
  if (pattern === "circle") start = buildCircleWalls(walls, rng);
  else if (pattern === "cluster") start = buildClusterWalls(walls, rng);
  else start = buildClassicWalls(walls, rng);
  return finishMaze(safeLevel, seed, mode, worldIndex, boss, walls, start, pattern, rng);
}

export function generateMaze(level: number, seed: number, mode: Mode = "classic"): Maze {
  return generateMazeWithPattern(level, seed, mode, patternForLevel(level));
}

/** Builds a playable sector from a board drawn in the admin maze builder. */
export function mazeFromCustom(
  boardInput: CustomBoard,
  seed: number,
  level: number,
  mode: Mode = "classic"
): Maze {
  const board = sanitizeBoard(boardInput) ?? boardInput;
  const safeLevel = Math.max(1, Math.floor(level));
  const walls = wallsFromString(board.walls) ?? new Uint8Array(COLS * ROWS).fill(1);
  const worldIndex = worldForLevel(safeLevel);
  const boss = board.boss && mode !== "time" && mode !== "daily";
  const rng = makeRng((seed ^ hashText(board.slug) ^ Math.imul(safeLevel, 0x85ebca6b)) >>> 0);

  const floorAt = (x: number, y: number): boolean =>
    x >= 0 && x < COLS && y >= 0 && y < ROWS && walls[y * COLS + x] === 0;

  const start: Point = floorAt(board.start.x, board.start.y)
    ? { ...board.start }
    : nearestOpenInWalls(walls, board.start.x, board.start.y);

  // Prefer a 3x3 open block near the middle for the enemy base.
  let base = { x: 11, y: 11 };
  let foundBase = false;
  let bestScore = Infinity;
  for (let r = 1; r < ROWS - 1; r++) {
    for (let c = 1; c < COLS - 1; c++) {
      let open = true;
      for (let dy = -1; dy <= 1 && open; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!floorAt(c + dx, r + dy)) {
            open = false;
            break;
          }
        }
      }
      if (!open) continue;
      const score = Math.abs(c - 11) + Math.abs(r - 11);
      if (score < bestScore) {
        bestScore = score;
        base = { x: c, y: r };
        foundBase = true;
      }
    }
  }
  if (!foundBase) base = nearestOpenInWalls(walls, 11, 11);
  const inBase = (x: number, y: number): boolean =>
    Math.abs(x - base.x) <= 1 && Math.abs(y - base.y) <= 1;
  const homeOffsets: [number, number][] = [
    [0, 0],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, -1],
    [-1, 0],
    [1, 0],
    [0, 1],
  ];
  const homes: Point[] = [];
  for (const [dx, dy] of homeOffsets) {
    const hx = base.x + dx;
    const hy = base.y + dy;
    if (floorAt(hx, hy)) {
      if (foundBase || (dx === 0 && dy === 0) || Math.abs(dx) + Math.abs(dy) === 1) {
        homes.push({ x: hx, y: hy });
      }
    }
  }
  if (homes.length === 0) homes.push({ ...start });

  const pool: Point[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (walls[r * COLS + c] !== 0) continue;
      if (inBase(c, r)) continue;
      if (c === start.x && r === start.y) continue;
      if (c === 0 || c === COLS - 1) continue;
      pool.push({ x: c, y: r });
    }
  }
  const taken = new Set<number>([cellOf(start.x, start.y)]);

  // Terminal first, so pickups keep clear of it.
  const customTerminalOk =
    floorAt(board.terminal.x, board.terminal.y) &&
    !(board.terminal.x === start.x && board.terminal.y === start.y) &&
    !inBase(board.terminal.x, board.terminal.y);
  let terminal: Point | null = customTerminalOk ? { ...board.terminal } : null;
  if (terminal) taken.add(cellOf(terminal.x, terminal.y));

  const powerCores: Point[] = [];
  for (const core of board.powerCores) {
    if (powerCores.length >= 4) break;
    if (!floorAt(core.x, core.y)) continue;
    if (inBase(core.x, core.y)) continue;
    if (core.x === start.x && core.y === start.y) continue;
    if (taken.has(cellOf(core.x, core.y))) continue;
    if (powerCores.some((p) => p.x === core.x && p.y === core.y)) continue;
    powerCores.push({ x: core.x, y: core.y });
    taken.add(cellOf(core.x, core.y));
  }
  if (powerCores.length === 0) {
    powerCores.push(...chooseSpread(pool, 4, rng, [start], taken));
  }
  const dataCores = chooseSpread(pool, 3, rng, [start, ...powerCores], taken);
  const bossCores = boss ? chooseSpread(pool, 3, rng, [start, ...powerCores, ...dataCores], taken) : [];
  const pickupCount = safeLevel >= 3 ? 3 : 2;
  const ids = shuffle(POWER_IDS.slice(), rng).slice(0, pickupCount);
  const powerUps: { id: PowerId; pos: Point }[] = [];
  for (const id of ids) {
    const free = pool.filter((p) => !taken.has(cellOf(p.x, p.y)));
    if (free.length === 0) break;
    const pick = free[Math.floor(rng() * free.length)];
    taken.add(cellOf(pick.x, pick.y));
    powerUps.push({ id, pos: pick });
  }
  const artifactPos = chooseSpread(pool, 1, rng, [start, ...powerCores, ...dataCores], taken)[0] ?? { ...start };
  if (!terminal) {
    const deadEnds = pool.filter((p) => {
      if (taken.has(cellOf(p.x, p.y))) return false;
      let exits = 0;
      for (const dir of DIRS) {
        const d = DELTA[dir];
        const nx = p.x + d.x;
        const ny = p.y + d.y;
        if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && walls[ny * COLS + nx] === 0) exits++;
      }
      return exits === 1;
    });
    if (deadEnds.length > 0) {
      const sorted = deadEnds.slice().sort((a, b) => {
        const da = Math.abs(a.x - start.x) + Math.abs(a.y - start.y);
        const db = Math.abs(b.x - start.x) + Math.abs(b.y - start.y);
        return db - da;
      });
      terminal = sorted[0];
    } else {
      const free = pool.filter((p) => !taken.has(cellOf(p.x, p.y)));
      terminal = free.length > 0 ? free[Math.floor(rng() * free.length)] : { ...start };
    }
    taken.add(cellOf(terminal.x, terminal.y));
  }

  const blocked = new Set<number>(taken);
  for (let r = base.y - 1; r <= base.y + 1; r++) {
    for (let c = base.x - 1; c <= base.x + 1; c++) {
      if (c >= 0 && c < COLS && r >= 0 && r < ROWS) blocked.add(cellOf(c, r));
    }
  }
  blocked.add(cellOf(start.x, start.y));
  const shardCells: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const key = cellOf(c, r);
      if (walls[key] !== 0) continue;
      if (blocked.has(key)) continue;
      shardCells.push(key);
    }
  }

  const roster = baseRoster(safeLevel, worldIndex, boss);
  return {
    cols: COLS,
    rows: ROWS,
    level: safeLevel,
    seed: seed >>> 0,
    worldIndex,
    pattern: "classic",
    boardSlug: board.slug,
    boardName: board.name,
    walls,
    tunnelRow: TUNNEL_ROW,
    start,
    base,
    homes,
    shardCells,
    totalShards: shardCells.length,
    powerCores,
    dataCores,
    bossCores,
    powerUps,
    portals: [],
    terminal,
    artifactPos,
    boss,
    event: null,
    roster,
  };
}

/** True when a cell sits in the enemy house around the base. */
export function isBaseCell(maze: Maze, x: number, y: number): boolean {
  return Math.abs(x - maze.base.x) <= 1 && Math.abs(y - maze.base.y) <= 1;
}

/* ------------------------------------------------------------------ */
/* Pathfinding and movement                                            */
/* ------------------------------------------------------------------ */

export function bfsDistances(maze: Maze, sx: number, sy: number): Int16Array {
  const dist = new Int16Array(COLS * ROWS).fill(-1);
  const start = normalizeCell(sx, sy);
  const openStart = start && maze.walls[start.y * COLS + start.x] === 0 ? start : maze.start;
  const queue: number[] = [openStart.y * COLS + openStart.x];
  dist[queue[0]] = 0;
  let head = 0;
  while (head < queue.length) {
    const key = queue[head++];
    const cx = key % COLS;
    const cy = Math.floor(key / COLS);
    for (const dir of DIRS) {
      const next = neighborCell(maze, cx, cy, dir);
      if (!next) continue;
      const nk = next.y * COLS + next.x;
      if (dist[nk] !== -1) continue;
      dist[nk] = dist[key] + 1;
      queue.push(nk);
    }
  }
  return dist;
}

function nearestOpenCell(maze: Maze, x: number, y: number): Point {
  const cx = clamp(Math.round(x), 0, COLS - 1);
  const cy = clamp(Math.round(y), 0, ROWS - 1);
  if (maze.walls[cy * COLS + cx] === 0) return { x: cx, y: cy };
  for (let radius = 1; radius <= 8; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.abs(dx) + Math.abs(dy) !== radius) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
        if (maze.walls[ny * COLS + nx] === 0) return { x: nx, y: ny };
      }
    }
  }
  return { ...maze.start };
}

function playerCanGo(g: RunState, x: number, y: number): boolean {
  const cell = normalizeCell(x, y);
  if (!cell) return false;
  if (g.phase > 0 || g.phaseExit) return true;
  return g.maze.walls[cell.y * COLS + cell.x] === 0;
}

function enemyCanGo(g: RunState, x: number, y: number): boolean {
  return isFloor(g.maze, x, y);
}

type Stepper = { x: number; y: number; dir: Dir | null };

function stepEntity(
  entity: Stepper,
  dist: number,
  canWalk: (x: number, y: number) => boolean,
  chooseDir: (cx: number, cy: number, current: Dir | null) => Dir | null,
  wrapRow: number
): boolean {
  let moved = false;
  let guard = 0;
  while (dist > 1e-6 && guard++ < 80) {
    const cx = Math.round(entity.x);
    const cy = Math.round(entity.y);
    const centered = Math.abs(entity.x - cx) < 1e-4 && Math.abs(entity.y - cy) < 1e-4;
    if (centered) {
      entity.x = cx;
      entity.y = cy;
      const want = chooseDir(cx, cy, entity.dir);
      if (!want) break;
      entity.dir = want;
      const d = DELTA[want];
      if (!canWalk(cx + d.x, cy + d.y)) break;
    }
    if (!entity.dir) break;
    const d = DELTA[entity.dir];
    let toNext: number;
    if (entity.dir === "right") {
      toNext = Math.floor(entity.x + 1e-4) + 1 - entity.x;
    } else if (entity.dir === "left") {
      toNext = entity.x - (Math.ceil(entity.x - 1e-4) - 1);
    } else if (entity.dir === "down") {
      toNext = Math.floor(entity.y + 1e-4) + 1 - entity.y;
    } else {
      toNext = entity.y - (Math.ceil(entity.y - 1e-4) - 1);
    }
    if (toNext <= 1e-6) toNext = 1;
    const step = Math.min(dist, toNext);
    const nx = entity.x + d.x * step;
    const ny = entity.y + d.y * step;
    if (!canWalk(Math.round(nx), Math.round(ny)) && Math.abs(nx - Math.round(nx)) < 1e-4 && Math.abs(ny - Math.round(ny)) < 1e-4) {
      if (!centered) {
        // A blocked tile ahead: stop on the tile center.
        entity.x = cx;
        entity.y = cy;
      }
      break;
    }
    entity.x = nx;
    entity.y = ny;
    dist -= step;
    moved = moved || step > 0;
    if (Math.abs(entity.y - wrapRow) < 1e-4) {
      if (entity.x <= -0.5) entity.x += COLS;
      else if (entity.x >= COLS - 0.5) entity.x -= COLS;
    }
  }
  return moved;
}

function enemySpeed(g: RunState, e: Enemy, mazeWorld: number): number {
  if (e.kind === "overlord") return 2.9 + Math.min(0.55, (g.level - 1) * 0.01);
  const base = 3.55 + Math.min(1.0, (g.level - 1) * 0.03);
  const kindMul: Record<EnemyKind, number> = {
    hunter: 1.0,
    scanner: 0.96,
    infector: 0.92,
    phantom: 0.94,
    roller: 1.14,
    overlord: 1,
  };
  let speed = base * kindMul[e.kind];
  if (g.event?.id === "redalert") speed *= 1.1;
  if (mazeWorld === 1) speed *= 1.06;
  if (mazeWorld === 8) speed *= 1.06;
  if (mazeWorld === 9) speed *= 1.08;
  if (g.freeze > 0) speed *= 0.45;
  if (g.overcharge > 0) speed *= 0.55;
  if (e.kind === "phantom" && g.levelTime < e.cloakUntil) speed *= 1.15;
  return speed;
}

function wrapDx(ax: number, bx: number): number {
  let dx = Math.abs(ax - bx);
  if (dx > COLS / 2) dx = COLS - dx;
  return dx;
}

function distanceBetween(ax: number, ay: number, bx: number, by: number): number {
  const dx = wrapDx(ax, bx);
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function predictPlayerCell(g: RunState): Point {
  const px = Math.round(g.player.x);
  const py = Math.round(g.player.y);
  if (!g.player.dir) return nearestOpenCell(g.maze, px, py);
  let cell = nearestOpenCell(g.maze, px, py);
  for (let i = 0; i < 4; i++) {
    const next = neighborCell(g.maze, cell.x, cell.y, g.player.dir);
    if (!next && g.phase > 0) {
      const d = DELTA[g.player.dir];
      const raw = normalizeCell(cell.x + d.x, cell.y + d.y);
      if (!raw) break;
      cell = raw;
      continue;
    }
    if (!next) break;
    cell = next;
  }
  return cell;
}

function nearestSpecial(g: RunState, from: Point): Point | null {
  let best: Point | null = null;
  let bestD = Infinity;
  const consider = (pos: Point, eaten: boolean) => {
    if (eaten) return;
    const d = Math.abs(pos.x - from.x) + Math.abs(pos.y - from.y);
    if (d < bestD) {
      bestD = d;
      best = pos;
    }
  };
  g.maze.dataCores.forEach((pos, i) => consider(pos, Boolean(g.dataEaten[i])));
  g.maze.bossCores.forEach((pos, i) => consider(pos, Boolean(g.bossCoresEaten[i])));
  g.maze.powerCores.forEach((pos, i) => consider(pos, Boolean(g.coresEaten[i])));
  return best;
}

function pickByDistance(
  g: RunState,
  cx: number,
  cy: number,
  choices: Dir[],
  dist: Int16Array,
  mode: "min" | "max"
): Dir {
  let best = choices[0];
  let bestScore = mode === "min" ? Infinity : -Infinity;
  for (const dir of choices) {
    const next = neighborCell(g.maze, cx, cy, dir);
    if (!next) continue;
    const value = dist[next.y * COLS + next.x];
    const score = value < 0 ? (mode === "min" ? 9999 : -1) : value;
    if ((mode === "min" && score < bestScore) || (mode === "max" && score > bestScore)) {
      bestScore = score;
      best = dir;
    }
  }
  return best;
}

function chooseEnemyDir(g: RunState, e: Enemy, cx: number, cy: number, cur: Dir | null): Dir | null {
  const options = DIRS.filter((dir) => enemyCanGo(g, cx + DELTA[dir].x, cy + DELTA[dir].y));
  if (options.length === 0) return null;
  const nonReverse = cur ? options.filter((dir) => dir !== OPPOSITE[cur]) : options;
  const choices = nonReverse.length > 0 ? nonReverse : options;
  const frightened = g.overcharge > 0 && e.kind !== "overlord";

  if (e.kind === "roller" && !frightened) {
    if (cur && nonReverse.includes(cur) && rand(g) < 0.56) return cur;
    return choices[Math.floor(rand(g) * choices.length)];
  }
  if (frightened) {
    const player = { x: Math.round(g.player.x), y: Math.round(g.player.y) };
    const dist = bfsDistances(g.maze, player.x, player.y);
    return pickByDistance(g, cx, cy, choices, dist, "max");
  }
  const decoyActive = g.decoy && g.elapsed < g.decoy.until;
  if (decoyActive && g.decoy) {
    const dist = bfsDistances(g.maze, Math.round(g.decoy.x), Math.round(g.decoy.y));
    return pickByDistance(g, cx, cy, choices, dist, "min");
  }
  if (g.cloak > 0) return choices[Math.floor(rand(g) * choices.length)];

  const player = { x: Math.round(g.player.x), y: Math.round(g.player.y) };
  let target = player;
  if (e.kind === "scanner") {
    target = predictPlayerCell(g);
  } else if (e.kind === "phantom") {
    const d = Math.abs(player.x - cx) + Math.abs(player.y - cy);
    if (d > 6) {
      const special = nearestSpecial(g, player);
      if (special) target = special;
    }
  } else if (e.kind === "hunter" || e.kind === "infector" || e.kind === "overlord") {
    target = player;
  }
  const open = nearestOpenCell(g.maze, target.x, target.y);
  const dist = bfsDistances(g.maze, open.x, open.y);
  const best = pickByDistance(g, cx, cy, choices, dist, "min");
  // Turn around when the current heading leads away from the target.
  const reverse = cur ? OPPOSITE[cur] : null;
  if (reverse && options.includes(reverse)) {
    const back = neighborCell(g.maze, cx, cy, reverse);
    const ahead = neighborCell(g.maze, cx, cy, best);
    if (back && ahead) {
      const backD = dist[back.y * COLS + back.x];
      const aheadD = dist[ahead.y * COLS + ahead.x];
      if (backD >= 0 && (aheadD < 0 || backD < aheadD)) return reverse;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Run setup                                                           */
/* ------------------------------------------------------------------ */

export function emptyStats(): RunStats {
  return {
    shards: 0,
    dataCores: 0,
    enemiesStunned: 0,
    shieldsLost: 0,
    terminals: 0,
    artifacts: 0,
    levelDataCores: 0,
    levelShieldsLost: 0,
    fruits: 0,
  };
}

function eventMultiplier(g: RunState): number {
  return g.event?.id === "double" ? 2 : 1;
}

function durationMultiplier(g: RunState): number {
  return 1 + 0.15 * (g.upgrades.duration ?? 0);
}

function bonusMultiplier(g: RunState): number {
  return 1 + 0.25 * (g.upgrades.bonus ?? 0);
}

function say(g: RunState, text: string, seconds = 3.5): void {
  g.message = text;
  g.messageUntil = g.elapsed + seconds;
}

function addParticles(g: RunState, x: number, y: number, color: string, count = 8, power = 2.2): void {
  for (let i = 0; i < count; i++) {
    const angle = rand(g) * Math.PI * 2;
    const speed = power * (0.4 + rand(g) * 0.8);
    g.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      ttl: 0.35 + rand(g) * 0.4,
      life: 0.75,
      color,
      size: 1.5 + rand(g) * 2,
    });
  }
}

function addFloater(g: RunState, x: number, y: number, text: string, color: string): void {
  g.floaters.push({ x, y, text, ttl: 0.9, life: 0.9, color });
}

function addRing(g: RunState, x: number, y: number, max: number, color: string, life = 0.45): void {
  g.rings.push({ x, y, r: 0, max, ttl: life, life, color });
}

function updateMultiplier(g: RunState): void {
  g.multiplier = Math.min(5, 1 + Math.floor(g.combo / 8) * 0.5);
  if (g.multiplier > g.maxMultiplier) g.maxMultiplier = g.multiplier;
}

function bumpCombo(g: RunState, amount: number): void {
  g.combo += amount;
  updateMultiplier(g);
}

function makeEnemy(g: RunState, kind: EnemyKind, index: number, releaseDelay: number): Enemy {
  const home = g.maze.homes[index % g.maze.homes.length];
  return {
    id: g.nextEnemyId++,
    kind,
    x: home.x,
    y: home.y,
    dir: "up",
    homeIndex: index % g.maze.homes.length,
    releaseAt: g.levelTime + releaseDelay,
    respawnAt: 0,
    stunUntil: 0,
    cloakUntil: 0,
    nextCloakAt: g.elapsed + 4,
    bossNextSummonAt: g.levelTime + 6,
    lastCell: -1,
  };
}

function resetEnemies(g: RunState): void {
  g.enemies.forEach((e, index) => {
    const home = g.maze.homes[e.homeIndex % g.maze.homes.length];
    e.x = home.x;
    e.y = home.y;
    e.dir = "up";
    e.releaseAt = g.levelTime + (e.kind === "overlord" ? 0.8 : 1.0 + index * 0.45);
    e.respawnAt = 0;
    e.stunUntil = 0;
    e.cloakUntil = 0;
    e.nextCloakAt = g.elapsed + 4;
    e.bossNextSummonAt = g.levelTime + 6;
    e.lastCell = -1;
  });
}

function setupLevel(g: RunState, level: number): void {
  g.level = level;
  g.maze = g.board ? mazeFromCustom(g.board, g.seed, level, g.mode) : generateMaze(level, g.seed, g.mode);
  g.event = g.maze.event;
  g.fruit = null;
  g.fruitNextAt = 3.5;
  g.fruitIndex = 0;
  g.shardsLeft = new Set(g.maze.shardCells);
  g.totalShards = g.maze.shardCells.length;
  g.coresEaten = g.maze.powerCores.map(() => false);
  g.dataEaten = g.maze.dataCores.map(() => false);
  g.bossCoresEaten = g.maze.bossCores.map(() => false);
  g.pickupsTaken = g.maze.powerUps.map(() => false);
  g.bossMaxShield = g.maze.boss ? 3 : 0;
  g.bossShield = g.bossMaxShield;
  g.bossDefeated = false;
  g.bossDrones = 0;
  g.player = { x: g.maze.start.x, y: g.maze.start.y, dir: null, desiredDir: null };
  g.enemies = g.maze.roster.map((kind, index) => makeEnemy(g, kind, index, 0.9 + index * 0.55));
  g.nextEnemyId = g.enemies.length + 1;
  g.terminalUsed = false;
  g.onTerminal = false;
  g.portalCooldown = 0;
  g.artifact = "hidden";
  g.overcharge = 0;
  g.overchargeChain = 1;
  g.freeze = 0;
  g.phase = 0;
  g.phaseExit = false;
  g.magnet = 0;
  g.cloak = 0;
  g.overdrive = 0;
  g.slow = 0;
  g.invuln = 1.8;
  g.dashCooldown = 0;
  g.dashTime = 0;
  g.decoy = null;
  g.corruption = [];
  g.history = [];
  g.levelTime = 0;
  g.lastClear = null;
  g.lastReward = null;
  g.message = "";
  g.messageUntil = 0;
  g.rngState = ((g.seed ^ Math.imul(level, 0x85ebca6b)) >>> 0) || 1;
  g.particles = [];
  g.floaters = [];
  g.rings = [];
  g.shake = 0;
  g.flash = 0;
  g.stats.levelDataCores = 0;
  g.stats.levelShieldsLost = 0;
}

export function createRun(input: RunInput): RunState {
  const mode = input.mode;
  const dailyDate = mode === "daily" ? input.dailyDate || todayString() : null;
  const seed =
    mode === "daily" ? dailySeed(dailyDate || todayString()) : (Number(input.seed) >>> 0) || 1;
  let level = input.level ?? 1;
  if (mode === "daily") level = dailyLevelFor(dailyDate || todayString());
  else if (mode === "classic") level = clamp(Math.floor(level), 1, CAMPAIGN_LEVELS);
  else level = Math.max(1, Math.floor(level));
  const board = input.board ? sanitizeBoard(input.board) : null;
  if (board) level = 1;
  const upgrades = sanitizeUpgrades(input.upgrades);
  const maxShields = 3 + upgrades.shield;
  const g: RunState = {
    mode,
    seed,
    level,
    dailyDate,
    status: "ready",
    started: false,
    maze: null as unknown as Maze,
    board,
    fruit: null,
    fruitNextAt: 3.5,
    fruitIndex: 0,
    score: 0,
    shields: maxShields,
    maxShields,
    combo: 0,
    multiplier: 1,
    maxMultiplier: 1,
    elapsed: 0,
    levelTime: 0,
    timeLeft: mode === "time" ? 100 : 0,
    upgrades,
    skin: skinById(input.skin).id,
    player: { x: 0, y: 0, dir: null, desiredDir: null },
    enemies: [],
    nextEnemyId: 1,
    shardsLeft: new Set(),
    totalShards: 0,
    coresEaten: [],
    dataEaten: [],
    bossCoresEaten: [],
    bossShield: 0,
    bossMaxShield: 0,
    bossDefeated: false,
    bossDrones: 0,
    pickupsTaken: [],
    terminalUsed: false,
    onTerminal: false,
    portalCooldown: 0,
    artifact: "hidden",
    event: null,
    ability: null,
    overcharge: 0,
    overchargeChain: 1,
    freeze: 0,
    phase: 0,
    phaseExit: false,
    magnet: 0,
    cloak: 0,
    overdrive: 0,
    slow: 0,
    invuln: 0,
    dashCooldown: 0,
    dashTime: 0,
    decoy: null,
    corruption: [],
    history: [],
    stats: emptyStats(),
    lastClear: null,
    lastReward: null,
    message: "",
    messageUntil: 0,
    rngState: 1,
    particles: [],
    floaters: [],
    rings: [],
    shake: 0,
    flash: 0,
    sfx: [],
  };
  setupLevel(g, level);
  g.stats = emptyStats();
  g.score = 0;
  g.shields = maxShields;
  g.combo = 0;
  g.multiplier = 1;
  g.maxMultiplier = 1;
  g.elapsed = 0;
  g.status = "ready";
  g.started = false;
  if (mode === "time") g.timeLeft = clamp(input.timeLeft ?? 100, 1, 600);
  return g;
}

export function beginRun(g: RunState): void {
  if (g.status !== "ready") return;
  g.status = "playing";
  g.started = true;
  g.invuln = Math.max(g.invuln, 1.6);
  g.sfx.push("start");
}

export function pauseRun(g: RunState): void {
  if (g.status !== "playing") return;
  g.status = "paused";
  g.player.dir = null;
  g.player.desiredDir = null;
}

export function resumeRun(g: RunState): void {
  if (g.status !== "paused") return;
  g.status = "playing";
  g.invuln = Math.max(g.invuln, 1.2);
}

export function queueDir(g: RunState, dir: Dir): void {
  if (g.status !== "playing") return;
  g.player.desiredDir = dir;
}

/* ------------------------------------------------------------------ */
/* Pickups and effects                                                 */
/* ------------------------------------------------------------------ */

function award(g: RunState, base: number, x: number, y: number, label: string, color: string): number {
  const points = Math.round(base * g.multiplier * eventMultiplier(g));
  g.score += points;
  addFloater(g, x, y, label ? `${label} +${points}` : `+${points}`, color);
  return points;
}

function purgeCorruptionAt(g: RunState, cx: number, cy: number): void {
  const index = g.corruption.findIndex((c) => c.x === cx && c.y === cy);
  if (index < 0) return;
  g.corruption.splice(index, 1);
  g.slow = Math.max(g.slow, 1.1);
  g.score += Math.round(15 * eventMultiplier(g));
  g.sfx.push("purge");
  addParticles(g, cx, cy, "#84cc16", 6, 1.6);
}

function collectAtCell(g: RunState, cx: number, cy: number): void {
  if (g.status !== "playing") return;
  const key = cellOf(cx, cy);
  const color = WORLDS[g.maze.worldIndex].dot;

  if (g.shardsLeft.has(key)) {
    g.shardsLeft.delete(key);
    g.stats.shards++;
    bumpCombo(g, 1);
    award(g, 10, cx, cy, "", color);
    g.sfx.push("collect");
    addParticles(g, cx, cy, color, 3, 1.2);
  }

  g.maze.powerCores.forEach((pos, i) => {
    if (g.coresEaten[i] || pos.x !== cx || pos.y !== cy) return;
    g.coresEaten[i] = true;
    bumpCombo(g, 2);
    g.overcharge = 7 * durationMultiplier(g);
    g.overchargeChain = 1;
    award(g, 50, cx, cy, "OVERCHARGE", "#60a5fa");
    g.sfx.push("core");
    addParticles(g, cx, cy, "#60a5fa", 14, 2.6);
    addRing(g, cx, cy, 3, "#60a5fa");
    say(g, "Overcharge! Hunters turn blue. Touch them to stun them.");
  });

  g.maze.bossCores.forEach((pos, i) => {
    if (g.bossCoresEaten[i] || pos.x !== cx || pos.y !== cy) return;
    g.bossCoresEaten[i] = true;
    bumpCombo(g, 2);
    award(g, 250, cx, cy, "DISRUPTION CORE", "#f87171");
    for (const enemy of g.enemies) {
      if (enemy.kind === "overlord") continue;
      enemy.stunUntil = Math.max(enemy.stunUntil, g.elapsed + 4);
    }
    if (g.bossShield > 0) g.bossShield -= 1;
    g.sfx.push("boss");
    g.shake = Math.max(g.shake, 10);
    addParticles(g, cx, cy, "#f87171", 18, 3);
    addRing(g, cx, cy, 4, "#f87171", 0.6);
    if (g.bossShield <= 0 && !g.bossDefeated) {
      g.bossDefeated = true;
      g.enemies = g.enemies.filter((e) => e.kind !== "overlord");
      g.score += 5000;
      addFloater(g, cx, cy, "OVERLORD BROKEN +5000", "#fde047");
      g.shake = 18;
      g.flash = 0.5;
      g.sfx.push("victory");
      say(g, "Overlord broken! Clear the last shards to extract.");
      addParticles(g, g.maze.base.x, g.maze.base.y, "#ef4444", 36, 4.2);
    } else {
      say(g, `Boss shield hit! ${g.bossShield} disruption core${g.bossShield === 1 ? "" : "s"} left.`);
    }
  });

  g.maze.dataCores.forEach((pos, i) => {
    if (g.dataEaten[i] || pos.x !== cx || pos.y !== cy) return;
    g.dataEaten[i] = true;
    g.stats.dataCores++;
    g.stats.levelDataCores++;
    bumpCombo(g, 3);
    award(g, 100 * bonusMultiplier(g), cx, cy, "DATA CORE", "#f0abfc");
    g.sfx.push("power");
    addParticles(g, cx, cy, "#f0abfc", 10, 2);
  });

  g.maze.powerUps.forEach((item, i) => {
    if (g.pickupsTaken[i] || item.pos.x !== cx || item.pos.y !== cy) return;
    g.pickupsTaken[i] = true;
    bumpCombo(g, 2);
    const info = POWER_INFO[item.id];
    if (g.ability) {
      g.score += 100;
      addFloater(g, cx, cy, "SWAP +100", info.color);
    }
    g.ability = item.id;
    award(g, 25, cx, cy, info.name.toUpperCase(), info.color);
    g.sfx.push("power");
    addParticles(g, cx, cy, info.color, 10, 2);
    say(g, `Power ready: ${info.name}. Press Space or tap Ability to use it.`);
  });

  if (g.fruit && g.fruit.x === cx && g.fruit.y === cy) {
    const info = FRUIT_INFO[g.fruit.kind];
    g.fruit = null;
    g.fruitNextAt = g.levelTime + 8;
    g.stats.fruits++;
    bumpCombo(g, 3);
    const points = award(g, info.points * bonusMultiplier(g), cx, cy, info.name.toUpperCase(), info.color);
    g.sfx.push("power");
    addParticles(g, cx, cy, info.color, 14, 2.4);
    addRing(g, cx, cy, 3, info.color, 0.5);
    say(g, `${info.name}! +${points} points.`);
  }

  if (g.artifact === "active" && g.maze.artifactPos.x === cx && g.maze.artifactPos.y === cy) {
    g.artifact = "taken";
    g.stats.artifacts++;
    bumpCombo(g, 5);
    award(g, 500 * bonusMultiplier(g), cx, cy, "ARTIFACT", "#fde047");
    g.shields = Math.min(g.maxShields, g.shields + 1);
    g.sfx.push("power");
    addParticles(g, cx, cy, "#fde047", 22, 3);
    addRing(g, cx, cy, 3.5, "#fde047");
    say(g, "Artifact found! A shield is restored and a bonus core is banked at sector clear.");
  }

  g.onTerminal = !g.terminalUsed && g.maze.terminal.x === cx && g.maze.terminal.y === cy;
}

function handlePortal(g: RunState): void {
  if (g.portalCooldown > 0 || g.maze.portals.length === 0) return;
  const p = g.player;
  if (Math.abs(p.x - Math.round(p.x)) > 0.2 || Math.abs(p.y - Math.round(p.y)) > 0.2) return;
  const cx = Math.round(p.x);
  const cy = Math.round(p.y);
  for (const pair of g.maze.portals) {
    let from: Point | null = null;
    let to: Point | null = null;
    if (pair.a.x === cx && pair.a.y === cy) {
      from = pair.a;
      to = pair.b;
    } else if (pair.b.x === cx && pair.b.y === cy) {
      from = pair.b;
      to = pair.a;
    }
    if (from && to) {
      addParticles(g, from.x, from.y, WORLDS[g.maze.worldIndex].accent, 12, 2.4);
      p.x = to.x;
      p.y = to.y;
      p.dir = null;
      p.desiredDir = null;
      g.portalCooldown = 1.0;
      g.sfx.push("portal");
      addParticles(g, to.x, to.y, WORLDS[g.maze.worldIndex].accent, 12, 2.4);
      addRing(g, to.x, to.y, 2.5, WORLDS[g.maze.worldIndex].accent);
      return;
    }
  }
}

function sweepMagnet(g: RunState): void {
  if (g.magnet <= 0) return;
  const radius = 3.5 + (g.upgrades.magnet ?? 0);
  const px = g.player.x;
  const py = g.player.y;
  const caught: number[] = [];
  for (const key of g.shardsLeft) {
    const x = key % COLS;
    const y = Math.floor(key / COLS);
    if (distanceBetween(px, py, x, y) <= radius) caught.push(key);
  }
  if (caught.length === 0) return;
  let points = 0;
  for (const key of caught) {
    g.shardsLeft.delete(key);
    g.stats.shards++;
    g.combo += 1;
    points += Math.round(10 * eventMultiplier(g));
  }
  updateMultiplier(g);
  g.score += points;
  addFloater(g, px, py, `MAGNET +${points}`, "#f472b6");
  g.sfx.push("collect");
}

function spawnArtifactIfReady(g: RunState): void {
  if (g.artifact !== "hidden") return;
  const collected = g.stats.shards / Math.max(1, g.totalShards);
  const ready =
    g.event?.id === "golden" ? g.levelTime >= 8 : collected >= 0.6;
  if (!ready) return;
  const pos = g.maze.artifactPos;
  const key = cellOf(pos.x, pos.y);
  if (g.shardsLeft.has(key)) g.shardsLeft.delete(key);
  g.artifact = "active";
  g.sfx.push("power");
  addRing(g, pos.x, pos.y, 3, "#fde047");
  say(g, "Artifact detected! Grab it for 500 points and a shield.");
}

/* ------------------------------------------------------------------ */
/* Damage, defeat and sectors                                          */
/* ------------------------------------------------------------------ */

function clearFruit(g: RunState): void {
  g.fruit = null;
}

function updateFruit(g: RunState): void {
  if (g.fruit) {
    if (g.elapsed >= g.fruit.until) {
      const info = FRUIT_INFO[g.fruit.kind];
      addParticles(g, g.fruit.x, g.fruit.y, info.color, 6, 1.4);
      g.fruit = null;
      g.fruitNextAt = g.levelTime + 8;
    }
    return;
  }
  if (g.levelTime < g.fruitNextAt) return;
  if (g.shardsLeft.size === 0) {
    g.fruitNextAt = g.levelTime + 5;
    return;
  }
  const candidates: number[] = [];
  for (const key of g.shardsLeft) {
    const x = key % COLS;
    const y = Math.floor(key / COLS);
    if (isBaseCell(g.maze, x, y)) continue;
    if (x === g.maze.start.x && y === g.maze.start.y) continue;
    candidates.push(key);
  }
  if (candidates.length === 0) {
    g.fruitNextAt = g.levelTime + 4;
    return;
  }
  const pick = candidates[Math.floor(rand(g) * candidates.length)];
  const kind = FRUIT_ORDER[g.fruitIndex % FRUIT_ORDER.length];
  const info = FRUIT_INFO[kind];
  g.fruit = { kind, x: pick % COLS, y: Math.floor(pick / COLS), until: g.elapsed + 9 };
  g.fruitIndex++;
  g.sfx.push("power");
  addRing(g, g.fruit.x, g.fruit.y, 2.2, info.color, 0.4);
  say(g, `${info.name} appeared! Grab it for ${info.points} points.`, 2.5);
}

function clearTimedEffects(g: RunState): void {
  g.overcharge = 0;
  g.overchargeChain = 1;
  g.freeze = 0;
  g.phase = 0;
  g.phaseExit = false;
  g.magnet = 0;
  g.cloak = 0;
  g.overdrive = 0;
  g.slow = 0;
  g.dashTime = 0;
  g.decoy = null;
}

function gameOver(g: RunState): void {
  g.status = "game-over";
  g.player.dir = null;
  g.player.desiredDir = null;
  clearFruit(g);
  clearTimedEffects(g);
  g.sfx.push("gameover");
  g.shake = Math.max(g.shake, 16);
  g.flash = Math.max(g.flash, 0.7);
  say(g, g.mode === "time" && g.timeLeft <= 0 ? "Time is up!" : "All shields are down.");
}

function hitPlayer(g: RunState): void {
  if (g.invuln > 0 || g.status !== "playing") return;
  g.shields -= 1;
  g.stats.shieldsLost++;
  g.stats.levelShieldsLost++;
  g.combo = 0;
  g.multiplier = 1;
  clearTimedEffects(g);
  g.corruption = [];
  g.history = [];
  g.shake = 16;
  g.flash = 0.75;
  g.sfx.push("hit");
  addParticles(g, g.player.x, g.player.y, "#f87171", 26, 3.2);
  if (g.shields <= 0) {
    g.shields = 0;
    gameOver(g);
    return;
  }
  g.player.x = g.maze.start.x;
  g.player.y = g.maze.start.y;
  g.player.dir = null;
  g.player.desiredDir = null;
  g.invuln = 2.5;
  g.portalCooldown = 0;
  resetEnemies(g);
  say(g, "Shield lost! Combo reset. The sector keeps your progress.");
}

function completeLevel(g: RunState): void {
  if (g.status !== "playing") return;
  const level = g.level;
  const world = WORLDS[g.maze.worldIndex];
  const base = 1000;
  const perfect = g.dataEaten.every(Boolean) && g.stats.levelShieldsLost === 0;
  const perfectBonus = perfect ? 2000 : 0;
  const timeBonus = g.mode === "time" ? 30 : 0;
  if (timeBonus > 0) g.timeLeft = Math.min(600, g.timeLeft + timeBonus);
  const boss = g.maze.boss && g.bossDefeated;
  const campaign = g.mode === "classic" && level >= CAMPAIGN_LEVELS;
  const total = base + perfectBonus;
  g.score += total;
  g.lastClear = { level, base, perfect, perfectBonus, timeBonus, total, boss, campaign };
  if (perfect) g.shields = Math.min(g.maxShields, g.shields + 1);
  g.lastReward = {
    level,
    credits: g.stats.levelDataCores,
    points: 1 + (boss ? 1 : 0) + (perfect ? 1 : 0) + (g.artifact === "taken" ? 1 : 0),
    perfect,
    boss,
    artifact: g.artifact === "taken",
  };
  g.shake = Math.max(g.shake, 8);
  g.flash = Math.max(g.flash, 0.45);
  clearTimedEffects(g);
  g.sfx.push("clear");
  if (perfect) {
    addFloater(g, g.player.x, g.player.y, "PERFECT SWEEP +2000", "#fde047");
    g.sfx.push("victory");
  }
  clearFruit(g);
  if (g.board) {
    g.status = "victory";
    g.player.dir = null;
    g.player.desiredDir = null;
    g.sfx.push("victory");
    say(g, `${g.board.name} cleared!`);
  } else if (g.mode === "daily") {
    g.status = "victory";
    g.player.dir = null;
    g.player.desiredDir = null;
    g.sfx.push("victory");
    say(g, "Daily Protocol complete!");
  } else if (campaign) {
    g.status = "victory";
    g.player.dir = null;
    g.player.desiredDir = null;
    g.sfx.push("victory");
    say(g, "All 100 sectors cleared!");
  } else {
    g.status = "level-clear";
    g.player.dir = null;
    g.player.desiredDir = null;
    say(g, `${world.name} sector ${worldLevelFor(level)} cleared!`, 5);
  }
}

export function nextLevel(g: RunState): void {
  if (g.status !== "level-clear") return;
  if (g.board) return;
  if (g.mode === "classic" && g.level >= CAMPAIGN_LEVELS) return;
  const next = g.level + 1;
  setupLevel(g, next);
  g.status = "playing";
  g.started = true;
  g.invuln = 2;
  g.sfx.push("start");
  say(g, `${WORLDS[g.maze.worldIndex].name} — sector ${worldLevelFor(next)} of 10.`, 4);
}

function defeatBossAtOnce(g: RunState): void {
  if (g.bossDefeated) return;
  g.bossDefeated = true;
  g.bossShield = 0;
  g.enemies = g.enemies.filter((e) => e.kind !== "overlord");
  g.score += 5000;
  g.shake = 16;
  g.flash = 0.5;
  g.sfx.push("victory");
  addParticles(g, g.maze.base.x, g.maze.base.y, "#ef4444", 32, 4);
}

/** Test and debug helper: breaks the boss shield so the sector can finish. */
export function breakBossShield(g: RunState): void {
  g.bossCoresEaten = g.maze.bossCores.map(() => true);
  defeatBossAtOnce(g);
}

/* ------------------------------------------------------------------ */
/* Abilities                                                           */
/* ------------------------------------------------------------------ */

export function activateAbility(g: RunState): boolean {
  if (g.status !== "playing" || !g.ability) return false;
  const id = g.ability;
  const dur = durationMultiplier(g);
  const p = g.player;
  const px = p.x;
  const py = p.y;

  if (id === "dash") {
    if (!quantumDash(g)) return false;
    g.ability = null;
    g.sfx.push("ability");
    addFloater(g, g.player.x, g.player.y, "QUANTUM DASH", POWER_INFO.dash.color);
    addParticles(g, g.player.x, g.player.y, POWER_INFO.dash.color, 12, 2.2);
    return true;
  }

  if (id === "phase") {
    g.phase = Math.max(g.phase, 5 * dur);
    g.phaseExit = false;
  } else if (id === "freeze") {
    g.freeze = Math.max(g.freeze, 6 * dur);
  } else if (id === "magnet") {
    g.magnet = Math.max(g.magnet, 7 * dur);
  } else if (id === "cloak") {
    g.cloak = Math.max(g.cloak, 6 * dur);
  } else if (id === "overdrive") {
    g.overdrive = Math.max(g.overdrive, 5 * dur);
  } else if (id === "replicator") {
    const cell = nearestOpenCell(g.maze, Math.round(p.x), Math.round(p.y));
    const dirs = DIRS.filter((dir) => enemyCanGo(g, cell.x + DELTA[dir].x, cell.y + DELTA[dir].y));
    const dir = dirs.length > 0 ? dirs[Math.floor(rand(g) * dirs.length)] : "left";
    g.decoy = { x: cell.x, y: cell.y, dir, until: g.elapsed + 5 * dur };
    addRing(g, cell.x, cell.y, 2.5, "#34d399");
  } else if (id === "emp") {
    const radius = 7;
    let stunned = 0;
    for (const enemy of g.enemies) {
      if (enemy.kind === "overlord") continue;
      if (enemy.releaseAt > g.levelTime) continue;
      if (enemy.respawnAt > 0 && g.elapsed < enemy.respawnAt) continue;
      if (enemy.stunUntil > g.elapsed) continue;
      if (distanceBetween(px, py, enemy.x, enemy.y) > radius) continue;
      enemy.stunUntil = Math.max(enemy.stunUntil, g.elapsed + 4 * dur);
      g.stats.enemiesStunned++;
      const points = 200 * eventMultiplier(g);
      g.score += points;
      addFloater(g, enemy.x, enemy.y, `STUN +${points}`, "#fbbf24");
      addParticles(g, enemy.x, enemy.y, "#fbbf24", 8, 2);
      stunned++;
    }
    addRing(g, px, py, radius, "#fbbf24", 0.55);
    g.shake = Math.max(g.shake, 6);
    say(g, stunned > 0 ? `EMP burst! ${stunned} enem${stunned === 1 ? "y" : "ies"} stunned.` : "EMP burst!");
  } else if (id === "rewind") {
    const cutoff = g.elapsed - 3;
    const past = g.history.find((snap) => snap.at >= cutoff) ?? g.history[0];
    if (past) {
      p.x = past.x;
      p.y = past.y;
      p.dir = null;
      p.desiredDir = null;
      addParticles(g, past.x, past.y, "#60a5fa", 14, 2.4);
      addRing(g, past.x, past.y, 2.5, "#60a5fa");
    }
    g.invuln = Math.max(g.invuln, 1.2);
    say(g, "Rewind!");
  }

  g.ability = null;
  g.sfx.push("ability");
  addFloater(g, px, py, POWER_INFO[id].name.toUpperCase(), POWER_INFO[id].color);
  addParticles(g, px, py, POWER_INFO[id].color, 10, 2.2);
  return true;
}

function quantumDash(g: RunState): boolean {
  const p = g.player;
  const dir = p.dir ?? p.desiredDir;
  if (!dir) return false;
  const allowWalls = g.phase > 0 || g.phaseExit;
  let cell = { x: Math.round(p.x), y: Math.round(p.y) };
  let moved = 0;
  for (let i = 0; i < 6; i++) {
    const d = DELTA[dir];
    const next = normalizeCell(cell.x + d.x, cell.y + d.y);
    if (!next) break;
    if (!allowWalls && g.maze.walls[next.y * COLS + next.x] !== 0) break;
    cell = next;
    moved++;
    collectAtCell(g, cell.x, cell.y);
    addParticles(g, cell.x, cell.y, "#a78bfa", 4, 1.5);
    if (g.status !== "playing") break;
  }
  if (moved === 0) return false;
  p.x = cell.x;
  p.y = cell.y;
  p.dir = dir;
  p.desiredDir = dir;
  g.invuln = Math.max(g.invuln, 0.9);
  addRing(g, cell.x, cell.y, 3, "#a78bfa");
  handlePortal(g);
  return true;
}

export function triggerDash(g: RunState): boolean {
  if (g.status !== "playing") return false;
  if (g.dashCooldown > 0) return false;
  if (!g.player.dir && !g.player.desiredDir) return false;
  g.dashTime = 0.25;
  g.dashCooldown = 5 * (1 - 0.12 * (g.upgrades.cooldown ?? 0));
  g.invuln = Math.max(g.invuln, 0.45);
  g.sfx.push("dash");
  addParticles(g, g.player.x, g.player.y, "#38bdf8", 8, 1.8);
  return true;
}

export function interact(g: RunState): boolean {
  if (g.status !== "playing") return false;
  const p = g.player;
  const cx = Math.round(p.x);
  const cy = Math.round(p.y);
  if (g.terminalUsed || g.maze.terminal.x !== cx || g.maze.terminal.y !== cy) return false;
  g.terminalUsed = true;
  g.onTerminal = false;
  g.stats.terminals++;
  bumpCombo(g, 2);
  award(g, 250, cx, cy, "CACHE", "#22d3ee");
  const id = POWER_IDS[Math.floor(rand(g) * POWER_IDS.length)];
  if (g.ability) {
    g.score += 100;
    addFloater(g, cx, cy, "SWAP +100", POWER_INFO[id].color);
  }
  g.ability = id;
  g.sfx.push("terminal");
  addParticles(g, cx, cy, "#22d3ee", 14, 2.4);
  addRing(g, cx, cy, 2.5, "#22d3ee");
  say(g, `Cache open! Got ${POWER_INFO[id].name}. Press Space or tap Ability to use it.`);
  return true;
}

/* ------------------------------------------------------------------ */
/* Main update                                                         */
/* ------------------------------------------------------------------ */

function decayVisuals(g: RunState, dt: number): void {
  for (const p of g.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.ttl -= dt;
  }
  if (g.particles.length > 120) g.particles.splice(0, g.particles.length - 120);
  g.particles = g.particles.filter((p) => p.ttl > 0);
  for (const f of g.floaters) {
    f.y -= dt * 0.8;
    f.ttl -= dt;
  }
  g.floaters = g.floaters.filter((f) => f.ttl > 0);
  for (const r of g.rings) {
    r.ttl -= dt;
    r.r = r.max * (1 - Math.max(0, r.ttl) / r.life);
  }
  g.rings = g.rings.filter((r) => r.ttl > 0);
  g.shake = Math.max(0, g.shake - dt * 40);
  g.flash = Math.max(0, g.flash - dt * 2.2);
}

function isEnemyDead(g: RunState, enemy: Enemy): boolean {
  return enemy.respawnAt > 0 && g.elapsed < enemy.respawnAt;
}

function addCorruptionAt(g: RunState, enemy: Enemy): void {
  const cx = Math.round(enemy.x);
  const cy = Math.round(enemy.y);
  if (cx < 0 || cx >= COLS || cy < 0 || cy >= ROWS) return;
  if (isBaseCell(g.maze, cx, cy)) return;
  if (cx === g.maze.start.x && cy === g.maze.start.y) return;
  const key = cellOf(cx, cy);
  if (enemy.lastCell === key) return;
  enemy.lastCell = key;
  if (g.corruption.some((c) => c.x === cx && c.y === cy)) return;
  const world = g.maze.worldIndex;
  const ttl = world === 2 ? 16 : 9;
  const cap = world === 2 ? 40 : world === 6 ? 36 : 24;
  g.corruption.push({ x: cx, y: cy, ttl });
  if (g.corruption.length > cap) g.corruption.splice(0, g.corruption.length - cap);
}

function summonDrone(g: RunState, boss: Enemy): void {
  if (g.bossDrones >= 3 || g.enemies.length >= 9) {
    boss.bossNextSummonAt = g.levelTime + 3;
    return;
  }
  let index = g.enemies.length;
  while (index < 9 && g.enemies.some((e) => e.homeIndex === index % g.maze.homes.length)) index++;
  const drone = makeEnemy(g, "hunter", index, 0.5);
  g.enemies.push(drone);
  g.bossDrones++;
  boss.bossNextSummonAt = g.levelTime + 7;
  g.sfx.push("boss");
  addParticles(g, drone.x, drone.y, "#fb7185", 10, 2);
  say(g, "Overlord released a Hunter drone!");
}

function choosePlayerDir(g: RunState, cx: number, cy: number, current: Dir | null): Dir | null {
  const desired = g.player.desiredDir;
  if (desired && playerCanGo(g, cx + DELTA[desired].x, cy + DELTA[desired].y)) return desired;
  if (current && playerCanGo(g, cx + DELTA[current].x, cy + DELTA[current].y)) return current;
  return null;
}

function updatePlayer(g: RunState, dt: number): void {
  const p = g.player;
  if (p.desiredDir && p.dir && p.desiredDir === OPPOSITE[p.dir]) {
    p.dir = p.desiredDir;
  }
  const world = g.maze.worldIndex;
  let speed = 5.2;
  speed *= 1 + 0.04 * (g.upgrades.speed ?? 0);
  if (g.overdrive > 0) speed *= 1.35;
  if (g.dashTime > 0) speed *= 3.0;
  if (g.slow > 0) speed *= 0.82;
  if (world === 3) speed *= 1.06;
  if (world === 8) speed *= 1.1;
  p.dir = p.dir ?? p.desiredDir;
  if (!p.dir) return;
  stepEntity(
    p,
    speed * dt,
    (x, y) => playerCanGo(g, x, y),
    (cx, cy, current) => choosePlayerDir(g, cx, cy, current),
    TUNNEL_ROW
  );
}

function updateEnemies(g: RunState, dt: number): void {
  const world = g.maze.worldIndex;
  for (const enemy of g.enemies) {
    if (enemy.respawnAt > 0 && g.elapsed >= enemy.respawnAt) {
      const home = g.maze.homes[enemy.homeIndex % g.maze.homes.length];
      enemy.x = home.x;
      enemy.y = home.y;
      enemy.dir = "up";
      enemy.respawnAt = 0;
      enemy.releaseAt = g.levelTime + 0.8;
      enemy.stunUntil = 0;
      enemy.cloakUntil = 0;
      enemy.nextCloakAt = g.elapsed + 4;
      enemy.lastCell = -1;
    }
    if (enemy.releaseAt > g.levelTime) continue;
    if (isEnemyDead(g, enemy)) continue;
    if (enemy.stunUntil > g.elapsed) continue;

    if (enemy.kind === "phantom" && g.levelTime >= enemy.nextCloakAt) {
      enemy.cloakUntil = g.levelTime + (world === 4 ? 3 : 2);
      enemy.nextCloakAt = g.levelTime + 7;
    }

    const speed = enemySpeed(g, enemy, world);
    const moved = stepEntity(
      enemy,
      speed * dt,
      (x, y) => enemyCanGo(g, x, y),
      (cx, cy, current) => chooseEnemyDir(g, enemy, cx, cy, current),
      TUNNEL_ROW
    );

    if (enemy.kind === "infector" && moved && g.overcharge <= 0) {
      addCorruptionAt(g, enemy);
    }
    if (enemy.kind === "overlord" && g.bossShield > 0 && g.levelTime >= enemy.bossNextSummonAt) {
      summonDrone(g, enemy);
    }
  }
}

function updateDecoy(g: RunState, dt: number): void {
  if (!g.decoy) return;
  if (g.elapsed >= g.decoy.until) {
    addParticles(g, g.decoy.x, g.decoy.y, "#34d399", 10, 2);
    g.decoy = null;
    return;
  }
  const decoy = g.decoy;
  const entity: Stepper = { x: decoy.x, y: decoy.y, dir: decoy.dir };
  stepEntity(
    entity,
    4.2 * dt,
    (x, y) => enemyCanGo(g, x, y),
    (cx, cy, current) => {
      const options = DIRS.filter((dir) => enemyCanGo(g, cx + DELTA[dir].x, cy + DELTA[dir].y));
      if (options.length === 0) return null;
      const nonReverse = current ? options.filter((dir) => dir !== OPPOSITE[current]) : options;
      const choices = nonReverse.length > 0 ? nonReverse : options;
      return choices[Math.floor(rand(g) * choices.length)];
    },
    TUNNEL_ROW
  );
  decoy.x = entity.x;
  decoy.y = entity.y;
  decoy.dir = entity.dir ?? decoy.dir;
}

function resolveCollisions(g: RunState): void {
  const player = g.player;

  if (g.decoy) {
    for (const enemy of g.enemies) {
      if (enemy.kind === "overlord" && g.bossDefeated) continue;
      if (enemy.releaseAt > g.levelTime || isEnemyDead(g, enemy) || enemy.stunUntil > g.elapsed) continue;
      if (distanceBetween(enemy.x, enemy.y, g.decoy.x, g.decoy.y) <= 0.68) {
        addParticles(g, g.decoy.x, g.decoy.y, "#34d399", 16, 2.6);
        g.sfx.push("stun");
        enemy.stunUntil = Math.max(enemy.stunUntil, g.elapsed + 1.0);
        g.decoy = null;
        break;
      }
    }
  }

  for (let i = 0; i < g.enemies.length; i++) {
    const enemy = g.enemies[i];
    if (enemy.releaseAt > g.levelTime) continue;
    if (isEnemyDead(g, enemy)) continue;
    if (enemy.stunUntil > g.elapsed) continue;
    if (distanceBetween(player.x, player.y, enemy.x, enemy.y) > 0.68) continue;

    const frightened = g.overcharge > 0 && enemy.kind !== "overlord";
    if (frightened) {
      const points = 200 * g.overchargeChain * eventMultiplier(g);
      g.overchargeChain = Math.min(4, g.overchargeChain + 1);
      g.score += points;
      g.stats.enemiesStunned++;
      bumpCombo(g, 4);
      enemy.respawnAt = g.elapsed + 3;
      enemy.stunUntil = 0;
      enemy.lastCell = -1;
      addFloater(g, enemy.x, enemy.y, `+${points}`, "#93c5fd");
      addParticles(g, enemy.x, enemy.y, "#93c5fd", 14, 2.6);
      g.shake = Math.max(g.shake, 4);
      g.sfx.push("eat");
    } else {
      hitPlayer(g);
      return;
    }
  }
}

export function updateRun(g: RunState, dtRaw: number): void {
  const dt = clamp(dtRaw, 0, 0.05);
  if (g.status === "paused") return;
  if (g.status !== "playing") {
    decayVisuals(g, dt);
    return;
  }
  g.elapsed += dt;
  g.levelTime += dt;

  // Timers.
  if (g.overcharge > 0) {
    g.overcharge -= dt;
    if (g.overcharge <= 0) {
      g.overcharge = 0;
      g.overchargeChain = 1;
    }
  }
  if (g.freeze > 0) g.freeze = Math.max(0, g.freeze - dt);
  if (g.magnet > 0) g.magnet = Math.max(0, g.magnet - dt);
  if (g.cloak > 0) g.cloak = Math.max(0, g.cloak - dt);
  if (g.overdrive > 0) g.overdrive = Math.max(0, g.overdrive - dt);
  if (g.slow > 0) g.slow = Math.max(0, g.slow - dt);
  if (g.invuln > 0) g.invuln = Math.max(0, g.invuln - dt);
  if (g.dashCooldown > 0) g.dashCooldown = Math.max(0, g.dashCooldown - dt);
  if (g.dashTime > 0) g.dashTime = Math.max(0, g.dashTime - dt);
  if (g.portalCooldown > 0) g.portalCooldown = Math.max(0, g.portalCooldown - dt);
  if (g.phase > 0) {
    g.phase -= dt;
    if (g.phase <= 0) {
      g.phase = 0;
      const cx = Math.round(g.player.x);
      const cy = Math.round(g.player.y);
      if (!isFloor(g.maze, cx, cy)) g.phaseExit = true;
    }
  } else if (g.phaseExit) {
    if (isFloor(g.maze, Math.round(g.player.x), Math.round(g.player.y))) g.phaseExit = false;
  }

  for (const c of g.corruption) c.ttl -= dt;
  g.corruption = g.corruption.filter((c) => c.ttl > 0);

  // History for Rewind.
  const lastHist = g.history[g.history.length - 1];
  if (!lastHist || g.elapsed - lastHist.at >= 0.18) {
    g.history.push({ x: g.player.x, y: g.player.y, at: g.elapsed });
    if (g.history.length > 22) g.history.shift();
  }

  // Player.
  updatePlayer(g, dt);
  handlePortal(g);
  const pcx = Math.round(g.player.x);
  const pcy = Math.round(g.player.y);
  if (pcx >= 0 && pcx < COLS && pcy >= 0 && pcy < ROWS) {
    purgeCorruptionAt(g, pcx, pcy);
    collectAtCell(g, pcx, pcy);
  } else {
    g.onTerminal = false;
  }
  if (g.status !== "playing") return;
  sweepMagnet(g);
  spawnArtifactIfReady(g);
  if (g.shardsLeft.size === 0 && (!g.maze.boss || g.bossDefeated)) {
    completeLevel(g);
    return;
  }

  updateFruit(g);

  // Decoy and enemies.
  updateDecoy(g, dt);
  updateEnemies(g, dt);
  resolveCollisions(g);
  if (g.status !== "playing") return;
  if (g.shardsLeft.size === 0 && (!g.maze.boss || g.bossDefeated)) {
    completeLevel(g);
    return;
  }

  // Time Attack countdown.
  if (g.mode === "time") {
    g.timeLeft = Math.max(0, g.timeLeft - dt);
    if (g.timeLeft <= 0) {
      gameOver(g);
    }
  }

  decayVisuals(g, dt);
}

/* ------------------------------------------------------------------ */
/* Save and restore                                                    */
/* ------------------------------------------------------------------ */

export function hasProgress(g: RunState): boolean {
  if (g.board) return false;
  return (
    g.started &&
    (g.score > 0 ||
      g.stats.shards > 0 ||
      g.stats.dataCores > 0 ||
      g.level > 1 ||
      g.combo > 0 ||
      (g.mode === "time" && g.timeLeft < 99))
  );
}

export function saveRun(g: RunState): SavedRun {
  return {
    v: 1,
    mode: g.mode,
    seed: g.seed,
    level: g.level,
    dailyDate: g.dailyDate,
    score: g.score,
    shields: g.shields,
    maxShields: g.maxShields,
    combo: g.combo,
    maxMultiplier: g.maxMultiplier,
    elapsed: g.elapsed,
    timeLeft: g.timeLeft,
    upgrades: { ...g.upgrades },
    skin: g.skin,
    shardsLeft: Array.from(g.shardsLeft),
    coresEaten: g.coresEaten.slice(),
    dataEaten: g.dataEaten.slice(),
    bossCoresEaten: g.bossCoresEaten.slice(),
    pickupsTaken: g.pickupsTaken.slice(),
    bossShield: g.bossShield,
    bossDefeated: g.bossDefeated,
    bossDrones: g.bossDrones,
    artifact: g.artifact,
    terminalUsed: g.terminalUsed,
    ability: g.ability,
    stats: { ...g.stats },
    rngState: g.rngState,
    savedAt: Date.now(),
  };
}

export function parseSavedRun(raw: string | null, now = new Date()): SavedRun | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<SavedRun> | null;
    if (!data || data.v !== 1) return null;
    if (data.mode !== "classic" && data.mode !== "endless" && data.mode !== "daily" && data.mode !== "time") return null;
    if (!Number.isFinite(Number(data.seed)) || Number(data.seed) <= 0) return null;
    if (!Number.isFinite(Number(data.level)) || Number(data.level) < 1) return null;
    if (!Number.isFinite(Number(data.shields)) || Number(data.shields) < 1) return null;
    if (data.mode === "daily" && data.dailyDate !== todayString(now)) return null;
    if (!Array.isArray(data.shardsLeft)) return null;
    return data as SavedRun;
  } catch {
    return null;
  }
}

export function restoreRun(saved: SavedRun, now = new Date()): RunState | null {
  if (!saved || saved.v !== 1) return null;
  if (saved.mode === "daily" && saved.dailyDate !== todayString(now)) return null;
  if (saved.mode === "time" && (!Number.isFinite(saved.timeLeft) || saved.timeLeft <= 0)) return null;
  const g = createRun({
    mode: saved.mode,
    seed: saved.seed,
    level: saved.level,
    dailyDate: saved.dailyDate,
    upgrades: saved.upgrades,
    skin: saved.skin,
  });
  if (saved.mode === "daily" && g.maze.level !== dailyLevelFor(saved.dailyDate || todayString())) return null;
  if (saved.mode !== "daily" && g.level !== saved.level) {
    if (saved.mode === "classic" && (saved.level < 1 || saved.level > CAMPAIGN_LEVELS)) return null;
  }
  g.started = true;
  g.score = Math.max(0, Math.floor(Number(saved.score) || 0));
  g.shields = clamp(Math.floor(Number(saved.shields) || 0), 1, g.maxShields);
  g.combo = Math.max(0, Math.floor(Number(saved.combo) || 0));
  g.maxMultiplier = Math.max(1, Math.min(5, Number(saved.maxMultiplier) || 1));
  updateMultiplier(g);
  g.elapsed = Math.max(0, Number(saved.elapsed) || 0);
  if (saved.mode === "time") g.timeLeft = clamp(Number(saved.timeLeft) || 100, 1, 600);
  const validShards = new Set(g.maze.shardCells);
  g.shardsLeft = new Set(
    (Array.isArray(saved.shardsLeft) ? saved.shardsLeft : []).map(Number).filter((n) => validShards.has(n))
  );
  g.coresEaten = g.maze.powerCores.map((_, i) => Boolean(saved.coresEaten?.[i]));
  g.dataEaten = g.maze.dataCores.map((_, i) => Boolean(saved.dataEaten?.[i]));
  g.bossCoresEaten = g.maze.bossCores.map((_, i) => Boolean(saved.bossCoresEaten?.[i]));
  g.pickupsTaken = g.maze.powerUps.map((_, i) => Boolean(saved.pickupsTaken?.[i]));
  g.bossShield = g.maze.boss ? clamp(Math.floor(Number(saved.bossShield) || 0), 0, 3) : 0;
  g.bossDefeated = Boolean(saved.bossDefeated) && g.maze.boss;
  g.bossDrones = g.maze.boss ? clamp(Math.floor(Number(saved.bossDrones) || 0), 0, 3) : 0;
  if (g.bossDefeated) g.enemies = g.enemies.filter((e) => e.kind !== "overlord");
  g.artifact = saved.artifact === "taken" || saved.artifact === "active" ? saved.artifact : "hidden";
  g.terminalUsed = Boolean(saved.terminalUsed);
  g.ability = saved.ability && POWER_IDS.includes(saved.ability) ? saved.ability : null;
  const stats = saved.stats || emptyStats();
  g.stats = {
    shards: Math.max(0, Math.floor(Number(stats.shards) || 0)),
    dataCores: Math.max(0, Math.floor(Number(stats.dataCores) || 0)),
    enemiesStunned: Math.max(0, Math.floor(Number(stats.enemiesStunned) || 0)),
    shieldsLost: Math.max(0, Math.floor(Number(stats.shieldsLost) || 0)),
    terminals: Math.max(0, Math.floor(Number(stats.terminals) || 0)),
    artifacts: Math.max(0, Math.floor(Number(stats.artifacts) || 0)),
    levelDataCores: Math.max(0, Math.floor(Number(stats.levelDataCores) || 0)),
    levelShieldsLost: Math.max(0, Math.floor(Number(stats.levelShieldsLost) || 0)),
    fruits: Math.max(0, Math.floor(Number(stats.fruits) || 0)),
  };
  g.rngState = (Number(saved.rngState) >>> 0) || g.rngState;
  g.status = "paused";
  g.player = { x: g.maze.start.x, y: g.maze.start.y, dir: null, desiredDir: null };
  g.enemies.forEach((enemy, index) => {
    const home = g.maze.homes[enemy.homeIndex % g.maze.homes.length];
    enemy.x = home.x;
    enemy.y = home.y;
    enemy.dir = "up";
    enemy.releaseAt = g.levelTime + 1.2 + index * 0.45;
    enemy.respawnAt = 0;
    enemy.stunUntil = 0;
    enemy.cloakUntil = 0;
    enemy.nextCloakAt = g.elapsed + 4;
    enemy.bossNextSummonAt = g.levelTime + 6;
    enemy.lastCell = -1;
  });
  if (g.maze.boss && !g.bossDefeated && g.bossShield <= 0) g.bossShield = 1;
  g.message = "Run restored. Press Resume to continue.";
  g.messageUntil = g.elapsed + 6;
  g.sfx = [];
  return g;
}

/* ------------------------------------------------------------------ */
/* HUD snapshot                                                        */
/* ------------------------------------------------------------------ */

export function hudMessage(g: RunState): string {
  if (g.status === "playing" && g.onTerminal && !g.terminalUsed) {
    return "Terminal ready. Press E or tap Cache to open it.";
  }
  if (g.elapsed <= g.messageUntil && g.message) return g.message;
  return "";
}

export function snapshotHud(g: RunState): HudState {
  const maze = g.maze;
  const dur = durationMultiplier(g);
  const effects: HudEffect[] = [];
  if (g.overcharge > 0) {
    effects.push({ id: "overcharge", label: "Overcharge", remaining: g.overcharge, max: 7 * dur, color: "#60a5fa" });
  }
  if (g.phase > 0) {
    effects.push({ id: "phase", label: "Phase shift", remaining: g.phase, max: 5 * dur, color: "#22d3ee" });
  }
  if (g.freeze > 0) {
    effects.push({ id: "freeze", label: "Time freeze", remaining: g.freeze, max: 6 * dur, color: "#93c5fd" });
  }
  if (g.magnet > 0) {
    effects.push({ id: "magnet", label: "Magnet", remaining: g.magnet, max: 7 * dur, color: "#f472b6" });
  }
  if (g.cloak > 0) {
    effects.push({ id: "cloak", label: "Cloak", remaining: g.cloak, max: 6 * dur, color: "#c4b5fd" });
  }
  if (g.overdrive > 0) {
    effects.push({ id: "overdrive", label: "Overdrive", remaining: g.overdrive, max: 5 * dur, color: "#fb923c" });
  }
  if (g.slow > 0) {
    effects.push({ id: "slow", label: "Toxin slow", remaining: g.slow, max: 1.1, color: "#84cc16" });
  }
  return {
    status: g.status,
    mode: g.mode,
    seed: g.seed,
    level: g.level,
    worldIndex: maze.worldIndex,
    patternName: PATTERN_INFO[maze.pattern].name,
    patternDesc: PATTERN_INFO[maze.pattern].desc,
    boardName: maze.boardName ?? null,
    boardSlug: maze.boardSlug ?? null,
    fruit: g.fruit
      ? {
          kind: g.fruit.kind,
          name: FRUIT_INFO[g.fruit.kind].name,
          points: FRUIT_INFO[g.fruit.kind].points,
          remaining: Math.max(0, g.fruit.until - g.elapsed),
        }
      : null,
    worldName: WORLDS[maze.worldIndex].name,
    worldRule: WORLDS[maze.worldIndex].rule,
    worldLevel: worldLevelFor(g.level),
    score: g.score,
    shields: g.shields,
    maxShields: g.maxShields,
    combo: g.combo,
    multiplier: g.multiplier,
    comboProgress: (g.combo % 8) / 8,
    maxMultiplier: g.maxMultiplier,
    shardsLeft: g.shardsLeft.size,
    totalShards: g.totalShards,
    dataLeft: g.dataEaten.filter((e) => !e).length,
    dataTotal: g.maze.dataCores.length,
    coresLeft: g.coresEaten.filter((e) => !e).length,
    boss: g.maze.boss,
    bossShield: g.bossShield,
    bossCoresLeft: g.bossCoresEaten.filter((e) => !e).length,
    bossDefeated: g.bossDefeated,
    ability: g.ability,
    effects,
    dashCooldown: g.dashCooldown,
    dashReady: g.dashCooldown <= 0,
    onTerminal: g.onTerminal,
    terminalUsed: g.terminalUsed,
    timeLeft: g.timeLeft,
    elapsed: g.elapsed,
    dailyDate: g.dailyDate,
    event: g.event,
    stats: { ...g.stats },
    lastClear: g.lastClear ? { ...g.lastClear } : null,
    lastReward: g.lastReward ? { ...g.lastReward } : null,
    artifact: g.artifact,
    message: hudMessage(g),
    skin: g.skin,
    campaign: g.mode === "classic",
  };
}
