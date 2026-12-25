/**
 * Client-safe helpers for the seller and ecommerce tools. No database or
 * browser APIs live here so the same code runs in tests.
 */

function round(value: number, places = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/* ------------------------------------------------------------------ */
/* Profit margin                                                       */
/* ------------------------------------------------------------------ */

export type MarginInput = {
  cost: number;
  price: number;
  fees?: number;
  shippingCost?: number;
};

export type MarginResult = {
  profit: number;
  marginPct: number;
  markupPct: number;
  totalCost: number;
  breakEvenPrice: number;
};

export function marginResult(input: MarginInput): MarginResult {
  const cost = Math.max(0, Number(input.cost) || 0);
  const price = Math.max(0, Number(input.price) || 0);
  const fees = Math.max(0, Number(input.fees) || 0);
  const shippingCost = Math.max(0, Number(input.shippingCost) || 0);
  const totalCost = cost + fees + shippingCost;
  const profit = price - totalCost;
  return {
    profit: round(profit),
    marginPct: price > 0 ? round((profit / price) * 100) : 0,
    markupPct: totalCost > 0 ? round((profit / totalCost) * 100) : 0,
    totalCost: round(totalCost),
    breakEvenPrice: round(totalCost),
  };
}

/** Price that reaches a target gross margin. Returns null when the margin is 100% or more. */
export function priceForMargin(cost: number, targetMarginPct: number, fees = 0): number | null {
  const base = Math.max(0, Number(cost) || 0) + Math.max(0, Number(fees) || 0);
  const margin = Number(targetMarginPct) || 0;
  if (margin >= 100 || margin <= -100) return null;
  const price = base / (1 - margin / 100);
  return price > 0 ? round(price) : null;
}

/** Price that reaches a target markup on cost. */
export function priceForMarkup(cost: number, markupPct: number, fees = 0): number | null {
  const base = Math.max(0, Number(cost) || 0) + Math.max(0, Number(fees) || 0);
  const price = base * (1 + (Number(markupPct) || 0) / 100);
  return price > 0 ? round(price) : null;
}

/* ------------------------------------------------------------------ */
/* Wholesale pricing                                                   */
/* ------------------------------------------------------------------ */

export type WholesaleInput = {
  unitCost: number;
  wholesaleMarkupPct: number;
  distributorMarkupPct: number;
  dealerMarkupPct: number;
  retailMarkupPct: number;
  /** When set and greater than 0, this becomes the retail price. */
  msrp?: number;
};

export type WholesaleTier = {
  key: "wholesale" | "distributor" | "dealer" | "retail";
  label: string;
  price: number;
  profit: number;
  marginPct: number;
  markupPct: number;
};

export function wholesaleTiers(input: WholesaleInput): WholesaleTier[] {
  const cost = Math.max(0, Number(input.unitCost) || 0);
  const pct = (value: number) => 1 + (Number(value) || 0) / 100;

  const wholesale = cost * pct(input.wholesaleMarkupPct);
  const distributor = wholesale * pct(input.distributorMarkupPct);
  const dealer = distributor * pct(input.dealerMarkupPct);
  const msrp = Number(input.msrp) || 0;
  const retail = msrp > 0 ? msrp : dealer * pct(input.retailMarkupPct);

  function tier(
    key: WholesaleTier["key"],
    label: string,
    price: number,
    previous: number,
    base: number
  ): WholesaleTier {
    const profit = price - previous;
    return {
      key,
      label,
      price: round(price),
      profit: round(profit),
      marginPct: price > 0 ? round((profit / price) * 100) : 0,
      markupPct: base > 0 ? round((profit / base) * 100) : 0,
    };
  }

  return [
    tier("wholesale", "Wholesale", wholesale, cost, cost),
    tier("distributor", "Distributor", distributor, wholesale, wholesale),
    tier("dealer", "Dealer", dealer, distributor, distributor),
    tier("retail", "Retail (MSRP)", retail, dealer, dealer),
  ];
}

/* ------------------------------------------------------------------ */
/* SKU generator                                                       */
/* ------------------------------------------------------------------ */

export type SkuOptions = {
  prefix?: string;
  category?: string;
  color?: string;
  size?: string;
  separator?: string;
  sequenceStart?: number;
  padding?: number;
  count?: number;
};

function skuToken(value: string | undefined, max = 8): string {
  return (value ?? "")
    .normalize("NFKD")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, max);
}

export function generateSkus(options: SkuOptions): string[] {
  const count = Math.min(500, Math.max(1, Math.floor(Number(options.count) || 1)));
  const start = Math.max(0, Math.floor(Number(options.sequenceStart) || 1));
  const padding = Math.min(8, Math.max(1, Math.floor(Number(options.padding) || 3)));
  const separator = ["-", "_", "/", "."].includes(options.separator ?? "") ? options.separator! : "-";
  const base = [
    skuToken(options.prefix ?? "SKU", 6) || "SKU",
    skuToken(options.category),
    skuToken(options.color),
    skuToken(options.size),
  ].filter(Boolean);

  return Array.from({ length: count }, (_, index) => {
    const sequence = String(start + index).padStart(padding, "0");
    return [...base, sequence].join(separator);
  });
}

/* ------------------------------------------------------------------ */
/* Shipping cost                                                       */
/* ------------------------------------------------------------------ */

export type WeightUnit = "kg" | "g" | "lb" | "oz";
export type DimUnit = "cm" | "in";
export type ShippingZone = "domestic" | "regional" | "international" | "remote";
export type ShippingService = "standard" | "express" | "overnight";

export type ShippingInput = {
  weight: number;
  weightUnit: WeightUnit;
  length?: number;
  width?: number;
  height?: number;
  dimUnit?: DimUnit;
  zone: ShippingZone;
  service: ShippingService;
  residential?: boolean;
  fuelSurchargePct?: number;
};

export type ShippingCostLine = { label: string; amount: number };

export type ShippingResult = {
  actualWeightKg: number;
  dimensionalWeightKg: number;
  billableWeightKg: number;
  lines: ShippingCostLine[];
  total: number;
};

const WEIGHT_TO_KG: Record<WeightUnit, number> = { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.0283495231 };
const DIM_TO_CM: Record<DimUnit, number> = { cm: 1, in: 2.54 };
const SHIPPING_ZONES: Record<ShippingZone, { label: string; base: number; perKg: number }> = {
  domestic: { label: "Domestic", base: 4.5, perKg: 1.2 },
  regional: { label: "Regional (nearby country)", base: 9, perKg: 2.4 },
  international: { label: "International", base: 16, perKg: 4.5 },
  remote: { label: "Remote or island", base: 24, perKg: 7 },
};
const SHIPPING_SERVICES: Record<ShippingService, { label: string; multiplier: number }> = {
  standard: { label: "Standard (3–7 days)", multiplier: 1 },
  express: { label: "Express (1–3 days)", multiplier: 1.55 },
  overnight: { label: "Overnight", multiplier: 2.6 },
};

export const SHIPPING_ZONE_OPTIONS = (Object.keys(SHIPPING_ZONES) as ShippingZone[]).map((zone) => ({
  value: zone,
  label: SHIPPING_ZONES[zone].label,
}));

export const SHIPPING_SERVICE_OPTIONS = (Object.keys(SHIPPING_SERVICES) as ShippingService[]).map(
  (service) => ({ value: service, label: SHIPPING_SERVICES[service].label })
);

/** Dimensional divisor in cm³ per kg, the common courier basis. */
export const DIM_WEIGHT_DIVISOR = 5000;

export function estimateShipping(input: ShippingInput): ShippingResult {
  const kg = Math.max(0, Number(input.weight) || 0) * (WEIGHT_TO_KG[input.weightUnit] ?? 1);
  const dimUnit = input.dimUnit ?? "cm";
  const factor = DIM_TO_CM[dimUnit] ?? 1;
  const length = Math.max(0, Number(input.length) || 0) * factor;
  const width = Math.max(0, Number(input.width) || 0) * factor;
  const height = Math.max(0, Number(input.height) || 0) * factor;
  const volumetric = (length * width * height) / DIM_WEIGHT_DIVISOR;
  const rawBillable = Math.max(kg, volumetric);
  /* Couriers round billable weight up to the next half kilogram. */
  const billable = rawBillable > 0 ? Math.ceil(rawBillable * 2) / 2 : 0;

  const zone = SHIPPING_ZONES[input.zone] ?? SHIPPING_ZONES.domestic;
  const service = SHIPPING_SERVICES[input.service] ?? SHIPPING_SERVICES.standard;
  const freight = round((zone.base + zone.perKg * billable) * service.multiplier);
  const residential = input.residential ? 3.5 : 0;
  const fuelPct = Math.min(50, Math.max(0, Number(input.fuelSurchargePct) || 0));
  const fuel = round(((freight + residential) * fuelPct) / 100);
  const lines: ShippingCostLine[] = [
    { label: `${zone.label} · ${service.label}`, amount: freight },
  ];
  if (residential > 0) lines.push({ label: "Residential delivery", amount: residential });
  if (fuel > 0) lines.push({ label: `Fuel surcharge (${fuelPct}%)`, amount: fuel });

  return {
    actualWeightKg: round(kg, 3),
    dimensionalWeightKg: round(volumetric, 3),
    billableWeightKg: round(billable, 3),
    lines,
    total: round(lines.reduce((sum, line) => sum + line.amount, 0)),
  };
}

/* ------------------------------------------------------------------ */
/* eBay fees                                                           */
/* ------------------------------------------------------------------ */

export type EbayFeeInput = {
  salePrice: number;
  shippingCharged?: number;
  itemCost: number;
  finalValueFeePct?: number;
  fixedFee?: number;
  adRatePct?: number;
  otherFees?: number;
};

export type EbayFeeResult = {
  gross: number;
  finalValueFee: number;
  adFee: number;
  totalFees: number;
  netProfit: number;
  marginPct: number;
};

export function ebayFeeResult(input: EbayFeeInput): EbayFeeResult {
  const salePrice = Math.max(0, Number(input.salePrice) || 0);
  const shipping = Math.max(0, Number(input.shippingCharged) || 0);
  const cost = Math.max(0, Number(input.itemCost) || 0);
  const fvfPct = Math.max(0, Number(input.finalValueFeePct) || 0);
  const fixed = Math.max(0, Number(input.fixedFee) || 0);
  const adPct = Math.max(0, Number(input.adRatePct) || 0);
  const other = Math.max(0, Number(input.otherFees) || 0);

  const gross = salePrice + shipping;
  const finalValueFee = ((salePrice + shipping) * fvfPct) / 100;
  const adFee = (salePrice * adPct) / 100;
  const totalFees = finalValueFee + fixed + adFee + other;
  const netProfit = gross - totalFees - cost;

  return {
    gross: round(gross),
    finalValueFee: round(finalValueFee),
    adFee: round(adFee),
    totalFees: round(totalFees),
    netProfit: round(netProfit),
    marginPct: gross > 0 ? round((netProfit / gross) * 100) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export type InventoryRow = {
  id: string;
  name: string;
  sku: string;
  onHand: number;
  unitCost: number;
  dailySales: number;
  leadTimeDays: number;
  safetyStockDays: number;
};

export type InventoryMetrics = {
  stockValue: number;
  leadTimeDemand: number;
  safetyStock: number;
  reorderPoint: number;
  daysLeft: number | null;
  suggestedOrder: number;
  status: "out" | "reorder" | "ok";
  statusLabel: string;
};

export function inventoryMetrics(row: InventoryRow): InventoryMetrics {
  const onHand = Math.max(0, Number(row.onHand) || 0);
  const unitCost = Math.max(0, Number(row.unitCost) || 0);
  const dailySales = Math.max(0, Number(row.dailySales) || 0);
  const leadTimeDays = Math.max(0, Number(row.leadTimeDays) || 0);
  const safetyStockDays = Math.max(0, Number(row.safetyStockDays) || 0);

  const leadTimeDemand = dailySales * leadTimeDays;
  const safetyStock = dailySales * safetyStockDays;
  const reorderPoint = leadTimeDemand + safetyStock;
  const daysLeft = dailySales > 0 ? onHand / dailySales : null;
  const suggestedOrder = reorderPoint > 0 ? Math.max(0, Math.ceil(reorderPoint * 2 - onHand)) : 0;

  let status: InventoryMetrics["status"] = "ok";
  let statusLabel = "In stock";
  if (onHand <= 0) {
    status = "out";
    statusLabel = "Out of stock";
  } else if (reorderPoint > 0 && onHand <= reorderPoint) {
    status = "reorder";
    statusLabel = "Reorder now";
  }

  return {
    stockValue: round(onHand * unitCost),
    leadTimeDemand: round(leadTimeDemand),
    safetyStock: round(safetyStock),
    reorderPoint: round(reorderPoint),
    daysLeft: daysLeft === null ? null : round(daysLeft, 1),
    suggestedOrder,
    status,
    statusLabel,
  };
}

export function inventoryTotals(rows: InventoryRow[]) {
  let stockValue = 0;
  let reorderCount = 0;
  let outCount = 0;
  let units = 0;
  for (const row of rows) {
    const metrics = inventoryMetrics(row);
    stockValue += metrics.stockValue;
    units += Math.max(0, Number(row.onHand) || 0);
    if (metrics.status === "reorder") reorderCount += 1;
    if (metrics.status === "out") outCount += 1;
  }
  return {
    stockValue: round(stockValue),
    units,
    reorderCount,
    outCount,
    skuCount: rows.length,
  };
}

/* ------------------------------------------------------------------ */
/* List helpers                                                        */
/* ------------------------------------------------------------------ */

/** Splits a textarea or array into clean list items. */
export function splitList(value?: string[] | string): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => item.trim()).filter(Boolean);
  }
  if (!value) return [];
  return value
    .split(/\r?\n|;|•/)
    .map((item) => item.replace(/^\s*[-*•]\s*/, "").trim())
    .filter(Boolean);
}

function sentence(text: string): string {
  const clean = text.trim().replace(/\s+/g, " ");
  if (!clean) return "";
  const capped = clean.charAt(0).toUpperCase() + clean.slice(1);
  return /[.!?]$/.test(capped) ? capped : `${capped}.`;
}

function joinNatural(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function lowerFirst(text: string): string {
  return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

function truncateAtWord(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[,;:.\-–—\s]+$/, "")}…`;
}

/* ------------------------------------------------------------------ */
/* Product description generator                                       */
/* ------------------------------------------------------------------ */

export type ProductTone = "professional" | "friendly" | "luxury" | "playful";

export type ProductDescriptionInput = {
  name: string;
  brand?: string;
  category?: string;
  audience?: string;
  features?: string[] | string;
  specs?: string[] | string;
  keywords?: string;
  tone?: ProductTone;
};

export type ProductDescriptionResult = {
  title: string;
  description: string;
  bullets: string[];
};

export function generateProductDescription(input: ProductDescriptionInput): ProductDescriptionResult {
  const name = input.name.trim();
  if (!name) return { title: "", description: "", bullets: [] };

  const brand = (input.brand ?? "").trim();
  const category = (input.category ?? "").trim();
  const audience = (input.audience ?? "").trim();
  const tone = input.tone ?? "professional";
  const features = splitList(input.features);
  const specs = splitList(input.specs);
  const keywords = splitList(
    (input.keywords ?? "")
      .split(/\r?\n|,|;/)
      .map((word) => word.trim())
      .join("\n")
  );
  const kind = category || "product";
  const forWho = audience || "everyday use";

  const intros: Record<ProductTone, string> = {
    professional: `${brand ? `${brand} presents the ` : ""}${name}, a${/^[aeiou]/i.test(kind) ? "n" : ""} ${kind} designed for ${forWho}.`,
    friendly: `Meet the ${name}${brand ? ` from ${brand}` : ""}. It is a ${kind} made to make life easier for ${forWho}.`,
    luxury: `${brand ? `From ${brand}, the ` : "The "}${name} brings a refined take on the ${kind}, crafted for ${forWho}.`,
    playful: `Say hello to the ${name}${brand ? ` by ${brand}` : ""}! This ${kind} is ready to win over ${forWho} with thoughtful details and easy everyday use.`,
  };

  const paragraphs: string[] = [intros[tone]];

  if (features.length > 0) {
    const lead = tone === "playful" ? "Here is what makes it special: " : "Key features include ";
    paragraphs.push(
      tone === "playful"
        ? `${lead}${joinNatural(features.map(lowerFirst))}.`
        : `${lead}${joinNatural(features.map(lowerFirst))}.`
    );
  }

  if (specs.length > 0) {
    paragraphs.push(`Specifications: ${specs.join("; ")}.`);
  }

  const closing =
    tone === "luxury"
      ? `The ${name} delivers a polished experience from the first use, with quality you can see and feel.`
      : tone === "playful"
        ? `Grab the ${name} and enjoy a ${kind} that is simple to use, easy to love and ready when you are.`
        : tone === "friendly"
          ? `Easy to use and made to last, the ${name} is a dependable choice for ${forWho}.`
          : `Built for reliable performance, the ${name} is a practical choice for ${forWho}.`;
  paragraphs.push(closing);

  if (keywords.length > 0) {
    paragraphs.push(`Ideal for shoppers searching for ${joinNatural(keywords.map((word) => word.toLowerCase()))}.`);
  }

  const bullets = features.map((feature) => sentence(feature));

  return {
    title: brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name,
    description: paragraphs.join("\n\n"),
    bullets,
  };
}

/* ------------------------------------------------------------------ */
/* Amazon listing generator                                            */
/* ------------------------------------------------------------------ */

export type AmazonListingInput = {
  name: string;
  brand?: string;
  audience?: string;
  features?: string[] | string;
  specs?: string[] | string;
  keywords?: string;
};

export type AmazonListingResult = {
  title: string;
  bullets: string[];
  description: string;
  searchTerms: string;
};

export function generateAmazonListing(input: AmazonListingInput): AmazonListingResult {
  const name = input.name.trim();
  if (!name) return { title: "", bullets: [], description: "", searchTerms: "" };

  const brand = (input.brand ?? "").trim();
  const audience = (input.audience ?? "").trim();
  const features = splitList(input.features);
  const specs = splitList(input.specs);
  const forWho = audience || "everyday use";

  const titleParts = [brand, name];
  if (features.length > 0) titleParts.push(features[0]);
  if (features.length > 1) titleParts.push(features[1]);
  if (audience) titleParts.push(`for ${audience}`);
  const uniqueTitleParts: string[] = [];
  for (const part of titleParts) {
    if (part && !uniqueTitleParts.some((item) => item.toLowerCase() === part.toLowerCase())) {
      uniqueTitleParts.push(part);
    }
  }
  let title = uniqueTitleParts.join(" - ");
  if (title.length > 200) title = truncateAtWord(uniqueTitleParts.slice(0, 2).join(" - "), 200);
  if (title.length > 200) title = title.slice(0, 200);

  const fallbackBullets = [
    `Designed for ${forWho}: the ${name} fits smoothly into your routine.`,
    `Easy to use: simple setup and clear instructions get you started in minutes.`,
    `Reliable quality: made with care and checked for consistent performance.`,
    `Great value: a practical ${brand || name} choice for everyday needs.`,
    `Thoughtful gift: a useful pick for ${forWho}.`,
  ];
  const bullets: string[] = [];
  for (const feature of features) {
    if (bullets.length >= 5) break;
    bullets.push(truncateAtWord(sentence(feature), 250));
  }
  for (const fallback of fallbackBullets) {
    if (bullets.length >= 5) break;
    bullets.push(truncateAtWord(fallback, 250));
  }

  const paragraphs: string[] = [];
  paragraphs.push(
    `${brand ? `${brand} ` : ""}${name} is made for ${forWho}. ${features.length > 0 ? `It combines ${joinNatural(features.map(lowerFirst))} in one dependable package.` : "It is a practical, easy-to-use choice for everyday needs."}`
  );
  if (specs.length > 0) paragraphs.push(`Product details: ${specs.join("; ")}.`);
  paragraphs.push(
    `Choose the ${name} when you want a ${brand || "quality"} product that is simple to use, built to last and ready for ${forWho}.`
  );

  const titleWords = new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
  );
  const terms: string[] = [];
  const seenTerms = new Set<string>();
  const rawTerms = (input.keywords ?? "")
    .split(/\r?\n|,|;/)
    .map((term) =>
      term
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter(Boolean);
  for (const term of rawTerms) {
    const words = term.split(" ").filter((word) => !titleWords.has(word));
    const cleaned = words.join(" ");
    if (!cleaned || seenTerms.has(cleaned)) continue;
    const candidate = [...terms, cleaned].join(" ");
    if (candidate.length > 250) continue;
    seenTerms.add(cleaned);
    terms.push(cleaned);
  }

  const description = paragraphs.join("\n\n");
  return {
    title,
    bullets,
    description: description.length > 2000 ? truncateAtWord(description, 2000) : description,
    searchTerms: terms.join(" "),
  };
}

/* ------------------------------------------------------------------ */
/* Spreadsheet tables and Shopify CSV                                  */
/* ------------------------------------------------------------------ */

export function detectDelimiter(text: string): "," | ";" | "\t" {
  const firstLine = text.split(/\r?\n/)[0] ?? "";
  let comma = 0;
  let semicolon = 0;
  let tab = 0;
  let quoted = false;
  for (const char of firstLine) {
    if (char === '"') quoted = !quoted;
    else if (!quoted) {
      if (char === ",") comma += 1;
      else if (char === ";") semicolon += 1;
      else if (char === "\t") tab += 1;
    }
  }
  if (tab >= comma && tab >= semicolon && tab > 0) return "\t";
  if (semicolon > comma) return ";";
  return ",";
}

/** Parses CSV, TSV or semicolon text with quoted fields. */
export function parseDelimited(text: string, delimiter?: string): string[][] {
  const sep = delimiter ?? detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        const next = source[index + 1];
        if (next === '"') {
          field += '"';
          index += 1;
        } else if (next === undefined || next === sep || next === "\n" || next === "\r") {
          quoted = false;
        } else {
          /* Supplier files often leave inner quotes undoubled; keep them. */
          field += '"';
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"' && field === "") {
      quoted = true;
    } else if (char === sep) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  }
  return rows;
}

export type Table = { headers: string[]; rows: string[][] };

export function parseTable(text: string): Table {
  const rows = parseDelimited(text);
  const headers = (rows[0] ?? []).map((header) => header.trim());
  return {
    headers,
    rows: rows.slice(1).map((row) => headers.map((_, index) => (row[index] ?? "").trim())),
  };
}

export function tableFromMatrix(matrix: string[][]): Table {
  const clean = matrix.filter((row) => row.some((cell) => String(cell ?? "").trim() !== ""));
  const width = Math.max(0, ...clean.map((row) => row.length));
  const headers = Array.from({ length: width }, (_, index) => String(clean[0]?.[index] ?? "").trim());
  return {
    headers,
    rows: clean.slice(1).map((row) =>
      Array.from({ length: width }, (_, index) => String(row[index] ?? "").trim())
    ),
  };
}

export const SHOPIFY_SOURCE_FIELDS = [
  {
    key: "title",
    label: "Title",
    required: true,
    aliases: ["title", "name", "product name", "product", "item name", "item", "product title"],
  },
  {
    key: "sku",
    label: "SKU",
    aliases: ["sku", "variant sku", "sku code", "item code", "product code", "code", "supplier sku", "article", "article number"],
  },
  {
    key: "price",
    label: "Price",
    aliases: ["price", "retail price", "unit price", "selling price", "sale price", "sell price", "rsp"],
  },
  {
    key: "compareAt",
    label: "Compare-at price",
    aliases: ["compare at price", "compare-at price", "compare price", "was price", "rrp", "list price"],
  },
  {
    key: "description",
    label: "Description",
    aliases: ["description", "product description", "desc", "body", "details", "long description"],
  },
  {
    key: "quantity",
    label: "Quantity",
    aliases: ["quantity", "qty", "stock", "on hand", "inventory", "units", "stock level"],
  },
  {
    key: "vendor",
    label: "Vendor",
    aliases: ["vendor", "brand", "supplier", "manufacturer"],
  },
  {
    key: "type",
    label: "Product type",
    aliases: ["type", "product type", "category", "product category"],
  },
  {
    key: "tags",
    label: "Tags",
    aliases: ["tags", "tag", "keywords", "labels"],
  },
  {
    key: "image",
    label: "Image URL",
    aliases: ["image", "image url", "image src", "photo", "picture", "img", "image link"],
  },
  {
    key: "barcode",
    label: "Barcode",
    aliases: ["barcode", "upc", "ean", "ean13", "gtin", "isbn"],
  },
  {
    key: "weight",
    label: "Weight (g)",
    aliases: ["weight", "weight (g)", "weight g", "weight grams", "grams", "weight (kg)", "weight kg"],
  },
] as const;

export type ShopifyFieldKey = (typeof SHOPIFY_SOURCE_FIELDS)[number]["key"];
/** Column index per Shopify field. -1 or missing means "do not use". */
export type ShopifyMapping = Partial<Record<ShopifyFieldKey, number>>;

function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .replace(/[_/]+/g, " ")
    .replace(/[^a-z0-9()\- ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function autoMapColumns(headers: string[]): ShopifyMapping {
  const normalized = headers.map(normalizeHeader);
  const mapping: ShopifyMapping = {};
  const used = new Set<number>();

  for (const field of SHOPIFY_SOURCE_FIELDS) {
    const aliases = field.aliases.map(normalizeHeader);
    let best = -1;
    let bestScore = 0;
    normalized.forEach((header, index) => {
      if (used.has(index) || !header) return;
      for (const alias of aliases) {
        let score = 0;
        if (header === alias) score = 3;
        else if (header.includes(alias) || alias.includes(header)) score = 1;
        if (score > bestScore) {
          bestScore = score;
          best = index;
        }
      }
    });
    if (best >= 0) {
      mapping[field.key] = best;
      used.add(best);
    }
  }
  return mapping;
}

export const SHOPIFY_COLUMNS = [
  "Handle",
  "Title",
  "Body (HTML)",
  "Vendor",
  "Product Category",
  "Type",
  "Tags",
  "Published",
  "Option1 Name",
  "Option1 Value",
  "Option1 Linked To",
  "Option2 Name",
  "Option2 Value",
  "Option2 Linked To",
  "Option3 Name",
  "Option3 Value",
  "Option3 Linked To",
  "Variant SKU",
  "Variant Grams",
  "Variant Inventory Tracker",
  "Variant Inventory Qty",
  "Variant Inventory Policy",
  "Variant Inventory Fulfillment Service",
  "Variant Price",
  "Variant Compare At Price",
  "Variant Requires Shipping",
  "Variant Taxable",
  "Variant Barcode",
  "Variant Image",
  "Image Src",
  "Image Position",
  "Image Alt Text",
  "Gift Card",
  "SEO Title",
  "SEO Description",
  "Google Shopping / Google Product Category",
  "Google Shopping / Gender",
  "Google Shopping / Age Group",
  "Google Shopping / MPN",
  "Google Shopping / Condition",
  "Google Shopping / Custom Product",
  "Google Shopping / Custom Label 0",
  "Google Shopping / Custom Label 1",
  "Google Shopping / Custom Label 2",
  "Google Shopping / Custom Label 3",
  "Google Shopping / Custom Label 4",
  "Status",
];

export function csvCell(value: string | number | undefined | null): string {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvRow(values: (string | number | undefined | null)[]): string {
  return values.map(csvCell).join(",");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function descriptionHtml(value: string): string {
  const paragraphs = value
    .split(/\r?\n\s*\r?\n|\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return "";
  return paragraphs.map((part) => `<p>${escapeHtml(part)}</p>`).join("\n");
}

export function slugifyHandle(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "") || "product";
}

function parseMoney(value: string | undefined): number | null {
  if (!value) return null;
  const cleaned = value.replace(/[^0-9.,\-]/g, "").replace(/,/g, "");
  if (!cleaned || !/\d/.test(cleaned)) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

function moneyText(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2);
}

function parseGrams(value: string | undefined, header = ""): number {
  if (!value) return 0;
  const number = parseMoney(value) ?? 0;
  if (number <= 0) return 0;
  const lowerValue = value.toLowerCase();
  const lowerHeader = header.toLowerCase();
  const inKg = lowerValue.includes("kg") || lowerHeader.includes("(kg") || lowerHeader.includes(" kg");
  return Math.max(0, Math.round(inKg ? number * 1000 : number));
}

function parseQuantity(value: string | undefined): number {
  const number = parseMoney(value);
  return number === null ? 0 : Math.max(0, Math.floor(number));
}

export type ShopifyBuildOptions = {
  status?: "active" | "draft";
};

/** Builds one Shopify product row per source row, with all required columns. */
export function buildShopifyCsv(table: Table, mapping: ShopifyMapping, options: ShopifyBuildOptions = {}): string {
  const status = options.status === "draft" ? "draft" : "active";
  const lines: string[] = [csvRow(SHOPIFY_COLUMNS)];
  const usedHandles = new Map<string, number>();

  const valueOf = (row: string[], key: ShopifyFieldKey) => {
    const index = mapping[key];
    if (index === undefined || index < 0) return "";
    return (row[index] ?? "").trim();
  };

  for (const row of table.rows) {
    const title = valueOf(row, "title");
    const sku = valueOf(row, "sku");
    if (!title && !sku) continue;
    const displayTitle = title || sku;
    const baseHandle = slugifyHandle(title || sku);
    const seen = usedHandles.get(baseHandle) ?? 0;
    usedHandles.set(baseHandle, seen + 1);
    const handle = seen === 0 ? baseHandle : `${baseHandle}-${seen + 1}`;

    const price = parseMoney(valueOf(row, "price")) ?? 0;
    const compareRaw = parseMoney(valueOf(row, "compareAt"));
    const compareAt = compareRaw !== null && compareRaw > price ? compareRaw : null;
    const weightHeader = table.headers[mapping.weight ?? -1] ?? "";
    const grams = parseGrams(valueOf(row, "weight"), weightHeader);
    const image = valueOf(row, "image");
    const quantity = parseQuantity(valueOf(row, "quantity"));
    const tags = valueOf(row, "tags")
      .split(/[,;]+/)
      .map((tag) => tag.trim())
      .filter(Boolean)
      .join(", ");
    const description = valueOf(row, "description");
    const vendor = valueOf(row, "vendor");
    const type = valueOf(row, "type");
    const barcode = valueOf(row, "barcode");

    const cells: Record<string, string | number> = {
      Handle: handle,
      Title: displayTitle,
      "Body (HTML)": descriptionHtml(description),
      Vendor: vendor,
      "Product Category": "",
      Type: type,
      Tags: tags,
      Published: status === "active" ? "TRUE" : "FALSE",
      "Option1 Name": "Title",
      "Option1 Value": "Default Title",
      "Option1 Linked To": "",
      "Option2 Name": "",
      "Option2 Value": "",
      "Option2 Linked To": "",
      "Option3 Name": "",
      "Option3 Value": "",
      "Option3 Linked To": "",
      "Variant SKU": sku,
      "Variant Grams": grams,
      "Variant Inventory Tracker": "shopify",
      "Variant Inventory Qty": quantity,
      "Variant Inventory Policy": "deny",
      "Variant Inventory Fulfillment Service": "manual",
      "Variant Price": price > 0 ? moneyText(price) : "",
      "Variant Compare At Price": compareAt !== null ? moneyText(compareAt) : "",
      "Variant Requires Shipping": "TRUE",
      "Variant Taxable": "TRUE",
      "Variant Barcode": barcode,
      "Variant Image": "",
      "Image Src": image,
      "Image Position": image ? 1 : "",
      "Image Alt Text": image ? displayTitle : "",
      "Gift Card": "FALSE",
      "SEO Title": displayTitle.slice(0, 70),
      "SEO Description": (description || displayTitle).replace(/\s+/g, " ").slice(0, 160),
      "Google Shopping / Google Product Category": "",
      "Google Shopping / Gender": "",
      "Google Shopping / Age Group": "",
      "Google Shopping / MPN": "",
      "Google Shopping / Condition": "",
      "Google Shopping / Custom Product": "",
      "Google Shopping / Custom Label 0": "",
      "Google Shopping / Custom Label 1": "",
      "Google Shopping / Custom Label 2": "",
      "Google Shopping / Custom Label 3": "",
      "Google Shopping / Custom Label 4": "",
      Status: status,
    };

    lines.push(csvRow(SHOPIFY_COLUMNS.map((column) => cells[column] ?? "")));
  }

  return lines.join("\n");
}
