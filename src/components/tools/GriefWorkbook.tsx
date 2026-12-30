"use client";

import { useMemo, useState } from "react";
import { BookHeart, ChevronLeft, ChevronRight, Info, RotateCcw } from "lucide-react";
import { GRIEF_SECTIONS, griefAnswerKey, type GriefSection } from "@/lib/wellness/grief";
import { TextArea, ToolPanel } from "./ui";
import { useLocalValue } from "./wellness-shared";

const STORAGE_KEY = "trytools-grief-workbook";
const PROMPT_TOTAL = GRIEF_SECTIONS.reduce((total, item) => total + item.prompts.length, 0);

function parseAnswers(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const answers: Record<string, string> = {};
    for (const [key, answer] of Object.entries(value as Record<string, unknown>)) {
      if (typeof answer === "string") answers[key] = answer;
    }
    return answers;
  } catch {
    return {};
  }
}

export default function GriefWorkbook() {
  const [answers, setAnswers] = useLocalValue<Record<string, string>>(STORAGE_KEY, {}, parseAnswers);
  const [index, setIndex] = useState(0);

  const section = GRIEF_SECTIONS[index];
  const answeredCount = useMemo(
    () =>
      GRIEF_SECTIONS.reduce(
        (total, item) => total + item.prompts.filter((_, i) => (answers[griefAnswerKey(item.id, i)] ?? "").trim()).length,
        0
      ),
    [answers]
  );

  function sectionDone(section: GriefSection): boolean {
    return section.prompts.every((_, i) => (answers[griefAnswerKey(section.id, i)] ?? "").trim().length > 0);
  }

  function setAnswer(sectionId: string, promptIndex: number, value: string) {
    setAnswers((current) => ({ ...current, [griefAnswerKey(sectionId, promptIndex)]: value }));
  }

  function clearAll() {
    if (!window.confirm("Clear every answer in the workbook? This cannot be undone.")) return;
    setAnswers({});
  }

  async function downloadWorkbook() {
    const { downloadTextPdf } = await import("@/lib/print/textPdf");
    const blocks: Parameters<typeof downloadTextPdf>[0] = [
      { kind: "title", text: "Grief & Loss Workbook" },
      { kind: "meta", text: "A gentle space to write. Take your time and skip what does not fit today." },
    ];
    for (const [sectionIndex, item] of GRIEF_SECTIONS.entries()) {
      blocks.push({ kind: "heading", text: `${sectionIndex + 1}. ${item.title}` });
      blocks.push({ kind: "paragraph", text: item.intro, muted: true });
      for (const [promptIndex, prompt] of item.prompts.entries()) {
        blocks.push({ kind: "paragraph", text: prompt });
        const answer = (answers[griefAnswerKey(item.id, promptIndex)] ?? "").trim();
        if (answer) {
          blocks.push({ kind: "paragraph", text: answer });
        } else {
          blocks.push({ kind: "paragraph", text: "Not written yet.", muted: true });
        }
      }
    }
    blocks.push({
      kind: "footer",
      text: "This workbook is not therapy. If grief feels too heavy or lasts a long time, reach out to a doctor, counselor or someone you trust.",
    });
    await downloadTextPdf(blocks, "grief-loss-workbook.pdf", "Grief & Loss Workbook");
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-700">
          <BookHeart className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Grief &amp; Loss Workbook</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            A gentle guided space to write about your loss, keep memories close, and find small things
            that help.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Workbook sections">
          {GRIEF_SECTIONS.map((item, itemIndex) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={itemIndex === index}
              onClick={() => setIndex(itemIndex)}
              className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
                itemIndex === index
                  ? "bg-rose-600 text-white"
                  : sectionDone(item)
                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-100 ring-inset hover:bg-rose-100"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {itemIndex + 1}. {item.title}
            </button>
          ))}
        </div>
        <p className="text-[12px] text-slate-500 tabular-nums">
          {answeredCount} of {PROMPT_TOTAL} prompts written
        </p>
      </div>

      <div className="mt-5 rounded-2xl border border-rose-100 bg-rose-50 p-4 sm:p-6">
        <p className="text-[11px] font-semibold tracking-wider text-rose-600 uppercase">
          Section {index + 1} of {GRIEF_SECTIONS.length}
        </p>
        <h3 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">{section.title}</h3>
        <p className="mt-1 text-[13px] leading-6 text-slate-600">{section.intro}</p>

        <div className="mt-4 space-y-4">
          {section.prompts.map((prompt, promptIndex) => (
            <TextArea
              key={`${section.id}:${promptIndex}`}
              label={prompt}
              rows={section.id === "letter" || section.id === "note" || section.id === "memories" ? 8 : 4}
              placeholder="Write here, at your own pace…"
              value={answers[griefAnswerKey(section.id, promptIndex)] ?? ""}
              onChange={(event) => setAnswer(section.id, promptIndex, event.target.value)}
            />
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setIndex((current) => Math.max(0, current - 1))}
            disabled={index === 0}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
          {index < GRIEF_SECTIONS.length - 1 ? (
            <button type="button" className="btn-primary" onClick={() => setIndex((current) => current + 1)}>
              Next section
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <span className="text-[12px] text-slate-500">You reached the last section. Take your time.</span>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={() => void downloadWorkbook()}>
          Download workbook PDF
        </button>
        <button type="button" className="btn-ghost !py-2 text-[12px]" onClick={clearAll}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Clear all answers
        </button>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          This workbook is not therapy. Grief has no set timetable. If grief feels too heavy or lasts
          a long time, reach out to a doctor, counselor or someone you trust. If you are in crisis or
          thinking about harming yourself, contact your local emergency services or a crisis line right
          away.
        </span>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-slate-400">
        Your answers are saved in this browser only and are never sent to a server. The PDF includes
        every prompt and the answers you have written.
      </p>
    </ToolPanel>
  );
}
