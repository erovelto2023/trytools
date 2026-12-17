"use client";

import { useMemo, useState } from "react";
import { Check, Download, Loader2, RefreshCw, Shuffle, X } from "lucide-react";
import {
  answerLabel,
  isCorrect,
  sortRound,
  worksheetItems,
  type SortItem,
} from "@/lib/habits/sorter";
import { ErrorNote, Hint, Segmented, ToolPanel } from "./ui";

type Mode = "play" | "worksheet";

async function downloadWorksheetPdf(items: SortItem[], seed: number) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const width = pageWidth - margin * 2;

  // Page 1: the worksheet.
  let y = margin;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text("Good or Bad? Eating Habits", margin, y);
  y += 20;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text("Name: ______________________________     Date: ________________", margin, y);
  y += 22;
  doc.text("Tick Good or Bad for each habit. Check your answers on the last page.", margin, y);
  y += 26;

  const goodBoxX = pageWidth - margin - 124;
  const badBoxX = pageWidth - margin - 14;
  const textWidth = width - 142;

  items.forEach((item, index) => {
    const lines = doc.splitTextToSize(`${index + 1}. ${item.text}`, textWidth) as string[];
    const rowHeight = Math.max(26, lines.length * 15 + 10);
    if (y + rowHeight > pageHeight - 52) {
      doc.addPage();
      y = margin;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(lines, margin, y + 9);
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text("Good", goodBoxX - 30, y + 9);
    doc.text("Bad", badBoxX - 26, y + 9);
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.8);
    doc.rect(goodBoxX, y, 11, 11);
    doc.rect(badBoxX, y, 11, 11);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(margin, y + rowHeight - 5, pageWidth - margin, y + rowHeight - 5);
    y += rowHeight;
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `General information only. Not medical advice. Worksheet set ${seed + 1}.`,
    margin,
    pageHeight - 28
  );

  // Page 2: the answer key.
  doc.addPage();
  y = margin;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text("Answer key", margin, y);
  y += 24;

  for (const [index, item] of items.entries()) {
    const answer = answerLabel(item.isGood);
    const reason = item.reason;
    const answerLines = doc.splitTextToSize(`${index + 1}. ${item.text} — ${answer}`, width) as string[];
    const reasonLines = doc.splitTextToSize(reason, width - 16) as string[];
    const height = answerLines.length * 14 + reasonLines.length * 12 + 12;
    if (y + height > pageHeight - 52) {
      doc.addPage();
      y = margin;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    for (const line of answerLines) {
      doc.text(line, margin, y);
      y += 14;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    for (const line of reasonLines) {
      doc.text(line, margin + 16, y);
      y += 12;
    }
    y += 10;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("General information only. Not medical advice.", margin, pageHeight - 28);
  doc.save("good-or-bad-eating-habits-worksheet.pdf");
}

export function HabitSorter() {
  const [mode, setMode] = useState<Mode>("play");
  const [round, setRound] = useState(0);
  const [answers, setAnswers] = useState<Record<string, "good" | "bad">>({});
  const [sheetSeed, setSheetSeed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const items = useMemo(() => sortRound(round, 10), [round]);
  const sheet = useMemo(() => worksheetItems(sheetSeed, 12), [sheetSeed]);

  const answered = items.filter((item) => answers[item.id]);
  const correct = answered.filter((item) => isCorrect(item, answers[item.id])).length;

  function choose(item: SortItem, answer: "good" | "bad") {
    setAnswers((previous) => (previous[item.id] ? previous : { ...previous, [item.id]: answer }));
  }

  function newSet() {
    setRound((value) => value + 1);
    setAnswers({});
  }

  async function handleDownloadSheet() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await downloadWorksheetPdf(sheet, sheetSeed);
    } catch {
      setError("Could not make the PDF. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolPanel>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Shuffle className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Good or bad? You decide</h2>
            <p className="text-[12px] text-slate-500">
              Read the habit. Pick the answer. Get a short reason.
            </p>
          </div>
        </div>
        <Segmented
          options={[
            { value: "play", label: "Sort now" },
            { value: "worksheet", label: "Worksheet" },
          ]}
          value={mode}
          onChange={(value) => setMode(value as Mode)}
        />
      </div>

      {mode === "play" ? (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="text-[12.5px] font-medium text-slate-700" aria-live="polite">
              {answered.length === 0
                ? "No answers yet"
                : `${correct} of ${answered.length} correct`}
              <span className="font-normal text-slate-400"> · {items.length} items</span>
            </p>
            <button type="button" className="btn-secondary !px-3 !py-1.5 text-[12px]" onClick={newSet}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              New set
            </button>
          </div>

          <ul className="space-y-2.5">
            {items.map((item) => {
              const answer = answers[item.id];
              const right = answer ? isCorrect(item, answer) : false;
              return (
                <li key={item.id} className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13.5px] font-semibold text-slate-900">{item.text}</p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        aria-pressed={answer === "good"}
                        disabled={Boolean(answer)}
                        onClick={() => choose(item, "good")}
                        className={`rounded-lg border px-3 py-1.5 text-[12px] font-medium transition disabled:cursor-default ${
                          answer === "good"
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 text-slate-600 hover:border-emerald-300 hover:text-emerald-800 disabled:opacity-50"
                        }`}
                      >
                        Good habit
                      </button>
                      <button
                        type="button"
                        aria-pressed={answer === "bad"}
                        disabled={Boolean(answer)}
                        onClick={() => choose(item, "bad")}
                        className={`rounded-lg border px-3 py-1.5 text-[12px] font-medium transition disabled:cursor-default ${
                          answer === "bad"
                            ? "border-rose-300 bg-rose-50 text-rose-800"
                            : "border-slate-200 text-slate-600 hover:border-rose-300 hover:text-rose-800 disabled:opacity-50"
                        }`}
                      >
                        Bad habit
                      </button>
                    </div>
                  </div>
                  {answer && (
                    <div
                      className={`mt-2.5 flex items-start gap-2 rounded-lg px-3 py-2 text-[12px] leading-5 ${
                        right
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-rose-50 text-rose-800"
                      }`}
                    >
                      {right ? (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <X className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        <span className="font-semibold">
                          {right ? "Correct" : "Not quite"} — {answerLabel(item.isGood).toLowerCase()}.
                        </span>{" "}
                        {item.reason}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {answered.length === items.length && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12.5px] text-amber-900">
              <p className="font-semibold">
                You scored {correct} out of {items.length}.
              </p>
              <p className="mt-1 leading-5">
                {correct >= 9
                  ? "Great work. You know a good habit from a bad one."
                  : correct >= 6
                    ? "Good start. Read the reasons again, then try a new set."
                    : "Keep going. Read each reason, then try a new set."}
              </p>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-secondary !px-3 !py-2 text-[12px]"
              onClick={() => setSheetSeed((value) => value + 1)}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              New worksheet
            </button>
            <button
              type="button"
              className="btn-primary !px-3 !py-2 text-[12px]"
              onClick={handleDownloadSheet}
              disabled={busy}
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              {busy ? "Making PDF…" : "Download worksheet PDF"}
            </button>
          </div>
          {error && (
            <div className="mb-3">
              <ErrorNote message={error} />
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
            <p className="text-[15px] font-bold text-slate-900">Good or Bad? Eating Habits</p>
            <p className="mt-1 text-[12px] text-slate-500">
              Tick Good or Bad for each habit. The answer key is on the last page of the PDF.
            </p>
            <ol className="mt-3 divide-y divide-slate-100">
              {sheet.map((item, index) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-[12.5px] text-slate-800">
                    <span className="mr-1.5 text-slate-400">{index + 1}.</span>
                    {item.text}
                  </span>
                  <span className="flex shrink-0 items-center gap-3 text-[10.5px] text-slate-500">
                    <span className="flex items-center gap-1">
                      Good
                      <span className="inline-block h-3 w-3 rounded-[3px] border border-slate-400" />
                    </span>
                    <span className="flex items-center gap-1">
                      Bad
                      <span className="inline-block h-3 w-3 rounded-[3px] border border-slate-400" />
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}

      <div className="mt-4">
        <Hint>General information only. Not medical advice.</Hint>
      </div>
    </ToolPanel>
  );
}

export default HabitSorter;
