"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Clock } from "lucide-react";
import { CopyButton, Input, Select, ToolPanel } from "./ui";

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean.split("").map((char) => char + char).join("")
      : clean.padEnd(6, "0").slice(0, 6);
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0,
  };
}

function rgbToHex(r: number, g: number, b: number) {
  return (
    "#" +
    [r, g, b]
      .map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0"))
      .join("")
  );
}

function rgbToHsl(r: number, g: number, b: number) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;

  if (delta !== 0) {
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
  }

  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;

  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

  return {
    h: hue,
    s: Math.round(saturation * 100),
    l: Math.round(lightness * 100),
  };
}

export function ColorConverter() {
  const [hex, setHex] = useState("#4f46e5");

  const rgb = useMemo(() => hexToRgb(hex), [hex]);
  const hsl = useMemo(() => rgbToHsl(rgb.r, rgb.g, rgb.b), [rgb]);

  const values = [
    { label: "HEX", value: hex.toUpperCase() },
    { label: "RGB", value: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` },
    { label: "HSL", value: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` },
  ];

  return (
    <ToolPanel>
      <div className="grid gap-5 sm:grid-cols-[200px_1fr]">
        <div>
          <label className="label">Pick a color</label>
          <input
            type="color"
            value={hex.length === 7 ? hex : "#4f46e5"}
            onChange={(event) => setHex(event.target.value)}
            className="h-32 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
            aria-label="Color picker"
          />
        </div>
        <div className="grid content-start gap-4">
          <Input
            label="Hex code"
            value={hex}
            onChange={(event) => {
              const value = event.target.value;
              setHex(value.startsWith("#") ? value : `#${value}`);
            }}
            placeholder="#4f46e5"
            className="font-mono uppercase"
          />
          <div className="grid gap-3 sm:grid-cols-3">
            {values.map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  {item.label}
                </p>
                <p className="mt-1 font-mono text-[13px] break-all text-slate-800">{item.value}</p>
                <div className="mt-2">
                  <CopyButton value={item.value} label="Copy" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 flex h-14 overflow-hidden rounded-xl border border-slate-200">
        {[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((mix) => (
          <div
            key={mix}
            className="flex-1"
            style={{ backgroundColor: `color-mix(in srgb, ${hex} ${mix * 100}%, white)` }}
          />
        ))}
        <div className="flex-1" style={{ backgroundColor: hex }} />
        {[0.85, 0.7, 0.55, 0.4].map((mix) => (
          <div
            key={mix}
            className="flex-1"
            style={{ backgroundColor: `color-mix(in srgb, ${hex} ${mix * 100}%, black)` }}
          />
        ))}
      </div>
    </ToolPanel>
  );
}

function toLocalInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function TimestampConverter() {
  const [now, setNow] = useState<number | null>(null);
  const [timestamp, setTimestamp] = useState("");
  const [dateInput, setDateInput] = useState("");

  useEffect(() => {
    setNow(Math.floor(Date.now() / 1000));
    setDateInput(toLocalInput(new Date()));
    const timer = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);

  const parsedTimestamp = useMemo(() => {
    const raw = timestamp.trim();
    if (!raw) return null;
    const numeric = Number(raw);
    if (Number.isNaN(numeric)) return null;
    const milliseconds = raw.length <= 10 ? numeric * 1000 : numeric;
    const date = new Date(milliseconds);
    if (Number.isNaN(date.getTime())) return null;
    return date;
  }, [timestamp]);

  const parsedDate = useMemo(() => {
    if (!dateInput) return null;
    const date = new Date(dateInput);
    return Number.isNaN(date.getTime()) ? null : date;
  }, [dateInput]);

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium text-brand-800">
          <Clock className="h-4 w-4" /> Current Unix time
        </div>
        <div className="flex items-center gap-3">
          <code className="font-mono text-sm text-brand-900">{now ?? "—"}</code>
          <CopyButton value={now ? String(now) : ""} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-slate-800">Timestamp → date</p>
          <div className="mt-3">
            <Input
              label="Unix timestamp"
              value={timestamp}
              onChange={(event) => setTimestamp(event.target.value)}
              placeholder="1767225600"
              hint="Seconds or milliseconds are detected automatically."
            />
          </div>
          <div className="mt-3 space-y-2 text-[13px]">
            <div className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <span className="text-slate-500">Local</span>
              <span className="text-right font-medium text-slate-800">
                {parsedTimestamp ? parsedTimestamp.toLocaleString() : "—"}
              </span>
            </div>
            <div className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <span className="text-slate-500">UTC</span>
              <span className="text-right font-medium text-slate-800">
                {parsedTimestamp ? parsedTimestamp.toUTCString() : "—"}
              </span>
            </div>
            <div className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <span className="text-slate-500">ISO 8601</span>
              <span className="text-right font-mono text-[12px] text-slate-800">
                {parsedTimestamp ? parsedTimestamp.toISOString() : "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-slate-800">Date → timestamp</p>
          <div className="mt-3">
            <Input
              label="Your local date & time"
              type="datetime-local"
              value={dateInput}
              onChange={(event) => setDateInput(event.target.value)}
            />
          </div>
          <div className="mt-3 space-y-2 text-[13px]">
            <div className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <span className="text-slate-500">Seconds</span>
              <span className="font-mono font-medium text-slate-800">
                {parsedDate ? Math.floor(parsedDate.getTime() / 1000) : "—"}
              </span>
            </div>
            <div className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <span className="text-slate-500">Milliseconds</span>
              <span className="font-mono font-medium text-slate-800">
                {parsedDate ? parsedDate.getTime() : "—"}
              </span>
            </div>
          </div>
          {parsedDate && (
            <div className="mt-3">
              <CopyButton value={String(Math.floor(parsedDate.getTime() / 1000))} label="Copy timestamp" />
            </div>
          )}
        </div>
      </div>
    </ToolPanel>
  );
}

const UNIT_GROUPS: Record<string, { label: string; units: Record<string, number> }> = {
  Length: {
    label: "Length",
    units: {
      Millimetre: 0.001,
      Centimetre: 0.01,
      Metre: 1,
      Kilometre: 1000,
      Inch: 0.0254,
      Foot: 0.3048,
      Yard: 0.9144,
      Mile: 1609.344,
      "Nautical mile": 1852,
    },
  },
  Mass: {
    label: "Mass",
    units: {
      Milligram: 0.000001,
      Gram: 0.001,
      Kilogram: 1,
      Tonne: 1000,
      Ounce: 0.028349523125,
      Pound: 0.45359237,
      Stone: 6.35029318,
    },
  },
  Area: {
    label: "Area",
    units: {
      "Square centimetre": 0.0001,
      "Square metre": 1,
      "Square kilometre": 1_000_000,
      "Square foot": 0.09290304,
      "Square yard": 0.83612736,
      Acre: 4046.8564224,
      Hectare: 10000,
    },
  },
  Speed: {
    label: "Speed",
    units: {
      "Metre / second": 1,
      "Kilometre / hour": 0.277777778,
      "Mile / hour": 0.44704,
      Knot: 0.514444444,
    },
  },
  Data: {
    label: "Digital storage",
    units: {
      Byte: 1,
      Kilobyte: 1024,
      Megabyte: 1024 ** 2,
      Gigabyte: 1024 ** 3,
      Terabyte: 1024 ** 4,
    },
  },
  Temperature: {
    label: "Temperature",
    units: { Celsius: 1, Fahrenheit: 1, Kelvin: 1 },
  },
};

function convertTemperature(value: number, from: string, to: string) {
  let celsius = value;
  if (from === "Fahrenheit") celsius = ((value - 32) * 5) / 9;
  if (from === "Kelvin") celsius = value - 273.15;

  if (to === "Fahrenheit") return (celsius * 9) / 5 + 32;
  if (to === "Kelvin") return celsius + 273.15;
  return celsius;
}

function formatNumber(value: number) {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  if (Math.abs(value) >= 1_000_000 || Math.abs(value) < 0.001) return value.toExponential(4);
  return Number(value.toPrecision(8)).toLocaleString("en-US", { maximumFractionDigits: 6 });
}

export function UnitConverter() {
  const [group, setGroup] = useState("Length");
  const [amount, setAmount] = useState("1");
  const [from, setFrom] = useState("Metre");
  const [to, setTo] = useState("Foot");

  const units = UNIT_GROUPS[group].units;
  const unitNames = Object.keys(units);

  function changeGroup(next: string) {
    setGroup(next);
    const names = Object.keys(UNIT_GROUPS[next].units);
    setFrom(names[0]);
    setTo(names[1] ?? names[0]);
  }

  const result = useMemo(() => {
    const value = Number(amount);
    if (Number.isNaN(value)) return null;
    if (group === "Temperature") return convertTemperature(value, from, to);
    const base = value * units[from];
    return base / units[to];
  }, [amount, from, to, group, units]);

  return (
    <ToolPanel>
      <div className="w-full sm:max-w-xs">
        <Select
          label="Category"
          value={group}
          onChange={(event) => changeGroup(event.target.value)}
          options={Object.keys(UNIT_GROUPS).map((key) => ({
            value: key,
            label: UNIT_GROUPS[key].label,
          }))}
        />
      </div>

      <div className="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <div className="grid gap-2">
          <Input
            label="Value"
            type="number"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
          <Select
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            options={unitNames.map((name) => ({ value: name, label: name }))}
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
          className="mb-1 hidden h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:text-brand-600 sm:flex"
          aria-label="Swap units"
        >
          <ArrowLeftRight className="h-4 w-4" />
        </button>

        <div className="grid gap-2">
          <div className="rounded-xl border border-brand-100 bg-brand-50/70 px-3.5 py-2.5">
            <p className="text-[10px] font-semibold tracking-wider text-brand-600 uppercase">Result</p>
            <p className="mt-0.5 truncate text-lg font-semibold text-brand-900">
              {result === null ? "—" : formatNumber(result)}
            </p>
          </div>
          <Select
            value={to}
            onChange={(event) => setTo(event.target.value)}
            options={unitNames.map((name) => ({ value: name, label: name }))}
          />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5">
        <span className="text-[12px] text-slate-500">
          {amount || "0"} {from} = {result === null ? "—" : formatNumber(result)} {to}
        </span>
        <CopyButton value={result === null ? "" : String(result)} />
      </div>
    </ToolPanel>
  );
}
