"use client";

import { useMemo, useState } from "react";
import { Info, Plus, RotateCcw, Stethoscope, Trash2 } from "lucide-react";
import { CopyButton, Hint, Input, TextArea, ToolPanel } from "./ui";
import { dateLabel, newId, useLocalValue } from "./wellness-shared";

type Row = { id: string; name: string; detail: string };

type PrepData = {
  date: string;
  time: string;
  doctor: string;
  reason: string;
  symptoms: Row[];
  meds: Row[];
  allergies: string;
  questions: string;
  changes: string;
};

const STORAGE_KEY = "trytools-doctor-visit-prep";

function emptyRow(): Row {
  return { id: newId(), name: "", detail: "" };
}

function defaultData(): PrepData {
  return {
    date: "",
    time: "",
    doctor: "",
    reason: "",
    symptoms: [emptyRow()],
    meds: [emptyRow()],
    allergies: "",
    questions: "",
    changes: "",
  };
}

function parseData(raw: string | null): PrepData | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PrepData> | null;
    if (!value || typeof value !== "object") return null;
    const rows = (input: unknown): Row[] => {
      if (!Array.isArray(input)) return [emptyRow()];
      const list = input
        .filter((item): item is Row => Boolean(item) && typeof item === "object")
        .map((item) => ({
          id: typeof item.id === "string" ? item.id : newId(),
          name: typeof item.name === "string" ? item.name : "",
          detail: typeof item.detail === "string" ? item.detail : "",
        }));
      return list.length > 0 ? list : [emptyRow()];
    };
    return {
      date: typeof value.date === "string" ? value.date : "",
      time: typeof value.time === "string" ? value.time : "",
      doctor: typeof value.doctor === "string" ? value.doctor : "",
      reason: typeof value.reason === "string" ? value.reason : "",
      symptoms: rows(value.symptoms),
      meds: rows(value.meds),
      allergies: typeof value.allergies === "string" ? value.allergies : "",
      questions: typeof value.questions === "string" ? value.questions : "",
      changes: typeof value.changes === "string" ? value.changes : "",
    };
  } catch {
    return null;
  }
}

function formatTime12(value: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;
  const h = Number(match[1]);
  const m = match[2];
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${suffix}`;
}

function questionLines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.replace(/^[-•*\d.)\s]+/, "").trim())
    .filter(Boolean);
}

type SummarySection = { title: string; text?: string; items?: string[] };

/** The appointment and doctor lines shown above the summary. */
function headerLines(data: PrepData): string[] {
  const lines: string[] = [];
  const appointment = [data.date ? dateLabel(data.date, true) : "", data.time ? formatTime12(data.time) : ""]
    .filter(Boolean)
    .join(" at ");
  if (appointment) lines.push(`Appointment: ${appointment}`);
  if (data.doctor.trim()) lines.push(`Doctor or clinic: ${data.doctor.trim()}`);
  return lines;
}

/** The filled parts of the form, in the order they are shown. */
function summarySections(data: PrepData): SummarySection[] {
  const sections: SummarySection[] = [];
  const rows = (list: Row[], fallback: string) =>
    list
      .map((row) => ({ name: row.name.trim(), detail: row.detail.trim() }))
      .filter((row) => row.name.length > 0 || row.detail.length > 0)
      .map((row) => `${row.name || fallback}${row.detail ? ` — ${row.detail}` : ""}`);

  const reason = data.reason.trim();
  if (reason) sections.push({ title: "Reason for visit", text: reason });
  const symptoms = rows(data.symptoms, "Symptom");
  if (symptoms.length > 0) sections.push({ title: "Symptoms", items: symptoms });
  const meds = rows(data.meds, "Item");
  if (meds.length > 0) sections.push({ title: "Medicines and supplements", items: meds });
  const allergies = data.allergies.trim();
  if (allergies) sections.push({ title: "Allergies", text: allergies });
  const questions = questionLines(data.questions);
  if (questions.length > 0) sections.push({ title: "Questions to ask", items: questions });
  const changes = data.changes.trim();
  if (changes) sections.push({ title: "Recent changes and what I have tried", text: changes });
  return sections;
}

function buildSummary(data: PrepData): string {
  const blocks: string[] = [];
  const headers = headerLines(data);
  if (headers.length > 0) blocks.push(headers.join("\n"));
  for (const section of summarySections(data)) {
    const body = section.items ? section.items.map((item) => `- ${item}`).join("\n") : (section.text ?? "");
    blocks.push(`${section.title.toUpperCase()}\n${body}`);
  }
  if (blocks.length === 0) return "";
  return `${blocks.join("\n\n")}\n\n---\nPrepared with TryTools. This sheet is a personal record, not medical advice.`;
}

export default function DoctorVisitPrep() {
  const [data, setData] = useLocalValue<PrepData>(STORAGE_KEY, defaultData, parseData);

  const summary = useMemo(() => buildSummary(data), [data]);

  function patch(next: Partial<PrepData>) {
    setData((current) => ({ ...current, ...next }));
  }

  function updateRow(kind: "symptoms" | "meds", id: string, field: "name" | "detail", value: string) {
    setData((current) => ({
      ...current,
      [kind]: current[kind].map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    }));
  }

  function addRow(kind: "symptoms" | "meds") {
    setData((current) => ({ ...current, [kind]: [...current[kind], emptyRow()] }));
  }

  function removeRow(kind: "symptoms" | "meds", id: string) {
    setData((current) => {
      const next = current[kind].filter((row) => row.id !== id);
      return { ...current, [kind]: next.length > 0 ? next : [emptyRow()] };
    });
  }

  function clearForm() {
    if (!window.confirm("Clear the whole form? This cannot be undone.")) return;
    setData(defaultData());
  }

  async function downloadPdf() {
    if (!summary) return;
    const { downloadTextPdf } = await import("@/lib/print/textPdf");
    const blocks: Parameters<typeof downloadTextPdf>[0] = [{ kind: "title", text: "Doctor visit prep" }];
    const headers = headerLines(data);
    if (headers.length > 0) blocks.push({ kind: "meta", text: headers.join("  ·  ") });
    for (const section of summarySections(data)) {
      blocks.push({ kind: "heading", text: section.title });
      if (section.items) blocks.push({ kind: "list", items: section.items });
      else if (section.text) blocks.push({ kind: "paragraph", text: section.text });
    }
    blocks.push({
      kind: "footer",
      text: "Prepared with TryTools. This sheet is a personal record to help you talk with your doctor, not medical advice.",
    });
    await downloadTextPdf(blocks, "doctor-visit-prep.pdf", "Doctor visit prep");
  }

  const rowList = (
    kind: "symptoms" | "meds",
    label: string,
    addLabel: string,
    namePlaceholder: string,
    detailPlaceholder: string
  ) => (
    <div>
      <p className="label">{label}</p>
      <div className="space-y-2">
        {data[kind].map((row) => (
          <div key={row.id} className="flex items-start gap-2">
            <div className="grid flex-1 gap-2 sm:grid-cols-2">
              <Input
                aria-label={`${label} name`}
                placeholder={namePlaceholder}
                value={row.name}
                onChange={(event) => updateRow(kind, row.id, "name", event.target.value)}
              />
              <Input
                aria-label={`${label} details`}
                placeholder={detailPlaceholder}
                value={row.detail}
                onChange={(event) => updateRow(kind, row.id, "detail", event.target.value)}
              />
            </div>
            <button
              type="button"
              onClick={() => removeRow(kind, row.id)}
              aria-label={`Remove ${label.toLowerCase()} row`}
              className="mt-0.5 rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="btn-secondary mt-2 !py-2 text-[12px]" onClick={() => addRow(kind)}>
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        {addLabel}
      </button>
    </div>
  );

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">
          <Stethoscope className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Doctor Visit Prep</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Gather your symptoms, medicines and questions in one place, then print or save a clean
            one-page summary for your appointment.
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5">
          <section>
            <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Appointment</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              <Input label="Date" type="date" value={data.date} onChange={(event) => patch({ date: event.target.value })} />
              <Input label="Time" type="time" value={data.time} onChange={(event) => patch({ time: event.target.value })} />
              <Input
                label="Doctor or clinic"
                placeholder="Dr. Lee, City Clinic"
                value={data.doctor}
                onChange={(event) => patch({ doctor: event.target.value })}
              />
            </div>
          </section>

          <TextArea
            label="Main reason for the visit"
            rows={3}
            placeholder="What worries you most? What changed?"
            value={data.reason}
            onChange={(event) => patch({ reason: event.target.value })}
          />

          {rowList("symptoms", "Symptoms", "Add symptom", "e.g. Headache", "Since when, how often, how bad (0–10)")}
          {rowList("meds", "Medicines and supplements", "Add medicine", "e.g. Ibuprofen", "Dose and how often")}

          <Input
            label="Allergies"
            placeholder="Medicines, foods or materials"
            value={data.allergies}
            onChange={(event) => patch({ allergies: event.target.value })}
          />

          <TextArea
            label="Questions to ask (one per line)"
            rows={4}
            placeholder={"Could this be caused by my new medicine?\nDo I need any tests?"}
            value={data.questions}
            onChange={(event) => patch({ questions: event.target.value })}
          />

          <TextArea
            label="Recent changes and what you have tried"
            rows={3}
            placeholder="New medicines, sleep changes, stress, home remedies…"
            value={data.changes}
            onChange={(event) => patch({ changes: event.target.value })}
          />

          <button type="button" className="btn-ghost !py-2 text-[12px]" onClick={clearForm}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Clear form
          </button>
        </div>

        <section className="lg:sticky lg:top-4 lg:self-start">
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Your summary</h3>
          <div className="mt-2 rounded-2xl border border-slate-200 bg-slate-50 p-4" aria-live="polite">
            {summary ? (
              <pre className="font-sans text-[12.5px] leading-6 whitespace-pre-wrap text-slate-700">
                {summary}
              </pre>
            ) : (
              <p className="text-[13px] leading-6 text-slate-500">
                Fill in the form and your summary will appear here, ready to copy or save as a PDF.
              </p>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <CopyButton value={summary} label="Copy summary" />
            <button type="button" className="btn-primary" onClick={() => void downloadPdf()} disabled={!summary}>
              Download PDF
            </button>
          </div>
        </section>
      </div>

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          This sheet is a personal record to help you talk with your doctor. It is not medical advice
          or a diagnosis. In an emergency, call your local emergency number.
        </span>
      </div>
      <div className="mt-2">
        <Hint>Your notes are saved in this browser only and are never sent to a server.</Hint>
      </div>
    </ToolPanel>
  );
}
