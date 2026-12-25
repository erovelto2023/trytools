"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  CopyButton,
  ErrorNote,
  Hint,
  Input,
  Segmented,
  Select,
  TextArea,
  Toggle,
  ToolPanel,
} from "./ui";
import {
  MOVING_CONSTANTS,
  MOVING_RATES,
  PAINT_CAN_SIZES,
  RECIPE_SAMPLE,
  RENOVATION_PROJECTS,
  RENOVATION_QUALITIES,
  areaFromUnit,
  calculateConcrete,
  calculateFlooring,
  calculateMovingCost,
  calculateMulch,
  calculatePaint,
  calculateRenovation,
  calculateTile,
  convertRecipe,
  formatNumber,
  renovationUnitLabel,
  type HomeSizeKey,
  type LengthUnit,
  type MovingDistanceUnit,
  type RecipeTarget,
  type RenovationKey,
  type RenovationQuality,
} from "@/lib/home-tools";

function num(value: string): number {
  return Number(value);
}

function money(value: number): string {
  if (!(value > 0)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

function measure(valueM2: number, unit: LengthUnit): string {
  const shown = areaFromUnit(valueM2, unit);
  return `${formatNumber(shown, 2)} ${unit === "m" ? "m²" : "ft²"}`;
}

function ResultBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-4 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
      <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">{title}</p>
      {children}
    </div>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-2 divide-y divide-brand-100">
      {rows.map(([label, value], index) => (
        <div key={`${label}-${index}`} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
          <dt className="text-slate-600">{label}</dt>
          <dd className="text-right font-semibold text-slate-900 tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Big({ value, sub }: { value: string; sub?: string }) {
  return (
    <div className="mt-1.5">
      <p className="text-3xl font-semibold tracking-tight text-brand-900 tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-[12px] text-slate-600">{sub}</p>}
    </div>
  );
}

function summaryText(title: string, rows: [string, string][], extra?: string): string {
  const body = rows.map(([label, value]) => `${label}: ${value}`).join("\n");
  return `${title}\n\n${body}${extra ? `\n\n${extra}` : ""}`;
}

/* ------------------------------------------------------------------ */
/* 81. Paint Calculator                                                */
/* ------------------------------------------------------------------ */

export function PaintCalculator() {
  const [unit, setUnit] = useState<LengthUnit>("m");
  const [length, setLength] = useState("4");
  const [width, setWidth] = useState("3");
  const [height, setHeight] = useState("2.5");
  const [coats, setCoats] = useState("2");
  const [doors, setDoors] = useState("1");
  const [windows, setWindows] = useState("2");
  const [coverage, setCoverage] = useState("10");
  const [waste, setWaste] = useState("10");
  const [canSize, setCanSize] = useState("5");
  const [price, setPrice] = useState("");

  const result = useMemo(
    () =>
      calculatePaint({
        unit,
        length: num(length),
        width: num(width),
        height: num(height),
        coats: num(coats),
        doors: num(doors),
        windows: num(windows),
        coverage: num(coverage),
        wastePercent: num(waste),
        canSize: num(canSize),
        pricePerCan: num(price) || 0,
      }),
    [unit, length, width, height, coats, doors, windows, coverage, waste, canSize, price]
  );

  const rows: [string, string][] = result.error
    ? []
    : [
        ["Wall area", measure(result.wallAreaM2, unit)],
        ["Doors and windows", measure(result.openingAreaM2, unit)],
        ["Paintable area", measure(result.paintableAreaM2, unit)],
        [`Area for ${formatNumber(num(coats), 2)} coat(s)`, measure(result.coatAreaM2, unit)],
        ["Paint needed", `${formatNumber(result.litres, 2)} L`],
        ["Cans to buy", `${result.cans} × ${formatNumber(num(canSize), 2)} L`],
        ["Paint left over", `${formatNumber(result.leftoverLitres, 2)} L`],
        ["Estimated cost", money(result.cost)],
      ];
  const summary = summaryText("Paint calculator", rows);

  return (
    <ToolPanel>
      <Segmented
        label="Units"
        value={unit}
        onChange={(value) => setUnit(value as LengthUnit)}
        options={[
          { value: "m", label: "Metres" },
          { value: "ft", label: "Feet" },
        ]}
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Input label={`Room length (${unit})`} type="number" min={0} step="any" value={length} onChange={(e) => setLength(e.target.value)} />
        <Input label={`Room width (${unit})`} type="number" min={0} step="any" value={width} onChange={(e) => setWidth(e.target.value)} />
        <Input label={`Wall height (${unit})`} type="number" min={0} step="any" value={height} onChange={(e) => setHeight(e.target.value)} />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Input label="Coats" type="number" min={1} step={1} value={coats} onChange={(e) => setCoats(e.target.value)} />
        <Input label="Doors" type="number" min={0} step={1} value={doors} onChange={(e) => setDoors(e.target.value)} />
        <Input label="Windows" type="number" min={0} step={1} value={windows} onChange={(e) => setWindows(e.target.value)} />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Coverage (m² per litre)" type="number" min={0} step="any" value={coverage} onChange={(e) => setCoverage(e.target.value)} />
        <Input label="Waste (%)" type="number" min={0} max={100} step="any" value={waste} onChange={(e) => setWaste(e.target.value)} />
        <Select
          label="Can size"
          value={canSize}
          onChange={(e) => setCanSize(e.target.value)}
          options={PAINT_CAN_SIZES.map((size) => ({ value: String(size), label: `${size} L` }))}
        />
        <Input label="Price per can ($, optional)" type="number" min={0} step="any" value={price} placeholder="0" onChange={(e) => setPrice(e.target.value)} />
      </div>

      {result.error ? (
        <div className="mt-4">
          <ErrorNote message={result.error} />
        </div>
      ) : (
        <ResultBox title="Paint estimate">
          <Big value={`${result.cans} ${result.cans === 1 ? "can" : "cans"}`} sub={`${formatNumber(result.litres, 2)} L of paint needed, ${formatNumber(result.leftoverLitres, 2)} L left over`} />
          <Rows rows={rows} />
        </ResultBox>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyButton value={result.error ? "" : summary} label="Copy summary" />
      </div>
      <div className="mt-3">
        <Hint>
          Each door is counted as 1.7 m² and each window as 1.4 m². Coverage is printed on the paint tin; 10 m² per litre is
          a common figure for emulsion. Defaults give a first idea only.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 82. Flooring Calculator                                             */
/* ------------------------------------------------------------------ */

export function FlooringCalculator() {
  const [unit, setUnit] = useState<LengthUnit>("m");
  const [length, setLength] = useState("5");
  const [width, setWidth] = useState("4");
  const [waste, setWaste] = useState("10");
  const [packCoverage, setPackCoverage] = useState("2.2");
  const [price, setPrice] = useState("");

  const result = useMemo(
    () =>
      calculateFlooring({
        unit,
        length: num(length),
        width: num(width),
        wastePercent: num(waste),
        packCoverage: num(packCoverage),
        pricePerPack: num(price) || 0,
      }),
    [unit, length, width, waste, packCoverage, price]
  );

  const rows: [string, string][] = result.error
    ? []
    : [
        ["Room area", measure(result.areaM2, unit)],
        ["Area with waste", measure(result.areaWithWasteM2, unit)],
        ["Packs to buy", `${result.packs}`],
        ["Extra area in the last pack", measure(result.extraAreaM2, unit)],
        ["Estimated cost", money(result.cost)],
      ];
  const summary = summaryText("Flooring calculator", rows);

  return (
    <ToolPanel>
      <Segmented
        label="Units"
        value={unit}
        onChange={(value) => setUnit(value as LengthUnit)}
        options={[
          { value: "m", label: "Metres" },
          { value: "ft", label: "Feet" },
        ]}
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label={`Room length (${unit})`} type="number" min={0} step="any" value={length} onChange={(e) => setLength(e.target.value)} />
        <Input label={`Room width (${unit})`} type="number" min={0} step="any" value={width} onChange={(e) => setWidth(e.target.value)} />
        <Input label="Waste (%)" type="number" min={0} max={100} step="any" value={waste} onChange={(e) => setWaste(e.target.value)} />
        <Input label="Pack coverage (m² per pack)" type="number" min={0} step="any" value={packCoverage} onChange={(e) => setPackCoverage(e.target.value)} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Price per pack ($, optional)" type="number" min={0} step="any" value={price} placeholder="0" onChange={(e) => setPrice(e.target.value)} />
      </div>

      {result.error ? (
        <div className="mt-4">
          <ErrorNote message={result.error} />
        </div>
      ) : (
        <ResultBox title="Flooring estimate">
          <Big value={`${result.packs} ${result.packs === 1 ? "pack" : "packs"}`} sub={`${measure(result.areaWithWasteM2, unit)} needed with waste`} />
          <Rows rows={rows} />
        </ResultBox>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyButton value={result.error ? "" : summary} label="Copy summary" />
      </div>
      <div className="mt-3">
        <Hint>
          Pack coverage is always in m² per pack, as printed on the pack. A 10% waste allowance covers cuts and offcuts; add
          more for diagonal or herringbone patterns.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 83. Tile Calculator                                                 */
/* ------------------------------------------------------------------ */

export function TileCalculator() {
  const [unit, setUnit] = useState<LengthUnit>("m");
  const [length, setLength] = useState("4");
  const [width, setWidth] = useState("5");
  const [tileWidth, setTileWidth] = useState("30");
  const [tileHeight, setTileHeight] = useState("30");
  const [grout, setGrout] = useState("2");
  const [waste, setWaste] = useState("10");
  const [perBox, setPerBox] = useState("10");
  const [price, setPrice] = useState("");

  const result = useMemo(
    () =>
      calculateTile({
        unit,
        length: num(length),
        width: num(width),
        tileWidthCm: num(tileWidth),
        tileHeightCm: num(tileHeight),
        groutMm: num(grout),
        wastePercent: num(waste),
        tilesPerBox: num(perBox),
        pricePerBox: num(price) || 0,
      }),
    [unit, length, width, tileWidth, tileHeight, grout, waste, perBox, price]
  );

  const rows: [string, string][] = result.error
    ? []
    : [
        ["Room area", measure(result.areaM2, unit)],
        ["Tiles to buy", `${result.tiles} tiles`],
        ["Boxes to buy", `${result.boxes}`],
        ["Tiles in those boxes", `${result.tilesCovered} tiles`],
        ["Estimated cost", money(result.cost)],
      ];
  const summary = summaryText("Tile calculator", rows, result.error ? undefined : `Tile size with grout: ${formatNumber(result.effectiveWidthCm, 2)} × ${formatNumber(result.effectiveHeightCm, 2)} cm`);

  return (
    <ToolPanel>
      <Segmented
        label="Room units"
        value={unit}
        onChange={(value) => setUnit(value as LengthUnit)}
        options={[
          { value: "m", label: "Metres" },
          { value: "ft", label: "Feet" },
        ]}
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label={`Room length (${unit})`} type="number" min={0} step="any" value={length} onChange={(e) => setLength(e.target.value)} />
        <Input label={`Room width (${unit})`} type="number" min={0} step="any" value={width} onChange={(e) => setWidth(e.target.value)} />
        <Input label="Tile width (cm)" type="number" min={0} step="any" value={tileWidth} onChange={(e) => setTileWidth(e.target.value)} />
        <Input label="Tile height (cm)" type="number" min={0} step="any" value={tileHeight} onChange={(e) => setTileHeight(e.target.value)} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Grout gap (mm)" type="number" min={0} step="any" value={grout} onChange={(e) => setGrout(e.target.value)} />
        <Input label="Waste (%)" type="number" min={0} max={100} step="any" value={waste} onChange={(e) => setWaste(e.target.value)} />
        <Input label="Tiles per box" type="number" min={1} step={1} value={perBox} onChange={(e) => setPerBox(e.target.value)} />
        <Input label="Price per box ($, optional)" type="number" min={0} step="any" value={price} placeholder="0" onChange={(e) => setPrice(e.target.value)} />
      </div>

      {result.error ? (
        <div className="mt-4">
          <ErrorNote message={result.error} />
        </div>
      ) : (
        <ResultBox title="Tile estimate">
          <Big value={`${result.tiles} tiles`} sub={`${result.boxes} ${result.boxes === 1 ? "box" : "boxes"} at ${formatNumber(num(perBox), 0)} tiles per box`} />
          <Rows
            rows={[
              ["Room area", measure(result.areaM2, unit)],
              ["Tile size with grout", `${formatNumber(result.effectiveWidthCm, 2)} × ${formatNumber(result.effectiveHeightCm, 2)} cm`],
              ["Area per tile", `${formatNumber(result.tileAreaM2 * 10000, 2)} cm²`],
              ...rows.slice(1),
            ]}
          />
        </ResultBox>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyButton value={result.error ? "" : summary} label="Copy summary" />
      </div>
      <div className="mt-3">
        <Hint>
          Tiles are measured in centimetres and the grout gap in millimetres, whatever room units you pick. The grout gap adds
          a little to each tile so the count matches the finished floor.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 84. Concrete Calculator                                             */
/* ------------------------------------------------------------------ */

export function ConcreteCalculator() {
  const [unit, setUnit] = useState<LengthUnit>("m");
  const [length, setLength] = useState("4");
  const [width, setWidth] = useState("3");
  const [thickness, setThickness] = useState("10");
  const [waste, setWaste] = useState("10");
  const [bagYield, setBagYield] = useState("0.011");
  const [price, setPrice] = useState("");

  const result = useMemo(
    () =>
      calculateConcrete({
        unit,
        length: num(length),
        width: num(width),
        thickness: num(thickness),
        wastePercent: num(waste),
        bagYieldM3: num(bagYield),
        pricePerBag: num(price) || 0,
      }),
    [unit, length, width, thickness, waste, bagYield, price]
  );

  const depthUnit = unit === "m" ? "cm" : "in";
  const rows: [string, string][] = result.error
    ? []
    : [
        ["Volume", `${formatNumber(result.volumeM3, 2)} m³`],
        ["Same volume", `${formatNumber(result.volumeYd3, 2)} yd³ · ${formatNumber(result.volumeFt3, 1)} ft³`],
        ["Bags to buy", `${result.bags}`],
        ["Estimated cost", money(result.cost)],
      ];
  const summary = summaryText("Concrete calculator", rows, result.error ? undefined : `Bag yield: ${formatNumber(num(bagYield), 3)} m³ per bag, waste ${formatNumber(num(waste), 2)}%`);

  return (
    <ToolPanel>
      <Segmented
        label="Units"
        value={unit}
        onChange={(value) => setUnit(value as LengthUnit)}
        options={[
          { value: "m", label: "Metres (thickness in cm)" },
          { value: "ft", label: "Feet (thickness in in)" },
        ]}
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label={`Slab length (${unit})`} type="number" min={0} step="any" value={length} onChange={(e) => setLength(e.target.value)} />
        <Input label={`Slab width (${unit})`} type="number" min={0} step="any" value={width} onChange={(e) => setWidth(e.target.value)} />
        <Input label={`Thickness (${depthUnit})`} type="number" min={0} step="any" value={thickness} onChange={(e) => setThickness(e.target.value)} />
        <Input label="Waste (%)" type="number" min={0} max={100} step="any" value={waste} onChange={(e) => setWaste(e.target.value)} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          label="Bag yield"
          value={bagYield}
          onChange={(e) => setBagYield(e.target.value)}
          options={[
            { value: "0.011", label: "20 kg bag (0.011 m³)" },
            { value: "0.014", label: "25 kg bag (0.014 m³)" },
            { value: "0.022", label: "40 kg bag (0.022 m³)" },
          ]}
        />
        <Input label="Price per bag ($, optional)" type="number" min={0} step="any" value={price} placeholder="0" onChange={(e) => setPrice(e.target.value)} />
      </div>

      {result.error ? (
        <div className="mt-4">
          <ErrorNote message={result.error} />
        </div>
      ) : (
        <ResultBox title="Concrete estimate">
          <Big value={`${result.bags} ${result.bags === 1 ? "bag" : "bags"}`} sub={`${formatNumber(result.volumeM3, 2)} m³ with waste included`} />
          <Rows rows={rows} />
        </ResultBox>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyButton value={result.error ? "" : summary} label="Copy summary" />
      </div>
      <div className="mt-3">
        <Hint>
          Bag yields are typical for pre-mixed concrete. For large slabs, ready-mix concrete is sold by the cubic metre or
          cubic yard and is often cheaper than bags.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 85. Mulch Calculator                                                */
/* ------------------------------------------------------------------ */

export function MulchCalculator() {
  const [unit, setUnit] = useState<LengthUnit>("m");
  const [length, setLength] = useState("5");
  const [width, setWidth] = useState("2");
  const [depth, setDepth] = useState("7");
  const [bagSize, setBagSize] = useState("50");
  const [price, setPrice] = useState("");

  const result = useMemo(
    () =>
      calculateMulch({
        unit,
        length: num(length),
        width: num(width),
        depth: num(depth),
        bagSizeL: num(bagSize),
        pricePerBag: num(price) || 0,
      }),
    [unit, length, width, depth, bagSize, price]
  );

  const depthUnit = unit === "m" ? "cm" : "in";
  const bagLitres = bagSize.trim() === "" ? "50" : bagSize;
  const rows: [string, string][] = result.error
    ? []
    : [
        ["Bed area", measure(result.areaM2, unit)],
        ["Volume", `${formatNumber(result.volumeM3, 2)} m³`],
        ["Volume in litres", `${formatNumber(result.litres, 0)} L`],
        ["Volume in cubic yards", `${formatNumber(result.cubicYards, 2)} yd³`],
        ["Bags to buy", `${result.bags} × ${formatNumber(num(bagLitres), 0)} L`],
        ["Estimated cost", money(result.cost)],
      ];
  const summary = summaryText("Mulch calculator", rows);

  return (
    <ToolPanel>
      <Segmented
        label="Units"
        value={unit}
        onChange={(value) => setUnit(value as LengthUnit)}
        options={[
          { value: "m", label: "Metres (depth in cm)" },
          { value: "ft", label: "Feet (depth in in)" },
        ]}
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label={`Bed length (${unit})`} type="number" min={0} step="any" value={length} onChange={(e) => setLength(e.target.value)} />
        <Input label={`Bed width (${unit})`} type="number" min={0} step="any" value={width} onChange={(e) => setWidth(e.target.value)} />
        <Input label={`Depth (${depthUnit})`} type="number" min={0} step="any" value={depth} onChange={(e) => setDepth(e.target.value)} />
        <Input label="Bag size (litres)" type="number" min={0} step="any" value={bagSize} onChange={(e) => setBagSize(e.target.value)} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Price per bag ($, optional)" type="number" min={0} step="any" value={price} placeholder="0" onChange={(e) => setPrice(e.target.value)} />
      </div>

      {result.error ? (
        <div className="mt-4">
          <ErrorNote message={result.error} />
        </div>
      ) : (
        <ResultBox title="Mulch estimate">
          <Big value={`${result.bags} ${result.bags === 1 ? "bag" : "bags"}`} sub={`${formatNumber(result.litres, 0)} L of mulch in total`} />
          <Rows rows={rows} />
        </ResultBox>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyButton value={result.error ? "" : summary} label="Copy summary" />
      </div>
      <div className="mt-3">
        <Hint>A 5–8 cm layer keeps weeds down and holds moisture. Bulk mulch is usually sold by the cubic yard or cubic metre.</Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 87. Moving Cost Calculator                                          */
/* ------------------------------------------------------------------ */

export function MovingCostCalculator() {
  const [distanceUnit, setDistanceUnit] = useState<MovingDistanceUnit>("mi");
  const [distance, setDistance] = useState("150");
  const [size, setSize] = useState<HomeSizeKey>("2br");
  const [packing, setPacking] = useState(false);
  const [stairsPickup, setStairsPickup] = useState("0");
  const [stairsDropoff, setStairsDropoff] = useState("0");
  const [piano, setPiano] = useState(false);

  const result = useMemo(
    () =>
      calculateMovingCost({
        distance: num(distance),
        distanceUnit,
        size,
        packing,
        stairsPickup: num(stairsPickup) || 0,
        stairsDropoff: num(stairsDropoff) || 0,
        piano,
      }),
    [distance, distanceUnit, size, packing, stairsPickup, stairsDropoff, piano]
  );

  const rows: [string, string][] = result.error
    ? []
    : [
        ["Transport", money(result.transport)],
        ["Labour", `${money(result.labor)} (${formatNumber(result.hours, 1)} crew-hours, ${MOVING_CONSTANTS.crewSize} movers)`],
        ["Packing supplies", money(result.packingSupplies)],
        ["Stairs", money(result.stairs)],
        ["Piano", money(result.pianoFee)],
        ["Midpoint", money(result.total)],
      ];
  const summary = summaryText(
    "Moving cost estimate",
    [["Low estimate", money(result.low)], ["High estimate", money(result.high)], ...rows],
    "Rough US estimate. Local rates vary. For estimates only."
  );

  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="label">Distance unit</p>
          <Segmented
            label="Distance unit"
            value={distanceUnit}
            onChange={(value) => setDistanceUnit(value as MovingDistanceUnit)}
            options={[
              { value: "mi", label: "Miles" },
              { value: "km", label: "Kilometres" },
            ]}
          />
        </div>
        <Input label={`Distance (${distanceUnit})`} type="number" min={0} step="any" value={distance} onChange={(e) => setDistance(e.target.value)} />
        <Select
          label="Home size"
          value={size}
          onChange={(e) => setSize(e.target.value as HomeSizeKey)}
          options={MOVING_RATES.map((rate) => ({ value: rate.key, label: rate.label }))}
        />
        <Input label="Stairs at pickup (flights)" type="number" min={0} max={20} step={1} value={stairsPickup} onChange={(e) => setStairsPickup(e.target.value)} />
        <Input label="Stairs at dropoff (flights)" type="number" min={0} max={20} step={1} value={stairsDropoff} onChange={(e) => setStairsDropoff(e.target.value)} />
      </div>

      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Toggle label="Packing help" checked={packing} onChange={setPacking} />
        <Toggle label="Piano or other heavy item" checked={piano} onChange={setPiano} />
      </div>

      {result.error ? (
        <div className="mt-4">
          <ErrorNote message={result.error} />
        </div>
      ) : (
        <ResultBox title="Estimated moving cost">
          <div className="mt-1.5">
            <p className="text-3xl font-semibold tracking-tight text-brand-900 tabular-nums">
              {money(result.low)} – {money(result.high)}
            </p>
            <p className="mt-0.5 text-[12px] text-slate-600">Rough US range around a midpoint of {money(result.total)}</p>
          </div>
          <Rows rows={rows} />
        </ResultBox>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyButton value={result.error ? "" : summary} label="Copy estimate" />
      </div>
      <div className="mt-3">
        <Hint>
          Rough US rates in USD: a transport base plus a per-mile rate by home size (${MOVING_CONSTANTS.crewSize} movers at $
          {MOVING_CONSTANTS.moverHourlyRate} per mover per hour), packing supplies by home size and extra packing hours, $
          {MOVING_CONSTANTS.stairFee} per flight of stairs, ${MOVING_CONSTANTS.pianoFee} for a piano, and a range of ±
          {formatNumber(MOVING_CONSTANTS.rangeSpread * 100, 0)}%. Local rates, season and insurance change the final price.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 88. Home Renovation Calculator                                      */
/* ------------------------------------------------------------------ */

type RenoRowState = { on: boolean; quantity: string };

const RENO_DEFAULTS: Record<RenovationKey, RenoRowState> = {
  kitchen: { on: true, quantity: "1" },
  bathroom: { on: false, quantity: "1" },
  flooring: { on: true, quantity: "40" },
  painting: { on: true, quantity: "60" },
  roofing: { on: false, quantity: "100" },
  electrical: { on: false, quantity: "1" },
  plumbing: { on: false, quantity: "1" },
  windows: { on: false, quantity: "4" },
};

export function HomeRenovationCalculator() {
  const [quality, setQuality] = useState<RenovationQuality>("mid");
  const [contingency, setContingency] = useState("10");
  const [rowsState, setRowsState] = useState<Record<RenovationKey, RenoRowState>>(RENO_DEFAULTS);

  const result = useMemo(
    () =>
      calculateRenovation({
        quality,
        contingencyPercent: num(contingency),
        items: RENOVATION_PROJECTS.map((project) => ({
          key: project.key,
          quantity: rowsState[project.key].on ? num(rowsState[project.key].quantity) : 0,
        })),
      }),
    [quality, contingency, rowsState]
  );

  const summaryRows: [string, string][] = result.error
    ? []
    : [
        ...result.rows.map((row): [string, string] => [
          `${row.label} (${formatNumber(row.quantity, 2)} ${row.unit})`,
          `${money(row.low)} – ${money(row.high)}`,
        ]),
        ["Subtotal", `${money(result.subtotalLow)} – ${money(result.subtotalHigh)}`],
        [`Contingency (${formatNumber(num(contingency), 2)}%)`, `${money(result.contingencyLow)} – ${money(result.contingencyHigh)}`],
        ["Total", `${money(result.totalLow)} – ${money(result.totalHigh)}`],
      ];
  const summary = summaryText(
    `Home renovation estimate (${RENOVATION_QUALITIES.find((q) => q.key === quality)?.label ?? quality})`,
    summaryRows,
    "Rough US average costs. Get local quotes before you commit."
  );

  function updateRow(key: RenovationKey, patch: Partial<RenoRowState>) {
    setRowsState((current) => ({ ...current, [key]: { ...current[key], ...patch } }));
  }

  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Quality level"
          value={quality}
          onChange={(e) => setQuality(e.target.value as RenovationQuality)}
          options={RENOVATION_QUALITIES.map((item) => ({ value: item.key, label: item.label }))}
        />
        <Input label="Contingency (%)" type="number" min={0} max={100} step="any" value={contingency} onChange={(e) => setContingency(e.target.value)} />
      </div>

      <div className="mt-4 space-y-2">
        {RENOVATION_PROJECTS.map((project) => {
          const row = rowsState[project.key];
          return (
            <div key={project.key} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2">
              <div className="min-w-0 flex-1">
                <Toggle
                  label={project.label}
                  checked={row.on}
                  onChange={(value) => updateRow(project.key, { on: value })}
                />
              </div>
              <div className="flex w-32 shrink-0 items-center gap-1.5">
                <Input
                  aria-label={`${project.label} quantity (${renovationUnitLabel(project)})`}
                  type="number"
                  min={0}
                  step={project.unit === "m2" ? 5 : 1}
                  value={row.quantity}
                  disabled={!row.on}
                  onChange={(e) => updateRow(project.key, { quantity: e.target.value })}
                />
                <span className="w-12 shrink-0 text-[11px] text-slate-500">{renovationUnitLabel(project)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {result.error ? (
        <div className="mt-4">
          <ErrorNote message={result.error} />
        </div>
      ) : (
        <ResultBox title="Renovation estimate">
          <div className="mt-1.5">
            <p className="text-3xl font-semibold tracking-tight text-brand-900 tabular-nums">
              {money(result.totalLow)} – {money(result.totalHigh)}
            </p>
            <p className="mt-0.5 text-[12px] text-slate-600">
              {result.rows.length} {result.rows.length === 1 ? "project" : "projects"} with a{" "}
              {formatNumber(num(contingency), 2)}% contingency
            </p>
          </div>
          <dl className="mt-2 divide-y divide-brand-100">
            {result.rows.map((row) => (
              <div key={row.key} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
                <dt className="text-slate-600">
                  {row.label} <span className="text-[11px] text-slate-500">({formatNumber(row.quantity, 2)} {row.unit})</span>
                </dt>
                <dd className="text-right font-semibold text-slate-900 tabular-nums">
                  {money(row.low)} – {money(row.high)}
                </dd>
              </div>
            ))}
          </dl>
          <Rows
            rows={[
              ["Subtotal", `${money(result.subtotalLow)} – ${money(result.subtotalHigh)}`],
              ["Contingency", `${money(result.contingencyLow)} – ${money(result.contingencyHigh)}`],
            ]}
          />
        </ResultBox>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyButton value={result.error ? "" : summary} label="Copy estimate" />
      </div>
      <div className="mt-3">
        <Hint>
          Costs are rough US averages in USD for 2024–2025 and include materials and labour. Area projects are priced per m².
          Kitchens, bathrooms, electrical and plumbing are priced per project. Get local quotes before you commit.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 90. Recipe Converter                                                */
/* ------------------------------------------------------------------ */

export function RecipeConverter() {
  const [originalServings, setOriginalServings] = useState("4");
  const [newServings, setNewServings] = useState("6");
  const [target, setTarget] = useState<RecipeTarget>("keep");
  const [text, setText] = useState(RECIPE_SAMPLE);

  const result = useMemo(
    () => convertRecipe(text, num(originalServings), num(newServings), target),
    [text, originalServings, newServings, target]
  );

  const manualLines = result.lines.filter((line) => line.manual && line.original.trim());

  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Original servings" type="number" min={1} step="any" value={originalServings} onChange={(e) => setOriginalServings(e.target.value)} />
        <Input label="New servings" type="number" min={1} step="any" value={newServings} onChange={(e) => setNewServings(e.target.value)} />
        <Select
          label="Output units"
          value={target}
          onChange={(e) => setTarget(e.target.value as RecipeTarget)}
          options={[
            { value: "keep", label: "Keep units" },
            { value: "metric", label: "Metric" },
            { value: "us", label: "US customary" },
          ]}
        />
      </div>

      <div className="mt-3">
        <TextArea
          label="Ingredients (one per line)"
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"2 cups flour\n1/2 cup sugar\n2 eggs"}
        />
      </div>

      {result.error ? (
        <div className="mt-4">
          <ErrorNote message={result.error} />
        </div>
      ) : (
        <ResultBox title="Converted recipe">
          <p className="mt-1 text-[12px] text-slate-600">
            Scaled by {formatNumber(result.factor, 3)}× ({originalServings} to {newServings} servings) · {result.scaledCount}{" "}
            {result.scaledCount === 1 ? "line" : "lines"} converted
            {result.manualCount > 0 ? ` · ${result.manualCount} kept as written` : ""}
          </p>
          <div className="mt-2 rounded-xl border border-slate-200 bg-white p-3.5 font-mono text-[13px] leading-6 whitespace-pre-wrap text-slate-800">
            {result.text || "Add an ingredient line to see it here."}
          </div>
          {manualLines.length > 0 && (
            <p className="mt-2 text-[12px] text-amber-700">
              Kept as written (check by hand): {manualLines.map((line) => line.original.trim()).join("; ")}
            </p>
          )}
        </ResultBox>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyButton value={result.error ? "" : result.text} label="Copy converted recipe" />
      </div>
      <div className="mt-3">
        <Hint>
          Put the amount first on each line, like &quot;2 cups flour&quot; or &quot;1 1/2 tbsp oil&quot;. Fractions, mixed
          numbers and decimals work. Lines with a count (2 eggs) scale too. Cans, jars and similar measures stay as written.
          Small amounts are rounded to tidy cup and spoon figures, so check by taste.
        </Hint>
      </div>
    </ToolPanel>
  );
}
