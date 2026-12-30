"use client";

import { useMemo } from "react";
import { Compass, Download, Info, RotateCcw } from "lucide-react";
import { Hint, Input, ToolPanel } from "./ui";
import { dateLabel, todayKey, useLocalValue } from "./wellness-shared";

type GroundingStep = {
  count: number;
  sense: string;
  title: string;
  hint: string;
  examples: string[];
};

const STEPS: GroundingStep[] = [
  {
    count: 5,
    sense: "see",
    title: "5 things you can see",
    hint: "Look around slowly. Name five things you can see right now.",
    examples: ["A lamp on the desk", "A crack in the wall", "The colour of the door"],
  },
  {
    count: 4,
    sense: "feel",
    title: "4 things you can touch",
    hint: "Notice four things you can feel with your hands or feet.",
    examples: ["The floor under my feet", "The fabric of my chair", "Cool air on my face"],
  },
  {
    count: 3,
    sense: "hear",
    title: "3 things you can hear",
    hint: "Listen for three sounds, close by or far away.",
    examples: ["A clock ticking", "Traffic outside", "My own breath"],
  },
  {
    count: 2,
    sense: "smell",
    title: "2 things you can smell",
    hint: "Notice two smells around you, or two smells you like.",
    examples: ["Coffee", "Fresh air", "Soap"],
  },
  {
    count: 1,
    sense: "taste",
    title: "1 thing you can taste",
    hint: "Notice one taste in your mouth, or one thing you are glad of.",
    examples: ["A sip of water", "Mint", "Something I am glad of"],
  },
];

const DONE = STEPS.length;
const STORAGE_KEY = "trytools-grounding-54321";
const TOTAL = STEPS.reduce((sum, item) => sum + item.count, 0);

type GroundingStore = {
  step: number;
  entries: string[][];
};

function emptyEntries(): string[][] {
  return STEPS.map((item) => Array.from({ length: item.count }, () => ""));
}

function startStore(): GroundingStore {
  return { step: 0, entries: emptyEntries() };
}

function parseStore(raw: string | null): GroundingStore | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<GroundingStore> | null;
    if (!value || typeof value !== "object") return null;
    const step =
      typeof value.step === "number" && Number.isInteger(value.step) && value.step >= 0 && value.step <= DONE
        ? value.step
        : 0;
    const entries = emptyEntries();
    const source = value.entries;
    if (Array.isArray(source)) {
      STEPS.forEach((item, stepIndex) => {
        const list = source[stepIndex];
        if (!Array.isArray(list)) return;
        for (let i = 0; i < item.count; i += 1) {
          entries[stepIndex][i] = typeof list[i] === "string" ? list[i] : "";
        }
      });
    }
    return { step, entries };
  } catch {
    return null;
  }
}

export default function Grounding54321() {
  const [store, setStore] = useLocalValue<GroundingStore>(STORAGE_KEY, startStore, parseStore);

  const filled = useMemo(
    () => store.entries.flat().filter((entry) => entry.trim().length > 0).length,
    [store.entries]
  );
  const current = store.step < DONE ? STEPS[store.step] : null;

  function goTo(step: number) {
    setStore((current) => ({ ...current, step }));
  }

  function setEntry(stepIndex: number, itemIndex: number, value: string) {
    setStore((current) => ({
      ...current,
      entries: current.entries.map((list, s) =>
        s === stepIndex ? list.map((entry, i) => (i === itemIndex ? value : entry)) : list
      ),
    }));
  }

  function resetAll() {
    if (filled > 0 && !window.confirm("Clear your grounding notes and start again?")) return;
    setStore(startStore());
  }

  async function downloadPdf() {
    if (filled === 0) return;
    const { downloadTextPdf } = await import("@/lib/print/textPdf");
    const blocks: Parameters<typeof downloadTextPdf>[0] = [
      { kind: "title", text: "5-4-3-2-1 grounding reset" },
      {
        kind: "meta",
        text: `${dateLabel(todayKey(), true)} · ${filled} ${filled === 1 ? "thing" : "things"} noticed`,
      },
    ];
    STEPS.forEach((item, stepIndex) => {
      blocks.push({ kind: "heading", text: item.title });
      const notes = store.entries[stepIndex].map((entry) => entry.trim()).filter(Boolean);
      if (notes.length > 0) {
        blocks.push({ kind: "list", items: notes });
      } else {
        blocks.push({ kind: "paragraph", text: "Nothing written for this step.", muted: true });
      }
    });
    blocks.push({
      kind: "footer",
      text: "A grounding exercise to bring your attention back to the present. It is not medical advice. If you feel unsafe or in crisis, contact your local emergency services or a crisis line.",
    });
    await downloadTextPdf(blocks, "grounding-54321.pdf", "5-4-3-2-1 grounding reset");
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">
          <Compass className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            5-4-3-2-1 Grounding Reset
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            A slow five-step exercise through your senses to bring your attention back to the
            present.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Grounding steps">
        {STEPS.map((item, index) => {
          const active = store.step === index;
          return (
            <button
              key={item.sense}
              type="button"
              aria-pressed={active}
              onClick={() => goTo(index)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                active ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <span aria-hidden="true">{item.count}</span>
              {item.sense}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-[12px] text-slate-500 tabular-nums">
        {store.step === DONE ? "All five steps done" : `Step ${store.step + 1} of ${DONE}`} ·{" "}
        {filled} of {TOTAL} notices written
      </p>

      {current ? (
        <div className="mt-3 rounded-2xl border border-teal-100 bg-teal-50 p-4 sm:p-5">
          <p className="text-[11px] font-semibold tracking-wider text-teal-700 uppercase">
            Step {store.step + 1} of {DONE}
          </p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
            {current.title}
          </h3>
          <p className="mt-1 text-[13px] leading-6 text-slate-600">{current.hint}</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {Array.from({ length: current.count }, (_, index) => (
              <Input
                key={index}
                label={`Thing ${index + 1}`}
                placeholder={`e.g. ${current.examples[index % current.examples.length]}`}
                value={store.entries[store.step][index] ?? ""}
                onChange={(event) => setEntry(store.step, index, event.target.value)}
              />
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => goTo(store.step - 1)}
              disabled={store.step === 0}
            >
              Back
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => goTo(store.step === DONE - 1 ? DONE : store.step + 1)}
            >
              {store.step === DONE - 1 ? "Finish" : "Next step"}
            </button>
            <span className="text-[12px] text-slate-500">Take one slow breath before you move on.</span>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-2xl border border-teal-100 bg-teal-50 p-4 sm:p-5" aria-live="polite">
          <p className="text-[11px] font-semibold tracking-wider text-teal-700 uppercase">Complete</p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
            You are here, in this moment.
          </h3>
          <p className="mt-1 text-[13px] leading-6 text-slate-600">
            You noticed {filled} {filled === 1 ? "thing" : "things"} around you. Take one more slow
            breath before you go on.
          </p>

          <dl className="mt-4 space-y-2">
            {STEPS.map((item, stepIndex) => {
              const notes = store.entries[stepIndex].map((entry) => entry.trim()).filter(Boolean);
              return (
                <div
                  key={item.sense}
                  className="flex flex-wrap items-baseline gap-x-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[12.5px]"
                >
                  <dt className="font-semibold text-slate-900">{item.title}</dt>
                  <dd className="text-slate-600">{notes.length > 0 ? notes.join(" · ") : "—"}</dd>
                </div>
              );
            })}
          </dl>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-primary"
              onClick={() => void downloadPdf()}
              disabled={filled === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download PDF
            </button>
            <button type="button" className="btn-secondary" onClick={resetAll}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Start again
            </button>
          </div>
        </div>
      )}

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          You can do this anywhere. Go slowly, and skip a sense if you cannot use it right now. This
          is a calming exercise, not medical advice.
        </span>
      </div>
      <div className="mt-2">
        <Hint>Your notes stay on this device only and are never sent to a server.</Hint>
      </div>
    </ToolPanel>
  );
}
