"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, ImagePlus, Loader2, RefreshCw, Save, Trash2, X } from "lucide-react";
import { ErrorNote, Hint, Input, Segmented, Select, TextArea, Toggle, ToolPanel } from "./ui";
import PagePreview from "./wordsearch/PagePreview";
import {
  BORDERS,
  FONTS,
  PAGE_PRESETS,
  PALETTES,
  defaultDesign,
  paletteFor,
} from "@/lib/word-search/presets";
import ImageTraceField from "./wordlab/ImageTraceField";
import DotDesigner from "./wordlab/DotDesigner";
import { UPLOAD_SHAPE_ID } from "@/lib/wordlab/dots";
import { configForLab } from "@/lib/wordlab/tools";
import { WORD_LAB_TOOLS } from "@/lib/wordlab/catalog";
import { defaultLabSpec } from "@/lib/wordlab/sheet";
import type { LabField, LabPage, LabSpec, SavedLabPuzzle } from "@/lib/wordlab/types";
import type { DesignSpec } from "@/lib/word-search/types";
import { downloadPdf, type PdfPage } from "@/lib/word-search/pdf";
import { imageFileToDataUrl } from "@/lib/word-search/media";

function fileBase(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "puzzle";
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5">
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
          aria-label={label}
        />
        <span className="text-[12px] text-slate-500">{value}</span>
      </div>
    </div>
  );
}

export default function WordLabMaker({ lab }: { lab: string }) {
  const config = configForLab(lab);
  const catalog = WORD_LAB_TOOLS.find((tool) => tool.labSlug === lab);
  const title = (catalog?.name ?? config?.slug ?? "Puzzle").replace(/ Maker$/, "");
  const draftKey = `trytools-wordlab-${lab}-draft-v1`;

  const defaults = useMemo<LabSpec>(
    () => ({
      ...defaultLabSpec(),
      title,
      ...config?.defaults,
    }),
    [config, title]
  );

  const [spec, setSpec] = useState<LabSpec>(defaults);
  const [design, setDesign] = useState<DesignSpec>(() => ({
    ...defaultDesign(),
    showInstructions: true,
    instructionsText: config?.instructions ?? "",
  }));
  const [view, setView] = useState<"puzzle" | "solution">("puzzle");
  const [includeSolution, setIncludeSolution] = useState(true);
  const [tab, setTab] = useState<"puzzle" | "design">("puzzle");
  const [saved, setSaved] = useState<SavedLabPuzzle[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [status, setStatus] = useState<{ message: string; kind: "ok" | "error" | "info" }>({
    message: "",
    kind: "info",
  });
  const [busy, setBusy] = useState<string | null>(null);
  const statusTimer = useRef<number | null>(null);
  const hydrated = useRef(false);

  /* Title and subtitle are only printed above the puzzle. Keep the build input
     stable while they change, so typing a title does not rebuild the grid. */
  const buildInput = useMemo<LabSpec>(
    () => spec,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spec.words, spec.lines, spec.text, spec.number, spec.option, spec.option2, spec.option3, spec.option4, spec.flag, spec.seed, spec.dots]
  );

  const build = useMemo(() => {
    if (!config) return null;
    try {
      return config.build(buildInput);
    } catch {
      return null;
    }
  }, [config, buildInput]);

  const puzzlePage: LabPage = useMemo(
    () => ({
      title: spec.title || title,
      subtitle: spec.subtitle,
      instructions: design.instructionsText || config?.instructions || "",
      sheet: build?.puzzle ?? { blocks: [] },
      note: build?.answerNote ?? "Answer key",
    }),
    [spec, design.instructionsText, config, build, title]
  );
  const answerPage: LabPage = useMemo(() => ({ ...puzzlePage, sheet: build?.answer ?? { blocks: [] } }), [puzzlePage, build]);

  const previewPage: PdfPage = {
    kind: view === "solution" ? "labSolution" : "labPuzzle",
    page: view === "solution" ? answerPage : puzzlePage,
  };

  useEffect(() => {
    if (!config) return;
    let restored = false;
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const draft = JSON.parse(raw) as { spec?: LabSpec; design?: DesignSpec };
        if (draft.spec) setSpec({ ...defaults, ...draft.spec, title: draft.spec.title || defaults.title });
        if (draft.design) setDesign({ ...defaultDesign(), ...draft.design, instructionsText: draft.design.instructionsText || config.instructions });
        restored = true;
      }
    } catch {
      // A corrupt draft is not worth interrupting the tool for.
    } finally {
      hydrated.current = true;
    }
    if (!restored) setSpec((current) => ({ ...current, seed: Math.floor(Math.random() * 1_000_000) }));
  }, [config, defaults, draftKey]);

  useEffect(() => {
    if (!hydrated.current) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ spec, design }));
      } catch {
        // Drafts are a convenience; images can make them too large.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [spec, design, draftKey]);

  function flash(message: string, kind: "ok" | "error" | "info" = "ok") {
    setStatus({ message, kind });
    if (statusTimer.current) window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus({ message: "", kind }), 6000);
  }

  function patchSpec(patch: Partial<LabSpec>) {
    setSpec((current) => ({ ...current, ...patch }));
  }

  function patchOption(key: "option" | "option2" | "option3" | "option4", value: string) {
    setSpec((current) => {
      if (key === "option2") return { ...current, option2: value };
      if (key === "option3") return { ...current, option3: value };
      if (key === "option4") return { ...current, option4: value };
      return { ...current, option: value };
    });
  }

  function patchDesign(patch: Partial<DesignSpec>) {
    setDesign((current) => ({ ...current, ...patch }));
  }

  async function refreshSaves() {
    try {
      const response = await fetch(`/api/word-lab/puzzles?tool=${encodeURIComponent(lab)}`);
      if (response.status === 401) {
        setSignedIn(false);
        return;
      }
      const data = await response.json();
      setSignedIn(true);
      setSaved(data.puzzles ?? []);
    } catch {
      // A failed refresh should not interrupt the studio.
    }
  }

  useEffect(() => {
    void refreshSaves();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lab]);

  async function savePuzzle() {
    setBusy("save");
    try {
      const response = await fetch("/api/word-lab/puzzles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool: lab, title: spec.title || title, spec, design }),
      });
      if (response.status === 401) {
        setSignedIn(false);
        flash("Create a free account to save puzzles.", "info");
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save that puzzle.");
      await refreshSaves();
      flash("Puzzle saved to your library.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not save that puzzle.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function loadPuzzle(id: string) {
    setBusy(`load-${id}`);
    try {
      const response = await fetch(`/api/word-lab/puzzles/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not open that puzzle.");
      if (data.puzzle?.spec) setSpec({ ...defaults, ...data.puzzle.spec, title: data.puzzle.title ?? data.puzzle.spec.title });
      if (data.puzzle?.design) setDesign({ ...defaultDesign(), ...data.puzzle.design });
      flash("Puzzle loaded.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not open that puzzle.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function deletePuzzle(id: string) {
    try {
      const response = await fetch(`/api/word-lab/puzzles/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete that puzzle.");
      await refreshSaves();
      flash("Puzzle deleted.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not delete that puzzle.", "error");
    }
  }

  async function downloadCurrent() {
    if (!build) {
      flash("This puzzle could not be built — check the inputs.", "error");
      return;
    }
    setBusy("pdf");
    try {
      const pages: PdfPage[] = [{ kind: "labPuzzle", page: puzzlePage }];
      if (includeSolution) pages.push({ kind: "labSolution", page: answerPage });
      await downloadPdf({ design, pages, title: spec.title || title, fileName: `${fileBase(spec.title || title)}.pdf` });
      flash(`PDF downloaded — ${pages.length} page${pages.length === 1 ? "" : "s"}.`, "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not build the PDF.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function pickImage(file: File | undefined, apply: (dataUrl: string) => void) {
    if (!file) return;
    setBusy("image");
    try {
      apply(await imageFileToDataUrl(file));
      flash("Image added.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not read that image.", "error");
    } finally {
      setBusy(null);
    }
  }

  function renderField(field: LabField) {
    if (field.key === "words" || field.key === "lines") {
      return (
        <div key={field.key}>
          <TextArea
            label={field.label}
            rows={field.rows ?? 8}
            value={spec[field.key]}
            placeholder={field.placeholder}
            onChange={(event) => patchSpec({ [field.key]: event.target.value })}
            className="font-mono text-[12px]"
          />
          {field.hint ? <div className="mt-1"><Hint>{field.hint}</Hint></div> : null}
        </div>
      );
    }
    if (field.key === "text") {
      return (
        <Input
          key={field.key}
          label={field.label}
          value={spec.text}
          placeholder={field.placeholder}
          hint={field.hint}
          onChange={(event) => patchSpec({ text: event.target.value })}
        />
      );
    }
    if (field.key === "number") {
      return (
        <div key={field.key}>
          <Input
            label={field.label}
            type="number"
            min={field.min}
            max={field.max}
            step={field.step ?? 1}
            value={spec.number}
            onChange={(event) => patchSpec({ number: Number(event.target.value) })}
            onBlur={() => {
              const min = field.min ?? 0;
              const max = field.max ?? 100;
              patchSpec({ number: Math.min(max, Math.max(min, Math.round(spec.number) || min)) });
            }}
          />
          {field.hint ? <div className="mt-1"><Hint>{field.hint}</Hint></div> : null}
        </div>
      );
    }
    if (field.key === "image") {
      return (
        <ImageTraceField
          key={field.key}
          label={field.label}
          hint={field.hint}
          value={spec.lines}
          onTrace={(trace) => setSpec((current) => ({ ...current, lines: trace, option: UPLOAD_SHAPE_ID }))}
          onClear={() =>
            setSpec((current) => ({
              ...current,
              lines: "",
              option: current.option === UPLOAD_SHAPE_ID ? "star" : current.option,
            }))
          }
        />
      );
    }
    if (field.key === "canvas") {
      return (
        <div key={field.key}>
          <p className="mb-2 text-[12px] font-medium text-slate-600">{field.label}</p>
          <DotDesigner
            value={spec.dots ?? ""}
            count={spec.number}
            trace={spec.lines}
            onChange={(dots) => patchSpec({ dots })}
            onTrace={(lines) => setSpec((current) => ({ ...current, lines, option: UPLOAD_SHAPE_ID }))}
            onClearTrace={() => {
              setSpec((current) => ({
                ...current,
                lines: "",
                option: current.option === UPLOAD_SHAPE_ID ? "star" : current.option,
              }));
            }}
          />
          {field.hint ? <div className="mt-1"><Hint>{field.hint}</Hint></div> : null}
        </div>
      );
    }
    if (field.key === "option" || field.key === "option2" || field.key === "option3" || field.key === "option4") {
      const key = field.key;
      const current = spec[key] || field.options[0]?.value || "";
      return (
        <div key={key}>
          <Select
            label={field.label}
            value={current}
            options={field.options}
            onChange={(event) => patchOption(key, event.target.value)}
          />
          {field.hint ? <div className="mt-1"><Hint>{field.hint}</Hint></div> : null}
        </div>
      );
    }
    return (
      <div key={field.key}>
        <Toggle label={field.label} checked={spec.flag} onChange={(value) => patchSpec({ flag: value })} />
        {field.hint ? <div className="mt-1"><Hint>{field.hint}</Hint></div> : null}
      </div>
    );
  }

  if (!config) {
    return <div className="card p-6 text-sm text-slate-600">This puzzle maker could not be loaded.</div>;
  }

  return (
    <div className="space-y-5">
      <ToolPanel>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{catalog?.name ?? title}</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">{config.tagline}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void downloadCurrent()} disabled={busy === "pdf"} className="btn-primary">
              {busy === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download PDF
            </button>
            <button type="button" onClick={() => void savePuzzle()} disabled={busy === "save"} className="btn-secondary">
              {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save puzzle
            </button>
            <button
              type="button"
              onClick={() => patchSpec({ seed: Math.floor(Math.random() * 1_000_000) })}
              className="btn-secondary"
            >
              <RefreshCw className="h-4 w-4" /> Reshuffle
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-slate-500">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={includeSolution}
              onChange={(event) => setIncludeSolution(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Include answer key
          </label>
          {build?.stats.map((stat) => (
            <span key={stat.label}>
              {stat.label}: <span className="font-medium text-slate-700">{stat.value}</span>
            </span>
          ))}
        </div>

        {status.message ? (
          <div className="mt-3">
            {status.kind === "error" ? (
              <ErrorNote message={status.message} />
            ) : (
              <p
                className={`rounded-xl px-3.5 py-2.5 text-[12px] ${
                  status.kind === "ok" ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-600"
                }`}
              >
                {status.message}
              </p>
            )}
          </div>
        ) : null}
      </ToolPanel>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1.5">
            {(["puzzle", "design"] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-xl px-3.5 py-2 text-[13px] font-medium capitalize transition ${
                  tab === id ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {id === "design" ? "Design" : "Puzzle"}
              </button>
            ))}
          </div>

          <div className="card p-5">
            {tab === "puzzle" ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="Puzzle title" value={spec.title} onChange={(event) => patchSpec({ title: event.target.value })} />
                  <Input
                    label="Subtitle"
                    value={spec.subtitle}
                    onChange={(event) => patchSpec({ subtitle: event.target.value })}
                    placeholder="Optional line under the title"
                  />
                </div>

                {config.fields.map((field) => renderField(field))}

                {build?.warning ? (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-700">{build.warning}</p>
                ) : null}

                <div className="grid gap-2">
                  <Toggle
                    label="Print instructions"
                    checked={design.showInstructions}
                    onChange={(value) => patchDesign({ showInstructions: value })}
                  />
                  {design.showInstructions ? (
                    <TextArea
                      rows={2}
                      value={design.instructionsText}
                      onChange={(event) => patchDesign({ instructionsText: event.target.value })}
                    />
                  ) : null}
                </div>

                {config.examples?.length ? (
                  <div>
                    <p className="label">Try an example</p>
                    <div className="flex flex-wrap gap-1.5">
                      {config.examples.map((example) => (
                        <button
                          key={example.label}
                          type="button"
                          onClick={() => {
                            setSpec((current) => ({ ...current, ...defaults, ...example.spec, title: example.spec.title ?? current.title, seed: Math.floor(Math.random() * 1_000_000) }));
                            flash(`${example.label} example loaded.`, "ok");
                          }}
                          className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-500 transition hover:border-brand-300 hover:text-brand-700"
                        >
                          {example.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div>
                  <div className="flex items-center justify-between">
                    <p className="label">Saved puzzles</p>
                    {!signedIn && (
                      <a href={`/login?next=/tools/${lab}-maker`} className="text-[11px] font-semibold text-brand-600 hover:underline">
                        Sign in to save
                      </a>
                    )}
                  </div>
                  {saved.length === 0 ? (
                    <Hint>Nothing saved yet. Build a puzzle and press “Save puzzle”.</Hint>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {saved.map((item) => (
                        <li key={item.id} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200 ring-inset">
                          <span className="min-w-0 flex-1 truncate text-[12px] text-slate-700">{item.title}</span>
                          <button
                            type="button"
                            onClick={() => void loadPuzzle(item.id)}
                            className="text-[11px] font-semibold text-brand-600 hover:underline"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => void deletePuzzle(item.id)}
                            className="text-slate-400 transition hover:text-rose-600"
                            aria-label={`Delete ${item.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Page size"
                    value={design.pagePreset}
                    options={PAGE_PRESETS.map((preset) => ({ value: preset.id, label: preset.label }))}
                    onChange={(event) => patchDesign({ pagePreset: event.target.value as DesignSpec["pagePreset"] })}
                  />
                  <Select
                    label="Accent palette"
                    value={design.palette}
                    options={(Object.keys(PALETTES) as Array<keyof typeof PALETTES>).map((value) => ({
                      value,
                      label: PALETTES[value].label,
                    }))}
                    onChange={(event) => patchDesign({ palette: event.target.value as DesignSpec["palette"] })}
                  />
                  <Select
                    label="Border"
                    value={design.border}
                    options={BORDERS.map((border) => ({ value: border.value, label: border.label }))}
                    onChange={(event) => patchDesign({ border: event.target.value as DesignSpec["border"] })}
                  />
                  <Select
                    label="Font"
                    value={design.font}
                    options={FONTS.map((font) => ({ value: font.value, label: font.label }))}
                    onChange={(event) => patchDesign({ font: event.target.value as DesignSpec["font"] })}
                  />
                  <ColorField label="Title colour" value={design.titleColor} onChange={(value) => patchDesign({ titleColor: value })} />
                  <ColorField label="Ink colour" value={design.gridColor} onChange={(value) => patchDesign({ gridColor: value })} />
                  <Toggle label="Landscape" checked={design.landscape} onChange={(value) => patchDesign({ landscape: value })} />
                  <Toggle label="Page numbers" checked={design.pageNumbers} onChange={(value) => patchDesign({ pageNumbers: value })} />
                  <Input
                    label="Footer text"
                    value={design.footerText}
                    onChange={(event) => patchDesign({ footerText: event.target.value })}
                    placeholder="Printed with TryTools"
                  />
                  <Input
                    label="Watermark text"
                    value={design.watermarkText}
                    onChange={(event) => patchDesign({ watermarkText: event.target.value })}
                    placeholder="SAMPLE"
                  />
                </div>

                <div>
                  <label className="label">Title scale — {design.titleScale.toFixed(2)}×</label>
                  <input
                    type="range"
                    min={0.7}
                    max={1.5}
                    step={0.05}
                    value={design.titleScale}
                    onChange={(event) => patchDesign({ titleScale: Number(event.target.value) })}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="label">Watermark opacity</label>
                  <input
                    type="range"
                    min={0.03}
                    max={0.5}
                    step={0.01}
                    value={design.watermarkOpacity}
                    onChange={(event) => patchDesign({ watermarkOpacity: Number(event.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">Header image</label>
                    <label className="btn-secondary w-full cursor-pointer">
                      <ImagePlus className="h-4 w-4" /> {design.headerImage ? "Replace header" : "Add header image"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          void pickImage(file, (dataUrl) => patchDesign({ headerImage: dataUrl }));
                        }}
                      />
                    </label>
                    {design.headerImage ? (
                      <button
                        type="button"
                        onClick={() => patchDesign({ headerImage: "" })}
                        className="mt-1 text-[11px] text-slate-400 hover:text-rose-600"
                      >
                        Remove header
                      </button>
                    ) : null}
                  </div>
                  <Input
                    label="Header height (in)"
                    type="number"
                    min={0.5}
                    max={2.2}
                    step={0.1}
                    value={design.headerImageHeight}
                    onChange={(event) => patchDesign({ headerImageHeight: Number(event.target.value) || 1 })}
                  />
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <p className="label">Background</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <ColorField label="Colour" value={design.background} onChange={(value) => patchDesign({ background: value })} />
                    <label className="btn-secondary !py-2 text-[12px]">
                      <ImagePlus className="h-3.5 w-3.5" /> Upload image
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          void pickImage(file, (dataUrl) => patchDesign({ backgroundImage: dataUrl }));
                        }}
                      />
                    </label>
                    {design.backgroundImage ? (
                      <button type="button" onClick={() => patchDesign({ backgroundImage: "" })} className="chip">
                        <X className="h-3 w-3" /> Remove
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <Segmented
                options={[
                  { value: "puzzle", label: "Puzzle" },
                  { value: "solution", label: "Answer key" },
                ]}
                value={view}
                onChange={(value) => setView(value as "puzzle" | "solution")}
              />
              <span className="text-[11px] uppercase tracking-wide text-slate-400">Print preview</span>
            </div>
            <div className="mx-auto max-w-[430px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <PagePreview design={design} page={previewPage} />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-3">
              {(build?.stats ?? []).map((stat) => (
                <div key={stat.label} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">{stat.label}</p>
                  <p className="font-semibold text-slate-700">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: paletteFor(design.palette)[0] }} />
              {PAGE_PRESETS.find((preset) => preset.id === design.pagePreset)?.label}
              {design.landscape ? " · landscape" : ""}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
