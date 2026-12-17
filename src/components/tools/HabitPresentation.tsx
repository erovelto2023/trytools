"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Layers, Loader2 } from "lucide-react";
import { HABITS, HABIT_GROUPS } from "@/lib/habits/habits";
import {
  DEFAULT_HABIT_IDS,
  buildHabitDeck,
  deckOutline,
  presentationFileName,
} from "@/lib/habits/presentation";
import { THEMES } from "@/lib/slides/types";
import { buildPptx } from "@/lib/slides/pptx";
import { AUTHOR_BOOK_URL } from "./AuthorBook";
import { DownloadLink, ErrorNote, Hint, Input, Select, ToolPanel } from "./ui";
import { formatBytes } from "./ImageTools";

const sectionTitle = "text-[11px] font-semibold tracking-wider text-slate-500 uppercase";

export function HabitPresentation() {
  const [title, setTitle] = useState("Bad Eating Habits");
  const [subtitle, setSubtitle] = useState("A short guide to better everyday food choices");
  const [presenter, setPresenter] = useState("");
  const [themeId, setThemeId] = useState<string>(THEMES[0].id);
  const [selected, setSelected] = useState<string[]>(() => [...DEFAULT_HABIT_IDS]);
  const [result, setResult] = useState<{ url: string; size: number; name: string; slides: number } | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const resultRef = useRef("");

  /* The deck follows the chosen habits in list order. */
  const habitIds = useMemo(
    () => HABITS.filter((habit) => selected.includes(habit.id)).map((habit) => habit.id),
    [selected]
  );

  const deck = useMemo(
    () =>
      buildHabitDeck({
        title,
        subtitle,
        presenter,
        themeId,
        habitIds,
        bookUrl: AUTHOR_BOOK_URL,
      }),
    [title, subtitle, presenter, themeId, habitIds]
  );

  const outline = useMemo(() => deckOutline(deck), [deck]);

  /* Any change makes the old file out of date. */
  useEffect(() => {
    if (!resultRef.current) return;
    URL.revokeObjectURL(resultRef.current);
    resultRef.current = "";
    setResult(null);
  }, [title, subtitle, presenter, themeId, habitIds]);

  useEffect(() => {
    return () => {
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    };
  }, []);

  function toggleHabit(id: string) {
    setSelected((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]
    );
  }

  async function createSlides() {
    if (busy) return;
    if (!habitIds.length) {
      setError("Pick at least one habit to include.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const blob = await buildPptx(deck);
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      const url = URL.createObjectURL(blob);
      resultRef.current = url;
      setResult({
        url,
        size: blob.size,
        name: presentationFileName(title),
        slides: deck.slides.length,
      });
    } catch (caught) {
      setError(
        (caught as Error).message
          ? `Could not make the slides. ${(caught as Error).message}`
          : "Could not make the slides. Try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ---------------- Controls ---------------- */}
        <div className="grid content-start gap-5">
          <section className="grid content-start gap-3 rounded-xl border border-slate-200 p-4">
            <h3 className={sectionTitle}>Deck details</h3>
            <Input
              label="Presentation title"
              aria-label="Presentation title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Bad Eating Habits"
            />
            <Input
              label="Subtitle"
              aria-label="Subtitle"
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              placeholder="A short guide to better everyday food choices"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Presenter name (optional)"
                aria-label="Presenter name"
                value={presenter}
                onChange={(event) => setPresenter(event.target.value)}
                placeholder="Your name"
              />
              <Select
                label="Theme"
                aria-label="Theme"
                value={themeId}
                onChange={(event) => setThemeId(event.target.value)}
                options={THEMES.map((theme) => ({ value: theme.id, label: theme.label }))}
              />
            </div>
          </section>

          <section className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={sectionTitle}>
                Habits to include ({habitIds.length} of {HABITS.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(HABITS.map((habit) => habit.id))}
                  className="btn-secondary !px-2.5 !py-1 text-[11.5px]"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => setSelected([])}
                  className="btn-secondary !px-2.5 !py-1 text-[11.5px]"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="grid max-h-72 gap-3 overflow-y-auto rounded-xl border border-slate-200 p-3.5">
              {HABIT_GROUPS.map((group) => {
                const groupHabits = HABITS.filter((habit) => habit.group === group.id);
                if (!groupHabits.length) return null;
                return (
                  <div key={group.id} className="grid gap-1.5">
                    <p className="text-[11px] font-semibold text-slate-500">{group.label}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {groupHabits.map((habit) => {
                        const checked = selected.includes(habit.id);
                        return (
                          <label
                            key={habit.id}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] transition ${
                              checked
                                ? "border-brand-300 bg-brand-50 text-slate-900"
                                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="h-3.5 w-3.5 accent-brand-600"
                              aria-label={habit.title}
                              checked={checked}
                              onChange={() => toggleHabit(habit.id)}
                            />
                            {habit.title}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* ---------------- Outline and export ---------------- */}
        <div className="grid content-start gap-4 lg:sticky lg:top-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[12.5px] text-slate-600">
              {deck.slides.length} slides: a title slide, an intro slide, one slide for each
              chosen habit and a closing slide.
            </p>
            {error && (
              <div className="mt-3">
                <ErrorNote message={error} />
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void createSlides()}
                disabled={busy}
                className="btn-primary"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
                {busy ? "Making the slides…" : "Create slides"}
              </button>
              {result && (
                <DownloadLink href={result.url} filename={result.name} label="Download slides (.pptx)" />
              )}
            </div>
            {result && (
              <p className="mt-2 text-[11.5px] text-slate-500">
                {result.name} · {result.slides} slides · {formatBytes(result.size)}
              </p>
            )}
            <div className="mt-2">
              <Hint>
                Nothing is uploaded. The file is built on your device and opens in PowerPoint, Google
                Slides or Keynote. General information only. Not medical advice.
              </Hint>
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Slide outline
            </p>
            <ol className="grid max-h-80 gap-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 text-[12px] text-slate-700">
              {outline.map((heading, index) => (
                <li key={index} className="flex gap-2">
                  <span className="w-4 shrink-0 text-right text-slate-400">{index + 1}.</span>
                  <span className="min-w-0 break-words">{heading}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

export default HabitPresentation;
