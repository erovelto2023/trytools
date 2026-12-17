"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, LayoutGrid } from "lucide-react";
import { GOOD_HABITS, HABITS, HABIT_GROUPS, habitById } from "@/lib/habits/habits";
import { AUTHOR_BOOK_URL } from "./AuthorBook";
import { DownloadLink, ErrorNote, Hint, Input, Segmented, Select, Toggle, ToolPanel } from "./ui";
import { formatBytes } from "./ImageTools";

const sectionTitle = "text-[11px] font-semibold tracking-wider text-slate-500 uppercase";

type Palette = { id: string; label: string; band: string; accent: string; soft: string };
type PageSize = { id: string; label: string; w: number; h: number };
type PosterItem = { id: string; title: string; detail?: string; fix?: string; swaps?: string[] };

const PALETTES: Palette[] = [
  { id: "ocean", label: "Ocean blue", band: "#1d4ed8", accent: "#1e40af", soft: "#eff6ff" },
  { id: "sunset", label: "Warm sunset", band: "#c2410c", accent: "#9a3412", soft: "#fff7ed" },
  { id: "forest", label: "Forest green", band: "#15803d", accent: "#166534", soft: "#f0fdf4" },
  { id: "berry", label: "Berry red", band: "#be123c", accent: "#9f1239", soft: "#fff1f2" },
  { id: "slate", label: "Slate grey", band: "#1e293b", accent: "#0f172a", soft: "#f1f5f9" },
];

const SIZES: PageSize[] = [
  { id: "a4p", label: "A4 portrait", w: 210, h: 297 },
  { id: "a4l", label: "A4 landscape", w: 297, h: 210 },
  { id: "letterp", label: "Letter portrait", w: 215.9, h: 279.4 },
  { id: "square", label: "Square", w: 210, h: 210 },
];

const PRESETS = [
  { value: "ten", label: "10 Bad Habits to Break" },
  { value: "swaps", label: "Swap This for That" },
  { value: "good", label: "Good Habits for a Healthy Day" },
  { value: "custom", label: "Custom habits" },
];

/** Default "10 Bad Habits to Break" set, spread across groups. */
const TEN_IDS = [
  "sugary-drinks",
  "skipping-breakfast",
  "eating-too-fast",
  "big-portions",
  "no-vegetables",
  "constant-snacking",
  "sweets-after-every-meal",
  "late-night-snacking",
  "eating-when-bored",
  "eating-in-front-of-the-tv",
];

/** "Swap This for That" set: habits with clear swaps. */
const SWAP_IDS = [
  "sugary-drinks",
  "juice-instead-of-fruit",
  "chips-and-crisps",
  "sweets-after-every-meal",
  "fast-food",
  "late-night-snacking",
  "eating-at-the-desk",
  "training-empty",
];

function rgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

const INK = rgb("#0f172a");
const BODY = rgb("#475569");
const MUTED = rgb("#64748b");

type PosterPdfArgs = {
  title: string;
  subtitle: string;
  palette: Palette;
  pageSize: PageSize;
  items: PosterItem[];
  showFix: boolean;
  showSwaps: boolean;
  columns: 1 | 2;
  bookUrl: string;
};

type CardBlock = {
  lines: string[];
  size: number;
  lh: number;
  bold: boolean;
  color: [number, number, number];
};

type Measured = { blocks: CardBlock[]; height: number; gap: number };

/** Builds the printable poster PDF on the device. */
async function buildPosterPdf(args: PosterPdfArgs): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const { palette, pageSize, items, showFix, showSwaps, columns, bookUrl } = args;
  const size = SIZES.find((item) => item.id === pageSize.id) ?? pageSize;
  const doc = new jsPDF({
    orientation: size.w > size.h ? "landscape" : "portrait",
    unit: "mm",
    format: [Math.min(size.w, size.h), Math.max(size.w, size.h)],
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = pageW > 240 ? 15 : 13;
  const title = args.title.trim() || "Untitled poster";
  const subtitle = args.subtitle.trim();
  const accent = rgb(palette.accent);

  const colGap = 6;
  const itemGap = 3;
  const pad = 3;
  const colW = (pageW - margin * 2 - colGap * (columns - 1)) / columns;
  const innerW = colW - pad * 2;
  const footerSpace = 15;
  const yMax = pageH - footerSpace;

  function bandInfo(compact: boolean) {
    const textW = pageW - margin * 2;
    const titleSize = compact ? 13 : pageW > 240 ? 25 : 23;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(titleSize);
    const titleLines = doc.splitTextToSize(title, textW) as string[];
    const titleLineH = titleSize * 0.46;
    let subLines: string[] = [];
    const subSize = compact ? 9 : 11.5;
    if (subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(subSize);
      subLines = doc.splitTextToSize(subtitle, textW) as string[];
    }
    const subLineH = subSize * 0.46;
    const contentH =
      titleLines.length * titleLineH + (subLines.length ? 2 + subLines.length * subLineH : 0);
    const padY = compact ? 5 : 10;
    const bandH = Math.max(compact ? 17 : 34, contentH + padY * 2);
    return { compact, titleSize, titleLines, titleLineH, subLines, subSize, subLineH, bandH };
  }

  function drawBand(info: ReturnType<typeof bandInfo>) {
    doc.setFillColor(...rgb(palette.band));
    doc.rect(0, 0, pageW, info.bandH, "F");
    doc.setTextColor(255, 255, 255);
    let y = info.compact ? 5 : 10;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(info.titleSize);
    for (const line of info.titleLines) {
      doc.text(line, margin, y, { baseline: "top" });
      y += info.titleLineH;
    }
    if (info.subLines.length) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(info.subSize);
      y += 2;
      for (const line of info.subLines) {
        doc.text(line, margin, y, { baseline: "top" });
        y += info.subLineH;
      }
    }
  }

  function measure(item: PosterItem, index: number, scale: number): Measured {
    const raw: {
      text: string;
      size: number;
      lh: number;
      bold: boolean;
      color: [number, number, number];
    }[] = [];
    raw.push({
      text: `${index + 1}. ${item.title}`,
      size: 11.5 * scale,
      lh: 5 * scale,
      bold: true,
      color: INK,
    });
    if (item.detail) {
      raw.push({
        text: item.detail,
        size: 8.5 * scale,
        lh: 3.85 * scale,
        bold: false,
        color: BODY,
      });
    }
    if (showFix && item.fix) {
      raw.push({
        text: `Fix: ${item.fix}`,
        size: 8.5 * scale,
        lh: 3.85 * scale,
        bold: true,
        color: accent,
      });
    }
    if (showSwaps && item.swaps?.length) {
      raw.push({
        text: `Swaps: ${item.swaps.join(" · ")}`,
        size: 8.5 * scale,
        lh: 3.85 * scale,
        bold: false,
        color: BODY,
      });
    }

    const blocks: CardBlock[] = raw.map((block) => {
      doc.setFont("helvetica", block.bold ? "bold" : "normal");
      doc.setFontSize(block.size);
      return { ...block, lines: doc.splitTextToSize(block.text, innerW) as string[] };
    });

    const gap = 1.4 * scale;
    let height = pad * 2;
    blocks.forEach((block, i) => {
      height += block.lines.length * block.lh;
      if (i < blocks.length - 1) height += gap;
    });
    return { blocks, height, gap };
  }

  const longBand = bandInfo(false);
  const shortBand = bandInfo(true);
  const topY = longBand.bandH + 7;

  function colX(column: number): number {
    return margin + column * (colW + colGap);
  }

  /* Count pages with the first-page top, which is the tighter case. */
  function countPages(measures: Measured[]): number {
    let colY: number[] = Array.from({ length: columns }, () => topY);
    let currentCol = 0;
    let pages = 1;
    for (const item of measures) {
      let placed = false;
      for (let c = currentCol; c < columns; c++) {
        if (colY[c] + item.height <= yMax) {
          colY[c] += item.height + itemGap;
          currentCol = c;
          placed = true;
          break;
        }
      }
      if (!placed) {
        pages += 1;
        colY = Array.from({ length: columns }, () => topY);
        currentCol = 0;
        colY[0] += item.height + itemGap;
      }
    }
    return pages;
  }

  /* Shrink the text a little until the poster fits one page, if it can. */
  const scales = [1, 0.94, 0.88, 0.82, 0.76];
  let measures: Measured[] = [];
  for (const scale of scales) {
    measures = items.map((item, index) => measure(item, index, scale));
    if (countPages(measures) === 1) break;
  }

  function drawCard(card: Measured, x: number, y: number) {
    doc.setFillColor(...rgb(palette.soft));
    doc.roundedRect(x, y, colW, card.height, 2, 2, "F");
    let cy = y + pad;
    card.blocks.forEach((block, i) => {
      doc.setFont("helvetica", block.bold ? "bold" : "normal");
      doc.setFontSize(block.size);
      doc.setTextColor(...block.color);
      for (const line of block.lines) {
        doc.text(line, x + pad, cy, { baseline: "top" });
        cy += block.lh;
      }
      if (i < card.blocks.length - 1) cy += card.gap;
    });
  }

  drawBand(longBand);
  let colY: number[] = Array.from({ length: columns }, () => topY);
  let currentCol = 0;

  items.forEach((_, index) => {
    const card = measures[index];
    let placed = false;
    for (let c = currentCol; c < columns; c++) {
      if (colY[c] + card.height <= yMax) {
        drawCard(card, colX(c), colY[c]);
        colY[c] += card.height + itemGap;
        currentCol = c;
        placed = true;
        break;
      }
    }
    if (!placed) {
      doc.addPage();
      drawBand(shortBand);
      colY = Array.from({ length: columns }, () => shortBand.bandH + 5);
      currentCol = 0;
      drawCard(card, colX(0), colY[0]);
      colY[0] += card.height + itemGap;
    }
  });

  /* Footer on every page: disclaimer, book link and page number. */
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page);
    const fy = pageH - 9.5;
    doc.setDrawColor(...rgb(palette.band));
    doc.setLineWidth(0.4);
    doc.line(margin, fy - 3.5, pageW - margin, fy - 3.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("General information only. Not medical advice.", margin, fy, { baseline: "top" });
    const bookText = `More in the book: ${bookUrl}`;
    const bookW = doc.getTextWidth(bookText);
    doc.text(bookText, pageW - margin - bookW, fy, { baseline: "top" });
    if (total > 1) {
      doc.setFontSize(7.5);
      doc.text(`Page ${page} of ${total}`, pageW / 2, fy + 4, { align: "center", baseline: "top" });
    }
  }

  return doc.output("blob");
}

export function HabitPoster() {
  const [title, setTitle] = useState("Bad Eating Habits to Break");
  const [subtitle, setSubtitle] = useState("Small swaps that make a big difference");
  const [preset, setPreset] = useState("ten");
  const [selectedHabits, setSelectedHabits] = useState<string[]>(() => [...TEN_IDS]);
  const [selectedGood, setSelectedGood] = useState<string[]>(() => [...GOOD_HABITS]);
  const [paletteId, setPaletteId] = useState(PALETTES[0].id);
  const [sizeId, setSizeId] = useState(SIZES[0].id);
  const [showFix, setShowFix] = useState(true);
  const [showSwaps, setShowSwaps] = useState(true);
  const [result, setResult] = useState<{ url: string; size: number; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const resultRef = useRef("");

  const goodMode = preset === "good";
  const palette = PALETTES.find((item) => item.id === paletteId) ?? PALETTES[0];
  const pageSize = SIZES.find((item) => item.id === sizeId) ?? SIZES[0];

  const items: PosterItem[] = useMemo(() => {
    if (goodMode) {
      return GOOD_HABITS.filter((good) => selectedGood.includes(good)).map((good) => ({
        id: good,
        title: good,
      }));
    }
    return HABITS.filter((habit) => selectedHabits.includes(habit.id)).flatMap((habit) => {
      const full = habitById(habit.id);
      return full
        ? [
            {
              id: full.id,
              title: full.title,
              detail: full.why,
              fix: full.fix,
              swaps: full.swaps,
            },
          ]
        : [];
    });
  }, [goodMode, selectedGood, selectedHabits]);

  const columns: 1 | 2 = items.length >= 7 ? 2 : 1;

  /* Any change makes the old PDF out of date. */
  useEffect(() => {
    if (!resultRef.current) return;
    URL.revokeObjectURL(resultRef.current);
    resultRef.current = "";
    setResult(null);
  }, [title, subtitle, preset, selectedHabits, selectedGood, paletteId, sizeId, showFix, showSwaps]);

  useEffect(() => {
    return () => {
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    };
  }, []);

  function applyPreset(next: string) {
    setPreset(next);
    if (next === "ten") {
      setSelectedHabits([...TEN_IDS]);
      setShowFix(true);
      setShowSwaps(true);
    } else if (next === "swaps") {
      setSelectedHabits([...SWAP_IDS]);
      setShowFix(false);
      setShowSwaps(true);
    } else if (next === "good") {
      setSelectedGood([...GOOD_HABITS]);
    }
  }

  function toggleHabit(id: string) {
    setSelectedHabits((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]
    );
  }

  function toggleGood(value: string) {
    setSelectedGood((previous) =>
      previous.includes(value) ? previous.filter((item) => item !== value) : [...previous, value]
    );
  }

  async function createPoster() {
    if (busy) return;
    if (!items.length) {
      setError(goodMode ? "Pick at least one good habit." : "Pick at least one habit to show.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const blob = await buildPosterPdf({
        title,
        subtitle,
        palette,
        pageSize,
        items,
        showFix: goodMode ? false : showFix,
        showSwaps: goodMode ? false : showSwaps,
        columns,
        bookUrl: AUTHOR_BOOK_URL,
      });
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      const url = URL.createObjectURL(blob);
      resultRef.current = url;
      setResult({
        url,
        size: blob.size,
        name: `eating-habits-poster-${pageSize.id}.pdf`,
      });
    } catch (caught) {
      setError(
        (caught as Error).message
          ? `Could not make the poster. ${(caught as Error).message}`
          : "Could not make the poster. Try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* ---------------- Controls ---------------- */}
        <div className="grid content-start gap-4">
          <Input
            label="Poster title"
            aria-label="Poster title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Bad Eating Habits to Break"
          />
          <Input
            label="Subtitle"
            aria-label="Poster subtitle"
            value={subtitle}
            onChange={(event) => setSubtitle(event.target.value)}
            placeholder="Small swaps that make a big difference"
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Select
              label="Poster preset"
              aria-label="Poster preset"
              value={preset}
              onChange={(event) => applyPreset(event.target.value)}
              options={PRESETS}
            />
            <Select
              label="Colour theme"
              aria-label="Colour theme"
              value={paletteId}
              onChange={(event) => setPaletteId(event.target.value)}
              options={PALETTES.map((item) => ({ value: item.id, label: item.label }))}
            />
          </div>
          <div>
            <label className="label">Page size</label>
            <Segmented
              options={SIZES.map((item) => ({ value: item.id, label: item.label }))}
              value={sizeId}
              onChange={setSizeId}
            />
          </div>
          {!goodMode && (
            <div className="grid gap-2">
              <Toggle label="Show the fix" checked={showFix} onChange={setShowFix} />
              <Toggle label="Show the swaps" checked={showSwaps} onChange={setShowSwaps} />
            </div>
          )}

          <section className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={sectionTitle}>
                {goodMode ? "Good habits to show" : "Habits to show"} ({items.length})
              </h3>
              {!goodMode && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedHabits(HABITS.map((habit) => habit.id))}
                    className="btn-secondary !px-2.5 !py-1 text-[11.5px]"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedHabits([])}
                    className="btn-secondary !px-2.5 !py-1 text-[11.5px]"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
            <div className="grid max-h-64 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-3">
              {goodMode
                ? GOOD_HABITS.map((good) => (
                    <label
                      key={good}
                      className="flex cursor-pointer items-center gap-2 text-[12px] text-slate-700"
                    >
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-brand-600"
                        aria-label={good}
                        checked={selectedGood.includes(good)}
                        onChange={() => toggleGood(good)}
                      />
                      {good}
                    </label>
                  ))
                : HABIT_GROUPS.map((group) => {
                    const groupHabits = HABITS.filter((habit) => habit.group === group.id);
                    if (!groupHabits.length) return null;
                    return (
                      <div key={group.id} className="grid gap-1">
                        <p className="text-[11px] font-semibold text-slate-500">{group.label}</p>
                        {groupHabits.map((habit) => (
                          <label
                            key={habit.id}
                            className="flex cursor-pointer items-center gap-2 text-[12px] text-slate-700"
                          >
                            <input
                              type="checkbox"
                              className="h-3.5 w-3.5 accent-brand-600"
                              aria-label={habit.title}
                              checked={selectedHabits.includes(habit.id)}
                              onChange={() => toggleHabit(habit.id)}
                            />
                            {habit.title}
                          </label>
                        ))}
                      </div>
                    );
                  })}
            </div>
          </section>
        </div>

        {/* ---------------- Export and preview ---------------- */}
        <div className="grid content-start gap-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[12.5px] text-slate-600">
              {items.length} {items.length === 1 ? "item" : "items"} on {pageSize.label},{" "}
              {columns === 1 ? "one column" : "two columns"}.
            </p>
            {error && (
              <div className="mt-3">
                <ErrorNote message={error} />
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void createPoster()}
                disabled={busy}
                className="btn-primary"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LayoutGrid className="h-4 w-4" />
                )}
                {busy ? "Making the poster…" : "Create poster"}
              </button>
              {result && (
                <DownloadLink href={result.url} filename={result.name} label="Download poster PDF" />
              )}
            </div>
            {result && (
              <p className="mt-2 text-[11.5px] text-slate-500">
                {result.name} · {formatBytes(result.size)}
              </p>
            )}
            <div className="mt-2">
              <Hint>
                Nothing is uploaded. The poster PDF is built on your device. General information only.
                Not medical advice.
              </Hint>
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Preview
            </p>
            <div
              className="mx-auto max-w-[560px] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
              aria-label="Poster preview"
            >
              <div style={{ background: palette.band }} className="px-4 py-3 text-white">
                <p className="text-[17px] leading-tight font-bold">
                  {title.trim() || "Untitled poster"}
                </p>
                {subtitle.trim() && (
                  <p className="mt-1 text-[10px] leading-snug opacity-90">{subtitle.trim()}</p>
                )}
              </div>
              <div
                className={`grid gap-2 p-3 ${columns === 2 ? "grid-cols-2" : "grid-cols-1"} ${
                  goodMode ? "items-start" : ""
                }`}
              >
                {items.map((item, index) => (
                  <div
                    key={item.id}
                    className="rounded-md px-2.5 py-1.5"
                    style={{ background: palette.soft }}
                  >
                    <p className="text-[9.5px] leading-tight font-semibold" style={{ color: palette.accent }}>
                      {index + 1}. <span className="text-slate-900">{item.title}</span>
                    </p>
                    {item.detail && (
                      <p className="mt-1 text-[8px] leading-snug text-slate-600">{item.detail}</p>
                    )}
                    {!goodMode && showFix && item.fix && (
                      <p
                        className="mt-1 text-[8px] leading-snug font-semibold"
                        style={{ color: palette.accent }}
                      >
                        Fix: {item.fix}
                      </p>
                    )}
                    {!goodMode && showSwaps && item.swaps && (
                      <p className="mt-1 text-[8px] leading-snug text-slate-600">
                        Swaps: {item.swaps.join(" · ")}
                      </p>
                    )}
                  </div>
                ))}
                {items.length === 0 && (
                  <p className="p-4 text-center text-[11.5px] text-slate-400">
                    Pick at least one item to see the poster.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 px-3 pb-3 text-[7px] leading-snug text-slate-500">
                <span>General information only. Not medical advice.</span>
                <span>More in the book: {AUTHOR_BOOK_URL}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

export default HabitPoster;
