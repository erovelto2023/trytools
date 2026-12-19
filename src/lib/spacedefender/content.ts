/**
 * Space Defender 2030 — content tables and shared types.
 * Pure data with no browser code, so the rules can be tested with Node.
 */

export const VIEW_W = 480;
export const VIEW_H = 720;
export const CAMPAIGN_MISSIONS = 120;
export const GALAXY_COUNT = 12;
export const MISSIONS_PER_GALAXY = 10;
export const START_LIVES = 3;
export const MAX_WEAPON_LEVEL = 5;
export const MAX_UPGRADE = 5;

export type ModeId = "campaign" | "endless" | "bossrush" | "survival" | "time" | "defense" | "daily";
export type Status = "ready" | "playing" | "paused" | "level-clear" | "game-over" | "victory";
export type ShipId =
  | "falcon"
  | "viper"
  | "titan"
  | "phantom"
  | "nova"
  | "hunter"
  | "tempest"
  | "destroyer"
  | "phoenix"
  | "quantum";
export type WeaponId = "laser" | "plasma" | "spread" | "seeker" | "railgun";
export type EnemyKind =
  | "scout"
  | "interceptor"
  | "bomber"
  | "sniper"
  | "shield"
  | "swarmer"
  | "mothership"
  | "phantom"
  | "hunter"
  | "destroyer"
  | "repair"
  | "kamikaze";
export type PowerId =
  | "double"
  | "triple"
  | "rapid"
  | "shield"
  | "life"
  | "missiles"
  | "energy"
  | "speed"
  | "magnet"
  | "emp"
  | "megabomb"
  | "timeslow"
  | "repair"
  | "invincible"
  | "score";
export type ObjectiveKind = "elimination" | "survival" | "collection" | "defense" | "rescue" | "assault" | "boss" | "time";
export type UpgradeId = "engine" | "armor" | "shields" | "weapons" | "targeting" | "energy" | "missiles" | "repair";
export type FormationKind = "v" | "diamond" | "circle" | "horizontal" | "columns" | "swarm" | "surround" | "split" | "ambush" | "escort";
export type EventId =
  | "alien-invasion"
  | "asteroid-storm"
  | "weapon-overload"
  | "double-score"
  | "mothership-arrival"
  | "emp-storm"
  | "golden-ship"
  | "black-hole"
  | "reinforcements"
  | "final-countdown";
export type HazardKind = "asteroids" | "mines" | "meteors" | "blackhole" | "solarflare" | "electric";
export type EffectKey =
  | "double"
  | "rapid"
  | "speed"
  | "magnet"
  | "invincible"
  | "score"
  | "timeslow"
  | "cloak"
  | "overdrive"
  | "barrage";

export type ShipDef = {
  id: ShipId;
  name: string;
  specialty: string;
  abilityName: string;
  abilityDesc: string;
  abilityCooldown: number;
  speed: number;
  armor: number;
  firepower: number;
  cost: number;
  color: string;
  accent: string;
};

export type WeaponDef = {
  id: WeaponId;
  name: string;
  desc: string;
  rate: number;
  damage: number;
  color: string;
  sfx: string;
};

export type EnemyDef = {
  kind: EnemyKind;
  name: string;
  desc: string;
  hp: number;
  speed: number;
  radius: number;
  score: number;
  fire: number;
  color: string;
};

export type GalaxyDef = {
  index: number;
  name: string;
  theme: string;
  hazard: HazardKind;
  bg: [string, string, string];
  accent: string;
  pool: EnemyKind[];
};

export type BossDef = {
  index: number;
  id: string;
  name: string;
  desc: string;
  color: string;
  accent: string;
  hp: number;
  patterns: [string[], string[], string[]];
};

export type PowerDef = {
  id: PowerId;
  name: string;
  desc: string;
  color: string;
  glyph: string;
  instant: boolean;
};

export type UpgradeDef = {
  id: UpgradeId;
  name: string;
  desc: string;
  costs: number[];
};

export type AchievementDef = {
  id: string;
  name: string;
  desc: string;
};

export type ModeDef = {
  id: ModeId;
  name: string;
  short: string;
  desc: string;
};

export type EventDef = {
  id: EventId;
  name: string;
  desc: string;
};

export const SHIPS: ShipDef[] = [
  {
    id: "falcon",
    name: "FALCON X",
    specialty: "Balanced",
    abilityName: "Precision Beam",
    abilityDesc: "Fires a piercing beam up the screen.",
    abilityCooldown: 12,
    speed: 1,
    armor: 1,
    firepower: 1,
    cost: 0,
    color: "#38bdf8",
    accent: "#e0f2fe",
  },
  {
    id: "viper",
    name: "VIPER",
    specialty: "Speed",
    abilityName: "Overdrive",
    abilityDesc: "Boosts speed, fire rate and immunity for 4 seconds.",
    abilityCooldown: 12,
    speed: 1.3,
    armor: 0.8,
    firepower: 0.9,
    cost: 600,
    color: "#4ade80",
    accent: "#dcfce7",
  },
  {
    id: "titan",
    name: "TITAN",
    specialty: "Heavy armor",
    abilityName: "Shield Barrier",
    abilityDesc: "Adds 3 shield points and blocks hits for 1.5 seconds.",
    abilityCooldown: 14,
    speed: 0.82,
    armor: 1.5,
    firepower: 0.95,
    cost: 900,
    color: "#fbbf24",
    accent: "#fef3c7",
  },
  {
    id: "phantom",
    name: "PHANTOM",
    specialty: "Stealth",
    abilityName: "Cloak",
    abilityDesc: "Turn invisible for 5 seconds. Enemies cannot aim at you.",
    abilityCooldown: 15,
    speed: 1.15,
    armor: 0.85,
    firepower: 1.05,
    cost: 1400,
    color: "#a78bfa",
    accent: "#ede9fe",
  },
  {
    id: "nova",
    name: "NOVA",
    specialty: "Energy",
    abilityName: "Plasma Burst",
    abilityDesc: "Blasts every enemy and bullet near your ship.",
    abilityCooldown: 13,
    speed: 1,
    armor: 1,
    firepower: 1.15,
    cost: 1600,
    color: "#f472b6",
    accent: "#fce7f3",
  },
  {
    id: "hunter",
    name: "HUNTER",
    specialty: "Targeting",
    abilityName: "Missile Barrage",
    abilityDesc: "Launches six homing missiles at nearby enemies.",
    abilityCooldown: 13,
    speed: 0.95,
    armor: 1,
    firepower: 1.1,
    cost: 1800,
    color: "#fb923c",
    accent: "#ffedd5",
  },
  {
    id: "tempest",
    name: "TEMPEST",
    specialty: "Electric",
    abilityName: "Chain Lightning",
    abilityDesc: "Zaps up to eight enemies in a chain.",
    abilityCooldown: 13,
    speed: 1.05,
    armor: 0.9,
    firepower: 1.05,
    cost: 2000,
    color: "#22d3ee",
    accent: "#cffafe",
  },
  {
    id: "destroyer",
    name: "DESTROYER",
    specialty: "Heavy weapons",
    abilityName: "Multi-Cannon Barrage",
    abilityDesc: "Fires a wide cannon spread for 3.5 seconds.",
    abilityCooldown: 16,
    speed: 0.8,
    armor: 1.35,
    firepower: 1.3,
    cost: 2400,
    color: "#f87171",
    accent: "#fee2e2",
  },
  {
    id: "phoenix",
    name: "PHOENIX",
    specialty: "Recovery",
    abilityName: "Rebirth",
    abilityDesc: "Revives you once per run. Active use restores health.",
    abilityCooldown: 14,
    speed: 0.95,
    armor: 1,
    firepower: 1,
    cost: 2800,
    color: "#fb7185",
    accent: "#ffe4e6",
  },
  {
    id: "quantum",
    name: "QUANTUM",
    specialty: "Advanced",
    abilityName: "Phase Teleport",
    abilityDesc: "Teleports you up the screen and clears nearby bullets.",
    abilityCooldown: 10,
    speed: 1.2,
    armor: 0.9,
    firepower: 1.1,
    cost: 3200,
    color: "#818cf8",
    accent: "#e0e7ff",
  },
];

export const WEAPONS: WeaponDef[] = [
  {
    id: "laser",
    name: "Laser Cannon",
    desc: "Fast steady fire. Grows to a wide multi-beam array.",
    rate: 8.5,
    damage: 9,
    color: "#67e8f9",
    sfx: "laser",
  },
  {
    id: "plasma",
    name: "Plasma Blaster",
    desc: "Slow heavy orbs that splash damage to nearby enemies.",
    rate: 3.6,
    damage: 30,
    color: "#c084fc",
    sfx: "plasma",
  },
  {
    id: "spread",
    name: "Spread Cannon",
    desc: "A fan of shots that covers a wide area.",
    rate: 4.2,
    damage: 8,
    color: "#fbbf24",
    sfx: "spread",
  },
  {
    id: "seeker",
    name: "Seeker Gun",
    desc: "Homing shots that chase the nearest target.",
    rate: 2.8,
    damage: 14,
    color: "#34d399",
    sfx: "seeker",
  },
  {
    id: "railgun",
    name: "Railgun",
    desc: "Slow piercing slugs that cut through a line of ships.",
    rate: 1.5,
    damage: 58,
    color: "#f472b6",
    sfx: "rail",
  },
];

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  scout: {
    kind: "scout",
    name: "SCOUT",
    desc: "Fast basic attacker.",
    hp: 22,
    speed: 82,
    radius: 12,
    score: 100,
    fire: 1.9,
    color: "#f97316",
  },
  interceptor: {
    kind: "interceptor",
    name: "INTERCEPTOR",
    desc: "Pursues your ship.",
    hp: 32,
    speed: 128,
    radius: 13,
    score: 250,
    fire: 1.6,
    color: "#f472b6",
  },
  bomber: {
    kind: "bomber",
    name: "BOMBER",
    desc: "Drops bombs that burst into fragments.",
    hp: 62,
    speed: 62,
    radius: 17,
    score: 500,
    fire: 2.2,
    color: "#fb923c",
  },
  sniper: {
    kind: "sniper",
    name: "SNIPER",
    desc: "Charges a fast aimed beam.",
    hp: 46,
    speed: 55,
    radius: 14,
    score: 400,
    fire: 2.9,
    color: "#a78bfa",
  },
  shield: {
    kind: "shield",
    name: "SHIELD GUARD",
    desc: "Halves damage to nearby enemies.",
    hp: 78,
    speed: 56,
    radius: 17,
    score: 450,
    fire: 2.4,
    color: "#e879f9",
  },
  swarmer: {
    kind: "swarmer",
    name: "SWARMER",
    desc: "Attacks in large groups.",
    hp: 16,
    speed: 152,
    radius: 10,
    score: 150,
    fire: 2.7,
    color: "#fde047",
  },
  mothership: {
    kind: "mothership",
    name: "MOTHERSHIP",
    desc: "Launches smaller ships and fans of shots.",
    hp: 280,
    speed: 30,
    radius: 34,
    score: 2500,
    fire: 2.5,
    color: "#f43f5e",
  },
  phantom: {
    kind: "phantom",
    name: "PHANTOM",
    desc: "Fades out and becomes untouchable.",
    hp: 42,
    speed: 96,
    radius: 13,
    score: 600,
    fire: 2,
    color: "#c4b5fd",
  },
  hunter: {
    kind: "hunter",
    name: "HUNTER DRONE",
    desc: "Tracks your movement and leads its shots.",
    hp: 52,
    speed: 106,
    radius: 14,
    score: 500,
    fire: 1.7,
    color: "#fb7185",
  },
  destroyer: {
    kind: "destroyer",
    name: "DESTROYER",
    desc: "Heavy armor and a three-way cannon.",
    hp: 150,
    speed: 40,
    radius: 22,
    score: 1000,
    fire: 2,
    color: "#94a3b8",
  },
  repair: {
    kind: "repair",
    name: "REPAIR UNIT",
    desc: "Repairs nearby enemies.",
    hp: 58,
    speed: 56,
    radius: 14,
    score: 550,
    fire: 0,
    color: "#2dd4bf",
  },
  kamikaze: {
    kind: "kamikaze",
    name: "KAMIKAZE",
    desc: "Dives into your ship.",
    hp: 24,
    speed: 150,
    radius: 11,
    score: 200,
    fire: 0,
    color: "#ef4444",
  },
};

export const ENEMY_ORDER: EnemyKind[] = [
  "scout",
  "interceptor",
  "bomber",
  "sniper",
  "shield",
  "swarmer",
  "mothership",
  "phantom",
  "hunter",
  "destroyer",
  "repair",
  "kamikaze",
];

export const GALAXIES: GalaxyDef[] = [
  {
    index: 0,
    name: "Solar Frontier",
    theme: "Earth's solar system",
    hazard: "asteroids",
    bg: ["#071226", "#0d2144", "#134e6f"],
    accent: "#38bdf8",
    pool: ["scout", "interceptor", "bomber"],
  },
  {
    index: 1,
    name: "Orion Sector",
    theme: "Asteroid fields",
    hazard: "asteroids",
    bg: ["#0b1220", "#1e293b", "#3b2f2a"],
    accent: "#fbbf24",
    pool: ["scout", "interceptor", "swarmer", "bomber", "shield"],
  },
  {
    index: 2,
    name: "Crimson Nebula",
    theme: "Red energy clouds",
    hazard: "solarflare",
    bg: ["#1b0710", "#3b0a1e", "#6b1230"],
    accent: "#fb7185",
    pool: ["scout", "bomber", "sniper", "interceptor", "kamikaze"],
  },
  {
    index: 3,
    name: "Frozen Expanse",
    theme: "Ice planets",
    hazard: "mines",
    bg: ["#06131f", "#0c2a42", "#1e4d6b"],
    accent: "#7dd3fc",
    pool: ["scout", "shield", "sniper", "bomber", "hunter"],
  },
  {
    index: 4,
    name: "Titan Reach",
    theme: "Alien military bases",
    hazard: "meteors",
    bg: ["#141021", "#2b1d3d", "#4c2a6b"],
    accent: "#c084fc",
    pool: ["destroyer", "hunter", "scout", "shield", "interceptor"],
  },
  {
    index: 5,
    name: "Shadow Galaxy",
    theme: "Dark space",
    hazard: "blackhole",
    bg: ["#03040c", "#0b0f22", "#1b1636"],
    accent: "#818cf8",
    pool: ["phantom", "hunter", "sniper", "interceptor", "shield"],
  },
  {
    index: 6,
    name: "Quantum Rift",
    theme: "Space distortions",
    hazard: "electric",
    bg: ["#041618", "#07343a", "#0e5a63"],
    accent: "#2dd4bf",
    pool: ["phantom", "swarmer", "repair", "interceptor", "hunter"],
  },
  {
    index: 7,
    name: "Cyber Nexus",
    theme: "Robotic civilizations",
    hazard: "electric",
    bg: ["#06101c", "#0a2338", "#123a52"],
    accent: "#22d3ee",
    pool: ["destroyer", "shield", "repair", "sniper", "interceptor"],
  },
  {
    index: 8,
    name: "Dragon Nebula",
    theme: "Ancient alien species",
    hazard: "solarflare",
    bg: ["#1a0d04", "#3d1c08", "#6b3210"],
    accent: "#fb923c",
    pool: ["bomber", "destroyer", "kamikaze", "hunter", "sniper"],
  },
  {
    index: 9,
    name: "Void Territory",
    theme: "Enemy strongholds",
    hazard: "blackhole",
    bg: ["#0a0614", "#1b0f33", "#2e1a52"],
    accent: "#a855f7",
    pool: ["destroyer", "shield", "phantom", "mothership", "bomber"],
  },
  {
    index: 10,
    name: "Omega Sector",
    theme: "Elite alien fleets",
    hazard: "mines",
    bg: ["#0d0a04", "#2a2008", "#4d3a10"],
    accent: "#facc15",
    pool: ["interceptor", "hunter", "sniper", "destroyer", "shield", "repair"],
  },
  {
    index: 11,
    name: "Final Frontier",
    theme: "The final invasion",
    hazard: "meteors",
    bg: ["#12040a", "#32081a", "#5c0f2e"],
    accent: "#f43f5e",
    pool: ["mothership", "phantom", "destroyer", "kamikaze", "hunter", "shield", "sniper"],
  },
];

export const BOSSES: BossDef[] = [
  {
    index: 0,
    id: "iron-titan",
    name: "IRON TITAN",
    desc: "A massive armored battleship with heavy side cannons.",
    color: "#94a3b8",
    accent: "#f97316",
    hp: 1150,
    patterns: [
      ["fan", "aimed"],
      ["fan", "rain", "aimed"],
      ["rings", "fan", "sweep"],
    ],
  },
  {
    index: 1,
    id: "swarm-queen",
    name: "THE SWARM QUEEN",
    desc: "Releases waves of attack drones from her hive.",
    color: "#f43f5e",
    accent: "#fde047",
    hp: 1500,
    patterns: [
      ["minions", "aimed"],
      ["minions", "fan", "spiral"],
      ["minions", "rings", "spiral"],
    ],
  },
  {
    index: 2,
    id: "void-reaper",
    name: "VOID REAPER",
    desc: "Creates dark energy projectiles and sweeping beams.",
    color: "#6366f1",
    accent: "#c084fc",
    hp: 1850,
    patterns: [
      ["spiral", "aimed"],
      ["spiral", "rain", "laser"],
      ["rings", "laser", "spiral"],
    ],
  },
  {
    index: 3,
    id: "cyber-overlord",
    name: "CYBER OVERLORD",
    desc: "Controls robotic formations with laser and fan fire.",
    color: "#22d3ee",
    accent: "#3b82f6",
    hp: 2200,
    patterns: [
      ["fan", "laser"],
      ["fan", "aimed", "minions"],
      ["sweep", "fan", "rings"],
    ],
  },
  {
    index: 4,
    id: "frost-destroyer",
    name: "FROST DESTROYER",
    desc: "Freezes sections of the field with falling ice shards.",
    color: "#7dd3fc",
    accent: "#e0f2fe",
    hp: 2550,
    patterns: [
      ["rain", "fan"],
      ["rings", "rain", "aimed"],
      ["laser", "rings", "fan"],
    ],
  },
  {
    index: 5,
    id: "inferno-prime",
    name: "INFERNO PRIME",
    desc: "Fires explosive waves of burning plasma.",
    color: "#fb923c",
    accent: "#ef4444",
    hp: 2900,
    patterns: [
      ["fan", "rings"],
      ["rings", "aimed", "rain"],
      ["sweep", "rings", "fan"],
    ],
  },
  {
    index: 6,
    id: "quantum-beast",
    name: "QUANTUM BEAST",
    desc: "Teleports around the field and strikes from new angles.",
    color: "#2dd4bf",
    accent: "#a78bfa",
    hp: 3250,
    patterns: [
      ["aimed", "spiral"],
      ["laser", "spiral", "minions"],
      ["rings", "laser", "aimed"],
    ],
  },
  {
    index: 7,
    id: "omega-mothership",
    name: "OMEGA MOTHERSHIP",
    desc: "Launches multiple attack formations from its bays.",
    color: "#a855f7",
    accent: "#f472b6",
    hp: 3600,
    patterns: [
      ["minions", "fan"],
      ["minions", "rings", "rain"],
      ["sweep", "minions", "fan"],
    ],
  },
  {
    index: 8,
    id: "annihilator",
    name: "THE ANNIHILATOR",
    desc: "Uses every weapon system in its arsenal.",
    color: "#facc15",
    accent: "#f97316",
    hp: 3950,
    patterns: [
      ["fan", "rain", "aimed"],
      ["laser", "rings", "fan"],
      ["sweep", "rings", "rain"],
    ],
  },
  {
    index: 9,
    id: "void-emperor",
    name: "VOID EMPEROR",
    desc: "The final multi-stage boss of the Void Collective.",
    color: "#e879f9",
    accent: "#f43f5e",
    hp: 4400,
    patterns: [
      ["spiral", "fan", "laser"],
      ["rings", "minions", "laser"],
      ["sweep", "spiral", "rings", "laser"],
    ],
  },
];

export const POWERS: PowerDef[] = [
  { id: "double", name: "Double Damage", desc: "Doubles weapon damage for 12 seconds.", color: "#f97316", glyph: "2x", instant: false },
  { id: "triple", name: "Weapon Core", desc: "Evolves your weapon to the next level (max 5).", color: "#38bdf8", glyph: "W", instant: false },
  { id: "rapid", name: "Rapid Fire", desc: "Fires 70% faster for 12 seconds.", color: "#fbbf24", glyph: "RF", instant: false },
  { id: "shield", name: "Shield", desc: "Adds one shield point (max 5).", color: "#22d3ee", glyph: "S", instant: false },
  { id: "life", name: "Extra Life", desc: "Adds one life (max 5).", color: "#f43f5e", glyph: "+1", instant: false },
  { id: "missiles", name: "Missile Pack", desc: "Refills your missile bay.", color: "#fb7185", glyph: "M", instant: false },
  { id: "energy", name: "Energy Boost", desc: "Fills your special ability charge.", color: "#a3e635", glyph: "E", instant: false },
  { id: "speed", name: "Speed Boost", desc: "Moves 40% faster for 12 seconds.", color: "#34d399", glyph: "SP", instant: false },
  { id: "magnet", name: "Magnet", desc: "Pulls nearby pickups to your ship for 12 seconds.", color: "#c084fc", glyph: "MG", instant: false },
  { id: "emp", name: "EMP", desc: "Stuns all enemy ships for 4 seconds.", color: "#93c5fd", glyph: "EM", instant: true },
  { id: "megabomb", name: "Mega Bomb", desc: "Damages every enemy and clears enemy shots.", color: "#f97316", glyph: "MB", instant: true },
  { id: "timeslow", name: "Time Slow", desc: "Slows enemies and their shots for 5 seconds.", color: "#818cf8", glyph: "TS", instant: false },
  { id: "repair", name: "Repair Kit", desc: "Restores 45% of your health.", color: "#4ade80", glyph: "+", instant: false },
  { id: "invincible", name: "Invincibility", desc: "Blocks all damage for 6 seconds.", color: "#fde047", glyph: "IN", instant: false },
  { id: "score", name: "Score Multiplier", desc: "Doubles awarded points for 15 seconds.", color: "#f472b6", glyph: "x2", instant: false },
];

export const POWERS_BY_ID: Record<PowerId, PowerDef> = POWERS.reduce(
  (map, power) => {
    map[power.id] = power;
    return map;
  },
  {} as Record<PowerId, PowerDef>
);

export const UPGRADES: UpgradeDef[] = [
  { id: "engine", name: "Engine", desc: "+8% ship speed per level.", costs: [200, 380, 650, 1000, 1500] },
  { id: "armor", name: "Armor", desc: "+10% ship health per level.", costs: [200, 380, 650, 1000, 1500] },
  { id: "shields", name: "Shields", desc: "+1 shield point at the start of each run.", costs: [300, 550, 900, 1400, 2000] },
  { id: "weapons", name: "Weapons", desc: "+8% weapon damage per level.", costs: [250, 450, 750, 1150, 1700] },
  { id: "targeting", name: "Targeting", desc: "+5% fire rate per level.", costs: [250, 450, 750, 1150, 1700] },
  { id: "energy", name: "Energy Core", desc: "-8% special ability cooldown per level.", costs: [200, 380, 650, 1000, 1500] },
  { id: "missiles", name: "Missile System", desc: "+2 missile capacity and +10% missile damage per level.", costs: [200, 380, 650, 1000, 1500] },
  { id: "repair", name: "Repair System", desc: "+8% health restored after each cleared wave.", costs: [180, 340, 580, 900, 1350] },
];

export const UPGRADE_TIERS = ["Standard", "Enhanced", "Advanced", "Elite", "Legendary", "Mythic"];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first-contact", name: "FIRST CONTACT", desc: "Destroy your first enemy." },
  { id: "ace-pilot", name: "ACE PILOT", desc: "Destroy 100 enemies." },
  { id: "fleet-breaker", name: "FLEET BREAKER", desc: "Destroy 1,000 enemies." },
  { id: "boss-hunter", name: "BOSS HUNTER", desc: "Defeat five bosses." },
  { id: "survivor", name: "SURVIVOR", desc: "Reach wave 25 in Endless Invasion." },
  { id: "perfect-defense", name: "PERFECT DEFENSE", desc: "Complete a mission without damage." },
  { id: "galactic-hero", name: "GALACTIC HERO", desc: "Complete five galaxies." },
  { id: "void-slayer", name: "VOID SLAYER", desc: "Defeat the Void Emperor." },
];

export const MODES: ModeDef[] = [
  {
    id: "campaign",
    name: "Campaign",
    short: "Campaign",
    desc: "120 missions across 12 galaxies. Push back the Void Collective and defeat ten bosses.",
  },
  {
    id: "endless",
    name: "Endless Invasion",
    short: "Endless",
    desc: "Unlimited waves. Fair random formations, events and a boss every 10 waves.",
  },
  {
    id: "bossrush",
    name: "Boss Rush",
    short: "Boss Rush",
    desc: "Face all 10 alien bosses in a row with three lives.",
  },
  {
    id: "survival",
    name: "Survival",
    short: "Survival",
    desc: "Stay alive in an asteroid field while enemy packs hunt you.",
  },
  {
    id: "time",
    name: "Time Attack",
    short: "Time Attack",
    desc: "Score as high as you can in 90 seconds.",
  },
  {
    id: "defense",
    name: "Defense Command",
    short: "Defense",
    desc: "Protect Earth's orbital station from endless attack waves.",
  },
  {
    id: "daily",
    name: "Daily Galactic Challenge",
    short: "Daily",
    desc: "The same seeded battle for every pilot today: six waves and a boss.",
  },
];

export const MODES_BY_ID: Record<ModeId, ModeDef> = MODES.reduce(
  (map, mode) => {
    map[mode.id] = mode;
    return map;
  },
  {} as Record<ModeId, ModeDef>
);

export const EVENTS: EventDef[] = [
  { id: "alien-invasion", name: "ALIEN INVASION", desc: "A massive enemy formation enters the field." },
  { id: "asteroid-storm", name: "ASTEROID STORM", desc: "Asteroids flood the battlefield." },
  { id: "weapon-overload", name: "WEAPON OVERLOAD", desc: "Primary weapons hit harder and fire faster." },
  { id: "double-score", name: "DOUBLE SCORE", desc: "All points are doubled." },
  { id: "mothership-arrival", name: "MOTHERSHIP ARRIVAL", desc: "A mothership enters the field." },
  { id: "emp-storm", name: "EMP STORM", desc: "Enemy weapons are offline." },
  { id: "golden-ship", name: "GOLDEN SHIP", desc: "A rare bonus ship appears. Shoot it for 3,000 points." },
  { id: "black-hole", name: "BLACK HOLE", desc: "A black hole changes gravity on the field." },
  { id: "reinforcements", name: "REINFORCEMENTS", desc: "Two allied wingmen join the battle." },
  { id: "final-countdown", name: "FINAL COUNTDOWN", desc: "High-intensity attack for 12 seconds." },
];

export const EVENT_NAMES: Record<EventId, string> = EVENTS.reduce(
  (map, event) => {
    map[event.id] = event.name;
    return map;
  },
  {} as Record<EventId, string>
);

export const EFFECT_KEYS: EffectKey[] = [
  "double",
  "rapid",
  "speed",
  "magnet",
  "invincible",
  "score",
  "timeslow",
  "cloak",
  "overdrive",
  "barrage",
];

export const EFFECT_INFO: Record<EffectKey, { name: string; glyph: string; color: string }> = {
  double: { name: "Double Damage", glyph: "2x", color: "#f97316" },
  rapid: { name: "Rapid Fire", glyph: "RF", color: "#fbbf24" },
  speed: { name: "Speed Boost", glyph: "SP", color: "#34d399" },
  magnet: { name: "Magnet", glyph: "MG", color: "#c084fc" },
  invincible: { name: "Invincible", glyph: "IN", color: "#fde047" },
  score: { name: "Score x2", glyph: "x2", color: "#f472b6" },
  timeslow: { name: "Time Slow", glyph: "TS", color: "#818cf8" },
  cloak: { name: "Cloak", glyph: "CL", color: "#a78bfa" },
  overdrive: { name: "Overdrive", glyph: "OD", color: "#4ade80" },
  barrage: { name: "Barrage", glyph: "BR", color: "#f87171" },
};

export const FORMATIONS: { kind: FormationKind; name: string; desc: string }[] = [
  { kind: "v", name: "V Formation", desc: "A pointed wedge that sweeps down." },
  { kind: "diamond", name: "Diamond Formation", desc: "A tight diamond that holds the line." },
  { kind: "circle", name: "Circular Formation", desc: "Orbits a centre point." },
  { kind: "horizontal", name: "Horizontal Fleet", desc: "A wide line that crosses the screen." },
  { kind: "columns", name: "Vertical Columns", desc: "Columns that weave down." },
  { kind: "swarm", name: "Swarm Attack", desc: "Fast packs that chase you." },
  { kind: "surround", name: "Surround Formation", desc: "Flanks from both sides." },
  { kind: "split", name: "Split Attack", desc: "Two groups split left and right." },
  { kind: "ambush", name: "Ambush Formation", desc: "Divers strike from the flanks." },
  { kind: "escort", name: "Boss Escort", desc: "A mothership with guard ships." },
];

export const FORMATION_ORDER: FormationKind[] = FORMATIONS.map((item) => item.kind);

export const RARE_ITEMS = [
  "Alien Technology",
  "Quantum Core",
  "Ancient Energy Crystal",
  "Ship Blueprint",
  "Rare Weapon Component",
  "Galaxy Fragment",
  "Legendary Pilot Medal",
];

export const CATALOG = {
  ships: SHIPS,
  weapons: WEAPONS,
  enemies: ENEMY_ORDER,
  galaxies: GALAXIES,
  bosses: BOSSES,
  powers: POWERS,
  upgrades: UPGRADES,
  achievements: ACHIEVEMENTS,
  modes: MODES,
  events: EVENTS,
  formations: FORMATIONS,
};

/* ---------------------------- run state types ---------------------------- */

export type PlayerState = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  shield: number;
  invuln: number;
  missiles: number;
  maxMissiles: number;
  weaponLevel: number;
  abilityCharge: number;
  abilityMax: number;
  reviveAvailable: boolean;
  fireTimer: number;
  specialTimer: number;
  hitFlash: number;
};

export type EnemyState = {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseX: number;
  targetY: number;
  hp: number;
  maxHp: number;
  r: number;
  age: number;
  pattern: string;
  swayAmp: number;
  swayFreq: number;
  hold: number;
  fireTimer: number;
  stun: number;
  score: number;
  tier: number;
  alpha: number;
  state: number;
  stateTimer: number;
  timer: number;
  golden: boolean;
  carryCore: boolean;
  isInstallation: boolean;
  healTimer: number;
  seed: number;
};

export type BossState = {
  index: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  armor: number[];
  maxArmor: number;
  phase: number;
  age: number;
  entering: number;
  timer: number;
  patternTimer: number;
  patternIndex: number;
  patternStep: number;
  coreOpen: boolean;
  coreTimer: number;
  invuln: number;
  stunned: number;
  minionTimer: number;
  spiralAngle: number;
  dying: number;
};

export type PlayerBullet = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  pierce: number;
  homing: boolean;
  life: number;
  kind: string;
  color: string;
  splash: number;
  hit: boolean;
  hitIds: number[];
};

export type EnemyBullet = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  life: number;
  kind: string;
  color: string;
};

export type Pickup = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: "power" | "core" | "rare" | "astronaut";
  power: PowerId | null;
  rare: string;
  age: number;
  life: number;
};

export type Hazard = {
  kind: "asteroid" | "mine" | "blackhole" | "flare" | "electric";
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  age: number;
  life: number;
  state: number;
  timer: number;
  rot: number;
};

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
};

export type FloatText = {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
};

export type Ally = {
  x: number;
  y: number;
  ox: number;
  oy: number;
  fireTimer: number;
  life: number;
};

export type ActiveEvent = {
  id: EventId;
  name: string;
  desc: string;
  until: number;
};

export type Effects = Record<EffectKey, number>;

export type Objective = {
  kind: ObjectiveKind;
  label: string;
  need: number;
  have: number;
  timeLeft: number;
  stationHp: number;
  maxStationHp: number;
  done: boolean;
};

export type Announce = {
  title: string;
  sub: string;
  until: number;
};

export type ClearInfo = {
  mission: number;
  base: number;
  perfect: boolean;
  perfectBonus: number;
  accuracy: number;
  accuracyBonus: number;
  accuracyLabel: string;
  credits: number;
  nextMission: number | null;
};

export type RunStats = {
  kills: number;
  shotsFired: number;
  shotsHit: number;
  bossKills: number;
  powerups: number;
  rare: number;
  cores: number;
  asteroids: number;
  maxCombo: number;
  damageTaken: number;
  wavesCleared: number;
};

export type SpawnOrder = {
  delay: number;
  kind: EnemyKind;
  x: number;
  y: number;
  pattern: string;
  baseX: number;
  targetY: number;
  swayAmp: number;
  swayFreq: number;
  hold: number;
  tierBoost: number;
  golden: boolean;
  carryCore: boolean;
  isInstallation: boolean;
  hpScale: number;
};

export type RunState = {
  mode: ModeId;
  status: Status;
  seed: number;
  rngState: number;
  dailyDate: string | null;
  level: number;
  galaxy: number;
  time: number;
  score: number;
  combo: number;
  comboTimer: number;
  lives: number;
  maxLives: number;
  shipId: ShipId;
  weaponId: WeaponId;
  upgrades: Record<UpgradeId, number>;
  player: PlayerState;
  enemies: EnemyState[];
  playerBullets: PlayerBullet[];
  enemyBullets: EnemyBullet[];
  pickups: Pickup[];
  hazards: Hazard[];
  boss: BossState | null;
  particles: Particle[];
  texts: FloatText[];
  allies: Ally[];
  effects: Effects;
  event: ActiveEvent | null;
  announce: Announce | null;
  objective: Objective;
  nextId: number;
  spawnQueue: SpawnOrder[];
  spawnTimer: number;
  wave: number;
  wavePhase: "spawning" | "fighting" | "clearing" | "idle";
  waveClearTimer: number;
  hazardTimer: number;
  rescueTimer: number;
  permanentCore: boolean;
  bossQueued: number | null;
  bossCount: number;
  bossDefeatedAt: number;
  timeLeft: number;
  pointer: { x: number; y: number; active: boolean } | null;
  sfx: string[];
  shake: number;
  stats: RunStats;
  lastClear: ClearInfo | null;
  creditsEarned: number;
  clearedGalaxiesBefore: number;
  missionClear: boolean;
};

export type InputState = {
  mx: number;
  my: number;
  fire: boolean;
};

export type HudEffect = {
  id: EffectKey;
  name: string;
  glyph: string;
  color: string;
  remaining: number;
  max: number;
};

export type HudState = {
  mode: ModeId;
  status: Status;
  score: number;
  best: number;
  level: number;
  galaxy: number;
  galaxyName: string;
  missionInGalaxy: number;
  missionLabel: string;
  timeLeft: number;
  wave: number;
  wavePhase: string;
  objective: Objective;
  objectiveText: string;
  objectivePct: number;
  combo: number;
  multiplier: number;
  comboTimer: number;
  lives: number;
  maxLives: number;
  hp: number;
  maxHp: number;
  shield: number;
  shipName: string;
  weaponName: string;
  weaponLevel: number;
  abilityName: string;
  abilityCharge: number;
  abilityMax: number;
  abilityReady: boolean;
  abilityPct: number;
  missiles: number;
  maxMissiles: number;
  shipId: ShipId;
  weaponId: WeaponId;
  boss: { name: string; hpPct: number; phase: number; armor: number[]; coreOpen: boolean } | null;
  effects: HudEffect[];
  event: { name: string; desc: string; remaining: number } | null;
  announce: { title: string; sub: string } | null;
  enemyCount: number;
  stats: RunStats;
  accuracy: number;
  lastClear: ClearInfo | null;
  dailyDate: string | null;
  creditsEarned: number;
  totalScoreText: string;
};
