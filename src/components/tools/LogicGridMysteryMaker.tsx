"use client";

import { useState } from "react";
import { CheckCircle2, Download, FileText, Grid3X3, Loader2, RefreshCw, XCircle } from "lucide-react";
import { generateLogicGridBook, type LogicGridBook, type LogicGridSettings } from "@/lib/logic-grid/engine";
import { downloadLogicGridPdf } from "@/lib/logic-grid/pdf";
import { ErrorNote, Hint, Input, Select, Stat, Toggle } from "./ui";

const initialSettings: LogicGridSettings = {
  title: "The Logic Grid Mystery Book",
  subtitle: "Five suspects. Five weapons. One locked room.",
  author: "TryTools Press",
  caseCount: 10,
  clueCount: 5,
  seed: 20261206,
  printPreset: "digital",
  kdpBleed: true,
  printFriendlyPages: true,
  pageBorder: "hairline",
};

const PRINT_PRESETS = [
  { value: "digital", label: "Digital — US Letter 8.5 × 11 in" },
  { value: "kdp-6x9", label: "Amazon KDP — 6 × 9 in" },
];

const PAGE_BORDERS = [
  { value: "none", label: "No border" },
  { value: "hairline", label: "Single hairline" },
  { value: "double", label: "Double rule" },
];

export default function LogicGridMysteryMaker() {
  const [settings, setSettings] = useState<LogicGridSettings>(initialSettings);
  const [book, setBook] = useState<LogicGridBook | null>(null);
  const [busy, setBusy] = useState<"book" | "key" | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  function update<K extends keyof LogicGridSettings>(key: K, value: LogicGridSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function generate() {
    setGenerating(true);
    setError("");
    await new Promise((resolve) => setTimeout(resolve, 20));
    try {
      const next = generateLogicGridBook(settings);
      setBook(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate the logic-grid book.");
    } finally {
      setGenerating(false);
    }
  }

  async function exportPdf(answersOnly: boolean) {
    if (!book) return;
    setBusy(answersOnly ? "key" : "book");
    setError("");
    try {
      await downloadLogicGridPdf(book, answersOnly);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export the PDF.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-violet-700 uppercase">Logic grid mysteries</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Logic Grid Mystery Book Maker</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Build printable WHO / WHAT / WHERE mysteries. Every case has five suspects, five weapons and five rooms, with evidence clues and a blank logic grid. Each case is checked by a solver for exactly one solution.
            </p>
          </div>
          <div className="rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-[11px] leading-5 text-violet-800">
            <strong className="block">Classic deduction grid.</strong>
            Weapon cards, evidence, grid and answer lines.
          </div>
        </div>
      </div>

      {!book ? (
        <div className="card p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <Input label="Book title" value={settings.title} onChange={(event) => update("title", event.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Input label="Subtitle" value={settings.subtitle} onChange={(event) => update("subtitle", event.target.value)} />
            </div>
            <Input
              label="Cases"
              type="number"
              min={1}
              max={40}
              value={settings.caseCount}
              onChange={(event) => update("caseCount", Math.max(1, Math.min(40, Number(event.target.value) || 1)))}
            />
            <Input
              label="Clues per case"
              type="number"
              min={5}
              max={10}
              value={settings.clueCount}
              onChange={(event) => update("clueCount", Math.max(5, Math.min(10, Number(event.target.value) || 5)))}
              hint="The generator may add clues until the solution is unique."
            />
            <Input
              label="Seed"
              type="number"
              value={settings.seed}
              onChange={(event) => update("seed", Math.round(Number(event.target.value) || 1))}
              hint="The same seed rebuilds the same cases."
            />
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-[12px] leading-5 text-slate-600">
            {settings.caseCount} cases · 5 suspects, 5 weapons and 5 rooms per case · one solver-verified answer per case
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">Print layout</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <Select
                  label="Print preset"
                  value={settings.printPreset ?? "digital"}
                  onChange={(event) => update("printPreset", event.target.value as LogicGridSettings["printPreset"])}
                  options={PRINT_PRESETS}
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  KDP adds mirrored gutter margins and a 6 × 9 in trim.
                </p>
              </div>
              {settings.printPreset === "kdp-6x9" && (
                <Toggle
                  label="Include 0.125 in bleed"
                  checked={settings.kdpBleed !== false}
                  onChange={(value) => update("kdpBleed", value)}
                />
              )}
              <Select
                label="Page border"
                value={settings.pageBorder ?? "hairline"}
                onChange={(event) => update("pageBorder", event.target.value as LogicGridSettings["pageBorder"])}
                options={PAGE_BORDERS}
              />
              <Toggle
                label="White print-friendly pages"
                checked={settings.printFriendlyPages !== false}
                onChange={(value) => update("printFriendlyPages", value)}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Borders and folios stay inside the trim and mirrored safe margins. White pages are safest for KDP interior printing.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" className="btn-primary" onClick={() => void generate()} disabled={generating}>
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Grid3X3 className="h-4 w-4" />}
              {generating ? "Solving and verifying..." : "Generate logic-grid book"}
            </button>
            <Hint>Every case is rejected unless the solver finds exactly one WHO / WHAT / WHERE.</Hint>
          </div>
          <div className="mt-3"><ErrorNote message={error} /></div>
        </div>
      ) : (
        <>
          <div className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-violet-700 uppercase">Solver-verified logic grid book</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{book.title}</h2>
                <p className="mt-1 text-sm text-slate-500">{book.subtitle}</p>
                <p className="mt-2 text-[11px] text-slate-400">
                  {book.author} · {book.settings.printPreset === "kdp-6x9" ? "Amazon KDP 6 × 9 in" : "Letter"} · seed {book.settings.seed}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary" onClick={() => setBook(null)}>
                  <RefreshCw className="h-4 w-4" /> Edit setup
                </button>
                <button type="button" className="btn-secondary" onClick={() => void exportPdf(true)} disabled={Boolean(busy)}>
                  {busy === "key" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} Answer key PDF
                </button>
                <button type="button" className="btn-primary" onClick={() => void exportPdf(false)} disabled={Boolean(busy)}>
                  {busy === "book" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PDF interior
                </button>
              </div>
            </div>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Cases" value={book.cases.length} />
              <Stat label="Clues" value={book.quality.totalClues} />
              <Stat label="Solutions" value={book.quality.solutions} />
              <Stat label="Verified" value={`${book.cases.filter((item) => item.quality.valid).length}/${book.cases.length}`} />
            </div>
            <div className="mt-4 flex items-center gap-2 text-[12px] text-emerald-700">
              {book.quality.valid ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4 text-rose-600" />}
              {book.quality.valid ? "Every case has exactly one solution." : "One or more cases need attention."}
            </div>
            <div className="mt-3"><ErrorNote message={error} /></div>
          </div>

          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-900">Cases</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {book.cases.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold text-slate-800">Case {item.number}</p>
                    <span className="text-[11px] text-slate-400">{item.clues.length} clues</span>
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-slate-600">{item.title}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{item.suspects.length} suspects · {item.weapons.length} weapons · {item.locations.length} rooms</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[11px] leading-5 text-slate-400">
              The PDF prints a weapon-card page, evidence clues, a blank logic grid and WHO / WHAT / WHERE lines for every case, followed by a separate answer key.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
