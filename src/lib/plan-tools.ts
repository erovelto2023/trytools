/**
 * Pure helpers for the Room Layout Planner (tool 86) and Garden Planner (tool 89).
 * No DOM or React here, so the logic can run in tests.
 */

/* ------------------------------------------------------------------ */
/* Units and numbers                                                   */
/* ------------------------------------------------------------------ */

export type UnitSystem = "m" | "ft";

const METRES_PER_FOOT = 0.3048;
const SQFT_PER_SQM = 1 / (METRES_PER_FOOT * METRES_PER_FOOT);

/** Grid snap for furniture positions, in metres. */
export const SNAP_STEP = 0.1;

export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function snapTo(value: number, step = SNAP_STEP): number {
  if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0) return 0;
  return roundTo(Math.round(value / step) * step, 4);
}

export function formatLength(metres: number, unit: UnitSystem): string {
  if (!Number.isFinite(metres)) return "—";
  if (unit === "ft") return `${roundTo(metres / METRES_PER_FOOT, 1)} ft`;
  return `${roundTo(metres, 2)} m`;
}

export function formatArea(squareMetres: number, unit: UnitSystem): string {
  if (!Number.isFinite(squareMetres)) return "—";
  if (unit === "ft") return `${roundTo(squareMetres * SQFT_PER_SQM, 0)} ft²`;
  return `${roundTo(squareMetres, 1)} m²`;
}

/* ------------------------------------------------------------------ */
/* 86. Room Layout Planner                                             */
/* ------------------------------------------------------------------ */

export type FurnitureGroup = "Seating" | "Tables" | "Storage" | "Beds" | "Decor" | "Rug";

export type FurniturePreset = {
  id: string;
  name: string;
  short: string;
  group: FurnitureGroup;
  width: number;
  depth: number;
};

export const GROUP_COLORS: Record<FurnitureGroup, string> = {
  Seating: "#6366f1",
  Tables: "#0ea5e9",
  Storage: "#d97706",
  Beds: "#db2777",
  Decor: "#059669",
  Rug: "#7c3aed",
};

export const FURNITURE_PRESETS: FurniturePreset[] = [
  { id: "sofa", name: "Sofa", short: "Sofa", group: "Seating", width: 2.1, depth: 0.9 },
  { id: "armchair", name: "Armchair", short: "Armchair", group: "Seating", width: 0.9, depth: 0.9 },
  { id: "coffee-table", name: "Coffee table", short: "Coffee tbl", group: "Tables", width: 1.1, depth: 0.6 },
  { id: "tv-unit", name: "TV unit", short: "TV unit", group: "Storage", width: 1.6, depth: 0.4 },
  { id: "bookshelf", name: "Bookshelf", short: "Bookshelf", group: "Storage", width: 0.9, depth: 0.35 },
  { id: "rug", name: "Rug", short: "Rug", group: "Rug", width: 2.0, depth: 1.5 },
  { id: "floor-lamp", name: "Floor lamp", short: "Lamp", group: "Decor", width: 0.4, depth: 0.4 },
  { id: "dining-table", name: "Dining table", short: "Dining tbl", group: "Tables", width: 1.6, depth: 0.9 },
  { id: "dining-chair", name: "Dining chair", short: "Chair", group: "Seating", width: 0.45, depth: 0.45 },
  { id: "double-bed", name: "Double bed", short: "Double bed", group: "Beds", width: 1.6, depth: 2.0 },
  { id: "single-bed", name: "Single bed", short: "Single bed", group: "Beds", width: 1.0, depth: 2.0 },
  { id: "wardrobe", name: "Wardrobe", short: "Wardrobe", group: "Storage", width: 1.8, depth: 0.6 },
  { id: "desk", name: "Desk", short: "Desk", group: "Tables", width: 1.3, depth: 0.6 },
  { id: "office-chair", name: "Office chair", short: "Chair", group: "Seating", width: 0.6, depth: 0.6 },
  { id: "nightstand", name: "Nightstand", short: "Nightstand", group: "Storage", width: 0.5, depth: 0.45 },
  { id: "dresser", name: "Dresser", short: "Dresser", group: "Storage", width: 1.1, depth: 0.5 },
  { id: "plant", name: "Plant", short: "Plant", group: "Decor", width: 0.45, depth: 0.45 },
  { id: "piano", name: "Piano", short: "Piano", group: "Decor", width: 1.5, depth: 0.7 },
];

export function presetById(id: string): FurniturePreset | undefined {
  return FURNITURE_PRESETS.find((preset) => preset.id === id);
}

export type Room = { width: number; depth: number };

export type LayoutItem = {
  id: string;
  presetId: string;
  name: string;
  short: string;
  group: FurnitureGroup;
  x: number;
  y: number;
  width: number;
  depth: number;
  /** Rugs and other floor layers do not count as blocking furniture. */
  floor: boolean;
};

const MIN_ITEM_SIZE = 0.1;

/** Keep an item inside the room and snap its position to the grid. */
export function placeItem(item: LayoutItem, room: Room, step = SNAP_STEP): LayoutItem {
  const rw = Math.max(MIN_ITEM_SIZE, room.width);
  const rd = Math.max(MIN_ITEM_SIZE, room.depth);
  const width = roundTo(Math.min(Math.max(item.width, MIN_ITEM_SIZE), rw));
  const depth = roundTo(Math.min(Math.max(item.depth, MIN_ITEM_SIZE), rd));
  const safeStep = step > 0 ? step : SNAP_STEP;
  const maxX = roundTo(Math.floor(Math.max(0, rw - width) / safeStep + 1e-9) * safeStep, 4);
  const maxY = roundTo(Math.floor(Math.max(0, rd - depth) / safeStep + 1e-9) * safeStep, 4);
  const x = Math.min(Math.max(snapTo(item.x, safeStep), 0), maxX);
  const y = Math.min(Math.max(snapTo(item.y, safeStep), 0), maxY);
  return { ...item, x: roundTo(x, 3), y: roundTo(y, 3), width, depth };
}

/** Add a new item from a preset, centred in the room by default. */
export function addItem(
  preset: FurniturePreset,
  room: Room,
  id: string,
  at?: { x?: number; y?: number }
): LayoutItem {
  const x = at?.x ?? (room.width - preset.width) / 2;
  const y = at?.y ?? (room.depth - preset.depth) / 2;
  return placeItem(
    {
      id,
      presetId: preset.id,
      name: preset.name,
      short: preset.short,
      group: preset.group,
      x,
      y,
      width: preset.width,
      depth: preset.depth,
      floor: preset.group === "Rug",
    },
    room
  );
}

/** Move an item to a new position, snapped to the grid and kept inside the room. */
export function moveItem(item: LayoutItem, room: Room, x: number, y: number, step = SNAP_STEP): LayoutItem {
  return placeItem({ ...item, x, y }, room, step);
}

/** Turn an item a quarter turn around its centre. */
export function rotateItem(item: LayoutItem, room: Room, step = SNAP_STEP): LayoutItem {
  const centreX = item.x + item.width / 2;
  const centreY = item.y + item.depth / 2;
  return placeItem(
    { ...item, x: centreX - item.depth / 2, y: centreY - item.width / 2, width: item.depth, depth: item.width },
    room,
    step
  );
}

export function itemsOverlap(a: LayoutItem, b: LayoutItem, tolerance = 0.01): boolean {
  return (
    a.x < b.x + b.width - tolerance &&
    b.x < a.x + a.width - tolerance &&
    a.y < b.y + b.depth - tolerance &&
    b.y < a.y + a.depth - tolerance
  );
}

/** Pairs of blocking furniture that are on top of each other. Floor layers such as rugs are ignored. */
export function findOverlaps(items: LayoutItem[], tolerance = 0.01): Array<[LayoutItem, LayoutItem]> {
  const pairs: Array<[LayoutItem, LayoutItem]> = [];
  for (let i = 0; i < items.length; i += 1) {
    const a = items[i]!;
    if (a.floor) continue;
    for (let j = i + 1; j < items.length; j += 1) {
      const b = items[j]!;
      if (b.floor) continue;
      if (itemsOverlap(a, b, tolerance)) pairs.push([a, b]);
    }
  }
  return pairs;
}

export type LayoutSummary = {
  roomArea: number;
  usedArea: number;
  freeArea: number;
  usedPercent: number;
};

/** Floor areas in square metres. Used area counts blocking furniture only, clamped to the room. */
export function layoutSummary(items: LayoutItem[], room: Room): LayoutSummary {
  const roomArea = roundTo(Math.max(0, room.width) * Math.max(0, room.depth), 2);
  let used = 0;
  for (const item of items) {
    if (item.floor) continue;
    const w = Math.max(0, Math.min(item.x + item.width, room.width) - Math.max(item.x, 0));
    const d = Math.max(0, Math.min(item.y + item.depth, room.depth) - Math.max(item.y, 0));
    used += w * d;
  }
  const usedArea = Math.min(roomArea, roundTo(used, 2));
  const freeArea = roundTo(Math.max(0, roomArea - usedArea), 2);
  const usedPercent = roomArea > 0 ? roundTo((usedArea / roomArea) * 100, 1) : 0;
  return { roomArea, usedArea, freeArea, usedPercent };
}

/** A small example living room that fits the default 4.0 × 3.5 m room. */
export function createStarterLayout(room: Room = { width: 4, depth: 3.5 }): LayoutItem[] {
  const seeds: Array<[string, number, number]> = [
    ["sofa", 0.4, 0.2],
    ["coffee-table", 1.3, 1.7],
    ["tv-unit", 1.4, 3.0],
    ["armchair", 3.0, 1.6],
    ["bookshelf", 3.0, 0.2],
    ["plant", 0.2, 2.85],
  ];
  const items: LayoutItem[] = [];
  for (const [presetId, x, y] of seeds) {
    const preset = presetById(presetId);
    if (preset) items.push(addItem(preset, room, `seed-${presetId}`, { x, y }));
  }
  return items;
}

/* ------------------------------------------------------------------ */
/* 89. Garden Planner                                                  */
/* ------------------------------------------------------------------ */

export type PlantGroup = "Vegetable" | "Herb" | "Flower" | "Fruit";

export type Plant = {
  id: string;
  name: string;
  short: string;
  group: PlantGroup;
  /** Pastel cell fill and darker outline, light enough for dark ink. */
  color: string;
  stroke: string;
  spacing: string;
  /** Months are 1–12, for a mild Northern Hemisphere climate. */
  sow: number[];
  plantOut: number[];
  harvest: number[];
};

export const PLANTS: Plant[] = [
  {
    id: "tomato",
    name: "Tomato",
    short: "T",
    group: "Vegetable",
    color: "#fca5a5",
    stroke: "#dc2626",
    spacing: "45–60 cm",
    sow: [2, 3, 4],
    plantOut: [5, 6],
    harvest: [7, 8, 9],
  },
  {
    id: "lettuce",
    name: "Lettuce",
    short: "L",
    group: "Vegetable",
    color: "#86efac",
    stroke: "#16a34a",
    spacing: "20–30 cm",
    sow: [3, 4, 5, 6, 7, 8],
    plantOut: [4, 5, 6, 7, 8],
    harvest: [5, 6, 7, 8, 9, 10],
  },
  {
    id: "carrot",
    name: "Carrot",
    short: "C",
    group: "Vegetable",
    color: "#fdba74",
    stroke: "#ea580c",
    spacing: "5–8 cm",
    sow: [3, 4, 5, 6, 7],
    plantOut: [],
    harvest: [6, 7, 8, 9, 10],
  },
  {
    id: "radish",
    name: "Radish",
    short: "R",
    group: "Vegetable",
    color: "#f9a8d4",
    stroke: "#db2777",
    spacing: "3–5 cm",
    sow: [3, 4, 5, 6, 7, 8],
    plantOut: [],
    harvest: [4, 5, 6, 7, 8, 9],
  },
  {
    id: "basil",
    name: "Basil",
    short: "B",
    group: "Herb",
    color: "#6ee7b7",
    stroke: "#059669",
    spacing: "25–30 cm",
    sow: [3, 4, 5],
    plantOut: [5, 6],
    harvest: [6, 7, 8, 9],
  },
  {
    id: "pepper",
    name: "Pepper",
    short: "P",
    group: "Vegetable",
    color: "#f0abfc",
    stroke: "#a21caf",
    spacing: "40–50 cm",
    sow: [2, 3, 4],
    plantOut: [5, 6],
    harvest: [7, 8, 9],
  },
  {
    id: "cucumber",
    name: "Cucumber",
    short: "Cu",
    group: "Vegetable",
    color: "#4ade80",
    stroke: "#15803d",
    spacing: "60 cm between plants",
    sow: [4, 5],
    plantOut: [5, 6],
    harvest: [7, 8, 9],
  },
  {
    id: "strawberry",
    name: "Strawberry",
    short: "S",
    group: "Fruit",
    color: "#fda4af",
    stroke: "#e11d48",
    spacing: "30–40 cm",
    sow: [2, 3],
    plantOut: [4, 5],
    harvest: [6, 7, 8],
  },
  {
    id: "sunflower",
    name: "Sunflower",
    short: "Sf",
    group: "Flower",
    color: "#fde047",
    stroke: "#ca8a04",
    spacing: "45 cm",
    sow: [4, 5],
    plantOut: [5, 6],
    harvest: [8, 9, 10],
  },
  {
    id: "marigold",
    name: "Marigold",
    short: "M",
    group: "Flower",
    color: "#fb923c",
    stroke: "#c2410c",
    spacing: "20–30 cm",
    sow: [3, 4, 5],
    plantOut: [5, 6],
    harvest: [6, 7, 8, 9],
  },
  {
    id: "onion",
    name: "Onion",
    short: "O",
    group: "Vegetable",
    color: "#d8b4fe",
    stroke: "#7e22ce",
    spacing: "10–15 cm",
    sow: [2, 3],
    plantOut: [3, 4],
    harvest: [8, 9],
  },
  {
    id: "pea",
    name: "Pea",
    short: "Pe",
    group: "Vegetable",
    color: "#a7f3d0",
    stroke: "#047857",
    spacing: "5 cm, in rows",
    sow: [3, 4, 5],
    plantOut: [],
    harvest: [6, 7, 8],
  },
  {
    id: "beans",
    name: "Beans",
    short: "Be",
    group: "Vegetable",
    color: "#93c5fd",
    stroke: "#1d4ed8",
    spacing: "20–30 cm",
    sow: [4, 5, 6],
    plantOut: [],
    harvest: [7, 8, 9],
  },
  {
    id: "spinach",
    name: "Spinach",
    short: "Sp",
    group: "Vegetable",
    color: "#bbf7d0",
    stroke: "#15803d",
    spacing: "10–15 cm",
    sow: [3, 4, 5, 8, 9],
    plantOut: [],
    harvest: [5, 6, 7, 10],
  },
];

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function plantById(id: string | null | undefined): Plant | undefined {
  if (!id) return undefined;
  return PLANTS.find((plant) => plant.id === id);
}

/** Garden bed grid. Each cell holds a plant id or null. */
export type Bed = (string | null)[][];

export type BedPosition = { row: number; col: number };

export function createBed(rows: number, cols: number): Bed {
  const r = Math.max(1, Math.min(30, Math.trunc(rows) || 1));
  const c = Math.max(1, Math.min(30, Math.trunc(cols) || 1));
  return Array.from({ length: r }, () => Array<string | null>(c).fill(null));
}

/** Change the bed size and keep the plants that still fit. */
export function resizeBed(bed: Bed, rows: number, cols: number): Bed {
  const r = Math.max(1, Math.min(30, Math.trunc(rows) || 1));
  const c = Math.max(1, Math.min(30, Math.trunc(cols) || 1));
  return Array.from({ length: r }, (_, row) =>
    Array.from({ length: c }, (_, col) => bed[row]?.[col] ?? null)
  );
}

/** Put a plant in one cell, or clear the cell with null. Returns a new bed. */
export function setCell(bed: Bed, row: number, col: number, plantId: string | null): Bed {
  if (row < 0 || col < 0 || row >= bed.length || col >= (bed[0]?.length ?? 0)) return bed;
  const clean = plantId && plantById(plantId) ? plantId : null;
  return bed.map((cells, r) => cells.map((value, c) => (r === row && c === col ? clean : value)));
}

export type PlantCount = { id: string; plant: Plant; count: number };

/** How many cells each plant fills, in the order of the plant list. */
export function plantCounts(bed: Bed): PlantCount[] {
  const totals = new Map<string, number>();
  for (const cells of bed) {
    for (const value of cells) {
      if (value && plantById(value)) totals.set(value, (totals.get(value) ?? 0) + 1);
    }
  }
  return PLANTS.filter((plant) => totals.has(plant.id)).map((plant) => ({
    id: plant.id,
    plant,
    count: totals.get(plant.id) ?? 0,
  }));
}

export type BedSummary = { cells: number; used: number; free: number; kinds: number };

export function bedSummary(bed: Bed): BedSummary {
  const cells = bed.reduce((sum, row) => sum + row.length, 0);
  const used = bed.reduce((sum, row) => sum + row.filter((value) => value && plantById(value)).length, 0);
  return { cells, used, free: cells - used, kinds: plantCounts(bed).length };
}

export type GardenTask = "Sow" | "Plant out" | "Harvest";

export type MonthPlan = {
  month: number;
  label: string;
  tasks: Array<{ plantId: string; name: string; tasks: GardenTask[] }>;
};

/** For each month of the year, which plants in the bed need work. */
export function monthSchedule(bed: Bed): MonthPlan[] {
  const present = plantCounts(bed).map((entry) => entry.plant);
  return MONTHS.map((label, index) => {
    const month = index + 1;
    const tasks: MonthPlan["tasks"] = [];
    for (const plant of present) {
      const list: GardenTask[] = [];
      if (plant.sow.includes(month)) list.push("Sow");
      if (plant.plantOut.includes(month)) list.push("Plant out");
      if (plant.harvest.includes(month)) list.push("Harvest");
      if (list.length > 0) tasks.push({ plantId: plant.id, name: plant.name, tasks: list });
    }
    return { month, label, tasks };
  });
}

/** Show month numbers as short ranges: [2,3,4,8] -> "Feb–Apr, Aug". */
export function monthsLabel(months: number[]): string {
  const sorted = [...new Set(months)].filter((m) => Number.isInteger(m) && m >= 1 && m <= 12).sort((a, b) => a - b);
  if (sorted.length === 0) return "—";
  const parts: string[] = [];
  let start = sorted[0]!;
  let prev = start;
  for (let i = 1; i <= sorted.length; i += 1) {
    const current = sorted[i];
    if (current === prev + 1) {
      prev = current;
      continue;
    }
    parts.push(start === prev ? MONTHS[start - 1]! : `${MONTHS[start - 1]}–${MONTHS[prev - 1]}`);
    if (current !== undefined) {
      start = current;
      prev = current;
    }
  }
  return parts.join(", ");
}

/** A small starter bed with a few plants across the default 4 × 8 grid. */
export function starterBed(): Bed {
  let bed = createBed(4, 8);
  const seeds: Array<[number, number, string]> = [
    [0, 0, "sunflower"],
    [0, 1, "tomato"],
    [0, 3, "lettuce"],
    [0, 4, "lettuce"],
    [1, 1, "basil"],
    [1, 2, "pepper"],
    [2, 5, "carrot"],
    [2, 6, "carrot"],
    [3, 0, "marigold"],
    [3, 2, "radish"],
    [3, 3, "radish"],
  ];
  for (const [row, col, id] of seeds) bed = setCell(bed, row, col, id);
  return bed;
}
