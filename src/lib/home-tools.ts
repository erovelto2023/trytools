/**
 * Pure helpers for the home and DIY calculators and the recipe converter.
 * No DOM or React code here, so the math can be tested in Node.
 */

export type LengthUnit = "m" | "ft";

export const FEET_PER_METRE = 3.280839895;
export const SQFT_PER_SQM = 10.76391042;
export const SQYD_PER_M3 = 1.30795062;
export const CUFT_PER_M3 = 35.3146667;
export const INCHES_PER_CM = 0.393700787;

export const DOOR_AREA_M2 = 1.7;
export const WINDOW_AREA_M2 = 1.4;

export function isFiniteNumber(value: number): boolean {
  return typeof value === "number" && Number.isFinite(value);
}

/** Room length in the chosen unit to metres. */
export function lengthToMetres(value: number, unit: LengthUnit): number {
  return unit === "m" ? value : value / FEET_PER_METRE;
}

/** A metric area in m² shown in the chosen unit. */
export function areaFromUnit(areaM2: number, unit: LengthUnit): number {
  return unit === "m" ? areaM2 : areaM2 * SQFT_PER_SQM;
}

/** A thickness or depth in cm (metric) or inches (imperial) to metres. */
export function thicknessToMetres(value: number, unit: LengthUnit): number {
  return unit === "m" ? value / 100 : value * 0.0254;
}

/** Round a number to a fixed number of decimals, dropping trailing zeros. */
export function formatNumber(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Number(value.toFixed(maxDecimals));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

export function roundTo(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

/* ------------------------------------------------------------------ */
/* 81. Paint Calculator                                                */
/* ------------------------------------------------------------------ */

export const PAINT_CAN_SIZES = [1, 2.5, 5, 10] as const;

export type PaintInput = {
  unit: LengthUnit;
  length: number;
  width: number;
  height: number;
  coats: number;
  doors: number;
  windows: number;
  /** Paint coverage in m² per litre. */
  coverage: number;
  wastePercent: number;
  canSize: number;
  pricePerCan: number;
};

export type PaintResult = {
  error: string;
  wallAreaM2: number;
  openingAreaM2: number;
  paintableAreaM2: number;
  coatAreaM2: number;
  litres: number;
  cans: number;
  leftoverLitres: number;
  cost: number;
};

export function calculatePaint(input: PaintInput): PaintResult {
  const empty: PaintResult = {
    error: "",
    wallAreaM2: 0,
    openingAreaM2: 0,
    paintableAreaM2: 0,
    coatAreaM2: 0,
    litres: 0,
    cans: 0,
    leftoverLitres: 0,
    cost: 0,
  };
  const { unit, coats, doors, windows, coverage, wastePercent, canSize, pricePerCan } = input;
  const length = lengthToMetres(input.length, unit);
  const width = lengthToMetres(input.width, unit);
  const height = lengthToMetres(input.height, unit);

  if (![length, width, height].every(isFiniteNumber) || length <= 0 || width <= 0 || height <= 0) {
    return { ...empty, error: "Enter a room length, width and wall height above zero." };
  }
  if (!isFiniteNumber(coats) || coats < 1) return { ...empty, error: "Enter at least one coat." };
  if (!isFiniteNumber(doors) || doors < 0 || !isFiniteNumber(windows) || windows < 0) {
    return { ...empty, error: "Doors and windows cannot be negative." };
  }
  if (!isFiniteNumber(coverage) || coverage <= 0) {
    return { ...empty, error: "Paint coverage must be above zero (m² per litre)." };
  }
  if (!isFiniteNumber(wastePercent) || wastePercent < 0 || wastePercent > 100) {
    return { ...empty, error: "Waste must be between 0 and 100 percent." };
  }
  if (!isFiniteNumber(canSize) || canSize <= 0) return { ...empty, error: "Pick a can size above zero." };
  if (!isFiniteNumber(pricePerCan) || pricePerCan < 0) {
    return { ...empty, error: "Price per can cannot be negative." };
  }

  const wallAreaM2 = 2 * (length + width) * height;
  const openingAreaM2 = doors * DOOR_AREA_M2 + windows * WINDOW_AREA_M2;
  if (openingAreaM2 >= wallAreaM2) {
    return { ...empty, error: "The doors and windows take up the whole wall area. Check the room size." };
  }
  const paintableAreaM2 = wallAreaM2 - openingAreaM2;
  const coatAreaM2 = paintableAreaM2 * coats;
  const litres = (coatAreaM2 / coverage) * (1 + wastePercent / 100);
  const cans = Math.ceil(litres / canSize - 1e-9);
  const leftoverLitres = cans * canSize - litres;
  const cost = pricePerCan > 0 ? cans * pricePerCan : 0;

  return {
    error: "",
    wallAreaM2,
    openingAreaM2,
    paintableAreaM2,
    coatAreaM2,
    litres,
    cans,
    leftoverLitres,
    cost,
  };
}

/* ------------------------------------------------------------------ */
/* 82. Flooring Calculator                                             */
/* ------------------------------------------------------------------ */

export type FlooringInput = {
  unit: LengthUnit;
  length: number;
  width: number;
  wastePercent: number;
  /** Pack coverage in m² per pack. */
  packCoverage: number;
  pricePerPack: number;
};

export type FlooringResult = {
  error: string;
  areaM2: number;
  areaWithWasteM2: number;
  packs: number;
  extraAreaM2: number;
  cost: number;
};

export function calculateFlooring(input: FlooringInput): FlooringResult {
  const empty: FlooringResult = {
    error: "",
    areaM2: 0,
    areaWithWasteM2: 0,
    packs: 0,
    extraAreaM2: 0,
    cost: 0,
  };
  const { unit, wastePercent, packCoverage, pricePerPack } = input;
  const length = lengthToMetres(input.length, unit);
  const width = lengthToMetres(input.width, unit);

  if (![length, width].every(isFiniteNumber) || length <= 0 || width <= 0) {
    return { ...empty, error: "Enter a room length and width above zero." };
  }
  if (!isFiniteNumber(wastePercent) || wastePercent < 0 || wastePercent > 100) {
    return { ...empty, error: "Waste must be between 0 and 100 percent." };
  }
  if (!isFiniteNumber(packCoverage) || packCoverage <= 0) {
    return { ...empty, error: "Pack coverage must be above zero (m² per pack)." };
  }
  if (!isFiniteNumber(pricePerPack) || pricePerPack < 0) {
    return { ...empty, error: "Price per pack cannot be negative." };
  }

  const areaM2 = length * width;
  const areaWithWasteM2 = areaM2 * (1 + wastePercent / 100);
  const packs = Math.ceil(areaWithWasteM2 / packCoverage - 1e-9);
  const extraAreaM2 = packs * packCoverage - areaWithWasteM2;
  const cost = pricePerPack > 0 ? packs * pricePerPack : 0;

  return { error: "", areaM2, areaWithWasteM2, packs, extraAreaM2, cost };
}

/* ------------------------------------------------------------------ */
/* 83. Tile Calculator                                                 */
/* ------------------------------------------------------------------ */

export type TileInput = {
  unit: LengthUnit;
  length: number;
  width: number;
  /** Tile width in cm. */
  tileWidthCm: number;
  /** Tile height in cm. */
  tileHeightCm: number;
  /** Grout gap in mm. */
  groutMm: number;
  wastePercent: number;
  tilesPerBox: number;
  pricePerBox: number;
};

export type TileResult = {
  error: string;
  areaM2: number;
  effectiveWidthCm: number;
  effectiveHeightCm: number;
  tileAreaM2: number;
  tiles: number;
  boxes: number;
  tilesCovered: number;
  cost: number;
};

export function calculateTile(input: TileInput): TileResult {
  const empty: TileResult = {
    error: "",
    areaM2: 0,
    effectiveWidthCm: 0,
    effectiveHeightCm: 0,
    tileAreaM2: 0,
    tiles: 0,
    boxes: 0,
    tilesCovered: 0,
    cost: 0,
  };
  const {
    unit,
    tileWidthCm,
    tileHeightCm,
    groutMm = 0,
    wastePercent,
    tilesPerBox,
    pricePerBox,
  } = input;
  const length = lengthToMetres(input.length, unit);
  const width = lengthToMetres(input.width, unit);

  if (![length, width].every(isFiniteNumber) || length <= 0 || width <= 0) {
    return { ...empty, error: "Enter a room length and width above zero." };
  }
  if (!isFiniteNumber(tileWidthCm) || tileWidthCm <= 0 || !isFiniteNumber(tileHeightCm) || tileHeightCm <= 0) {
    return { ...empty, error: "Tile width and height must be above zero." };
  }
  if (!isFiniteNumber(groutMm) || groutMm < 0) {
    return { ...empty, error: "Grout gap cannot be negative." };
  }
  if (!isFiniteNumber(wastePercent) || wastePercent < 0 || wastePercent > 100) {
    return { ...empty, error: "Waste must be between 0 and 100 percent." };
  }
  if (!isFiniteNumber(tilesPerBox) || tilesPerBox < 1) {
    return { ...empty, error: "Tiles per box must be at least one." };
  }
  if (!isFiniteNumber(pricePerBox) || pricePerBox < 0) {
    return { ...empty, error: "Price per box cannot be negative." };
  }

  const areaM2 = length * width;
  const effectiveWidthCm = tileWidthCm + groutMm / 10;
  const effectiveHeightCm = tileHeightCm + groutMm / 10;
  const tileAreaM2 = (effectiveWidthCm * effectiveHeightCm) / 10000;
  const withWasteM2 = areaM2 * (1 + wastePercent / 100);
  const tiles = Math.ceil(withWasteM2 / tileAreaM2 - 1e-9);
  const boxes = Math.ceil(tiles / tilesPerBox - 1e-9);
  const tilesCovered = boxes * tilesPerBox;
  const cost = pricePerBox > 0 ? boxes * pricePerBox : 0;

  return {
    error: "",
    areaM2,
    effectiveWidthCm,
    effectiveHeightCm,
    tileAreaM2,
    tiles,
    boxes,
    tilesCovered,
    cost,
  };
}

/* ------------------------------------------------------------------ */
/* 84. Concrete Calculator                                             */
/* ------------------------------------------------------------------ */

/** One 20 kg bag of concrete mix makes about 0.011 m³. */
export const CONCRETE_BAG_YIELD_M3 = 0.011;

export type ConcreteInput = {
  unit: LengthUnit;
  length: number;
  width: number;
  /** Thickness in cm (metric) or inches (imperial). */
  thickness: number;
  wastePercent: number;
  /** Yield of one bag in m³. */
  bagYieldM3: number;
  pricePerBag: number;
};

export type ConcreteResult = {
  error: string;
  volumeM3: number;
  volumeFt3: number;
  volumeYd3: number;
  bags: number;
  cost: number;
};

export function calculateConcrete(input: ConcreteInput): ConcreteResult {
  const empty: ConcreteResult = {
    error: "",
    volumeM3: 0,
    volumeFt3: 0,
    volumeYd3: 0,
    bags: 0,
    cost: 0,
  };
  const { unit, thickness, wastePercent, bagYieldM3, pricePerBag } = input;
  const length = lengthToMetres(input.length, unit);
  const width = lengthToMetres(input.width, unit);
  const depth = thicknessToMetres(thickness, unit);

  if (![length, width, depth].every(isFiniteNumber) || length <= 0 || width <= 0 || depth <= 0) {
    return { ...empty, error: "Enter a slab length, width and thickness above zero." };
  }
  if (!isFiniteNumber(wastePercent) || wastePercent < 0 || wastePercent > 100) {
    return { ...empty, error: "Waste must be between 0 and 100 percent." };
  }
  if (!isFiniteNumber(bagYieldM3) || bagYieldM3 <= 0) {
    return { ...empty, error: "Bag yield must be above zero (m³ per bag)." };
  }
  if (!isFiniteNumber(pricePerBag) || pricePerBag < 0) {
    return { ...empty, error: "Price per bag cannot be negative." };
  }

  const volumeM3 = length * width * depth * (1 + wastePercent / 100);
  const volumeFt3 = volumeM3 * CUFT_PER_M3;
  const volumeYd3 = volumeM3 * SQYD_PER_M3;
  const bags = Math.ceil(volumeM3 / bagYieldM3 - 1e-9);
  const cost = pricePerBag > 0 ? bags * pricePerBag : 0;

  return { error: "", volumeM3, volumeFt3, volumeYd3, bags, cost };
}

/* ------------------------------------------------------------------ */
/* 85. Mulch Calculator                                                */
/* ------------------------------------------------------------------ */

export type MulchInput = {
  unit: LengthUnit;
  length: number;
  width: number;
  /** Depth in cm (metric) or inches (imperial). */
  depth: number;
  /** Bag size in litres. */
  bagSizeL: number;
  pricePerBag: number;
};

export type MulchResult = {
  error: string;
  areaM2: number;
  volumeM3: number;
  litres: number;
  cubicYards: number;
  bags: number;
  cost: number;
};

export function calculateMulch(input: MulchInput): MulchResult {
  const empty: MulchResult = {
    error: "",
    areaM2: 0,
    volumeM3: 0,
    litres: 0,
    cubicYards: 0,
    bags: 0,
    cost: 0,
  };
  const { unit, depth, bagSizeL, pricePerBag } = input;
  const length = lengthToMetres(input.length, unit);
  const width = lengthToMetres(input.width, unit);
  const depthM = thicknessToMetres(depth, unit);

  if (![length, width, depthM].every(isFiniteNumber) || length <= 0 || width <= 0 || depthM <= 0) {
    return { ...empty, error: "Enter a bed length, width and depth above zero." };
  }
  if (!isFiniteNumber(bagSizeL) || bagSizeL <= 0) {
    return { ...empty, error: "Bag size must be above zero (litres)." };
  }
  if (!isFiniteNumber(pricePerBag) || pricePerBag < 0) {
    return { ...empty, error: "Price per bag cannot be negative." };
  }

  const areaM2 = length * width;
  const volumeM3 = areaM2 * depthM;
  const litres = volumeM3 * 1000;
  const cubicYards = volumeM3 * SQYD_PER_M3;
  const bags = Math.ceil(litres / bagSizeL - 1e-9);
  const cost = pricePerBag > 0 ? bags * pricePerBag : 0;

  return { error: "", areaM2, volumeM3, litres, cubicYards, bags, cost };
}

/* ------------------------------------------------------------------ */
/* 87. Moving Cost Calculator                                          */
/* ------------------------------------------------------------------ */

export type MovingDistanceUnit = "mi" | "km";
export type HomeSizeKey = "studio" | "1br" | "2br" | "3br" | "4br";

export const KM_PER_MILE = 1.609344;

export const MOVING_CONSTANTS = {
  moverHourlyRate: 50,
  crewSize: 2,
  stairFee: 35,
  pianoFee: 150,
  rangeSpread: 0.15,
  packingHoursShare: 0.5,
} as const;

export type MovingRate = {
  key: HomeSizeKey;
  label: string;
  transportBase: number;
  perMile: number;
  laborHours: number;
  packingSupplies: number;
};

/** Rough US rates in USD, used only for a ballpark range. */
export const MOVING_RATES: MovingRate[] = [
  { key: "studio", label: "Studio", transportBase: 250, perMile: 1.3, laborHours: 2, packingSupplies: 60 },
  { key: "1br", label: "1 bedroom", transportBase: 350, perMile: 1.6, laborHours: 3, packingSupplies: 110 },
  { key: "2br", label: "2 bedrooms", transportBase: 500, perMile: 2.0, laborHours: 5, packingSupplies: 190 },
  { key: "3br", label: "3 bedrooms", transportBase: 700, perMile: 2.5, laborHours: 7, packingSupplies: 290 },
  { key: "4br", label: "4+ bedrooms", transportBase: 950, perMile: 3.1, laborHours: 10, packingSupplies: 420 },
];

export function movingRateFor(size: HomeSizeKey): MovingRate {
  return MOVING_RATES.find((rate) => rate.key === size) ?? MOVING_RATES[0]!;
}

export type MovingInput = {
  distance: number;
  distanceUnit: MovingDistanceUnit;
  size: HomeSizeKey;
  packing: boolean;
  stairsPickup: number;
  stairsDropoff: number;
  piano: boolean;
};

export type MovingResult = {
  error: string;
  miles: number;
  transport: number;
  hours: number;
  labor: number;
  packingSupplies: number;
  stairs: number;
  pianoFee: number;
  total: number;
  low: number;
  high: number;
};

export function calculateMovingCost(input: MovingInput): MovingResult {
  const empty: MovingResult = {
    error: "",
    miles: 0,
    transport: 0,
    hours: 0,
    labor: 0,
    packingSupplies: 0,
    stairs: 0,
    pianoFee: 0,
    total: 0,
    low: 0,
    high: 0,
  };
  const { distance, distanceUnit, size, packing, stairsPickup, stairsDropoff, piano } = input;
  if (!isFiniteNumber(distance) || distance < 0) {
    return { ...empty, error: "Enter a moving distance of zero or more." };
  }
  if (!isFiniteNumber(stairsPickup) || stairsPickup < 0 || !isFiniteNumber(stairsDropoff) || stairsDropoff < 0) {
    return { ...empty, error: "Stairs cannot be negative." };
  }
  if (stairsPickup > 20 || stairsDropoff > 20) {
    return { ...empty, error: "Enter up to 20 flights of stairs." };
  }
  const rate = movingRateFor(size);
  const miles = distanceUnit === "mi" ? distance : distance / KM_PER_MILE;
  const transport = rate.transportBase + rate.perMile * miles;
  const hours = rate.laborHours + (packing ? rate.laborHours * MOVING_CONSTANTS.packingHoursShare : 0);
  const labor = hours * MOVING_CONSTANTS.crewSize * MOVING_CONSTANTS.moverHourlyRate;
  const packingSupplies = packing ? rate.packingSupplies : 0;
  const stairs = (stairsPickup + stairsDropoff) * MOVING_CONSTANTS.stairFee;
  const pianoFee = piano ? MOVING_CONSTANTS.pianoFee : 0;
  const total = transport + labor + packingSupplies + stairs + pianoFee;
  const low = total * (1 - MOVING_CONSTANTS.rangeSpread);
  const high = total * (1 + MOVING_CONSTANTS.rangeSpread);

  return { error: "", miles, transport, hours, labor, packingSupplies, stairs, pianoFee, total, low, high };
}

/* ------------------------------------------------------------------ */
/* 88. Home Renovation Calculator                                      */
/* ------------------------------------------------------------------ */

export type RenovationQuality = "budget" | "mid" | "premium";
export type RenovationKey =
  | "kitchen"
  | "bathroom"
  | "flooring"
  | "painting"
  | "roofing"
  | "electrical"
  | "plumbing"
  | "windows";

export const RENOVATION_QUALITIES: { key: RenovationQuality; label: string }[] = [
  { key: "budget", label: "Budget" },
  { key: "mid", label: "Mid-range" },
  { key: "premium", label: "Premium" },
];

export type RenovationProject = {
  key: RenovationKey;
  label: string;
  unit: "project" | "m2" | "window";
  costs: Record<RenovationQuality, [number, number]>;
};

/** Rough US averages in USD, low and high, for each quality level. */
export const RENOVATION_PROJECTS: RenovationProject[] = [
  {
    key: "kitchen",
    label: "Kitchen",
    unit: "project",
    costs: { budget: [8000, 15000], mid: [15000, 30000], premium: [30000, 60000] },
  },
  {
    key: "bathroom",
    label: "Bathroom",
    unit: "project",
    costs: { budget: [5000, 10000], mid: [10000, 22000], premium: [22000, 45000] },
  },
  {
    key: "flooring",
    label: "Flooring",
    unit: "m2",
    costs: { budget: [20, 35], mid: [40, 70], premium: [70, 130] },
  },
  {
    key: "painting",
    label: "Painting",
    unit: "m2",
    costs: { budget: [8, 15], mid: [15, 25], premium: [25, 45] },
  },
  {
    key: "roofing",
    label: "Roofing",
    unit: "m2",
    costs: { budget: [20, 35], mid: [35, 60], premium: [60, 110] },
  },
  {
    key: "electrical",
    label: "Electrical",
    unit: "project",
    costs: { budget: [1500, 3500], mid: [3500, 8000], premium: [8000, 15000] },
  },
  {
    key: "plumbing",
    label: "Plumbing",
    unit: "project",
    costs: { budget: [1500, 4000], mid: [4000, 9000], premium: [9000, 18000] },
  },
  {
    key: "windows",
    label: "Windows",
    unit: "window",
    costs: { budget: [300, 550], mid: [600, 1000], premium: [1000, 1800] },
  },
];

export function renovationProject(key: RenovationKey): RenovationProject {
  return RENOVATION_PROJECTS.find((project) => project.key === key) ?? RENOVATION_PROJECTS[0]!;
}

export function renovationUnitLabel(project: RenovationProject): string {
  if (project.unit === "m2") return "m²";
  if (project.unit === "window") return "windows";
  return "projects";
}

export type RenovationItemInput = { key: RenovationKey; quantity: number };

export type RenovationInput = {
  quality: RenovationQuality;
  contingencyPercent: number;
  items: RenovationItemInput[];
};

export type RenovationRow = {
  key: RenovationKey;
  label: string;
  unit: string;
  quantity: number;
  low: number;
  high: number;
};

export type RenovationResult = {
  error: string;
  rows: RenovationRow[];
  subtotalLow: number;
  subtotalHigh: number;
  contingencyLow: number;
  contingencyHigh: number;
  totalLow: number;
  totalHigh: number;
};

export function calculateRenovation(input: RenovationInput): RenovationResult {
  const empty: RenovationResult = {
    error: "",
    rows: [],
    subtotalLow: 0,
    subtotalHigh: 0,
    contingencyLow: 0,
    contingencyHigh: 0,
    totalLow: 0,
    totalHigh: 0,
  };
  const { quality, contingencyPercent, items } = input;
  if (!isFiniteNumber(contingencyPercent) || contingencyPercent < 0 || contingencyPercent > 100) {
    return { ...empty, error: "Contingency must be between 0 and 100 percent." };
  }
  if (!items.some((item) => item.quantity > 0)) {
    return { ...empty, error: "Turn on at least one project with a quantity above zero." };
  }
  if (items.some((item) => !isFiniteNumber(item.quantity) || item.quantity < 0)) {
    return { ...empty, error: "Project quantities cannot be negative." };
  }

  const rows: RenovationRow[] = [];
  let subtotalLow = 0;
  let subtotalHigh = 0;
  for (const project of RENOVATION_PROJECTS) {
    const item = items.find((entry) => entry.key === project.key);
    if (!item || item.quantity <= 0) continue;
    const [unitLow, unitHigh] = project.costs[quality];
    const low = unitLow * item.quantity;
    const high = unitHigh * item.quantity;
    rows.push({
      key: project.key,
      label: project.label,
      unit: renovationUnitLabel(project),
      quantity: item.quantity,
      low,
      high,
    });
    subtotalLow += low;
    subtotalHigh += high;
  }

  const contingencyLow = subtotalLow * (contingencyPercent / 100);
  const contingencyHigh = subtotalHigh * (contingencyPercent / 100);

  return {
    error: "",
    rows,
    subtotalLow,
    subtotalHigh,
    contingencyLow,
    contingencyHigh,
    totalLow: subtotalLow + contingencyLow,
    totalHigh: subtotalHigh + contingencyHigh,
  };
}

/* ------------------------------------------------------------------ */
/* 90. Recipe Converter                                                */
/* ------------------------------------------------------------------ */

export const RECIPE_SAMPLE = "2 cups flour\n1/2 cup sugar\n1 tsp salt\n2 eggs\n200 g butter\n1 cup milk";

export type RecipeTarget = "keep" | "metric" | "us";

const UNICODE_FRACTIONS: Record<string, number> = {
  "½": 0.5,
  "¼": 0.25,
  "¾": 0.75,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
  "⅛": 0.125,
  "⅜": 0.375,
  "⅝": 0.625,
  "⅞": 0.875,
  "⅕": 0.2,
  "⅖": 0.4,
  "⅗": 0.6,
  "⅘": 0.8,
  "⅙": 1 / 6,
  "⅚": 5 / 6,
};

const FRACTION_CHARS = Object.keys(UNICODE_FRACTIONS).join("");

type UnitKind = "usVolume" | "metricVolume" | "weight";

type UnitInfo = {
  key: string;
  label: string;
  kind: UnitKind;
  /** Millilitres for volume, grams for weight. */
  toBase: number;
};

const UNIT_GROUPS: { aliases: string[]; unit: UnitInfo }[] = [
  { aliases: ["fl oz", "floz", "fluid ounces", "fluid ounce"], unit: { key: "floz", label: "fl oz", kind: "usVolume", toBase: 30 } },
  { aliases: ["tablespoons", "tablespoon", "tbsp", "tbs"], unit: { key: "tbsp", label: "tbsp", kind: "usVolume", toBase: 15 } },
  { aliases: ["teaspoons", "teaspoon", "tsp"], unit: { key: "tsp", label: "tsp", kind: "usVolume", toBase: 5 } },
  { aliases: ["cups", "cup", "c"], unit: { key: "cup", label: "cup", kind: "usVolume", toBase: 240 } },
  { aliases: ["millilitres", "milliliters", "millilitre", "milliliter", "ml"], unit: { key: "ml", label: "ml", kind: "metricVolume", toBase: 1 } },
  { aliases: ["litres", "liters", "litre", "liter", "l"], unit: { key: "l", label: "l", kind: "metricVolume", toBase: 1000 } },
  { aliases: ["kilograms", "kilogram", "kgs", "kg"], unit: { key: "kg", label: "kg", kind: "weight", toBase: 1000 } },
  { aliases: ["grams", "gram", "g"], unit: { key: "g", label: "g", kind: "weight", toBase: 1 } },
  { aliases: ["pounds", "pound", "lbs", "lb"], unit: { key: "lb", label: "lb", kind: "weight", toBase: 453.592 } },
  { aliases: ["ounces", "ounce", "oz"], unit: { key: "oz", label: "oz", kind: "weight", toBase: 28.3495 } },
];

const PINCH_UNIT: UnitInfo = { key: "pinch", label: "pinch", kind: "metricVolume", toBase: 1 };

/** Units this tool does not convert. The line stays as written. */
const MANUAL_UNITS = new Set([
  "can",
  "cans",
  "jar",
  "jars",
  "packet",
  "packets",
  "pack",
  "packs",
  "bottle",
  "bottles",
  "bunch",
  "bunches",
  "clove",
  "cloves",
  "slice",
  "slices",
  "sprig",
  "sprigs",
  "handful",
  "handfuls",
  "dash",
  "dashes",
  "drop",
  "drops",
  "scoop",
  "scoops",
]);

const UNIT_ALIASES: { alias: string; unit: UnitInfo }[] = UNIT_GROUPS.flatMap((group) =>
  group.aliases.map((alias) => ({ alias, unit: group.unit }))
).sort((a, b) => b.alias.length - a.alias.length);

function parseQuantity(line: string): { value: number; rest: string } | null {
  const s = line.trimStart();
  let match = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)(?=\s|$)/);
  if (match) {
    const den = Number(match[3]);
    if (den === 0) return null;
    return { value: Number(match[1]) + Number(match[2]) / den, rest: s.slice(match[0].length).trimStart() };
  }
  match = s.match(/^(\d+)\s*\/\s*(\d+)(?=\s|$)/);
  if (match) {
    const den = Number(match[2]);
    if (den === 0) return null;
    return { value: Number(match[1]) / den, rest: s.slice(match[0].length).trimStart() };
  }
  match = s.match(new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*([${FRACTION_CHARS}])?(?=\\s|$)`));
  if (match) {
    const frac = match[2] ? UNICODE_FRACTIONS[match[2]] ?? 0 : 0;
    return { value: Number(match[1]) + frac, rest: s.slice(match[0].length).trimStart() };
  }
  if (s[0] && UNICODE_FRACTIONS[s[0]] !== undefined) {
    return { value: UNICODE_FRACTIONS[s[0]]!, rest: s.slice(1).trimStart() };
  }
  return null;
}

function parseUnit(rest: string): { unit: UnitInfo; written: string; after: string } | null {
  const lower = rest.toLowerCase();
  for (const entry of UNIT_ALIASES) {
    const pattern = new RegExp(`^${entry.alias.replace(/ /g, "\\s+")}\\.?(?=\\s|$)`);
    const match = lower.match(pattern);
    if (match) {
      return {
        unit: entry.unit,
        written: rest.slice(0, match[0].length),
        after: rest.slice(match[0].length).trimStart(),
      };
    }
  }
  const pinchMatch = lower.match(/^pinches?\.?(?=\s|$)/);
  if (pinchMatch) {
    return {
      unit: PINCH_UNIT,
      written: rest.slice(0, pinchMatch[0].length),
      after: rest.slice(pinchMatch[0].length).trimStart(),
    };
  }
  return null;
}

function roundMetricMl(ml: number): number {
  if (ml >= 10) return roundTo(ml, 5);
  return roundTo(ml, 0.5);
}

function roundGrams(g: number): number {
  if (g >= 10) return roundTo(g, g >= 100 ? 5 : 1);
  return roundTo(g, 0.1);
}

type ConvertedAmount = { quantity: string; unit: string; changed: boolean };

function convertMetric(amount: number, unit: UnitInfo): ConvertedAmount {
  if (unit.key === "pinch") return { quantity: formatNumber(amount, 2), unit: "pinch", changed: false };
  if (unit.kind === "usVolume") {
    const ml = amount * unit.toBase;
    if (ml >= 1000) return { quantity: formatNumber(ml / 1000, 2), unit: "L", changed: true };
    return { quantity: formatNumber(roundMetricMl(ml), 2), unit: "ml", changed: true };
  }
  if (unit.kind === "metricVolume") {
    if (unit.key === "ml" && amount >= 1000) return { quantity: formatNumber(amount / 1000, 2), unit: "L", changed: true };
    return { quantity: formatNumber(amount, 2), unit: unit.key, changed: false };
  }
  // Weight: metric units stay as they are. Ounces and pounds become grams.
  if (unit.key === "g" || unit.key === "kg") {
    if (unit.key === "g" && amount >= 1000) return { quantity: formatNumber(amount / 1000, 2), unit: "kg", changed: true };
    return { quantity: formatNumber(amount, 2), unit: unit.key, changed: false };
  }
  const grams = amount * unit.toBase;
  return { quantity: formatNumber(roundGrams(grams), 2), unit: "g", changed: true };
}

function convertUs(amount: number, unit: UnitInfo): ConvertedAmount {
  if (unit.key === "pinch") return { quantity: formatNumber(amount, 2), unit: "pinch", changed: false };
  if (unit.kind === "usVolume") {
    return { quantity: formatNumber(amount, 2), unit: unit.key === "cup" ? "cups" : unit.label, changed: false };
  }
  if (unit.kind === "metricVolume") {
    const ml = amount * unit.toBase;
    const cups = ml / 240;
    if (cups >= 0.25) return { quantity: formatNumber(cups, 2), unit: cups === 1 ? "cup" : "cups", changed: true };
    const tbsp = ml / 15;
    if (tbsp >= 1) return { quantity: formatNumber(tbsp, 2), unit: "tbsp", changed: true };
    return { quantity: formatNumber(ml / 5, 2), unit: "tsp", changed: true };
  }
  // Weight: US units stay. Grams and kilos become ounces or pounds.
  if (unit.key === "oz" || unit.key === "lb") {
    const oz = unit.key === "oz" ? amount : amount * 16;
    if (oz >= 16) return { quantity: formatNumber(oz / 16, 1), unit: "lb", changed: false };
    return { quantity: formatNumber(oz, 2), unit: "oz", changed: false };
  }
  const grams = amount * unit.toBase;
  const oz = grams / 28.3495;
  if (oz >= 16) return { quantity: formatNumber(oz / 16, 1), unit: "lb", changed: true };
  return { quantity: formatNumber(oz, 2), unit: "oz", changed: true };
}

export type RecipeLine = {
  original: string;
  converted: string;
  scaled: boolean;
  unitConverted: boolean;
  /** True when the line was kept as written and needs a manual check. */
  manual: boolean;
};

export type RecipeResult = {
  error: string;
  factor: number;
  lines: RecipeLine[];
  text: string;
  scaledCount: number;
  manualCount: number;
};

export function convertRecipe(
  text: string,
  originalServings: number,
  newServings: number,
  target: RecipeTarget
): RecipeResult {
  const empty: RecipeResult = { error: "", factor: 1, lines: [], text: "", scaledCount: 0, manualCount: 0 };
  if (!isFiniteNumber(originalServings) || originalServings <= 0 || !isFiniteNumber(newServings) || newServings <= 0) {
    return { ...empty, error: "Servings must be numbers above zero." };
  }
  const factor = newServings / originalServings;
  const rawLines = text.replace(/\r\n?/g, "\n").split("\n");
  const lines: RecipeLine[] = [];
  let scaledCount = 0;
  let manualCount = 0;

  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) {
      lines.push({ original: raw, converted: "", scaled: false, unitConverted: false, manual: false });
      continue;
    }
    const parsed = parseQuantity(line);
    if (!parsed) {
      manualCount += 1;
      lines.push({ original: raw, converted: raw, scaled: false, unitConverted: false, manual: true });
      continue;
    }
    const scaled = parsed.value * factor;
    const unitHit = parseUnit(parsed.rest);

    if (unitHit) {
      if (unitHit.unit.key === "pinch") {
        scaledCount += 1;
        lines.push({
          original: raw,
          converted: `${formatNumber(scaled, 2)} ${unitHit.written} ${unitHit.after}`.trim(),
          scaled: true,
          unitConverted: false,
          manual: false,
        });
        continue;
      }
      let quantityText = formatNumber(scaled, 2);
      let unitText =
        target === "keep" && unitHit.unit.key === "cup"
          ? scaled === 1
            ? "cup"
            : "cups"
          : unitHit.written;
      let unitConverted = false;
      if (target === "metric") {
        const out = convertMetric(scaled, unitHit.unit);
        quantityText = out.quantity;
        unitText = out.unit;
        unitConverted = out.changed;
      } else if (target === "us") {
        const out = convertUs(scaled, unitHit.unit);
        quantityText = out.quantity;
        unitText = out.unit;
        unitConverted = out.changed;
      }
      scaledCount += 1;
      lines.push({
        original: raw,
        converted:
          target === "keep" && factor === 1 && unitText === unitHit.written && quantityText === formatNumber(parsed.value, 2)
            ? raw
            : `${quantityText} ${unitText} ${unitHit.after}`.trim(),
        scaled: true,
        unitConverted,
        manual: false,
      });
      continue;
    }

    // No unit after the number. Unknown measure words stay as written.
    const firstWord = parsed.rest.split(/\s+/)[0]?.toLowerCase().replace(/[.,;:]$/, "") ?? "";
    if (MANUAL_UNITS.has(firstWord)) {
      manualCount += 1;
      lines.push({ original: raw, converted: raw, scaled: false, unitConverted: false, manual: true });
      continue;
    }
    scaledCount += 1;
    lines.push({
      original: raw,
      converted: `${formatNumber(scaled, 2)} ${parsed.rest}`.trim(),
      scaled: true,
      unitConverted: false,
      manual: false,
    });
  }

  return {
    error: "",
    factor,
    lines,
    text: lines.map((entry) => entry.converted).join("\n").trim(),
    scaledCount,
    manualCount,
  };
}
