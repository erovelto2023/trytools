"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Download, Loader2, RefreshCw } from "lucide-react";
import { ErrorNote, Hint, Input, Select, TextArea, Toggle, ToolPanel } from "./ui";
import BoardPageArt from "./boards/BoardPageArt";
import { BORDERS, FONTS, PAGE_PRESETS, defaultDesign } from "@/lib/word-search/presets";
import type { DesignSpec } from "@/lib/word-search/types";
import { BOARD_TOOLS } from "@/lib/boards/catalog";
import { BOARD_TOOL_CONFIGS, configForBoard, defaultBoardSpec } from "@/lib/boards/tools";
import { downloadBoardPdf } from "@/lib/boards/pdf";
import { saveBoard } from "@/lib/boards/saved";
import type { BoardField, BoardSpec } from "@/lib/boards/types";

function fileBase(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "board";
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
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

const BOARD_BORDERS = BORDERS.filter((border) => ["none", "frame", "double", "rounded"].includes(border.value));

function boardDesign(landscape: boolean): DesignSpec {
  return {
    ...defaultDesign(),
    border: "rounded",
    titleColor: "#1d4ed8",
    gridColor: "#0f172a",
    pageNumbers: true,
    landscape,
  };
}

export default function BoardMaker({ board }: { board: string }) {
  const config = configForBoard(board);
  const catalog = BOARD_TOOLS.find((tool) => tool.boardSlug === board);
  const title = (catalog?.name ?? config?.slug ?? "Board").replace(/ Maker$/, "");
  const draftKey = `trytools-boards-${board}-draft-v1`;

  const defaults = useMemo<BoardSpec>(
    () => ({
      ...(config ? defaultBoardSpec(config) : defaultBoardSpec({ ...BOARD_TOOL_CONFIGS[0], slug: "bingo-board-maker" })),
      title,
      ...config?.defaults,
    }),
    [config, title]
  );

  const [spec, setSpec] = useState<BoardSpec>(defaults);
  const [design, setDesign] = useState<DesignSpec>(() => boardDesign(config?.landscape ?? false));
  const [tab, setTab] = useState<"setup" | "design">("setup");
  const [pageIndex, setPageIndex] = useState(0);
  const [status, setStatus] = useState<{ message: string; kind: "ok" | "error" | "info" }>({ message: "", kind: "info" });
  const [busy, setBusy] = useState(false);
  const statusTimer = useRef<number | null>(null);
  const hydrated = useRef(false);
  const touched = useRef(false);

  const build = useMemo(() => {
    if (!config) return null;
    try {
      return config.build(spec, design);
    } catch {
      return null;
    }
  }, [config, spec, design]);

  const pages = build?.sheets ?? [];
  const sheet = pages[Math.min(pageIndex, pages.length - 1)];

  useEffect(() => {
    if (!config) return;
    if (touched.current) {
      hydrated.current = true;
      return;
    }
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const draft = JSON.parse(raw) as { spec?: BoardSpec; design?: DesignSpec };
        if (draft.spec) setSpec({ ...defaults, ...draft.spec, title: draft.spec.title || defaults.title });
        if (draft.design) setDesign({ ...boardDesign(config.landscape ?? false), ...draft.design });
      }
    } catch {
      // Drafts are a convenience only.
    } finally {
      hydrated.current = true;
    }
  }, [config, defaults, draftKey]);

  useEffect(() => {
    if (!hydrated.current) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ spec, design }));
      } catch {
        // Drafts are a convenience only.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [spec, design, draftKey]);

  function flash(message: string, kind: "ok" | "error" | "info" = "ok") {
    setStatus({ message, kind });
    if (statusTimer.current) window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus({ message: "", kind }), 6000);
  }

  function patchSpec(patch: Partial<BoardSpec>) {
    touched.current = true;
    setSpec((current) => ({ ...current, ...patch }));
    setPageIndex(0);
  }

  function patchDesign(patch: Partial<DesignSpec>) {
    touched.current = true;
    setDesign((current) => ({ ...current, ...patch }));
  }

  async function download() {
    if (!pages.length) {
      flash("There is no board to print yet.", "info");
      return;
    }
    setBusy(true);
    try {
      const name = spec.title || title;
      await downloadBoardPdf({ pages, design, title: name, fileName: `${fileBase(name)}.pdf` });
      flash(`Board PDF downloaded — ${pages.length} page${pages.length === 1 ? "" : "s"}.`, "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not build the board PDF.", "error");
    } finally {
      setBusy(false);
    }
  }

  function saveForBooks() {
    if (!pages.length) {
      flash("There is no board to save yet.", "info");
      return;
    }
    saveBoard({ name: spec.title || title, tool: board, spec });
    flash("Board saved. Open the puzzle book builder's Book tab to add its pages.", "ok");
  }

  function renderField(field: BoardField) {
    if (field.key === "lines") {
      return (
        <div key={field.key}>
          <TextArea
            label={field.label}
            rows={field.rows ?? 8}
            value={spec.lines}
            placeholder={field.placeholder}
            onChange={(event) => patchSpec({ lines: event.target.value })}
            className="font-mono text-[12px]"
          />
          {field.hint ? (
            <div className="mt-1">
              <Hint>{field.hint}</Hint>
            </div>
          ) : null}
        </div>
      );
    }
    if (field.key === "text") {
      if (field.rows) {
        return (
          <div key={field.key}>
            <TextArea
              label={field.label}
              rows={field.rows}
              value={spec.text}
              placeholder={field.placeholder}
              onChange={(event) => patchSpec({ text: event.target.value })}
            />
            {field.hint ? (
              <div className="mt-1">
                <Hint>{field.hint}</Hint>
              </div>
            ) : null}
          </div>
        );
      }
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
          {field.hint ? (
            <div className="mt-1">
              <Hint>{field.hint}</Hint>
            </div>
          ) : null}
        </div>
      );
    }
    if (field.key === "option") {
      return (
        <div key={field.key}>
          <Select
            label={field.label}
            value={spec.option}
            options={field.options}
            onChange={(event) => patchSpec({ option: event.target.value })}
          />
          {field.hint ? (
            <div className="mt-1">
              <Hint>{field.hint}</Hint>
            </div>
          ) : null}
        </div>
      );
    }
    return (
      <div key={field.key}>
        <Toggle label={field.label} checked={spec.flag} onChange={(value) => patchSpec({ flag: value })} />
        {field.hint ? (
          <div className="mt-1">
            <Hint>{field.hint}</Hint>
          </div>
        ) : null}
      </div>
    );
  }

  if (!config) {
    return (
      <div className="card p-6 text-sm text-slate-600">
        This board maker could not be loaded. Available: {BOARD_TOOL_CONFIGS.map((item) => item.slug).join(", ")}.
      </div>
    );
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
            <button type="button" onClick={() => void download()} disabled={busy || !pages.length} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download PDF
            </button>
            {config.randomize ? (
              <button type="button" onClick={() => patchSpec({ seed: Math.floor(Math.random() * 1_000_000) })} className="btn-secondary">
                <RefreshCw className="h-4 w-4" /> Regenerate
              </button>
            ) : null}
            <button type="button" onClick={saveForBooks} className="btn-secondary">
              <BookOpen className="h-4 w-4" /> Save for books
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-slate-500">
          <span>
            {pages.length} page{pages.length === 1 ? "" : "s"}
          </span>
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
              <p className={`rounded-xl px-3.5 py-2.5 text-[12px] ${status.kind === "ok" ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-600"}`}>
                {status.message}
              </p>
            )}
          </div>
        ) : null}
      </ToolPanel>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1.5">
            {(["setup", "design"] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-xl px-3.5 py-2 text-[13px] font-medium capitalize transition ${
                  tab === id ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {id === "setup" ? "Board" : "Design"}
              </button>
            ))}
          </div>

          <div className="card p-5">
            {tab === "setup" ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="Board title" value={spec.title} onChange={(event) => patchSpec({ title: event.target.value })} />
                  <Input
                    label="Subtitle"
                    value={spec.subtitle}
                    onChange={(event) => patchSpec({ subtitle: event.target.value })}
                    placeholder="Optional line under the title"
                  />
                </div>

                <p className="rounded-xl bg-slate-50 px-3 py-2 text-[12px] leading-5 text-slate-600">{config.instructions}</p>

                {config.fields.map((field) => renderField(field))}

                {build?.warning ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-700">{build.warning}</p> : null}

                {config.examples?.length ? (
                  <div>
                    <p className="label">Try an example</p>
                    <div className="flex flex-wrap gap-1.5">
                      {config.examples.map((example) => (
                        <button
                          key={example.label}
                          type="button"
                          onClick={() => {
                            setSpec((current) => ({
                              ...current,
                              ...defaults,
                              ...example.spec,
                              title: example.spec.title ?? current.title,
                              seed: Math.floor(Math.random() * 1_000_000),
                            }));
                            setPageIndex(0);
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

                {build?.note ? <Hint>{build.note}</Hint> : null}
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
                    label="Page border"
                    value={design.border}
                    options={BOARD_BORDERS.map((border) => ({ value: border.value, label: border.label }))}
                    onChange={(event) => patchDesign({ border: event.target.value as DesignSpec["border"] })}
                  />
                  <Select
                    label="Font"
                    value={design.font}
                    options={FONTS.map((font) => ({ value: font.value, label: font.label }))}
                    onChange={(event) => patchDesign({ font: event.target.value as DesignSpec["font"] })}
                  />
                  <ColorField label="Accent colour" value={design.titleColor} onChange={(value) => patchDesign({ titleColor: value })} />
                  <ColorField label="Ink colour" value={design.gridColor} onChange={(value) => patchDesign({ gridColor: value })} />
                  <ColorField label="Page background" value={design.background} onChange={(value) => patchDesign({ background: value })} />
                  <Input
                    label="Footer text"
                    value={design.footerText}
                    onChange={(event) => patchDesign({ footerText: event.target.value })}
                    placeholder="Printed with TryTools"
                  />
                  <Toggle label="Page numbers" checked={design.pageNumbers} onChange={(value) => patchDesign({ pageNumbers: value })} />
                  <Toggle label="Landscape pages" checked={design.landscape} onChange={(value) => patchDesign({ landscape: value })} />
                </div>

                <p className="rounded-xl bg-slate-50 px-3 py-2 text-[12px] leading-5 text-slate-600">
                  Boards are drawn at the chosen page size, not scaled up from a fixed template. Very large grids get smaller type while
                  keeping the board inside the printable margin.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Print preview</span>
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <button
                  type="button"
                  onClick={() => setPageIndex((current) => Math.max(0, current - 1))}
                  disabled={pageIndex <= 0}
                  className="rounded-md border border-slate-200 p-1 disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-14 text-center">
                  Page {pages.length ? Math.min(pageIndex + 1, pages.length) : 0} / {pages.length}
                </span>
                <button
                  type="button"
                  onClick={() => setPageIndex((current) => Math.min(pages.length - 1, current + 1))}
                  disabled={pageIndex >= pages.length - 1}
                  className="rounded-md border border-slate-200 p-1 disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mx-auto max-w-[430px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {sheet ? (
                <BoardPageArt page={sheet} design={design} />
              ) : (
                <div className="grid min-h-40 place-items-center p-6 text-center text-[12px] text-slate-400">Adjust the board to see a preview.</div>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                {PAGE_PRESETS.find((preset) => preset.id === design.pagePreset)?.label}
                {design.landscape ? " · landscape" : ""}
              </span>
              <span>{pages.length ? "Print-ready page" : "No pages yet"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
