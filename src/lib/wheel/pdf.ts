import type { PdfBlock } from "@/lib/print/textPdf";
import {
  BASIS_LABEL,
  HEMISPHERE_LABEL,
  MONTHS,
  observanceDate,
  type SeasonDates,
  type WheelCalendar,
} from "./calendar";

export function buildCalendarPdfBlocks(calendar: WheelCalendar, seasons: SeasonDates | null): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  blocks.push({ kind: "title", text: calendar.name || `Wheel of the Year ${calendar.year}` });
  blocks.push({
    kind: "meta",
    text: [String(calendar.year), HEMISPHERE_LABEL[calendar.hemisphere], calendar.region]
      .filter(Boolean)
      .join("  \u00b7  "),
  });
  blocks.push({
    kind: "meta",
    text: "Dates you can change. Your calendar is a starting point, not a fixed rule.",
  });

  calendar.observances.forEach((obs) => {
    const date = observanceDate(obs, calendar.year, calendar.hemisphere, seasons);
    const dateLabel = `${MONTHS[date.month - 1]} ${date.day}${
      date.time ? ` at ${date.time}` : ""
    }${date.approximate ? " (approximate)" : ""}`;
    blocks.push({ kind: "heading", text: `${obs.name} \u2014 ${dateLabel}` });
    blocks.push({
      kind: "meta",
      text: [
        obs.alternateName,
        BASIS_LABEL[obs.basis],
        obs.manual ? "Set by you" : "",
        obs.reminder ? "Reminder on" : "",
      ]
        .filter(Boolean)
        .join("  \u00b7  "),
    });
    if (obs.meaning) blocks.push({ kind: "paragraph", text: obs.meaning });
    if (obs.notes) blocks.push({ kind: "paragraph", text: obs.notes });
    if (obs.tasks.length) {
      blocks.push({
        kind: "list",
        items: obs.tasks.map(
          (task) =>
            `${task.title} \u2014 due ${task.due}, ${task.minutes} min${task.done ? ", done" : ""}${
              task.note ? ` (${task.note})` : ""
            }`
        ),
      });
    }
  });

  blocks.push({
    kind: "footer",
    text: "Exported from TryTools Sabbat Planner. Dates and names are yours to change. Your calendar stays in your browser.",
  });
  return blocks;
}

export async function downloadCalendarPdf(calendar: WheelCalendar, seasons: SeasonDates | null): Promise<void> {
  const { downloadTextPdf } = await import("@/lib/print/textPdf");
  await downloadTextPdf(buildCalendarPdfBlocks(calendar, seasons), "sabbat-calendar.pdf", "Sabbat calendar");
}
