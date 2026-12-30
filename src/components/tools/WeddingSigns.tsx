"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Loader2, Ticket } from "lucide-react";
import { ErrorNote, Hint, Input, Select, TextArea, Toggle, ToolPanel } from "./ui";
import CardSheetArt from "./cards/CardSheetArt";
import { defaultDesign } from "@/lib/word-search/presets";
import type { DesignSpec } from "@/lib/word-search/types";
import { downloadCardOpsPdf } from "@/lib/cards/pdf";
import { SIGN_PIECES, SIGN_SIZES, buildWeddingSigns, signSizeFor, type SignPiece, type SignSizeId } from "@/lib/cards/signs";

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

const PIECE_FILE: Record<SignPiece, string> = {
  tentPlaceCard: "place-cards",
  escortCard: "escort-cards",
  tableNumber: "table-numbers",
  welcomeSign: "welcome-sign",
};

const SAMPLE_GUESTS = [
  "Maya Chen | Table 4",
  "Daniel Rossi | Table 4",
  "Elena Park | Table 7",
  "Sam Okafor | Table 9",
].join("\n");

export function WeddingSignsMaker() {
  const [piece, setPiece] = useState<SignPiece>("tentPlaceCard");
  const [guests, setGuests] = useState(SAMPLE_GUESTS);
  const [tableFrom, setTableFrom] = useState("1");
  const [tableTo, setTableTo] = useState("12");
  const [signHeading, setSignHeading] = useState("Welcome");
  const [signNames, setSignNames] = useState("Maya & Daniel");
  const [signDate, setSignDate] = useState("Saturday, June 12, 2027");
  const [signDetails, setSignDetails] = useState("The Rosewood Garden\n123 Elm Street, Seattle");
  const [signSize, setSignSize] = useState<SignSizeId>("18x24");
  const [font, setFont] = useState<DesignSpec["font"]>("times");
  const [border, setBorder] = useState<"double" | "frame" | "none">("double");
  const [accent, setAccent] = useState("#8a5a2b");
  const [ink, setInk] = useState("#26211d");
  const [paper, setPaper] = useState<"letter" | "a4">("letter");
  const [cutMarks, setCutMarks] = useState(true);
  const [pageNumbers, setPageNumbers] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ message: string; kind: "ok" | "error" }>({ message: "", kind: "ok" });

  const design = useMemo<DesignSpec>(
    () => ({
      ...defaultDesign(),
      pagePreset: paper,
      font,
      border,
      titleColor: accent,
      gridColor: ink,
      borderColor: ink,
      background: "#ffffff",
      footerText: "",
      pageNumbers,
    }),
    [paper, font, border, accent, ink, pageNumbers]
  );

  const build = useMemo(
    () =>
      buildWeddingSigns({
        piece,
        guests,
        tableFrom: tableFrom.trim() === "" ? NaN : Number(tableFrom),
        tableTo: tableTo.trim() === "" ? NaN : Number(tableTo),
        signHeading,
        signNames,
        signDate,
        signDetails,
        signSize,
        design,
        cutMarks,
      }),
    [piece, guests, tableFrom, tableTo, signHeading, signNames, signDate, signDetails, signSize, design, cutMarks]
  );

  const pages = build.pages;
  const safeIndex = Math.min(Math.max(0, pageIndex), Math.max(0, pages.length - 1));
  const sheet = pages[safeIndex];
  const isSign = piece === "welcomeSign";

  function changePiece(next: SignPiece) {
    setPiece(next);
    setPageIndex(0);
    setStatus({ message: "", kind: "ok" });
  }

  async function download() {
    if (build.error || !pages.length) {
      setStatus({ message: build.error || "There is nothing to print yet.", kind: "error" });
      return;
    }
    setBusy(true);
    try {
      await downloadCardOpsPdf({
        pages,
        design,
        title: `Wedding ${PIECE_FILE[piece].replace(/-/g, " ")}`,
        fileName: `wedding-${PIECE_FILE[piece]}.pdf`,
      });
      setStatus({
        message: `PDF downloaded — ${pages.length} page${pages.length === 1 ? "" : "s"}.`,
        kind: "ok",
      });
    } catch (error) {
      setStatus({ message: error instanceof Error ? error.message : "Could not build the PDF.", kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <ToolPanel>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                Place Card, Table Number &amp; Welcome Sign Maker
              </h1>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
                Make print-ready tented place cards, flat escort cards, table numbers and welcome signs as a PDF. Everything
                stays in your browser.
              </p>
            </div>
          </div>
          <button type="button" onClick={() => void download()} disabled={busy} className="btn-primary">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download PDF
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-slate-500">
          {build.stats.map((stat) => (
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
              <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[12px] text-emerald-700">{status.message}</p>
            )}
          </div>
        ) : null}
      </ToolPanel>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
        <div className="card space-y-4 p-5">
          <Select
            label="What to make"
            value={piece}
            options={SIGN_PIECES.map((item) => ({ value: item.id, label: item.label }))}
            onChange={(event) => changePiece(event.target.value as SignPiece)}
          />

          {piece === "tentPlaceCard" || piece === "escortCard" ? (
            <div>
              <TextArea
                label="Names"
                rows={8}
                value={guests}
                onChange={(event) => setGuests(event.target.value)}
                placeholder={"Maya Chen | Table 4\nDaniel Rossi | Table 4\nElena Park"}
              />
              <div className="mt-1">
                <Hint>
                  One guest on each line. Add a table after a vertical bar, like Maya Chen | Table 4. Each name prints as
                  its own card.
                </Hint>
              </div>
            </div>
          ) : null}

          {piece === "tableNumber" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="First table"
                type="number"
                inputMode="numeric"
                min="1"
                max="200"
                value={tableFrom}
                onChange={(event) => setTableFrom(event.target.value)}
              />
              <Input
                label="Last table"
                type="number"
                inputMode="numeric"
                min="1"
                max="200"
                value={tableTo}
                onChange={(event) => setTableTo(event.target.value)}
              />
              <div className="sm:col-span-2">
                <Hint>Each table number prints as one folded tent with the same number on both sides.</Hint>
              </div>
            </div>
          ) : null}

          {isSign ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Heading" value={signHeading} onChange={(event) => setSignHeading(event.target.value)} placeholder="Welcome" />
                <Select
                  label="Sign size"
                  value={signSize}
                  options={SIGN_SIZES.map((size) => ({ value: size.id, label: size.label }))}
                  onChange={(event) => setSignSize(event.target.value as SignSizeId)}
                />
                <Input
                  label="Couple's names"
                  value={signNames}
                  onChange={(event) => setSignNames(event.target.value)}
                  placeholder="Maya & Daniel"
                />
                <Input label="Date line" value={signDate} onChange={(event) => setSignDate(event.target.value)} />
              </div>
              <div>
                <TextArea
                  label="Details"
                  rows={4}
                  value={signDetails}
                  onChange={(event) => setSignDetails(event.target.value)}
                  placeholder={"The Rosewood Garden\n123 Elm Street, Seattle"}
                />
                <div className="mt-1">
                  <Hint>Optional lines under the date, such as the venue, address or a welcome note. Up to six lines.</Hint>
                </div>
              </div>
            </>
          ) : null}

          <div>
            <p className="label">Style</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Font"
                value={font}
                options={[
                  { value: "times", label: "Serif (Times)" },
                  { value: "helvetica", label: "Sans (Helvetica)" },
                ]}
                onChange={(event) => setFont(event.target.value as DesignSpec["font"])}
              />
              <Select
                label="Border"
                value={border}
                options={[
                  { value: "double", label: "Double frame" },
                  { value: "frame", label: "Single frame" },
                  { value: "none", label: "No border" },
                ]}
                onChange={(event) => setBorder(event.target.value as "double" | "frame" | "none")}
              />
              <ColorField label="Accent colour" value={accent} onChange={setAccent} />
              <ColorField label="Ink colour" value={ink} onChange={setInk} />
              {!isSign ? (
                <Select
                  label="Paper"
                  value={paper}
                  options={[
                    { value: "letter", label: 'Letter (8.5" × 11")' },
                    { value: "a4", label: "A4 (210 × 297 mm)" },
                  ]}
                  onChange={(event) => setPaper(event.target.value as "letter" | "a4")}
                />
              ) : null}
            </div>
            {!isSign ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Toggle label="Cut guides" checked={cutMarks} onChange={setCutMarks} />
                <Toggle label="Page numbers" checked={pageNumbers} onChange={setPageNumbers} />
              </div>
            ) : null}
          </div>

          {build.note ? <Hint>{build.note}</Hint> : null}
        </div>

        <div className="space-y-4">
          <div className="card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Print preview</span>
              {pages.length > 1 ? (
                <div className="flex items-center gap-1 text-[11px] text-slate-500">
                  <button
                    type="button"
                    onClick={() => setPageIndex(Math.max(0, safeIndex - 1))}
                    disabled={safeIndex <= 0}
                    className="rounded-md border border-slate-200 p-1 disabled:opacity-40"
                    aria-label="Previous sheet"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-14 text-center">
                    Sheet {pages.length ? safeIndex + 1 : 0} / {pages.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPageIndex(Math.min(pages.length - 1, safeIndex + 1))}
                    disabled={safeIndex >= pages.length - 1}
                    className="rounded-md border border-slate-200 p-1 disabled:opacity-40"
                    aria-label="Next sheet"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}
            </div>

            {build.error ? (
              <div className="grid min-h-40 place-items-center rounded-xl border border-slate-200 bg-white p-6 text-center text-[12px] text-slate-400">
                Add the details on the left to see a preview.
              </div>
            ) : sheet ? (
              <div
                className={`mx-auto overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${
                  isSign ? "max-w-[430px]" : "max-w-[430px]"
                }`}
              >
                <CardSheetArt sheet={sheet} design={design} />
              </div>
            ) : null}

            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                {isSign
                  ? `${signSizeFor(signSize).short} sign`
                  : `${paper === "a4" ? "A4" : "Letter"} portrait`}
              </span>
              <span>
                {isSign
                  ? "One sign per page"
                  : `${build.perPage} ${build.perPage === 1 ? "card" : "cards"} per sheet`}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
            <span>
              Tents fold in half along the dashed line, with the back panel printed upside down so both sides read
              upright when folded. Print at 100% scale, not fit to page. Nothing is uploaded.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WeddingSignsMaker;
