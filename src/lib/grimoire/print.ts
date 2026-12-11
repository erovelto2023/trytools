import type { PdfBlock } from "@/lib/print/textPdf";
import {
  ENTRY_TYPES,
  provenanceLabel,
  referenceSummary,
  type Entry,
  type Reference,
} from "./model";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** The printable document for one entry. No scripts, no site chrome, no other notes. */
export function buildPrintHtml(entry: Entry, references: Reference[], custom: string[]): string {
  const linked = entry.referenceIds
    .map((id) => references.find((reference) => reference.id === id))
    .filter((reference): reference is Reference => Boolean(reference));

  const type = ENTRY_TYPES.find((item) => item.id === entry.type)?.label ?? entry.type;
  const sections = entry.sections
    .map(
      (section) => `<section>
  <h2>${escapeHtml(section.heading || "Section")}</h2>
  <p class="meta">${escapeHtml(
    section.provenance.map((id) => provenanceLabel(id, custom)).join(", ") || "No provenance"
  )}</p>
  <p class="body">${escapeHtml(section.body)}</p>
</section>`
    )
    .join("");

  const ritual =
    entry.type === "ritual"
      ? `<section>
  <h2>Ritual details</h2>
  ${entry.ritual.intention ? `<p><strong>Intention:</strong> ${escapeHtml(entry.ritual.intention)}</p>` : ""}
  ${entry.ritual.context ? `<p><strong>Context:</strong> ${escapeHtml(entry.ritual.context)}</p>` : ""}
  <p><strong>Materials:</strong> ${escapeHtml(
    entry.ritual.noMaterials ? "No materials needed" : entry.ritual.materials || "None listed"
  )}</p>
  ${entry.ritual.minutes ? `<p><strong>Time:</strong> ${escapeHtml(entry.ritual.minutes)}</p>` : ""}
  ${entry.ritual.steps ? `<p class="body">${escapeHtml(entry.ritual.steps)}</p>` : ""}
  ${entry.ritual.adaptations ? `<p class="body"><strong>Adaptations:</strong> ${escapeHtml(entry.ritual.adaptations)}</p>` : ""}
  ${entry.ritual.reflection ? `<p class="body"><strong>Reflection:</strong> ${escapeHtml(entry.ritual.reflection)}</p>` : ""}
</section>`
      : "";

  const refs = linked.length
    ? `<section>
  <h2>References</h2>
  <ul>
    ${linked
      .map(
        (reference) => `<li><strong>${escapeHtml(reference.title || "Untitled reference")}</strong>
      ${escapeHtml(referenceSummary(reference))}${reference.url ? ` — ${escapeHtml(reference.url)}` : ""}
      ${reference.notes ? `<br><span class="meta">${escapeHtml(reference.notes)}</span>` : ""}</li>`
      )
      .join("")}
  </ul>
</section>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Grimoire entry</title>
<style>
  :root { color-scheme: light; }
  body { font-family: Georgia, "Times New Roman", serif; color: #1e293b; margin: 32px auto; max-width: 46rem; padding: 0 1rem; line-height: 1.55; }
  h1 { font-size: 1.6rem; margin: 0 0 0.25rem; }
  h2 { font-size: 1.05rem; margin: 1.4rem 0 0.3rem; }
  p { margin: 0.35rem 0; }
  .meta { color: #64748b; font-size: 0.8rem; }
  .body { white-space: pre-wrap; }
  .badges { display: flex; flex-wrap: wrap; gap: 0.35rem; margin: 0.4rem 0 1rem; }
  .badge { border: 1px solid #cbd5e1; border-radius: 999px; padding: 0.1rem 0.5rem; font-size: 0.72rem; color: #334155; }
  ul { padding-left: 1.1rem; }
  footer { margin-top: 2rem; border-top: 1px solid #e2e8f0; padding-top: 0.5rem; color: #64748b; font-size: 0.72rem; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
<h1>${escapeHtml(entry.title || "Untitled entry")}</h1>
<p class="meta">${escapeHtml(type)}${
    entry.entryDate ? ` · ${escapeHtml(entry.entryDate)}` : ""
  }${entry.traditionLabel ? ` · ${escapeHtml(entry.traditionLabel)}` : ""}</p>
<div class="badges">
  ${(entry.provenance.length ? entry.provenance : ["unclassified"])
    .map((id) => `<span class="badge">${escapeHtml(provenanceLabel(id, custom))}</span>`)
    .join("")}
  ${entry.tags.map((tag) => `<span class="badge">#${escapeHtml(tag)}</span>`).join("")}
</div>
<p class="body">${escapeHtml(entry.body)}</p>
${sections}
${ritual}
${refs}
<footer>Exported from TryTools Grimoire. Provenance labels record the author's attribution. They do not verify a claim or a source.</footer>
</body>
</html>`;
}

/** The same content as the print view, as plain PDF blocks. */
export function buildEntryPdfBlocks(
  entry: Entry,
  references: Reference[],
  custom: string[]
): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  const linked = entry.referenceIds
    .map((id) => references.find((reference) => reference.id === id))
    .filter((reference): reference is Reference => Boolean(reference));
  const type = ENTRY_TYPES.find((item) => item.id === entry.type)?.label ?? entry.type;

  blocks.push({ kind: "title", text: entry.title || "Untitled entry" });
  blocks.push({
    kind: "meta",
    text: [type, entry.entryDate, entry.traditionLabel, entry.locationNote].filter(Boolean).join("  \u00b7  "),
  });
  blocks.push({
    kind: "meta",
    text: [
      ...(entry.provenance.length ? entry.provenance : ["unclassified"]).map((id) =>
        provenanceLabel(id, custom)
      ),
      ...entry.tags.map((tag) => `#${tag}`),
    ].join("  \u00b7  "),
  });
  if (entry.body.trim()) blocks.push({ kind: "paragraph", text: entry.body });

  entry.sections.forEach((section) => {
    blocks.push({ kind: "heading", text: section.heading || "Section" });
    blocks.push({
      kind: "meta",
      text: section.provenance.map((id) => provenanceLabel(id, custom)).join(", ") || "No provenance",
    });
    if (section.body.trim()) blocks.push({ kind: "paragraph", text: section.body });
  });

  if (entry.type === "ritual") {
    blocks.push({ kind: "heading", text: "Ritual details" });
    const ritual = entry.ritual;
    if (ritual.intention) blocks.push({ kind: "paragraph", text: `Intention: ${ritual.intention}` });
    if (ritual.context) blocks.push({ kind: "paragraph", text: `Context: ${ritual.context}` });
    blocks.push({
      kind: "paragraph",
      text: `Materials: ${ritual.noMaterials ? "No materials needed" : ritual.materials || "None listed"}`,
    });
    if (ritual.minutes) blocks.push({ kind: "paragraph", text: `Time: ${ritual.minutes}` });
    if (ritual.steps) blocks.push({ kind: "paragraph", text: ritual.steps });
    if (ritual.adaptations) blocks.push({ kind: "paragraph", text: `Adaptations: ${ritual.adaptations}` });
    if (ritual.reflection) blocks.push({ kind: "paragraph", text: `Reflection: ${ritual.reflection}` });
  }

  if (linked.length) {
    blocks.push({ kind: "heading", text: "References" });
    blocks.push({
      kind: "list",
      items: linked.map((reference) => {
        const details = [referenceSummary(reference), reference.url].filter(Boolean).join(" \u2014 ");
        return [reference.title || "Untitled reference", details, reference.notes].filter(Boolean).join(" | ");
      }),
    });
  }

  blocks.push({
    kind: "footer",
    text: "Exported from TryTools Grimoire. Provenance labels record the author's attribution. They do not verify a claim or a source.",
  });
  return blocks;
}

export async function downloadEntryPdf(
  entry: Entry,
  references: Reference[],
  custom: string[]
): Promise<void> {
  const { downloadTextPdf } = await import("@/lib/print/textPdf");
  await downloadTextPdf(buildEntryPdfBlocks(entry, references, custom), "grimoire-entry.pdf", "Grimoire entry");
}

/** Opens a small print window with only this entry. Falls back to the page print view. */
export function printEntry(entry: Entry, references: Reference[], custom: string[]): void {
  const html = buildPrintHtml(entry, references, custom);
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) {
    window.print();
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 150);
}
