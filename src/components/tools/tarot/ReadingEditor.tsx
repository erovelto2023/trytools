"use client";

import { useState } from "react";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  Copy,
  Download,
  Plus,
  Printer,
  Sparkles,
  Trash2,
} from "lucide-react";
import { downloadReadingPdf, printReading } from "@/lib/tarot/print";
import {
  BUILTIN_SPREADS,
  CARD_NAMES,
  ORIENTATIONS,
  newPosition,
  newReflection,
  orientationLabel,
  positionsFromSpread,
  type CardPosition,
  type Orientation,
  type Reading,
  type Spread,
} from "@/lib/tarot/model";

function splitList(value: string): string[] {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))].slice(0, 20);
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">{children}</span>
  );
}

export function ReadingEditor({
  reading,
  spreads,
  savedLabel,
  onPatch,
  onBack,
  onSave,
  onDuplicate,
  onArchive,
  onDelete,
  onSaveSpread,
}: {
  reading: Reading;
  spreads: Spread[];
  savedLabel: string;
  onPatch: (patch: Partial<Reading>) => void;
  onBack: () => void;
  onSave: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onSaveSpread: (name: string) => void;
}) {
  const [spreadDraft, setSpreadDraft] = useState("");
  const [spreadNotice, setSpreadNotice] = useState("");
  const allSpreads = [...BUILTIN_SPREADS, ...spreads];

  function patchPosition(id: string, patch: Partial<CardPosition>) {
    onPatch({
      positions: reading.positions.map((position) =>
        position.id === id ? { ...position, ...patch } : position
      ),
    });
  }

  function movePosition(id: string, direction: -1 | 1) {
    const index = reading.positions.findIndex((position) => position.id === id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= reading.positions.length) return;
    const positions = [...reading.positions];
    [positions[index], positions[next]] = [positions[next], positions[index]];
    onPatch({ positions });
  }

  function chooseSpread(id: string) {
    const spread = allSpreads.find((item) => item.id === id);
    if (!spread) return;
    const hasContent = reading.positions.some(
      (position) => position.cardName.trim() || position.interpretation.trim()
    );
    if (hasContent && !window.confirm("Replace the positions and cards in this reading with this spread?")) {
      return;
    }
    onPatch({
      spreadId: spread.id,
      spreadName: spread.name,
      positions: positionsFromSpread(spread),
    });
  }

  function saveSpread() {
    const name = spreadDraft.trim();
    if (!name) {
      setSpreadNotice("Give the spread a name first.");
      return;
    }
    onSaveSpread(name);
    setSpreadDraft("");
    setSpreadNotice("Spread saved. You can use it for a new reading.");
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="btn-ghost h-8 px-2 text-xs">
          <ChevronLeft className="h-3.5 w-3.5" /> Journal
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span aria-live="polite" className="text-[11.5px] text-slate-400">
            {savedLabel}
          </span>
          <button type="button" onClick={onSave} className="btn-primary h-8 px-3 text-[11.5px]">
            Save reading
          </button>
          <button type="button" onClick={onDuplicate} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          <button type="button" onClick={onArchive} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Archive className="h-3.5 w-3.5" /> {reading.archived ? "Unarchive" : "Archive"}
          </button>
          <button
            type="button"
            onClick={() => printReading(reading)}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={() => void downloadReadingPdf(reading)}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Download className="h-3.5 w-3.5" /> Save PDF
          </button>
          <button type="button" onClick={onDelete} className="btn-ghost h-8 px-2 text-[11.5px] text-rose-700">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      </div>

      <section className="card mt-3 p-5">
        <label className="block">
          <Label>Question or theme (optional)</Label>
          <input
            value={reading.questionOrTheme}
            onChange={(event) => onPatch({ questionOrTheme: event.target.value.slice(0, 2000) })}
            placeholder="Open reflection"
            className="field mt-1 h-10 w-full text-[13px]"
          />
        </label>
        <p className="mt-1 text-[11px] leading-4 text-slate-400">
          Write only what you want saved. This saves to your account.
        </p>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <Label>Date and time</Label>
            <input
              type="datetime-local"
              value={reading.dateTime}
              onChange={(event) => onPatch({ dateTime: event.target.value })}
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
          <label className="block">
            <Label>Deck (optional)</Label>
            <input
              value={reading.deckName}
              onChange={(event) => onPatch({ deckName: event.target.value.slice(0, 200) })}
              placeholder="Your deck name"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
          <label className="block">
            <Label>Follow-up date (optional)</Label>
            <input
              type="date"
              value={reading.followUpDate}
              onChange={(event) => onPatch({ followUpDate: event.target.value })}
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
          <label className="block">
            <Label>Tags</Label>
            <input
              value={reading.tags.join(", ")}
              onChange={(event) => onPatch({ tags: splitList(event.target.value) })}
              placeholder="Comma separated"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
        </div>

        <label className="mt-3 block">
          <Label>Context or intention (optional)</Label>
          <textarea
            value={reading.context}
            onChange={(event) => onPatch({ context: event.target.value.slice(0, 8000) })}
            rows={2}
            className="field mt-1 w-full"
          />
        </label>
      </section>

      <section className="card mt-3 p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <label className="block min-w-56 flex-1">
            <Label>Spread</Label>
            <select
              value={allSpreads.some((spread) => spread.id === reading.spreadId) ? reading.spreadId : ""}
              onChange={(event) => chooseSpread(event.target.value)}
              className="field mt-1 h-9 w-full text-[12px]"
            >
              {reading.spreadId === "" || !allSpreads.some((spread) => spread.id === reading.spreadId) ? (
                <option value="">Custom spread</option>
              ) : null}
              {allSpreads.map((spread) => (
                <option key={spread.id} value={spread.id}>
                  {spread.name}
                  {spread.builtIn ? "" : " (my spread)"}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => onPatch({ positions: [...reading.positions, newPosition()] })}
            className="btn-secondary h-9 px-3 text-[11.5px]"
          >
            <Plus className="h-3.5 w-3.5" /> Add position
          </button>
        </div>
        <datalist id="tarot-card-names">
          {CARD_NAMES.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <p className="mt-1 text-[11px] leading-4 text-slate-500">
          {allSpreads.find((spread) => spread.id === reading.spreadId)?.description ??
            "Positions you build for this reading."}{" "}
          Card names are text only. No meanings or images come from this tool.
        </p>

        {reading.positions.map((position, index) => (
          <div key={position.id} className="mt-4 rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                Position {index + 1}
              </span>
              <input
                value={position.positionName}
                onChange={(event) => patchPosition(position.id, { positionName: event.target.value.slice(0, 200) })}
                aria-label={`Position ${index + 1} name`}
                placeholder="Position name"
                className="field h-8 min-w-0 flex-1 text-[12px] font-medium"
              />
              <button
                type="button"
                onClick={() => movePosition(position.id, -1)}
                disabled={index === 0}
                aria-label="Move position up"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => movePosition(position.id, 1)}
                disabled={index === reading.positions.length - 1}
                aria-label="Move position down"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onPatch({ positions: reading.positions.filter((item) => item.id !== position.id) })
                }
                aria-label="Remove position"
                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <input
              value={position.positionPrompt}
              onChange={(event) => patchPosition(position.id, { positionPrompt: event.target.value.slice(0, 500) })}
              aria-label={`Position ${index + 1} prompt`}
              placeholder="Optional prompt for this position"
              className="field mt-2 h-8 w-full text-[11.5px]"
            />

            <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <label className="block">
                <Label>Card</Label>
                <input
                  value={position.cardName}
                  onChange={(event) => patchPosition(position.id, { cardName: event.target.value.slice(0, 200) })}
                  list="tarot-card-names"
                  aria-label={`Position ${index + 1} card`}
                  placeholder="Card name"
                  className="field mt-1 h-9 w-full text-[12px]"
                />
              </label>
              <label className="block">
                <Label>Orientation</Label>
                <select
                  value={position.orientation}
                  onChange={(event) =>
                    patchPosition(position.id, { orientation: event.target.value as Orientation })
                  }
                  aria-label={`Position ${index + 1} orientation`}
                  className="field mt-1 h-9 w-full text-[12px]"
                >
                  {ORIENTATIONS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <Label>Keywords</Label>
                <input
                  value={position.keywords.join(", ")}
                  onChange={(event) => patchPosition(position.id, { keywords: splitList(event.target.value) })}
                  aria-label={`Position ${index + 1} keywords`}
                  placeholder="Your words"
                  className="field mt-1 h-9 w-full text-[12px]"
                />
              </label>
            </div>

            {position.orientation === "custom" ? (
              <input
                value={position.orientationNote}
                onChange={(event) =>
                  patchPosition(position.id, { orientationNote: event.target.value.slice(0, 200) })
                }
                aria-label={`Position ${index + 1} custom orientation`}
                placeholder="Your orientation convention"
                className="field mt-2 h-8 w-full text-[11.5px]"
              />
            ) : null}

            <label className="mt-2 block">
              <Label>My interpretation</Label>
              <textarea
                value={position.interpretation}
                onChange={(event) =>
                  patchPosition(position.id, { interpretation: event.target.value.slice(0, 200_000) })
                }
                rows={3}
                aria-label={`Position ${index + 1} interpretation`}
                placeholder="What this card means to me here."
                className="field mt-1 w-full"
              />
            </label>

            <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50/60 p-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                  Reference meaning (not my words)
                </p>
              </div>
              <textarea
                value={position.referenceMeaning}
                onChange={(event) =>
                  patchPosition(position.id, { referenceMeaning: event.target.value.slice(0, 20_000) })
                }
                rows={2}
                aria-label={`Position ${index + 1} reference meaning`}
                placeholder="Optional guidebook or reference note. Keep quotations short."
                className="field mt-1 w-full text-[12px]"
              />
              <input
                value={position.referenceSource}
                onChange={(event) =>
                  patchPosition(position.id, { referenceSource: event.target.value.slice(0, 500) })
                }
                aria-label={`Position ${index + 1} reference source`}
                placeholder="Source: book, author, page or URL"
                className="field mt-1 h-8 w-full text-[11.5px]"
              />
            </div>
          </div>
        ))}

        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
          <label className="block min-w-48 flex-1">
            <Label>Save these positions as a spread</Label>
            <input
              value={spreadDraft}
              onChange={(event) => setSpreadDraft(event.target.value.slice(0, 200))}
              placeholder="Spread name"
              className="field mt-1 h-8 w-full text-[12px]"
            />
          </label>
          <button type="button" onClick={saveSpread} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Sparkles className="h-3.5 w-3.5" /> Save as spread
          </button>
          {spreadNotice ? (
            <p role="status" className="text-[11px] text-slate-500">
              {spreadNotice}
            </p>
          ) : null}
        </div>
      </section>

      <section className="card mt-3 p-5">
        <label className="block">
          <Label>Overall reflection</Label>
          <textarea
            value={reading.overallInterpretation}
            onChange={(event) =>
              onPatch({ overallInterpretation: event.target.value.slice(0, 200_000) })
            }
            rows={4}
            placeholder="What stands out across the whole reading?"
            className="field mt-1 w-full"
          />
        </label>
      </section>

      <section className="card mt-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-[13px] font-semibold text-slate-800">Later reflections</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Keep this separate from the original entry. These prompts are optional.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onPatch({ reflections: [...reading.reflections, newReflection()] })}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Plus className="h-3.5 w-3.5" /> Add reflection
          </button>
        </div>

        {reading.reflections.length === 0 ? (
          <p className="mt-2 text-[11.5px] text-slate-400">
            No reflection yet. Return when you want to look at this reading again.
          </p>
        ) : null}

        {reading.reflections.map((reflection) => (
          <div key={reflection.id} className="mt-3 rounded-xl border border-slate-200 p-3">
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={reflection.date}
                onChange={(event) =>
                  onPatch({
                    reflections: reading.reflections.map((item) =>
                      item.id === reflection.id ? { ...item, date: event.target.value } : item
                    ),
                  })
                }
                aria-label="Reflection date"
                className="field h-8 w-40 text-[11.5px]"
              />
              <button
                type="button"
                onClick={() =>
                  onPatch({ reflections: reading.reflections.filter((item) => item.id !== reflection.id) })
                }
                aria-label="Remove reflection"
                className="ml-auto rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <textarea
              value={reflection.text}
              onChange={(event) =>
                onPatch({
                  reflections: reading.reflections.map((item) =>
                    item.id === reflection.id
                      ? { ...item, text: event.target.value.slice(0, 200_000) }
                      : item
                  ),
                })
              }
              rows={3}
              aria-label="Reflection text"
              placeholder="What do you notice about the reading now? What still feels useful?"
              className="field mt-2 w-full"
            />
            <input
              value={reflection.action}
              onChange={(event) =>
                onPatch({
                  reflections: reading.reflections.map((item) =>
                    item.id === reflection.id ? { ...item, action: event.target.value.slice(0, 4000) } : item
                  ),
                })
              }
              aria-label="Practical action"
              placeholder="Practical choice or action (optional)"
              className="field mt-2 h-8 w-full text-[11.5px]"
            />
          </div>
        ))}
      </section>

      <p className="mt-3 text-[11px] leading-5 text-slate-400">
        Cards: {reading.positions.filter((position) => position.cardName.trim()).length} of{" "}
        {reading.positions.length} recorded ·{" "}
        {orientationLabel("upright")} and {orientationLabel("reversed")} are your choices.
      </p>
    </div>
  );
}
