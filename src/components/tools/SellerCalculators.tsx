"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { CopyButton, DownloadLink, Hint, Input, Select, Stat, Toggle, ToolPanel } from "./ui";
import {
  DIM_WEIGHT_DIVISOR,
  SHIPPING_SERVICE_OPTIONS,
  SHIPPING_ZONE_OPTIONS,
  ebayFeeResult,
  estimateShipping,
  inventoryMetrics,
  inventoryTotals,
  marginResult,
  priceForMargin,
  priceForMarkup,
  wholesaleTiers,
  type DimUnit,
  type InventoryRow,
  type ShippingService,
  type ShippingZone,
  type WeightUnit,
} from "@/lib/seller-tools";

function num(value: string): number {
  return Number(value) || 0;
}

function money(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? "-" : "";
  return `${sign}$${Math.abs(safe).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function percent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(1)}%`;
}

function weight(value: number): string {
  return `${Number(value.toFixed(3)).toLocaleString("en-US")} kg`;
}

/* ------------------------------------------------------------------ */
/* Profit Margin Calculator                                            */
/* ------------------------------------------------------------------ */

export function ProfitMarginCalculator() {
  const [cost, setCost] = useState("8");
  const [price, setPrice] = useState("24.99");
  const [fees, setFees] = useState("1.5");
  const [shippingCost, setShippingCost] = useState("3");
  const [targetMargin, setTargetMargin] = useState("40");

  const result = marginResult({ cost: num(cost), price: num(price), fees: num(fees), shippingCost: num(shippingCost) });
  const targetPrice = priceForMargin(num(cost), num(targetMargin), num(fees) + num(shippingCost));
  const targetProfit = targetPrice === null ? null : targetPrice - num(cost) - num(fees) - num(shippingCost);
  const markupPrice = priceForMarkup(num(cost), 100, num(fees) + num(shippingCost));

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Product cost ($)" type="number" min={0} step="0.01" value={cost} onChange={(event) => setCost(event.target.value)} />
            <Input label="Selling price ($)" type="number" min={0} step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} />
            <Input
              label="Selling fees per order ($)"
              type="number"
              min={0}
              step="0.01"
              value={fees}
              onChange={(event) => setFees(event.target.value)}
              hint="Marketplace fee, payment fee or referral fee."
            />
            <Input
              label="Shipping cost you pay ($)"
              type="number"
              min={0}
              step="0.01"
              value={shippingCost}
              onChange={(event) => setShippingCost(event.target.value)}
            />
          </div>
          <Hint>Margin is profit divided by selling price. Markup is profit divided by your total cost.</Hint>
        </div>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">Gross profit</p>
              <p className={`mt-1 text-xl font-semibold tracking-tight ${result.profit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                {money(result.profit)}
              </p>
            </div>
            <Stat label="Gross margin" value={percent(result.marginPct)} />
            <Stat label="Markup on cost" value={percent(result.markupPct)} />
            <Stat label="Total cost" value={money(result.totalCost)} />
            <Stat label="Break-even price" value={money(result.breakEvenPrice)} />
            <Stat label="Profit per unit" value={money(result.profit)} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-sm font-semibold text-slate-800">Set price from a target margin</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Input
                label="Target margin (%)"
                type="number"
                min={0}
                max={99}
                step="0.1"
                value={targetMargin}
                onChange={(event) => setTargetMargin(event.target.value)}
              />
              <div className="rounded-xl border border-brand-100 bg-brand-50 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold tracking-wide text-brand-600 uppercase">Price to charge</p>
                <p className="mt-1 text-xl font-semibold text-brand-900">
                  {targetPrice === null ? "—" : money(targetPrice)}
                </p>
                {targetProfit !== null && (
                  <p className="text-[11px] text-brand-700">Profit {money(targetProfit)} per unit</p>
                )}
              </div>
            </div>
            <p className="mt-3 text-[12px] text-slate-500">
              A 100% markup (keystone) price would be <span className="font-medium text-slate-700">{markupPrice === null ? "—" : money(markupPrice)}</span>.
            </p>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Wholesale Pricing Calculator                                        */
/* ------------------------------------------------------------------ */

export function WholesalePricingCalculator() {
  const [unitCost, setUnitCost] = useState("10");
  const [wholesaleMarkup, setWholesaleMarkup] = useState("50");
  const [distributorMarkup, setDistributorMarkup] = useState("25");
  const [dealerMarkup, setDealerMarkup] = useState("35");
  const [retailMarkup, setRetailMarkup] = useState("100");
  const [msrp, setMsrp] = useState("");

  const tiers = wholesaleTiers({
    unitCost: num(unitCost),
    wholesaleMarkupPct: num(wholesaleMarkup),
    distributorMarkupPct: num(distributorMarkup),
    dealerMarkupPct: num(dealerMarkup),
    retailMarkupPct: num(retailMarkup),
    msrp: num(msrp),
  });

  const copyText = tiers.map((tier) => `${tier.label}: ${money(tier.price)} (margin ${percent(tier.marginPct)})`).join("\n");

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,340px)_1fr]">
        <div className="space-y-4">
          <Input label="Your unit cost ($)" type="number" min={0} step="0.01" value={unitCost} onChange={(event) => setUnitCost(event.target.value)} />
          <Input
            label="Wholesale markup on cost (%)"
            type="number"
            step="1"
            value={wholesaleMarkup}
            onChange={(event) => setWholesaleMarkup(event.target.value)}
            hint="What you add to your cost for the wholesale price."
          />
          <Input
            label="Distributor markup on wholesale (%)"
            type="number"
            step="1"
            value={distributorMarkup}
            onChange={(event) => setDistributorMarkup(event.target.value)}
          />
          <Input
            label="Dealer markup on distributor (%)"
            type="number"
            step="1"
            value={dealerMarkup}
            onChange={(event) => setDealerMarkup(event.target.value)}
          />
          <Input
            label="Retail markup on dealer (%)"
            type="number"
            step="1"
            value={retailMarkup}
            onChange={(event) => setRetailMarkup(event.target.value)}
            hint="Used when no MSRP is set."
          />
          <Input
            label="MSRP / fixed retail price ($, optional)"
            type="number"
            min={0}
            step="0.01"
            value={msrp}
            onChange={(event) => setMsrp(event.target.value)}
            placeholder="e.g. 39.99"
            hint="When set, this becomes the retail price."
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">Price ladder</p>
            <CopyButton value={copyText} label="Copy prices" />
          </div>
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Level</th>
                  <th className="px-4 py-2.5 font-semibold">Price</th>
                  <th className="px-4 py-2.5 font-semibold">Profit at this level</th>
                  <th className="px-4 py-2.5 font-semibold">Margin</th>
                  <th className="px-4 py-2.5 font-semibold">Markup</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tiers.map((tier) => (
                  <tr key={tier.key} className="bg-white">
                    <td className="px-4 py-3 font-medium text-slate-800">{tier.label}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{money(tier.price)}</td>
                    <td className="px-4 py-3 text-slate-700">{money(tier.profit)}</td>
                    <td className="px-4 py-3 text-slate-700">{percent(tier.marginPct)}</td>
                    <td className="px-4 py-3 text-slate-700">{percent(tier.markupPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Hint>
              Wholesale price = cost plus your wholesale markup. Each later level adds its markup to the level before.
              Profit shows the gain for that level, not the total from the factory.
            </Hint>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Shipping Cost Calculator                                            */
/* ------------------------------------------------------------------ */

export function ShippingCostCalculator() {
  const [weightValue, setWeightValue] = useState("1.2");
  const [weightUnit, setWeightUnit] = useState<WeightUnit>("kg");
  const [length, setLength] = useState("30");
  const [width, setWidth] = useState("20");
  const [height, setHeight] = useState("10");
  const [dimUnit, setDimUnit] = useState<DimUnit>("cm");
  const [zone, setZone] = useState<ShippingZone>("domestic");
  const [service, setService] = useState<ShippingService>("standard");
  const [residential, setResidential] = useState(false);
  const [fuel, setFuel] = useState("8");

  const result = estimateShipping({
    weight: num(weightValue),
    weightUnit,
    length: num(length),
    width: num(width),
    height: num(height),
    dimUnit,
    zone,
    service,
    residential,
    fuelSurchargePct: num(fuel),
  });

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <Input label="Package weight" type="number" min={0} step="0.01" value={weightValue} onChange={(event) => setWeightValue(event.target.value)} />
            <Select
              label="Weight unit"
              value={weightUnit}
              onChange={(event) => setWeightUnit(event.target.value as WeightUnit)}
              options={[
                { value: "kg", label: "Kilograms" },
                { value: "g", label: "Grams" },
                { value: "lb", label: "Pounds" },
                { value: "oz", label: "Ounces" },
              ]}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input label="Length" type="number" min={0} step="0.01" value={length} onChange={(event) => setLength(event.target.value)} />
            <Input label="Width" type="number" min={0} step="0.01" value={width} onChange={(event) => setWidth(event.target.value)} />
            <Input label="Height" type="number" min={0} step="0.01" value={height} onChange={(event) => setHeight(event.target.value)} />
          </div>

          <Select
            label="Package size unit"
            value={dimUnit}
            onChange={(event) => setDimUnit(event.target.value as DimUnit)}
            options={[
              { value: "cm", label: "Centimetres" },
              { value: "in", label: "Inches" },
            ]}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Destination"
              value={zone}
              onChange={(event) => setZone(event.target.value as ShippingZone)}
              options={SHIPPING_ZONE_OPTIONS}
            />
            <Select
              label="Service level"
              value={service}
              onChange={(event) => setService(event.target.value as ShippingService)}
              options={SHIPPING_SERVICE_OPTIONS}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Fuel surcharge (%)"
              type="number"
              min={0}
              max={50}
              step="0.1"
              value={fuel}
              onChange={(event) => setFuel(event.target.value)}
            />
            <div className="flex items-end">
              <div className="w-full">
                <Toggle label="Residential address" checked={residential} onChange={setResidential} />
              </div>
            </div>
          </div>

          <Hint>
            Billable weight is the larger of the actual weight and the dimensional weight (length × width × height ÷{" "}
            {DIM_WEIGHT_DIVISOR.toLocaleString("en-US")}), rounded up to the next half kilogram. Rates are estimates
            from a simple zone table, not a carrier quote.
          </Hint>
        </div>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Billable weight" value={weight(result.billableWeightKg)} />
            <Stat label="Actual weight" value={weight(result.actualWeightKg)} />
            <Stat label="Dimensional weight" value={weight(result.dimensionalWeightKg)} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Cost breakdown</p>
            <ul className="mt-2 divide-y divide-slate-100 text-sm">
              {result.lines.map((line) => (
                <li key={line.label} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-slate-600">{line.label}</span>
                  <span className="font-medium text-slate-900">{money(line.amount)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-slate-200 pt-3">
              <span className="text-sm font-semibold text-slate-800">Estimated shipping cost</span>
              <span className="text-xl font-semibold text-slate-900">{money(result.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* eBay Fee Calculator                                                 */
/* ------------------------------------------------------------------ */

export function EbayFeeCalculator() {
  const [salePrice, setSalePrice] = useState("49.99");
  const [shippingCharged, setShippingCharged] = useState("6.95");
  const [itemCost, setItemCost] = useState("18");
  const [fvf, setFvf] = useState("13.35");
  const [fixedFee, setFixedFee] = useState("0.30");
  const [adRate, setAdRate] = useState("0");
  const [otherFees, setOtherFees] = useState("0");

  const result = ebayFeeResult({
    salePrice: num(salePrice),
    shippingCharged: num(shippingCharged),
    itemCost: num(itemCost),
    finalValueFeePct: num(fvf),
    fixedFee: num(fixedFee),
    adRatePct: num(adRate),
    otherFees: num(otherFees),
  });

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Item sale price ($)" type="number" min={0} step="0.01" value={salePrice} onChange={(event) => setSalePrice(event.target.value)} />
            <Input
              label="Shipping charged to buyer ($)"
              type="number"
              min={0}
              step="0.01"
              value={shippingCharged}
              onChange={(event) => setShippingCharged(event.target.value)}
            />
            <Input label="Your item cost ($)" type="number" min={0} step="0.01" value={itemCost} onChange={(event) => setItemCost(event.target.value)} />
            <Input label="Final value fee (%)" type="number" min={0} step="0.01" value={fvf} onChange={(event) => setFvf(event.target.value)} />
            <Input label="Fixed order fee ($)" type="number" min={0} step="0.01" value={fixedFee} onChange={(event) => setFixedFee(event.target.value)} />
            <Input
              label="Promoted listing rate (%)"
              type="number"
              min={0}
              step="0.1"
              value={adRate}
              onChange={(event) => setAdRate(event.target.value)}
            />
            <Input
              label="Other fees ($)"
              type="number"
              min={0}
              step="0.01"
              value={otherFees}
              onChange={(event) => setOtherFees(event.target.value)}
              hint="Store fee, insertion fee or supplies."
            />
          </div>
          <Hint>Fees differ by category and seller level. Use your eBay seller fee page for the exact rate.</Hint>
        </div>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">Estimated profit</p>
              <p className={`mt-1 text-xl font-semibold tracking-tight ${result.netProfit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                {money(result.netProfit)}
              </p>
            </div>
            <Stat label="Profit margin" value={percent(result.marginPct)} />
            <Stat label="Total paid by buyer" value={money(result.gross)} />
            <Stat label="Total eBay fees" value={money(result.totalFees)} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Fee breakdown</p>
            <ul className="mt-2 divide-y divide-slate-100 text-sm">
              <li className="flex items-center justify-between gap-3 py-2">
                <span className="text-slate-600">Final value fee</span>
                <span className="font-medium text-slate-900">{money(result.finalValueFee)}</span>
              </li>
              <li className="flex items-center justify-between gap-3 py-2">
                <span className="text-slate-600">Promoted listing fee</span>
                <span className="font-medium text-slate-900">{money(result.adFee)}</span>
              </li>
              <li className="flex items-center justify-between gap-3 py-2">
                <span className="text-slate-600">Fixed fee + other fees</span>
                <span className="font-medium text-slate-900">{money(num(fixedFee) + num(otherFees))}</span>
              </li>
              <li className="flex items-center justify-between gap-3 py-2">
                <span className="text-slate-600">Your item cost</span>
                <span className="font-medium text-slate-900">{money(num(itemCost))}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Inventory Management Calculator                                     */
/* ------------------------------------------------------------------ */

const INVENTORY_STORAGE_KEY = "trytools-inventory-rows";

const SAMPLE_ROWS: InventoryRow[] = [
  { id: "sample-1", name: "Ceramic Mug", sku: "NW-MUG-01", onHand: 40, unitCost: 4.5, dailySales: 3, leadTimeDays: 10, safetyStockDays: 7 },
  { id: "sample-2", name: "Insulated Bottle", sku: "NW-BOT-02", onHand: 12, unitCost: 9.2, dailySales: 4, leadTimeDays: 14, safetyStockDays: 7 },
  { id: "sample-3", name: "Gift Box", sku: "NW-BOX-03", onHand: 0, unitCost: 2.1, dailySales: 1.5, leadTimeDays: 7, safetyStockDays: 5 },
];

function isInventoryRow(value: unknown): value is InventoryRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.name === "string" &&
    typeof row.sku === "string" &&
    ["onHand", "unitCost", "dailySales", "leadTimeDays", "safetyStockDays"].every((key) => typeof row[key] === "number")
  );
}

export function InventoryManagementCalculator() {
  const [rows, setRows] = useState<InventoryRow[]>(SAMPLE_ROWS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(INVENTORY_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0 && parsed.every(isInventoryRow)) {
          setRows(parsed);
        }
      }
    } catch {
      // Saved rows are a convenience only.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(rows));
    } catch {
      // Ignore blocked storage.
    }
  }, [rows, loaded]);

  const totals = useMemo(() => inventoryTotals(rows), [rows]);

  function updateRow(id: string, field: keyof InventoryRow, value: string) {
    setRows((current) =>
      current.map((row) =>
        row.id === id
          ? {
              ...row,
              [field]: field === "name" || field === "sku" ? value : Math.max(0, Number(value) || 0),
            }
          : row
      )
    );
  }

  function addRow() {
    const id = `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setRows((current) => [
      ...current,
      { id, name: "", sku: "", onHand: 0, unitCost: 0, dailySales: 0, leadTimeDays: 7, safetyStockDays: 5 },
    ]);
  }

  function removeRow(id: string) {
    setRows((current) => current.filter((row) => row.id !== id));
  }

  const csv = useMemo(() => {
    const header = [
      "Item",
      "SKU",
      "On hand",
      "Unit cost",
      "Daily sales",
      "Lead time days",
      "Safety stock days",
      "Reorder point",
      "Days left",
      "Suggested order",
      "Stock value",
      "Status",
    ];
    const lines = rows.map((row) => {
      const metrics = inventoryMetrics(row);
      return [
        row.name,
        row.sku,
        row.onHand,
        row.unitCost,
        row.dailySales,
        row.leadTimeDays,
        row.safetyStockDays,
        metrics.reorderPoint,
        metrics.daysLeft ?? "",
        metrics.suggestedOrder,
        metrics.stockValue,
        metrics.statusLabel,
      ]
        .map((cell) => {
          const text = String(cell ?? "");
          return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(",");
    });
    return [header.join(","), ...lines].join("\n");
  }, [rows]);

  const downloadHref = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;

  return (
    <ToolPanel>
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="SKUs" value={totals.skuCount} />
          <Stat label="Units on hand" value={totals.units.toLocaleString("en-US")} />
          <Stat label="Inventory value" value={money(totals.stockValue)} />
          <Stat label="Reorder now" value={totals.reorderCount} />
          <Stat label="Out of stock" value={totals.outCount} />
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[1080px] text-left text-[12px]">
            <thead className="bg-slate-50 text-[10px] tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Item</th>
                <th className="px-3 py-2.5 font-semibold">SKU</th>
                <th className="px-3 py-2.5 font-semibold">On hand</th>
                <th className="px-3 py-2.5 font-semibold">Unit cost</th>
                <th className="px-3 py-2.5 font-semibold">Sales / day</th>
                <th className="px-3 py-2.5 font-semibold">Lead days</th>
                <th className="px-3 py-2.5 font-semibold">Safety days</th>
                <th className="px-3 py-2.5 font-semibold">Reorder point</th>
                <th className="px-3 py-2.5 font-semibold">Days left</th>
                <th className="px-3 py-2.5 font-semibold">Order next</th>
                <th className="px-3 py-2.5 font-semibold">Stock value</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.map((row) => {
                const metrics = inventoryMetrics(row);
                const statusClass =
                  metrics.status === "out"
                    ? "bg-rose-50 text-rose-700 ring-rose-100"
                    : metrics.status === "reorder"
                      ? "bg-amber-50 text-amber-700 ring-amber-100"
                      : "bg-emerald-50 text-emerald-700 ring-emerald-100";
                return (
                  <tr key={row.id} className="align-top">
                    <td className="px-3 py-2">
                      <input
                        aria-label="Item name"
                        className="field min-w-[130px] px-2 py-1.5 text-[12px]"
                        value={row.name}
                        onChange={(event) => updateRow(row.id, "name", event.target.value)}
                        placeholder="Product name"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        aria-label="SKU"
                        className="field min-w-[100px] px-2 py-1.5 text-[12px]"
                        value={row.sku}
                        onChange={(event) => updateRow(row.id, "sku", event.target.value)}
                        placeholder="SKU"
                      />
                    </td>
                    {(
                      [
                        ["onHand", 70],
                        ["unitCost", 80],
                        ["dailySales", 80],
                        ["leadTimeDays", 75],
                        ["safetyStockDays", 75],
                      ] as [keyof InventoryRow, number][]
                    ).map(([field, minWidth]) => (
                      <td key={field} className="px-3 py-2">
                        <input
                          aria-label={field}
                          type="number"
                          min={0}
                          step="0.01"
                          className="field px-2 py-1.5 text-[12px]"
                          style={{ minWidth }}
                          value={row[field] as number}
                          onChange={(event) => updateRow(row.id, field, event.target.value)}
                        />
                      </td>
                    ))}
                    <td className="px-3 py-3 font-medium text-slate-800">{metrics.reorderPoint}</td>
                    <td className="px-3 py-3 text-slate-700">
                      {metrics.daysLeft === null ? "—" : `${metrics.daysLeft} d`}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-800">{metrics.suggestedOrder}</td>
                    <td className="px-3 py-3 text-slate-700">{money(metrics.stockValue)}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ring-1 ring-inset ${statusClass}`}>
                        {metrics.statusLabel}
                      </span>
                    </td>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        aria-label={`Remove ${row.name || "item"}`}
                        title="Remove row"
                        onClick={() => removeRow(row.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={13} className="px-3 py-6 text-center text-slate-500">
                    No items yet. Add an item to start tracking stock.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={addRow} className="btn-secondary">
              <Plus className="h-4 w-4" /> Add item
            </button>
            <CopyButton value={csv} label="Copy table" />
            <DownloadLink href={downloadHref} filename="inventory.csv" label="Download CSV" />
          </div>
          <button
            type="button"
            onClick={() => setRows(SAMPLE_ROWS.map((row) => ({ ...row })))}
            className="text-[12px] text-slate-500 underline decoration-slate-300 underline-offset-2 transition hover:text-slate-800"
          >
            Reset to sample data
          </button>
        </div>

        <Hint>
          Reorder point = daily sales × (lead time + safety stock days). Days left = on hand ÷ daily sales. Suggested
          order brings stock to twice the reorder point. Rows save in this browser only.
        </Hint>
      </div>
    </ToolPanel>
  );
}
