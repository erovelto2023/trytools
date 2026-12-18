/**
 * Crystal Crush 2030 — static content.
 * Crystals, specials, boosters, worlds, bosses, events and collection entries.
 * Pure data, so it can be imported by the engine, the UI and the tests.
 */

export const COLS = 8;
export const ROWS = 8;
export const CAMPAIGN_LEVELS = 250;
export const LEVELS_PER_WORLD = 25;
export const EVOLVE_AT = 120;

type CrystalShape = "rhombus" | "circle" | "hex" | "triangle" | "square" | "star";
export type SpecialKind = "lightning" | "bomb" | "nova" | "chaos";
export type SpecialDir = "row" | "col";
export type OverlayKind = "ice" | "chain" | "cage" | "slime";
export type BlockerKind = "stone" | "darkMatter" | "metal" | "frozenCore" | "voidBlock";
export type BusyKind = BlockerKind | OverlayKind;
type ObstacleKind = BusyKind | "portal";
type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";

type CrystalDef = {
  color: number;
  id: string;
  name: string;
  energy: string;
  hex: string;
  glow: string;
  shape: CrystalShape;
  evolvedName: string;
  evolvedAbility: string;
};

export const CRYSTALS: CrystalDef[] = [
  {
    color: 0,
    id: "ruby",
    name: "Ruby",
    energy: "Fire energy",
    hex: "#ff4d6d",
    glow: "#ffa6b7",
    shape: "rhombus",
    evolvedName: "Inferno Ruby",
    evolvedAbility: "Ruby matches score 25% more and clear with a hotter glow.",
  },
  {
    color: 1,
    id: "sapphire",
    name: "Sapphire",
    energy: "Water energy",
    hex: "#4d8dff",
    glow: "#aac8ff",
    shape: "circle",
    evolvedName: "Frozen Sapphire",
    evolvedAbility: "Sapphire matches score 25% more and shine with frost light.",
  },
  {
    color: 2,
    id: "emerald",
    name: "Emerald",
    energy: "Nature energy",
    hex: "#2dd48f",
    glow: "#93f2c8",
    shape: "hex",
    evolvedName: "Nature Emerald",
    evolvedAbility: "Emerald matches score 25% more and bloom with life.",
  },
  {
    color: 3,
    id: "amethyst",
    name: "Amethyst",
    energy: "Magic energy",
    hex: "#b06cff",
    glow: "#d9b8ff",
    shape: "triangle",
    evolvedName: "Void Amethyst",
    evolvedAbility: "Amethyst matches score 25% more and pulse with void magic.",
  },
  {
    color: 4,
    id: "citrine",
    name: "Citrine",
    energy: "Solar energy",
    hex: "#ffc533",
    glow: "#ffe694",
    shape: "square",
    evolvedName: "Solar Citrine",
    evolvedAbility: "Citrine matches score 25% more and flare like a small sun.",
  },
  {
    color: 5,
    id: "diamond",
    name: "Diamond",
    energy: "Pure energy",
    hex: "#e8f3ff",
    glow: "#ffffff",
    shape: "star",
    evolvedName: "Astral Diamond",
    evolvedAbility: "Diamond matches score 25% more and carry starlight.",
  },
];

export function crystalDef(color: number): CrystalDef {
  return CRYSTALS[Math.max(0, Math.min(CRYSTALS.length - 1, Math.floor(color)))];
}

export const SPECIALS: { id: SpecialKind; name: string; ability: string; desc: string; hex: string; rarity: Rarity }[] = [
  {
    id: "lightning",
    name: "Lightning Crystal",
    ability: "Clears a full row or column.",
    desc: "Made by matching four crystals in a line.",
    hex: "#7dd3fc",
    rarity: "rare",
  },
  {
    id: "bomb",
    name: "Bomb Crystal",
    ability: "Explodes the surrounding 3×3 area.",
    desc: "Made by matching a T or L shape.",
    hex: "#fb923c",
    rarity: "rare",
  },
  {
    id: "nova",
    name: "Nova Crystal",
    ability: "Removes every crystal of one color.",
    desc: "Made by matching five crystals in a line. Swap it with any crystal to clear that crystal's color.",
    hex: "#f472b6",
    rarity: "epic",
  },
  {
    id: "chaos",
    name: "Chaos Crystal",
    ability: "Fires three random Lightning blasts.",
    desc: "Made by a huge six-crystal match or a wide cross.",
    hex: "#c084fc",
    rarity: "legendary",
  },
];

export const BOOSTERS = [
  { id: "hammer", name: "Crystal Hammer", desc: "Destroys one crystal or obstacle.", needsTarget: true },
  { id: "row", name: "Row Blaster", desc: "Clears a full row.", needsTarget: true },
  { id: "column", name: "Column Blaster", desc: "Clears a full column.", needsTarget: true },
  { id: "bomb", name: "Crystal Bomb", desc: "Blasts a 3×3 area.", needsTarget: true },
  { id: "rainbow", name: "Rainbow Wand", desc: "Turns a crystal into a Nova.", needsTarget: true },
  { id: "collector", name: "Color Collector", desc: "Removes every crystal of one color.", needsTarget: true },
  { id: "shuffle", name: "Shuffle", desc: "Rearranges the board into a new valid layout.", needsTarget: false },
  { id: "moves", name: "Extra Moves", desc: "Adds 5 moves, or 15 seconds on a timed level.", needsTarget: false },
  { id: "time", name: "Time Freeze", desc: "Stops the timer for 8 seconds.", needsTarget: false },
] as const;

export type BoosterId = (typeof BOOSTERS)[number]["id"];
export const BOOSTER_IDS: BoosterId[] = BOOSTERS.map((b) => b.id);
export const BOOSTER_INFO: Record<BoosterId, (typeof BOOSTERS)[number]> = BOOSTERS.reduce(
  (acc, b) => {
    acc[b.id] = b;
    return acc;
  },
  {} as Record<BoosterId, (typeof BOOSTERS)[number]>
);

export const OBSTACLE_INFO: Record<
  ObstacleKind,
  { name: string; hp: number; layer: "blocker" | "overlay" }
> = {
  ice: { name: "Ice", hp: 1, layer: "overlay" },
  stone: { name: "Stone", hp: 2, layer: "blocker" },
  chain: { name: "Chains", hp: 1, layer: "overlay" },
  cage: { name: "Crystal Cage", hp: 2, layer: "overlay" },
  slime: { name: "Slime", hp: 1, layer: "overlay" },
  darkMatter: { name: "Dark Matter", hp: 2, layer: "blocker" },
  metal: { name: "Metal Block", hp: 1, layer: "blocker" },
  portal: { name: "Portal", hp: 1, layer: "overlay" },
  frozenCore: { name: "Frozen Core", hp: 3, layer: "blocker" },
  voidBlock: { name: "Void Block", hp: 1, layer: "blocker" },
};

export type WorldDef = {
  index: number;
  id: string;
  name: string;
  theme: string;
  accent: string;
  bg: string;
  bg2: string;
  obstacles: ObstacleKind[];
  boss: { id: string; name: string; mechanic: string };
};

export const WORLDS: WorldDef[] = [
  {
    index: 0,
    id: "forest",
    name: "Crystal Forest",
    theme: "Introduction and basic mechanics",
    accent: "#3ddc97",
    bg: "#04140f",
    bg2: "#0c3b2c",
    obstacles: ["ice", "stone", "chain"],
    boss: { id: "stone-titan", name: "STONE TITAN", mechanic: "Creates heavy stone obstacles" },
  },
  {
    index: 1,
    id: "frozen",
    name: "Frozen Kingdom",
    theme: "Ice and frozen obstacles",
    accent: "#7dd3fc",
    bg: "#051426",
    bg2: "#103a5e",
    obstacles: ["ice", "frozenCore", "cage"],
    boss: { id: "ice-king", name: "THE ICE KING", mechanic: "Freezes sections of the board" },
  },
  {
    index: 2,
    id: "inferno",
    name: "Inferno Caverns",
    theme: "Fire and explosive crystals",
    accent: "#ff7a45",
    bg: "#200706",
    bg2: "#4a140c",
    obstacles: ["stone", "metal", "voidBlock"],
    boss: { id: "fire-dragon", name: "FIRE DRAGON", mechanic: "Burns crystals and leaves lava stone" },
  },
  {
    index: 3,
    id: "ocean",
    name: "Ocean Depths",
    theme: "Water currents and portals",
    accent: "#38bdf8",
    bg: "#031927",
    bg2: "#0a3958",
    obstacles: ["ice", "slime", "portal"],
    boss: { id: "abyss", name: "THE ABYSS", mechanic: "Swallows crystals and rearranges the board" },
  },
  {
    index: 4,
    id: "mystic",
    name: "Mystic Mountains",
    theme: "Gravity and moving pieces",
    accent: "#c084fc",
    bg: "#150b26",
    bg2: "#32204f",
    obstacles: ["stone", "chain", "portal"],
    boss: { id: "mystic-golem", name: "MYSTIC GOLEM", mechanic: "Locks crystals in chains" },
  },
  {
    index: 5,
    id: "shadow",
    name: "Shadow Realm",
    theme: "Dark matter and corruption",
    accent: "#a78bfa",
    bg: "#0f0a1c",
    bg2: "#281743",
    obstacles: ["darkMatter", "cage", "slime"],
    boss: { id: "shadow-queen", name: "SHADOW QUEEN", mechanic: "Spreads dark matter across the board" },
  },
  {
    index: 6,
    id: "desert",
    name: "Golden Desert",
    theme: "Sand traps and ancient relics",
    accent: "#fbbf24",
    bg: "#221604",
    bg2: "#4b330a",
    obstacles: ["stone", "voidBlock", "frozenCore"],
    boss: { id: "sand-guardian", name: "SAND GUARDIAN", mechanic: "Buries cells under heavy stone" },
  },
  {
    index: 7,
    id: "sky",
    name: "Sky Kingdom",
    theme: "Floating platforms and wind",
    accent: "#67e8f9",
    bg: "#051a24",
    bg2: "#0b3f52",
    obstacles: ["portal", "ice", "chain"],
    boss: { id: "storm-hawk", name: "STORM HAWK", mechanic: "Locks crystals and shifts the board" },
  },
  {
    index: 8,
    id: "quantum",
    name: "Quantum Dimension",
    theme: "Teleportation and unpredictable boards",
    accent: "#f0abfc",
    bg: "#180925",
    bg2: "#3c1450",
    obstacles: ["portal", "darkMatter", "metal"],
    boss: { id: "quantum-core", name: "QUANTUM CORE", mechanic: "Corrupts crystals with dark matter" },
  },
  {
    index: 9,
    id: "void",
    name: "The Void",
    theme: "Ultimate mechanics and boss challenges",
    accent: "#f87171",
    bg: "#0f0509",
    bg2: "#330c16",
    obstacles: ["ice", "stone", "chain", "cage", "slime", "darkMatter", "metal", "portal", "frozenCore", "voidBlock"],
    boss: { id: "void", name: "THE VOID", mechanic: "Multiple phases and every hazard" },
  },
];

export type EventId =
  | "rush"
  | "golden"
  | "voidInvasion"
  | "magicStorm"
  | "prismExplosion"
  | "megaCombo"
  | "treasureDrop"
  | "crystalOverload";

export const EVENTS: { id: EventId; name: string; desc: string }[] = [
  { id: "rush", name: "CRYSTAL RUSH", desc: "All matches award double points." },
  { id: "golden", name: "GOLDEN HOUR", desc: "Every Diamond cleared gives 100 bonus points." },
  { id: "voidInvasion", name: "VOID INVASION", desc: "Dark matter blocks appear on the board." },
  { id: "magicStorm", name: "MAGIC STORM", desc: "A special crystal starts on the board." },
  { id: "prismExplosion", name: "PRISM EXPLOSION", desc: "A Nova crystal starts on the board." },
  { id: "megaCombo", name: "MEGA COMBO", desc: "Chain multipliers start one step higher." },
  { id: "treasureDrop", name: "TREASURE DROP", desc: "An extra treasure chest is buried on the board." },
  { id: "crystalOverload", name: "CRYSTAL OVERLOAD", desc: "Special crystal bonuses score 50% more." },
];

export const EVENT_INFO: Record<EventId, { name: string; desc: string }> = EVENTS.reduce(
  (acc, e) => {
    acc[e.id] = { name: e.name, desc: e.desc };
    return acc;
  },
  {} as Record<EventId, { name: string; desc: string }>
);

export type CollectionKind = "standard" | "evolved" | "special" | "relic";

export type CollectionEntry = {
  id: string;
  name: string;
  rarity: Rarity;
  kind: CollectionKind;
  color?: number;
  hex: string;
  ability: string;
  desc: string;
  location: string;
};

const RARITY_HEX: Record<Rarity, string> = {
  common: "#94a3b8",
  uncommon: "#4ade80",
  rare: "#60a5fa",
  epic: "#c084fc",
  legendary: "#fbbf24",
  mythic: "#f472b6",
};

export const RELICS: CollectionEntry[] = [
  {
    id: "rainbow",
    name: "Rainbow Crystal",
    rarity: "legendary",
    kind: "relic",
    hex: "#f472b6",
    ability: "A living prism of every color.",
    desc: "A rare crystal that answers to a true Keeper.",
    location: "Reach Crystal Keeper level 5.",
  },
  {
    id: "time",
    name: "Time Crystal",
    rarity: "epic",
    kind: "relic",
    hex: "#38bdf8",
    ability: "Holds a quiet second inside its facets.",
    desc: "It hums when the daily challenge is close.",
    location: "Keep a daily streak of three days.",
  },
  {
    id: "gravity",
    name: "Gravity Crystal",
    rarity: "rare",
    kind: "relic",
    hex: "#a78bfa",
    ability: "Pulls nearby energy toward it.",
    desc: "Found deep in the Infinite Crush.",
    location: "Reach depth 5 in Infinite Crush.",
  },
  {
    id: "dragon",
    name: "Dragon Crystal",
    rarity: "epic",
    kind: "relic",
    hex: "#fb923c",
    ability: "Releases a powerful directional blast.",
    desc: "Forged from the heart of a fire boss.",
    location: "Defeat the Fire Dragon.",
  },
  {
    id: "phantom",
    name: "Phantom Crystal",
    rarity: "rare",
    kind: "relic",
    hex: "#94a3b8",
    ability: "Passes through solid barriers.",
    desc: "A pale shard that appears after many victories.",
    location: "Clear 50 campaign levels.",
  },
  {
    id: "ancient-core",
    name: "Ancient Core",
    rarity: "mythic",
    kind: "relic",
    hex: "#fbbf24",
    ability: "Triggers a large board-clearing event.",
    desc: "The first crystal of the network.",
    location: "Defeat The Void.",
  },
];

export const COLLECTION: CollectionEntry[] = [
  ...CRYSTALS.map((c) => ({
    id: c.id,
    name: c.name,
    rarity: "common" as Rarity,
    kind: "standard" as CollectionKind,
    color: c.color,
    hex: c.hex,
    ability: c.energy,
    desc: `A standard crystal found on every board. Matches of three or more clear it.`,
    location: "All worlds",
  })),
  ...SPECIALS.map((s) => ({
    id: s.id,
    name: s.name,
    rarity: s.rarity,
    kind: "special" as CollectionKind,
    hex: s.hex,
    ability: s.ability,
    desc: s.desc,
    location: "Made by special matches",
  })),
  ...CRYSTALS.map((c) => ({
    id: `${c.id}-evolved`,
    name: c.evolvedName,
    rarity: "epic" as Rarity,
    kind: "evolved" as CollectionKind,
    color: c.color,
    hex: c.glow,
    ability: c.evolvedAbility,
    desc: `Collect ${EVOLVE_AT} ${c.name} crystals to evolve them.`,
    location: "Crystal evolution",
  })),
  ...RELICS,
];

export const COLLECTION_BY_ID: Record<string, CollectionEntry> = COLLECTION.reduce(
  (acc, entry) => {
    acc[entry.id] = entry;
    return acc;
  },
  {} as Record<string, CollectionEntry>
);

export const RARITY_COLOR = RARITY_HEX;

export const KEEPER_TITLES = [
  "Crystal Scout",
  "Crystal Seeker",
  "Crystal Keeper",
  "Crystal Warden",
  "Crystal Master",
  "Crystal Legend",
];

const WORLD_ART: { stars: number; orbit: number; pattern: "trees" | "shards" | "lava" | "bubbles" | "peaks" | "shadows" | "dunes" | "clouds" | "grid" | "void" }[] = [
  { stars: 34, orbit: 20, pattern: "trees" },
  { stars: 46, orbit: 26, pattern: "shards" },
  { stars: 24, orbit: 18, pattern: "lava" },
  { stars: 18, orbit: 30, pattern: "bubbles" },
  { stars: 40, orbit: 22, pattern: "peaks" },
  { stars: 28, orbit: 34, pattern: "shadows" },
  { stars: 30, orbit: 16, pattern: "dunes" },
  { stars: 42, orbit: 28, pattern: "clouds" },
  { stars: 36, orbit: 40, pattern: "grid" },
  { stars: 20, orbit: 48, pattern: "void" },
];

export function worldArt(index: number): { stars: number; orbit: number; pattern: string } {
  return WORLD_ART[Math.max(0, Math.min(WORLD_ART.length - 1, index))];
}

/**
 * Background image for a world. To use your own art, put a square image in
 * public/crystal-crush/backgrounds/ and name it <world id>.jpg.
 * If an image is missing, the game draws a background scene itself.
 */
export function worldBackground(index: number): string {
  const world = WORLDS[Math.max(0, Math.min(WORLDS.length - 1, index))];
  return `/crystal-crush/backgrounds/${world.id}.jpg`;
}

export const SPECIAL_NAMES: Record<SpecialKind, string> = {
  lightning: "Lightning",
  bomb: "Bomb",
  nova: "Nova",
  chaos: "Chaos",
};
