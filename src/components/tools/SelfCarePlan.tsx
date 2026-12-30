"use client";

import { useMemo, useState } from "react";
import { HeartPulse, Info, Plus, RotateCcw, Trash2 } from "lucide-react";
import { SELF_CARE_AREAS } from "@/lib/wellness/self-care";
import { CopyButton, ErrorNote, Hint, Input, Stat, TextArea, ToolPanel } from "./ui";
import { useLocalValue } from "./wellness-shared";

type SelfCareStore = {
  picked: string[];
  custom: Record<string, string[]>;
  note: string;
};

const STORAGE_KEY = "trytools-self-care-plan";
const EMPTY: SelfCareStore = { picked: [], custom: {}, note: "" };

function ideaKey(areaId: string, index: number): string {
  return `${areaId}:${index}`;
}

function parseStore(raw: string | null): SelfCareStore | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<SelfCareStore> | null;
    if (!value || typeof value !== "object") return null;
    const picked = Array.isArray(value.picked)
      ? value.picked.filter((item): item is string => typeof item === "string" && item.includes(":"))
      : [];
    const custom: Record<string, string[]> = {};
    if (value.custom && typeof value.custom === "object") {
      for (const area of SELF_CARE_AREAS) {
        const list = (value.custom as Record<string, unknown>)[area.id];
        if (Array.isArray(list)) {
          custom[area.id] = list.filter(
            (item): item is string => typeof item === "string" && item.trim().length > 0
          );
        }
      }
    }
    return { picked, custom, note: typeof value.note === "string" ? value.note : "" };
  } catch {
    return null;
  }
}

export default function SelfCarePlan() {
  const [store, setStore] = useLocalValue<SelfCareStore>(STORAGE_KEY, EMPTY, parseStore);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const sections = useMemo(
    () =>
      SELF_CARE_AREAS.map((area) => ({
        id: area.id,
        title: area.title,
        items: [
          ...area.ideas.filter((_, index) => store.picked.includes(ideaKey(area.id, index))),
          ...(store.custom[area.id] ?? []),
        ],
      })).filter((section) => section.items.length > 0),
    [store]
  );

  const actionCount = sections.reduce((sum, section) => sum + section.items.length, 0);
  const note = store.note.trim();

  const planText = useMemo(() => {
    const lines: string[] = ["My self-care plan", ""];
    for (const section of sections) {
      lines.push(section.title);
      for (const item of section.items) lines.push(`- ${item}`);
      lines.push("");
    }
    if (note) lines.push("When I am having a hard day", note, "");
    return lines.join("\n").trim();
  }, [sections, note]);

  function toggleIdea(key: string) {
    setStore((current) => ({
      ...current,
      picked: current.picked.includes(key)
        ? current.picked.filter((item) => item !== key)
        : [...current.picked, key],
    }));
  }

  function addOwn(areaId: string) {
    const text = (drafts[areaId] ?? "").trim();
    if (!text) {
      setError("Type your own action first.");
      return;
    }
    setError("");
    setStore((current) => {
      const list = current.custom[areaId] ?? [];
      if (list.some((item) => item.toLowerCase() === text.toLowerCase())) return current;
      return { ...current, custom: { ...current.custom, [areaId]: [...list, text] } };
    });
    setDrafts((current) => ({ ...current, [areaId]: "" }));
  }

  function removeOwn(areaId: string, index: number) {
    setStore((current) => ({
      ...current,
      custom: {
        ...current.custom,
        [areaId]: (current.custom[areaId] ?? []).filter((_, i) => i !== index),
      },
    }));
  }

  function clearPlan() {
    if (!window.confirm("Clear your whole self-care plan? This cannot be undone.")) return;
    setStore(EMPTY);
    setDrafts({});
    setError("");
  }

  async function downloadPdf() {
    if (actionCount === 0 && !note) return;
    const { downloadTextPdf } = await import("@/lib/print/textPdf");
    const blocks: Parameters<typeof downloadTextPdf>[0] = [
      { kind: "title", text: "My self-care plan" },
      {
        kind: "meta",
        text: `${actionCount} ${actionCount === 1 ? "action" : "actions"} · saved on this device`,
      },
    ];
    if (sections.length === 0) {
      blocks.push({ kind: "paragraph", text: "No actions picked yet.", muted: true });
    }
    for (const section of sections) {
      blocks.push({ kind: "heading", text: section.title });
      blocks.push({ kind: "list", items: section.items });
    }
    if (note) {
      blocks.push({ kind: "heading", text: "When I am having a hard day" });
      blocks.push({ kind: "paragraph", text: note });
    }
    blocks.push({
      kind: "footer",
      text: "A gentle guide, not medical advice. If you feel low or overwhelmed for a long time, talk to a doctor, counselor or someone you trust.",
    });
    await downloadTextPdf(blocks, "self-care-plan.pdf", "Self-care plan");
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
          <HeartPulse className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Self-Care Plan Builder</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Pick small actions that care for your body, mind and mood, add your own ideas, and keep
            the plan somewhere easy to find.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Stat label="Actions in my plan" value={actionCount} />
        <Stat label="Areas covered" value={`${sections.length} of ${SELF_CARE_AREAS.length}`} />
      </div>

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {SELF_CARE_AREAS.map((area) => {
          const own = store.custom[area.id] ?? [];
          return (
            <section key={area.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-900">{area.title}</h3>
              <p className="mt-0.5 text-[12px] leading-5 text-slate-500">{area.intro}</p>
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`${area.title} ideas`}>
                {area.ideas.map((idea, index) => {
                  const key = ideaKey(area.id, index);
                  const active = store.picked.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleIdea(key)}
                      className={`rounded-full px-2.5 py-1 text-[12px] font-medium transition ${
                        active
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {idea}
                    </button>
                  );
                })}
                {own.map((idea, index) => (
                  <span
                    key={`${area.id}-own-${index}`}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] font-medium text-emerald-700 ring-1 ring-emerald-100 ring-inset"
                  >
                    {idea}
                    <button
                      type="button"
                      onClick={() => removeOwn(area.id, index)}
                      aria-label={`Remove ${idea}`}
                      className="rounded-full p-0.5 text-emerald-700 transition hover:bg-emerald-100"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-3 flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    aria-label={`Add your own action for ${area.title}`}
                    placeholder="Add your own action…"
                    value={drafts[area.id] ?? ""}
                    onChange={(event) =>
                      setDrafts((current) => ({ ...current, [area.id]: event.target.value }))
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter") addOwn(area.id);
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn-secondary !py-2 text-[12px]"
                  onClick={() => addOwn(area.id)}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>
            </section>
          );
        })}
      </div>

      <div className="mt-5">
        <TextArea
          label="A note for a hard day (optional)"
          rows={3}
          placeholder="When I feel overwhelmed, I will…"
          value={store.note}
          onChange={(event) => setStore((current) => ({ ...current, note: event.target.value }))}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-primary"
          onClick={() => void downloadPdf()}
          disabled={actionCount === 0 && !note}
        >
          Download plan PDF
        </button>
        <CopyButton value={planText} label="Copy plan" />
        <button type="button" className="btn-ghost !py-2 text-[12px]" onClick={clearPlan}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Clear plan
        </button>
      </div>

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          A self-care plan is a gentle guide, not medical care. If you feel low, anxious or
          overwhelmed for more than two weeks, talk to a doctor, counselor or someone you trust.
        </span>
      </div>
      <div className="mt-2">
        <Hint>Your plan stays on this device only and is never sent to a server.</Hint>
      </div>
    </ToolPanel>
  );
}
