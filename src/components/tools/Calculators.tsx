"use client";

import { useState } from "react";
import { Input, Segmented, ToolPanel } from "./ui";

function format(value: number, suffix = "") {
  if (!Number.isFinite(value)) return "—";
  return `${Number(value.toFixed(4)).toLocaleString()}${suffix}`;
}

export function PercentageCalculator() {
  const [a, setA] = useState("25");
  const [b, setB] = useState("200");
  const [c, setC] = useState("80");
  const [d, setD] = useState("120");
  const [e, setE] = useState("50");
  const [f, setF] = useState("80");

  const percentOf = (Number(a) / 100) * Number(b);
  const whatPercent = (Number(c) / Number(d)) * 100;
  const change = ((Number(f) - Number(e)) / Number(e)) * 100;

  return (
    <ToolPanel>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-slate-800">What is X% of Y?</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Input label="X (%)" type="number" value={a} onChange={(event) => setA(event.target.value)} />
            <Input label="Y" type="number" value={b} onChange={(event) => setB(event.target.value)} />
          </div>
          <div className="mt-3 rounded-lg bg-brand-50 px-3 py-2.5">
            <p className="text-[10px] font-semibold tracking-wider text-brand-600 uppercase">Answer</p>
            <p className="text-xl font-semibold text-brand-900">{format(percentOf)}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-slate-800">X is what percent of Y?</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Input label="X" type="number" value={c} onChange={(event) => setC(event.target.value)} />
            <Input label="Y" type="number" value={d} onChange={(event) => setD(event.target.value)} />
          </div>
          <div className="mt-3 rounded-lg bg-brand-50 px-3 py-2.5">
            <p className="text-[10px] font-semibold tracking-wider text-brand-600 uppercase">Answer</p>
            <p className="text-xl font-semibold text-brand-900">{format(whatPercent, "%")}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-slate-800">Percentage change</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Input label="From" type="number" value={e} onChange={(event) => setE(event.target.value)} />
            <Input label="To" type="number" value={f} onChange={(event) => setF(event.target.value)} />
          </div>
          <div className="mt-3 rounded-lg bg-brand-50 px-3 py-2.5">
            <p className="text-[10px] font-semibold tracking-wider text-brand-600 uppercase">
              {change >= 0 ? "Increase" : "Decrease"}
            </p>
            <p className={`text-xl font-semibold ${change >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
              {format(Math.abs(change), "%")}
            </p>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

export function BmiCalculator() {
  const [system, setSystem] = useState("metric");
  const [height, setHeight] = useState("175");
  const [weight, setWeight] = useState("72");
  const [heightFt, setHeightFt] = useState("5");
  const [heightIn, setHeightIn] = useState("9");
  const [weightLb, setWeightLb] = useState("160");

  const metres =
    system === "metric"
      ? Number(height) / 100
      : ((Number(heightFt) * 12 + Number(heightIn)) * 2.54) / 100;
  const kilograms = system === "metric" ? Number(weight) : Number(weightLb) * 0.45359237;
  const bmi = kilograms / (metres * metres);

  const category =
    !Number.isFinite(bmi) || bmi <= 0
      ? "—"
      : bmi < 18.5
        ? "Underweight"
        : bmi < 25
          ? "Healthy range"
          : bmi < 30
            ? "Overweight"
            : "Obese";

  const tone =
    category === "Healthy range"
      ? "text-emerald-700 bg-emerald-50 border-emerald-100"
      : category === "Overweight"
        ? "text-amber-700 bg-amber-50 border-amber-100"
        : category === "—"
          ? "text-slate-600 bg-slate-50 border-slate-200"
          : "text-rose-700 bg-rose-50 border-rose-100";

  return (
    <ToolPanel>
      <Segmented
        value={system}
        onChange={setSystem}
        options={[
          { value: "metric", label: "Metric (cm / kg)" },
          { value: "imperial", label: "Imperial (ft / lb)" },
        ]}
      />

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {system === "metric" ? (
          <>
            <Input
              label="Height (cm)"
              type="number"
              value={height}
              onChange={(event) => setHeight(event.target.value)}
            />
            <Input
              label="Weight (kg)"
              type="number"
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
            />
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Height (ft)"
                type="number"
                value={heightFt}
                onChange={(event) => setHeightFt(event.target.value)}
              />
              <Input
                label="Height (in)"
                type="number"
                value={heightIn}
                onChange={(event) => setHeightIn(event.target.value)}
              />
            </div>
            <Input
              label="Weight (lb)"
              type="number"
              value={weightLb}
              onChange={(event) => setWeightLb(event.target.value)}
            />
          </>
        )}
      </div>

      <div className={`mt-5 rounded-2xl border p-5 ${tone}`}>
        <p className="text-[11px] font-semibold tracking-wider uppercase opacity-70">Body mass index</p>
        <div className="mt-1 flex items-end gap-3">
          <p className="text-4xl font-semibold tracking-tight">
            {Number.isFinite(bmi) && bmi > 0 ? bmi.toFixed(1) : "—"}
          </p>
          <p className="pb-1.5 text-sm font-medium">{category}</p>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/70">
          <div
            className="h-full rounded-full bg-linear-to-r from-emerald-400 via-amber-400 to-rose-500"
            style={{ width: `${Math.min(Math.max((bmi / 40) * 100, 0), 100)}%` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] opacity-70">
          <span>15</span>
          <span>18.5</span>
          <span>25</span>
          <span>30</span>
          <span>40+</span>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-5 text-slate-400">
        BMI is a general screening measure and does not account for muscle mass, age or body
        composition. Talk to a healthcare professional for medical advice.
      </p>
    </ToolPanel>
  );
}
